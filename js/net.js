// Salas para jugar en varios dispositivos. Cada uno manda su propio estado completo unas 15 veces
// por segundo; si se pierde un mensaje, el siguiente lo corrige. Quien crea la sala lleva los karts de la máquina.
const Net = (() => {
  let link = null, evN = 0, closeCb = () => { }, timer = 0, noHost = 0, tickCb = () => { }; const seen = new Map();
  const N = {
    on: false, isHost: false, me: '', code: '', st: {}, peers: new Map(),
    get inClaude() { return self !== top; },
    onTick(f) { tickCb = f; }, onClose(f) { closeCb = f; },
    host() { if (N.isHost) return N.st; for (const p of N.peers.values()) if (p.st.h) return p.st; return null; },
    fresh(id) { const p = N.peers.get(id); return !!p && performance.now() - p.at < 6000; },
    event(race, ...a) { const e = [++evN, race, ...a]; N.st.e = [...(N.st.e || []), e].slice(-8); return N.me + ':' + e[0]; },
    // avisos de los demás que aún no hemos atendido
    events(race, f) { for (const [id, p] of N.peers) for (const e of p.st.e || []) { if (e[0] <= (seen.get(id) || 0)) continue; seen.set(id, e[0]); if (e[1] === race) f(id + ':' + e[0], e.slice(2)); } },
    async create(st) { for (let i = 0; i < 6; i++) { const code = String(1000 + Math.floor(Math.random() * 9000)); try { await open(code, true, st); return code; } catch (e) { if (e.message !== 'ocupada') throw e; } } throw Error('No se ha podido crear la sala. Prueba otra vez.'); },
    join: (code, st) => open(code, false, st),
    leave() { if (!N.on) return; clearInterval(timer); N.on = false; try { link?.close(); } catch (e) { } link = null; N.peers.clear(); seen.clear(); N.isHost = false; },
  };
  const drop = why => { if (!N.on) return; N.leave(); closeCb(why); };
  // Lo que llega de fuera no es de fiar: se queda solo lo que tiene la forma esperada
  const num = (v, a = -1e6, b = 1e6) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : 0, nums = v => Array.isArray(v) ? v.slice(0, 14).map(x => num(x)) : null;
  const kit = c => ({ veh: VEHS[c?.veh] ? c.veh : 'rayo', fit: FITS[c?.fit] ? c.fit : 'foto', paint: PAINTS.includes(c?.paint) ? c.paint : PAINTS[0] });
  function clean(s) {
    if (!s || typeof s !== 'object' || !PILOTS[s.id]) return null; const o = { id: s.id, jt: num(s.jt, 0, 1e14), ld: num(s.ld), k: nums(s.k), h: s.h ? 1 : 0, e: [] };
    if (Array.isArray(s.e)) o.e = s.e.slice(-8).filter(Array.isArray).map(e => e.slice(0, 8).map(x => typeof x === 'string' ? x.slice(0, 80) : num(x))); o.c = kit(s.c);
    if (o.h) { o.go = num(s.go); if (s.b && typeof s.b === 'object') { o.b = {}; for (const i of IDS) if (s.b[i]) o.b[i] = nums(s.b[i]); }
      const r = s.rc; if (r && TRACKS[r.track] && Array.isArray(r.order) && r.order.length === 3 && IDS.every(i => r.order.includes(i))) { o.rc = { n: num(r.n), track: r.track, level: ['facil', 'normal', 'experto'].includes(r.level) ? r.level : 'facil', order: r.order.slice(), p: {}, k: {} }; for (const i of IDS) { if (typeof r.p?.[i] === 'string') o.rc.p[i] = r.p[i].slice(0, 80); o.rc.k[i] = kit(r.k?.[i]); } }
      if (s.res && Array.isArray(s.res.l) && s.res.l.length === 3 && IDS.every(i => s.res.l.some(x => x?.[0] === i))) o.res = { n: num(s.res.n), l: s.res.l.map(x => [x[0], num(x[1])]) }; }
    return o;
  }
  const got = (id, raw) => { if (id === N.me) return; const s = clean(raw); if (s) N.peers.set(id, { st: s, at: performance.now() }); }, gone = id => { N.peers.delete(id); };
  async function open(code, host, st) {
    N.leave(); N.code = code; N.st = { ...st, jt: Date.now(), e: [] }; if (host) N.st.h = 1; N.isHost = host; evN = 0;
    link = N.inClaude ? await claudeRoom(code, host) : await peerRoom(code, host); N.on = true; noHost = 0;
    timer = setInterval(() => { tickCb(); if (!N.on) return; link.send(N.st); if (!N.isHost && !N.host()) { if (++noHost > 75) drop('Se ha cerrado la sala.'); } else noHost = 0; }, 66);
    if (!host) { const t0 = Date.now(); while (N.on && !N.host() && Date.now() - t0 < 6000) await new Promise(r => setTimeout(r, 80)); if (!N.on || !N.host()) { N.leave(); throw Error('No encuentro la sala ' + code + '. Revisa el número.'); } }
  }
  // --- móviles conectados directamente (web instalada y app de Android) ---
  const script = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => no(Error('No se ha podido cargar el modo en grupo.')); document.head.append(s); });
  async function peerRoom(code, host) {
    await script(); const q = 'gpcroqueta-sala-' + code, own = host ? q : 'gpcroqueta-' + Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(36)).join(''), conf = location.hostname === 'localhost' && !navigator.userAgent.includes('GPCroquetaApp') ? { host: 'localhost', port: 9100, path: '/' } : {};
    const P = new Peer(own, { debug: 0, ...conf }), conns = new Map(); let ready = false, shut = false; N.me = own;
    const wait = (reg, ms, m) => new Promise((ok, no) => { const t = setTimeout(() => no(Error(m)), ms); reg(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }); });
    const L = { close() { shut = true; P.destroy(); }, send(s) { if (host) { const m = { [own]: s }; for (const [id, p] of N.peers) m[id] = p.st; for (const c of conns.values()) if (c.open) c.send({ m }); } else for (const c of conns.values()) if (c.open) c.send({ s }); } };
    try {
      await wait((ok, no) => { P.on('open', ok); P.on('error', e => no(Error(e.type === 'unavailable-id' ? 'ocupada' : e.type === 'peer-unavailable' ? 'No encuentro la sala ' + code + '. Revisa el número.' : 'No hay conexión. Comprueba el wifi y prueba otra vez.'))); }, 12000, 'No hay conexión. Comprueba el wifi y prueba otra vez.');
      P.on('disconnected', () => { if (!shut && !P.destroyed) setTimeout(() => { try { if (!shut) P.reconnect(); } catch (e) { } }, 1500); }); // las partidas en curso siguen aunque caiga el servicio de encuentro
      if (host) P.on('connection', c => { if (conns.size >= 2) { c.on('open', () => { c.send({ full: 1 }); setTimeout(() => c.close(), 400); }); return; } conns.set(c.peer, c); c.on('data', d => { if (d?.s && conns.get(c.peer) === c) got(c.peer, d.s); }); const x = () => { if (conns.get(c.peer) === c) { conns.delete(c.peer); gone(c.peer); } }; c.on('close', x); c.on('error', x); });
      else {
        const c = P.connect(q, { reliable: false, serialization: 'json' }); conns.set(q, c);
        await wait((ok, no) => { c.on('open', ok); P.on('error', e => no(Error(e.type === 'peer-unavailable' ? 'No encuentro la sala ' + code + '. Revisa el número.' : 'No se ha podido entrar en la sala.'))); }, 15000, 'No se ha podido conectar. Poned los móviles en el mismo wifi.');
        c.on('data', d => { if (d?.full) return drop('La sala ya está llena: jugáis tres como máximo.'); if (!d?.m || typeof d.m !== 'object') return; const ids = Object.keys(d.m).slice(0, 4); ids.forEach(i => got(i, d.m[i])); for (const i of [...N.peers.keys()]) if (!ids.includes(i)) gone(i); }); c.on('close', () => drop('Se ha cerrado la sala.'));
      }
    } catch (e) { L.close(); throw e; }
    return L;
  }
  // --- dentro de Claude: la sala de la propia página ---
  async function claudeRoom(code, host) {
    const room = window.claude?.use ? await Promise.race([window.claude.use('room'), new Promise(r => setTimeout(() => r(null), 12000))]) : null, no = 'Aquí solo pueden jugar juntas personas con cuenta de Claude. Usad la web del juego o la app.'; if (!room) throw Error(no);
    let R; try { R = await room.join('sala-' + code); } catch (e) { throw Error(no); } const last = new Map();
    const read = () => { const ids = new Set(); for (const p of R.peers()) { if (p.sameTab) { N.me = p.peer; continue; } ids.add(p.peer); if (last.get(p.peer) !== p.updatedAt) { last.set(p.peer, p.updatedAt); got(p.peer, p.presence.s); } } for (const i of [...N.peers.keys()]) if (!ids.has(i)) gone(i); };
    for (let i = 0; i < 60 && !N.me.length || i < 4; i++) { N.me = ''; read(); await new Promise(r => setTimeout(r, 120)); } if (!N.me) { R.leave(); throw Error(no); }
    if (host && [...N.peers.values()].some(p => p.st.h)) { R.leave(); throw Error('ocupada'); } R.onPeers(read, () => drop('Se ha perdido la conexión.')); let n = 0;
    return { close() { R.leave().catch(() => { }); }, send(s) { R.presence({ s: { ...s, t: ++n } }).catch(() => { }); } };
  }
  return N;
})();
