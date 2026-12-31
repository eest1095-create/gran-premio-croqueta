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
      add: (who, id, e) => ref(who, e.d).set({ who, e: { [id]: e } }, { merge: true }),
      remove: (who, e) => ref(who, e.d).set({ who, e: { [e.id]: firebase.firestore.FieldValue.delete() } }, { merge: true }),
    };
  }

  function demoStore() {
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const docs = {}; let user = null, onUser, onData;
    const put = (who, id, e) => { const k = who + e.d.slice(0, 7); (docs[k] = docs[k] || { who, e: {} }).e[id] = e; };
    B.PEOPLE.forEach((p, i) => {
      const fav = i % B.DRINKS.length, rate = .16 + rnd() * .2;
      for (let n = 0; n < 365; n++) {
        const dt = new Date(2027, 0, 1 + n, 21), weekend = [0, 5, 6].includes(dt.getDay()), summer = [6, 7].includes(dt.getMonth());
        if (rnd() > rate * (weekend ? 2 : .6) * (summer ? 1.4 : 1)) continue;
        for (let c = 1 + Math.floor(rnd() * (weekend ? 4 : 2)); c--;) {
          const d = B.DRINKS[rnd() < .4 ? fav : rnd() < .5 ? 0 : Math.floor(rnd() * B.DRINKS.length)], s = d.sizes[Math.floor(rnd() * d.sizes.length)];
          put(p.id, 'd' + n + c, { k: d.id, m: s[0], ml: s[1], d: B.dayOf(dt), t: +dt - c * 24e5 });
        }
      }
    });
    const emit = () => onData && onData(Object.values(docs), { pending: false, cache: false });
    return {
      demo: true,
      onUser(cb) { onUser = cb; cb(user); },
      async login(who) { user = who; onUser(who); }, async logout() { onUser(user = null); },
      watch(cb) { onData = cb; emit(); return () => { onData = null; }; },
      async add(who, id, e) { put(who, id, e); emit(); },
      async remove(who, e) { delete docs[who + e.d.slice(0, 7)].e[e.id]; emit(); },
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
