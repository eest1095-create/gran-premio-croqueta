// Guardado. Dos almacenes con la misma interfaz: Firebase (real) y demostración (en memoria).
(function () {
  const B = window.Barra, MAIL = '@barra2027.example';

  function firebaseStore(cfg) {
    const app = firebase.initializeApp(cfg), auth = app.auth(), db = app.firestore();
    if (cfg.emulador) { auth.useEmulator('http://127.0.0.1:9099', { disableWarnings: true }); db.useEmulator('127.0.0.1', 8080); }
    // Copia local: se puede apuntar sin cobertura y se sube sola al recuperarla.
    db.enablePersistence({ synchronizeTabs: true }).catch(e => console.warn('Sin copia local', e.code));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const ref = (who, day) => db.collection('meses').doc(who + '_' + day.slice(0, 7));
    return {
      onUser: cb => auth.onAuthStateChanged(u => cb(u && u.email ? u.email.split('@')[0] : null)),
      // La primera vez crea el usuario con ese PIN; después lo comprueba. La sesión queda guardada.
      async login(who, pin) {
        try { await auth.signInWithEmailAndPassword(who + MAIL, pin); }
        catch (e) {
          if (!['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/user-not-found', 'auth/wrong-password'].includes(e.code)) throw e;
          try { await auth.createUserWithEmailAndPassword(who + MAIL, pin); }
          catch (e2) { throw e2.code === 'auth/email-already-in-use' ? { code: 'pin' } : e2; }
        }
      },
      logout: () => auth.signOut(),
      watch: (cb, fail) => db.collection('meses').onSnapshot({ includeMetadataChanges: true },
        s => cb(s.docs.map(d => d.data()), { pending: s.metadata.hasPendingWrites, cache: s.metadata.fromCache }), fail),
      // merge: cada consumición es un campo propio, así dos móviles a la vez no se pisan.
      add: (who, id, e) => ref(who, e.d).set({ who, e: { [id]: e.no ? e : { ...e, no: firebase.firestore.FieldValue.delete() } } }, { merge: true }),
      remove(who, e) {
        // Si se la apuntó otro, queda como rechazada: si no, la propuesta volvería a aparecer.
        const b = db.batch(), del = firebase.firestore.FieldValue.delete();
        b.set(ref(who, e.d), { who, e: { [e.id]: e.b ? { no: 1, x: del, f: del, r: del } : del } }, { merge: true });
        if (e.f) b.delete(db.collection('fotos').doc(e.f));
        return b.commit();
      },
      // Foto y texto van en el mismo lote que la consumición: o se guarda todo o nada.
      // photo: { id, r, bytes } para poner, null para quitar, undefined para dejar la que haya.
      post(who, e, text, photo) {
        const b = db.batch(), del = firebase.firestore.FieldValue.delete(), c = { x: text || del };
        if (photo !== undefined) {
          c.f = photo ? photo.id : del; c.r = photo ? photo.r : del;
          if (e.f && !(photo && photo.id === e.f)) b.delete(db.collection('fotos').doc(e.f));
          if (photo) b.set(db.collection('fotos').doc(photo.id), { who, img: firebase.firestore.Blob.fromUint8Array(photo.bytes) });
        }
        b.set(ref(who, e.d), { who, e: { [e.id]: c } }, { merge: true });
        return b.commit();
      },
      async photo(id) { // primero la copia del móvil: las fotos no cambian y así no se gastan datos
        const r = db.collection('fotos').doc(id);
        let s = await r.get({ source: 'cache' }).catch(() => null);
        if (!s || !s.exists) s = await r.get();
        return s.exists ? s.data().img.toUint8Array() : null;
      },
      // Foto de perfil: documento fijo por persona (aka_perfil) en la misma colección, en directo.
      watchFaces: cb => db.collection('fotos').where(firebase.firestore.FieldPath.documentId(), 'in', B.PEOPLE.map(p => p.id + '_perfil'))
        .onSnapshot(s => s.docChanges().forEach(c => cb(c.doc.id.split('_')[0], c.type === 'removed' ? null : c.doc.data().img.toUint8Array())), e => console.warn('Sin fotos de perfil', e.code)),
      face: (who, bytes) => { const r = db.collection('fotos').doc(who + '_perfil'); return bytes ? r.set({ who, img: firebase.firestore.Blob.fromUint8Array(bytes) }) : r.delete(); },
      // Móviles que reciben avisos: aka_avisoXXXX, en la misma colección porque tiene los permisos justos
      // (lo lee el grupo, lo escribe su dueño).
      saveDevice: (who, dev, data) => { const r = db.collection('fotos').doc(who + '_aviso' + dev); return data ? r.set({ who, img: firebase.firestore.Blob.fromUint8Array(new TextEncoder().encode(JSON.stringify(data))) }) : r.delete(); },
      async devices(who) {
        const s = await db.collection('fotos').orderBy(firebase.firestore.FieldPath.documentId()).startAt(who + '_aviso').endAt(who + '_aviso~').get({ source: 'server' });
        return s.docs.map(d => JSON.parse(new TextDecoder().decode(d.data().img.toUint8Array())));
      },
      // false solo si las reglas publicadas aún no incluyen las fotos.
      photosOn: () => db.collection('fotos').doc('prueba').get().then(() => true, e => e.code !== 'permission-denied'),
    };
  }

  function demoStore() {
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const docs = {}, photos = {}; let user = null, onUser, onData, onFace;
    const put = (who, id, e) => { const k = who + e.d.slice(0, 7); (docs[k] = docs[k] || { who, e: {} }).e[id] = e; };
    B.PEOPLE.forEach((p, i) => {
      const fav = i % B.DRINKS.length, rate = .16 + rnd() * .2;
      for (let n = 0; n < 365; n++) {
        const dt = new Date(2027, 0, 1 + n, 21), weekend = [0, 5, 6].includes(dt.getDay()), summer = [6, 7].includes(dt.getMonth());
        if (rnd() > rate * (weekend ? 2 : .6) * (summer ? 1.4 : 1)) continue;
        for (let c = 1 + Math.floor(rnd() * (weekend ? 4 : 2)); c--;) {
          const d = B.DRINKS[rnd() < .4 ? fav : rnd() < .5 ? 0 : Math.floor(rnd() * B.DRINKS.length)], s = d.sizes[Math.floor(rnd() * d.sizes.length)];
          put(p.id, 'd' + p.id + n + c, { k: d.id, m: s[0], ml: s[1], d: B.dayOf(dt), t: +dt - c * 24e5 });
        }
      }
    });
    const emit = () => onData && onData(Object.values(docs), { pending: false, cache: false });
    return {
      demo: true,
      onUser(cb) { onUser = cb; cb(user); },
      async login(who) {
        const o = B.PEOPLE.map(p => p.id).filter(p => p !== who), t = +new Date(2027, 11, 31, 0, 5);
        [[o[2], 'copa', 'Balón', 350], [o[5], 'cerveza', 'Caña', 200]].forEach(([w, k, m, ml], i) => put(w, 'pr' + who + i, { p: who, q: { k, m, ml }, d: '2027-12-31', t }));
        B.flatten(Object.values(docs)).slice(0, 12).forEach((e, i) => o.slice(0, i % 4).forEach((w, n) => w !== e.who && put(w, 'r' + e.id, { v: e.id, g: B.REACTIONS[(i + n) % 3][0], d: e.d, t: t + n })));
        B.flatten(Object.values(docs)).slice(0, 2).forEach((e, i) => ['¡Esa es la buena!', 'Guárdame sitio', 'Llego en 10 minutos', 'Última y nos vamos'].slice(i * 2).forEach((x, n) => put(o[n + i], 'cd' + i + n, { c: e.id, x, d: e.d, t: t + n })));
        user = who; onUser(who); }, async logout() { onUser(user = null); },
      watch(cb) { onData = cb; emit(); return () => { onData = null; }; },
      async add(who, id, e) { put(who, id, e); emit(); },
      async remove(who, e) { if (e.b) put(who, e.id, { no: 1, d: e.d }); else delete docs[who + e.d.slice(0, 7)].e[e.id]; delete photos[e.f]; emit(); },
      async post(who, e, text, photo) {
        const o = { ...docs[who + e.d.slice(0, 7)].e[e.id], x: text };
        if (photo !== undefined) { delete photos[e.f]; o.f = photo ? photo.id : ''; o.r = photo ? photo.r : 1; if (photo) photos[photo.id] = photo.bytes; }
        put(who, e.id, o); emit();
      },
      photo: async id => photos[id] || null,
      watchFaces(cb) { onFace = cb; return () => {}; },
      face: async (who, bytes) => onFace(who, bytes),
      photosOn: async () => true,
      saveDevice: async () => {}, devices: async () => [],
    };
  }
  window.makeStore = async function () {
    const cfg = window.BARRA_CONFIG;
    if (!cfg || new URLSearchParams(location.search).has('demo')) return demoStore();
    for (const f of ['app', 'auth', 'firestore']) await new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = 'vendor/firebase-' + f + '-compat.js'; s.onload = ok; s.onerror = () => no({ code: 'carga' }); document.head.append(s);
    });
    return firebaseStore(cfg);
  };
})();
