// Avisos en el móvil (Web Push) sin servidor propio.
// Cada móvil crea su propia clave y deja su suscripción en la base de datos, donde solo la leen los nueve.
// Quien manda el aviso lo firma y lo cifra aquí mismo; el «cartero» (cartero.gs) solo lo reenvía,
// porque los navegadores no dejan llamar directamente a los servidores de avisos.
(function (root) {
  const C = root.crypto, enc = new TextEncoder();
  const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const EC = n => ({ name: n, namedCurve: 'P-256' });

  async function newKey() {
    const k = await C.subtle.generateKey(EC('ECDSA'), true, ['sign', 'verify']);
    return { jwk: await C.subtle.exportKey('jwk', k.privateKey), pub: b64u(await C.subtle.exportKey('raw', k.publicKey)) };
  }
  async function hkdf(salt, ikm, info, bytes) {
    const k = await C.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await C.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
  }
  async function encrypt(sub, text) { // RFC 8291 (aes128gcm)
    const ua = raw(sub.keys.p256dh), me = await C.subtle.generateKey(EC('ECDH'), true, ['deriveBits']);
    const pub = new Uint8Array(await C.subtle.exportKey('raw', me.publicKey)), salt = C.getRandomValues(new Uint8Array(16));
    const secret = new Uint8Array(await C.subtle.deriveBits({ name: 'ECDH', public: await C.subtle.importKey('raw', ua, EC('ECDH'), false, []) }, me.privateKey, 256));
    const ikm = await hkdf(raw(sub.keys.auth), secret, join(enc.encode('WebPush: info\0'), ua, pub), 32);
    const key = await C.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
    const iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
    const body = new Uint8Array(await C.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(enc.encode(text), new Uint8Array([2]))));
    return join(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, body);
  }
  async function build(dev, data) { // dev: { sub, jwk, pub } -> lo que reenvía el cartero
    const part = o => b64u(enc.encode(JSON.stringify(o)));
    const head = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(dev.sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://eest1095-create.github.io' });
    const k = await C.subtle.importKey('jwk', dev.jwk, EC('ECDSA'), false, ['sign']);
    const jwt = head + '.' + b64u(await C.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(head)));
    return { u: dev.sub.endpoint, a: `vapid t=${jwt}, k=${dev.pub}`, b: b64u(await encrypt(dev.sub, JSON.stringify(data))) };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { newKey, build }; return; }

  const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
  const url = () => root.BARRA_CARTERO || '';
  const device = () => { let d = get('barra-movil'); if (!d) put('barra-movil', d = Math.random().toString(36).slice(2, 10)); return d; };
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const can = () => 'serviceWorker' in navigator && 'PushManager' in root && 'Notification' in root;

  root.Avisos = {
    // '' sin configurar | 'instalar' (iPhone sin icono) | 'imposible' | 'bloqueado' | 'si' | 'no'
    state(who) {
      if (!url()) return '';
      if (!can()) return /iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && !installed() ? 'instalar' : 'imposible';
      if (Notification.permission === 'denied') return 'bloqueado';
      return Notification.permission === 'granted' && get('barra-aviso-' + who) ? 'si' : 'no';
    },
    async enable(store, who) { // llamar desde un toque: el permiso lo exige
      if (await Notification.requestPermission() !== 'granted') return false;
      const reg = await navigator.serviceWorker.ready, old = await reg.pushManager.getSubscription();
      if (old) await old.unsubscribe();
      const key = await newKey(), sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw(key.pub) });
      await store.saveDevice(who, device(), { sub: sub.toJSON(), ...key });
      put('barra-aviso-' + who, sub.endpoint);
      return true;
    },
    // Al abrir: si el móvil ha cambiado o perdido la suscripción, se renueva sola.
    async refresh(store, who) {
      if (this.state(who) !== 'si') return;
      const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (!s || s.endpoint !== get('barra-aviso-' + who)) await this.enable(store, who);
    },
    async disable(store, who) {
      if (!get('barra-aviso-' + who)) return;
      put('barra-aviso-' + who, null);
      const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      await Promise.all([s && s.unsubscribe(), store.saveDevice(who, device(), null)]);
    },
    // Nunca estorba: si falla un aviso, lo apuntado ya está guardado.
    async send(store, people, data) {
      if (!url()) return 0;
      const devs = (await Promise.all(people.map(p => store.devices(p).catch(() => [])))).flat();
      const list = (await Promise.all(devs.map(d => build(d, data).catch(() => null)))).filter(Boolean);
      if (list.length) await fetch(url(), { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(list) });
      return list.length;
    },
  };
})(globalThis);
