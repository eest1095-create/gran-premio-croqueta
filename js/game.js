// Motor, carrera e interfaz.
{
  const $ = i => document.getElementById(i), LAPS = 3;
  const LEVELS = { facil: { n: 'Fácil', d: 'Con ayuda al volante', v: 25, ai: .93, help: 1 }, normal: { n: 'Normal', d: 'Conduces tú', v: 30, ai: .985, help: 0 }, experto: { n: 'Experto', d: 'Rivales a tope', v: 35, ai: 1.015, help: 0 } };
  const ICON = {
    candy: '<svg viewBox="0 0 64 64">' + [[20, 22, '#e4312b'], [43, 20, '#2f8be6'], [32, 42, '#3fae49'], [12, 44, '#ffc21a'], [52, 45, '#ec5fa0']].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="10.5" fill="${c}" stroke="#17264f" stroke-width="2.5"/><path d="M${x - 7} ${y - 4}q6-5 12-1" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>`).join('') + '</svg>',
    croqueta: '<svg viewBox="0 0 64 64"><rect x="6" y="18" width="52" height="29" rx="14.5" transform="rotate(-24 32 32)" fill="#dc8d2e" stroke="#17264f" stroke-width="3"/><g fill="#ffd28a">' + [[20, 38], [28, 30], [36, 35], [44, 24], [30, 42], [40, 30], [22, 31], [48, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join('') + '</g></svg>',
    natillas: '<svg viewBox="0 0 64 64"><path d="M7 30h50q-2 24-17 26H24Q9 54 7 30z" fill="#cf6d38" stroke="#17264f" stroke-width="3"/><ellipse cx="32" cy="30" rx="25" ry="9" fill="#ffd95e" stroke="#17264f" stroke-width="3"/><circle cx="38" cy="19" r="12" fill="#dba45c" stroke="#17264f" stroke-width="3"/><g fill="#94501f"><circle cx="20" cy="30" r="1.8"/><circle cx="27" cy="34" r="1.8"/><circle cx="46" cy="33" r="1.8"/><circle cx="35" cy="16" r="1.7"/><circle cx="42" cy="21" r="1.7"/></g></svg>',
  };
  const native = navigator.userAgent.includes('GPCroquetaApp');
  // ---------- ajustes guardados ----------
  let cfg = { me: 'rocio', track: 'puerto', level: 'facil', muted: false, k: {} };
  try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem('gpc') || '{}')); } catch (e) { }
  if (!PILOTS[cfg.me]) cfg.me = 'rocio'; if (!TRACKS[cfg.track]) cfg.track = 'puerto'; if (!LEVELS[cfg.level]) cfg.level = 'facil';
  IDS.forEach((id, i) => { const k = cfg.k[id] || {}; cfg.k[id] = { veh: VEHS[k.veh] ? k.veh : PILOTS[id].veh, fit: FITS[k.fit] ? k.fit : PILOTS[id].fit, paint: PAINTS.includes(k.paint) ? k.paint : ['#e4312b', '#1fa896', '#1f6fe0'][i] }; });
  const save = () => { try { localStorage.setItem('gpc', JSON.stringify(cfg)); } catch (e) { } };
  Sound.mute(cfg.muted);

  // ---------- render ----------
  const rd = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
  rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFShadowMap; let dpr = Math.min(devicePixelRatio || 1, 2);
  const cam = new THREE.PerspectiveCamera(60, 1, .3, 1500); let W = 1, H = 1;
  const resize = () => { W = innerWidth; H = innerHeight; rd.setPixelRatio(dpr); rd.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  let scene = new THREE.Scene(), trk = null, G = null, screen = 'load', T = 0;
  const show = s => { document.body.dataset.screen = screen = s; };

  // partículas
  const FX = (() => {
    const n = 170, m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), n), L = Array.from({ length: n }, () => ({ t: 0 })), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(); let j = 0;
    m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, C('#fff')); M.makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, M);
    return { m, emit(x, y, z, vx, vy, vz, c, r = .2, t = .6, gr = -6, flat = 0) { const a = L[j]; Object.assign(a, { x, y, z, vx, vy, vz, r, t, t0: t, gr, flat, s: Math.random() * 6 }); m.setColorAt(j, C(c)); m.instanceColor.needsUpdate = true; j = (j + 1) % n; }, step(dt) { L.forEach((a, i) => { if (a.t <= 0) return; a.t -= dt; a.vy += a.gr * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; const k = a.t > 0 ? a.r * Math.min(1, a.t / a.t0 * 2) : 0; M.compose(p.set(a.x, a.y, a.z), q.setFromEuler(e.set(a.s + a.t * 5, a.s + a.t * 7, 0)), a.flat ? s.set(k, k * .15, k * .7) : s.setScalar(k)); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; }, clear() { L.forEach((a, i) => { a.t = 0; M.makeScale(0, 0, 0); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; } };
  })();

  function setTrack(id) {
    if (trk && trk.id === id) { scene = trk.scene; scene.add(FX.m); return; }
    if (trk) { disposeTree(trk.scene); rd.renderLists.dispose(); }
    const t = buildTrack(id), s = new THREE.Scene(); s.fog = new THREE.Fog(t.T.fog, 150, 620); s.add(t.root, FX.m); trk = Object.assign(t, { id, scene: s }); scene = s; mapBase(t.P);
  }
  // ---------- minimapa ----------
  const mc = $('map').getContext('2d'); let mb = null, mf = null;
  function mapBase(P) {
    const xs = P.S.map(s => s.x), zs = P.S.map(s => s.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = 184 / Math.max(x1 - x0, z1 - z0); mf = (x, z) => [110 + (x - (x0 + x1) / 2) * k, 110 + (z - (z0 + z1) / 2) * k];
    mb = document.createElement('canvas'); mb.width = mb.height = 220; const g = mb.getContext('2d'); g.lineJoin = 'round'; for (const [c, w] of [['#17264f', 19], ['#ffffff', 11]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.S.forEach((s, i) => { const [x, y] = mf(s.x, s.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke(); } const [x, y] = mf(P.S[0].x, P.S[0].z); g.fillStyle = '#e4312b'; g.fillRect(x - 4, y - 10, 8, 20);
  }
  const drawMap = () => { mc.clearRect(0, 0, 220, 220); mc.drawImage(mb, 0, 0); for (const k of [...G.karts].sort((a, b) => a.me - b.me)) { const [x, y] = mf(k.x, k.z); mc.beginPath(); mc.arc(x, y, k.me ? 15 : 11, 0, TAU); mc.fillStyle = PILOTS[k.id].color; mc.fill(); mc.lineWidth = 4; mc.strokeStyle = k.me ? '#17264f' : '#fff'; mc.stroke(); } };

  // ---------- escaparate (garaje y podio) ----------
  function stage(kind) {
    const s = new THREE.Scene(), gar = kind === 'garage'; s.background = C(gar ? '#58b4e8' : '#1f6fd0');
    s.add(new THREE.HemisphereLight('#ffffff', gar ? '#e8d3b0' : '#c3cfe8', 1.8)); const l = new THREE.DirectionalLight('#fff3da', 2.3); l.position.set(5, 9, 7); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); const c = l.shadow.camera; c.left = c.bottom = -6; c.right = c.top = 6; l.shadow.bias = -.001; l.shadow.normalBias = .03; s.add(l); s.add(FX.m);
    const rays = canvasTex(1024, 1024, (g, w) => { g.fillStyle = gar ? '#58b4e8' : '#1f6fd0'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); g.fillStyle = gar ? '#6fc3f0' : '#3384e2'; for (let i = 0; i < 16; i++) { g.rotate(TAU / 16); g.beginPath(); g.moveTo(0, 0); g.lineTo(-145, -760); g.lineTo(145, -760); g.fill(); } });
    const bk = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ map: rays })); bk.position.set(0, 2, -14); s.add(bk); s.userData.bk = bk; return s;
  }
  let gs = null, gk = null;
  function garage() {
    if (!gs) { gs = stage('garage'); const b = new Builder(); b.add(Cyl(56), 0, -.2, 0, '#ffffff', { s: [2.7, .4, 2.7] }).add(Cyl(56), 0, -.02, 0, '#ffc21a', { s: [2.55, .06, 2.55] }).add(Cyl(56), 0, -.45, 0, '#1f5fc0', { s: [3, .3, 3] }); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; b.add(Sph(12), Math.sin(a) * 2.86, -.24, Math.cos(a) * 2.86, CANDY[i % 6], { s: [.17, .13, .17] }); } const m = b.build(MAT.gloss); gs.add(m); }
    scene = gs; gs.add(FX.m); const c = cfg.k[cfg.me]; if (gk) { gs.remove(gk.root); disposeTree(gk.root); } gk = buildKart(cfg.me, c); gs.add(gk.root);
    $('who').innerHTML = IDS.map(i => `<button data-id="${i}" aria-pressed="${i === cfg.me}" style="--c:${PILOTS[i].color};--t:${i === 'lourdes' ? '#17264f' : '#fff'}">${PILOTS[i].name}</button>`).join('');
    const v = VEHS[c.veh]; $('vname').textContent = v.name; $('vnote').textContent = v.note; $('fname').textContent = FITS[c.fit];
    $('stats').innerHTML = ['Velocidad', 'Aceleración', 'Manejo'].map((n, i) => `<div>${n}<i style="--w:${v.st[i] * 20}%"></i></div>`).join('');
    $('paints').innerHTML = PAINTS.map((p, i) => `<button data-p="${p}" aria-label="Color ${['rojo', 'azul', 'amarillo', 'rosa', 'turquesa', 'morado'][i]}" aria-pressed="${p === c.paint}" style="--c:${p}"></button>`).join('');
    $('gok').textContent = Net.on ? 'Listo' : 'Correr con ' + PILOTS[cfg.me].name; $('gback').hidden = Net.on; if (Net.on) { const o = others(); $('who').querySelectorAll('button').forEach(b => b.disabled = o.has(b.dataset.id)); } show('garage'); save();
  }
  function tracksUI() {
    $('cards').innerHTML = Object.entries(TRACKS).map(([k, t]) => `<button data-t="${k}" aria-pressed="${k === cfg.track}"><img src="icons/${k}.jpg" alt=""><div><b>${t.name}</b><span>${t.sub}</span></div></button>`).join('');
    $('levels').innerHTML = Object.entries(LEVELS).map(([k, l]) => `<button data-l="${k}" aria-pressed="${k === cfg.level}">${l.n}<small>${l.d}</small></button>`).join(''); show('tracks'); save();
  }

  // ---------- carrera ----------
  function label(k) { const t = canvasTex(256, 80, (g, w, h) => { g.font = '46px Titan, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#17264f'; g.strokeText(PILOTS[k].name, w / 2, h / 2); g.fillStyle = '#fff'; g.fillText(PILOTS[k].name, w / 2, h / 2); }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(2.2, .69, 1); s.position.y = 2.95; return s; }
  function newRace(demo, on) { // on: carrera en grupo, tal como la describe quien creó la sala
    clearRace(); setTrack(demo ? 'puerto' : on ? on.track : cfg.track); const P = trk.P, lv = LEVELS[on ? on.level : cfg.level];
    const order = demo ? ['lourdes', 'rocio', 'carlos'] : on ? on.order : [...IDS.filter(i => i !== cfg.me), cfg.me];
    G = { demo, on: on || null, wait: !!on, help: on ? cfg.help : lv.help, t: 0, cd: demo ? 1e9 : 3.6, lv, karts: [], shots: [], puds: [], fin: 0, over: 0, cs: null, last: 9 };
    order.forEach((id, i) => {
      const c = on ? on.k[id] : cfg.k[id], back = demo ? [6, 6.6, 6][i] : 7 + i * 4.2, idx = Math.round((P.L - back) / P.ds) % P.N, s = P.S[idx], l = demo ? [0, 3.5, -3.5][i] : [-3, 3, -3][i], st = VEHS[c.veh].st, m = buildKart(id, c), me = !demo && id === cfg.me;
      if (!me && !demo) m.root.add(m.tag = label(id)); trk.scene.add(m.root);
      G.karts.push({ id, me, m, kit: c, peer: on && !me ? on.p[id] : null, x: s.x + s.rx * l, z: s.z + s.rz * l, y: s.y, yaw: s.yaw, v: 0, idx, prog: -back, s: idx * P.ds, vmax: lv.v * (.955 + st[0] * .015), acc: 10 + st[1] * 2.3, turn: 1.42 + st[2] * .1, st: 0, steer: 0, drift: 0, dch: 0, boost: 0, spin: 0, inv: 0, item: null, itT: 0, sweets: 0, lane: l, laneT: 0, wrong: 0, fin: 0, off: 0, sw: 0, pit: 0, bank: 0 });
    });
    G.me = G.karts.find(k => k.me); $('pos').textContent = ''; $('msg').textContent = ''; setItem(null);
    [0, 1, 2].forEach(i => trk.items.candy.forEach(q => q.off = 0)); trk.items.boxes.forEach(q => q.off = 0);
    if (!demo) { show('race'); Sound.music(null); $('restart').hidden = !!on; $('ph').textContent = on ? 'La carrera sigue' : 'Pausa'; $('quit').textContent = on ? 'Salir de la sala' : 'Salir al garaje'; if (on) msg('Esperando a todos…', 60); }
  }
  function clearRace() { if (!G) return; for (const k of G.karts) { k.m.root.parent?.remove(k.m.root); disposeTree(k.m.root); } for (const q of [...G.shots, ...G.puds]) { q.m.parent?.remove(q.m); disposeTree(q.m); } FX.clear(); G = null; Sound.engine(0, false); }
  let msgT = 0; const msg = (t, d = 1.2) => { const m = $('msg'); m.textContent = t; m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); msgT = d; };
  let shown; function setItem(i) { if (shown === i) return; shown = i; const b = $('item'); b.innerHTML = i ? ICON[i] : ''; b.classList.toggle('has', !!i); b.setAttribute('aria-label', i ? 'Usar ' + { candy: 'lacasitos', croqueta: 'croqueta', natillas: 'natillas' }[i] : 'Sin objeto'); }

  // quién mueve cada kart: 'yo' (este móvil) o los datos que llegan de otro
  const remote = k => { if (k.me || !G.on || !Net.on) return null; if (k.peer && Net.fresh(k.peer)) return Net.peers.get(k.peer).st.k; return Net.isHost ? null : (Net.host()?.b?.[k.id] || k.last || [k.x, k.z, k.yaw, 0, 0, 0, 0, 0, k.prog, k.fin, 0, 0, 0]); };
  const pack = k => [k.x, k.z, k.yaw, k.v, k.steer, k.sw, k.boost, k.spin, k.prog, k.fin, k.drift, k.dch, k.sweets].map(v => Math.round(v * 1000) / 1000);
  const fw = k => [Math.sin(k.yaw), Math.cos(k.yaw)];
  const loud = k => k.me || (G.me && Math.hypot(k.x - G.me.x, k.z - G.me.z) < 26);
  function hit(k, txt) { if (remote(k)) return; if (k.inv > 0 || k.fin) return; k.spin = 1; k.inv = 2.6; k.v *= .35; k.boost = 0; k.drift = 0; k.dch = 0; if (loud(k)) Sound.hit(); if (k.me) { msg(txt, 1); navigator.vibrate?.(120); } const n = Math.min(3, k.sweets); k.sweets -= n; for (let i = 0; i < 9; i++) FX.emit(k.x, k.y + 1, k.z, (Math.random() - .5) * 9, 4 + Math.random() * 4, (Math.random() - .5) * 9, CANDY[i % 6], .2, .9, -14); }
  function use(k) {
    const i = k.item; if (!i || k.spin > 0 || k.fin) return; k.item = null; const [sx, sz] = fw(k);
    if (i === 'candy') { k.boost = Math.max(k.boost, 1.7); if (loud(k)) Sound.boost(); }
    if (i === 'croqueta') { const a = [k.x + sx * 2.4, k.z + sz * 2.4, k.yaw, k.idx]; shot(k, ...a, G.on && Net.on ? Net.event(G.on.n, 's', k.id, ...a) : 0); }
    if (i === 'natillas') { const a = [k.x - sx * 3, k.z - sz * 3]; puddle(k, ...a, G.on && Net.on ? Net.event(G.on.n, 'p', k.id, ...a) : 0); }
  }
  function shot(k, x, z, yaw, idx, key) { const m = croquetaMesh(1.3); trk.scene.add(m); G.shots.push({ m, key, by: k, x, z, idx: clamp(idx | 0, 0, trk.P.N - 1), yaw, t: 4.5 }); if (loud(k)) Sound.throw(); }
  function puddle(k, x, z, key) { const b = new Builder(); b.add(Sph(20), 0, 0, 0, '#ffd34d', { s: [1.7, .16, 1.5] }); for (let j = 0; j < 8; j++) b.add(Sph(10), Math.cos(j * .8) * 1.5, 0, Math.sin(j * .8) * 1.35, '#ffd34d', { s: [.5, .13, .45] }); for (let j = 0; j < 14; j++) b.add(Ico(0), Math.cos(j * 2.4) * (.2 + j * .08), .12, Math.sin(j * 2.4) * (.2 + j * .08), '#94501f', { s: .06 }); const m = b.build(MAT.gloss, false); m.position.set(x, trk.P.S[trk.P.near(x, z)[1]].y + .06, z); trk.scene.add(m); G.puds.push({ m, key, x, z, t: 26, by: k, safe: .8 }); if (loud(k)) Sound.splat(); }
  const gone = q => { q.t = 0; if (q.key && G.on && Net.on) Net.event(G.on.n, 'x', q.key); };
  function give(k) { if (k.item) return; const r = Math.random(), lead = rank(k) === 1; k.item = lead ? (r < .5 ? 'natillas' : r < .8 ? 'candy' : 'croqueta') : (r < .42 ? 'croqueta' : r < .85 ? 'candy' : 'natillas'); k.itT = 1.5 + Math.random() * 4; if (k.me) Sound.box(); }
  const rank = k => 1 + G.karts.filter(o => o !== k && (o.fin && k.fin ? o.fin < k.fin : o.fin ? true : k.fin ? false : o.prog > k.prog)).length;

  // entrada del jugador
  const In = { x: 0, drift: false, keys: {} };
  function brain(k, dt) { // piloto automático de los rivales (y del jugador al terminar)
    const P = trk.P, L = Math.max(7, k.v * .5), j = (k.idx + Math.round(L / P.ds)) % P.N, s = P.S[j]; k.laneT -= dt; if (k.laneT < 0) { k.laneT = 1.5 + Math.random() * 2.5; k.lane = (Math.random() - .5) * 9; }
    let l = k.lane; const c = clamp(P.S[(k.idx + 22) % P.N].k * 90, -3.5, 3.5); l = clamp(l - c, -5.5, 5.5);
    for (const q of G.puds) { const dx = q.x - k.x, dz = q.z - k.z, [a, b] = fw(k), f = dx * a + dz * b; if (f > 0 && f < 18) { const pl = (q.x - P.S[k.idx].x) * P.S[k.idx].rx + (q.z - P.S[k.idx].z) * P.S[k.idx].rz; if (Math.abs(pl - l) < 2.6 && k.seed !== q) l = pl + (pl > 0 ? -3.6 : 3.6); } }
    const d = wrapPi(Math.atan2(s.x + s.rx * l - k.x, s.z + s.rz * l - k.z) - k.yaw); if (k.item) { k.itT -= dt; if (k.itT < 0 && G.t > 6) use(k); } return [clamp(-d * 2.6, -1, 1), false];
  }
  // kart de otro móvil: sigue su último estado y lo proyecta hacia delante para que no dé saltos
  function follow(k, d, dt) {
    const P = trk.P; if (k.last !== d) { k.last = d; [k.nx, k.nz, k.ny] = d; k.v = d[3]; k.boost = d[6]; k.np = d[8]; k.sweets = d[12]; k.drift = d[10]; k.dch = d[11]; if (d[7] > .5 && k.spin <= 0) { k.spin = d[7]; if (loud(k)) Sound.hit(); } if (d[9] && !k.fin) k.fin = d[9]; }
    k.nx += Math.sin(k.ny + d[5] * .5) * k.v * dt; k.nz += Math.cos(k.ny + d[5] * .5) * k.v * dt; k.np += k.v * dt; const far = Math.hypot(k.nx - k.x, k.nz - k.z) > 14, e = far ? 1 : 1 - Math.exp(-dt * 11);
    k.x = lerp(k.x, k.nx, e); k.z = lerp(k.z, k.nz, e); k.yaw = wrapPi(k.yaw + wrapPi(k.ny - k.yaw) * e); k.steer = lerp(k.steer, d[4], e); k.sw = lerp(k.sw, d[5], e); k.prog = k.np; k.idx = far ? P.near(k.x, k.z)[1] : P.local(k.x, k.z, k.idx);
    const s = P.S[k.idx], al = (k.x - s.x) * s.tx + (k.z - s.z) * s.tz, f = clamp(al / P.ds, -1, 1), n = P.S[(k.idx + (f > 0 ? 1 : P.N - 1)) % P.N]; k.lat = (k.x - s.x) * s.rx + (k.z - s.z) * s.rz; k.s = k.idx * P.ds + al; k.y = lerp(s.y, n.y, Math.abs(f)); k.slope = s.slope * Math.cos(k.yaw - s.yaw); k.slow = Math.abs(k.lat) > ROAD + .3; if (k.spin > 0) k.spin = Math.max(0, k.spin - dt);
    for (const q of trk.items.candy) if (q.off <= 0 && Math.abs(q.x - k.x) < 1.6 && Math.abs(q.z - k.z) < 1.6) q.off = 9; for (const q of trk.items.boxes) if (q.off <= 0 && Math.abs(q.x - k.x) < 1.9 && Math.abs(q.z - k.z) < 1.9) q.off = 4;
  }
  function stepKart(k, dt) {
    const d = remote(k); if (d) return follow(k, d, dt);
    const P = trk.P, go = G.cd <= 0; let st, dr;
    if (k.me && !k.fin) {
      st = clamp(In.x, -1, 1); dr = In.drift;
      const s = P.S[(k.idx + Math.round(Math.max(6, k.v * .38) / P.ds)) % P.N];
      if (G.help) { const l = clamp(k.lat || 0, -4.6, 4.6), d = -wrapPi(Math.atan2(s.x + s.rx * l - k.x, s.z + s.rz * l - k.z) - k.yaw); const edge = smooth(4, 8.5, Math.abs(k.lat || 0)); st = clamp(st * (st * (k.lat || 0) > 0 ? 1 - edge * .8 : 1) + clamp(d * 2.4, -1, 1) * (In.x ? .45 + edge * .5 : .95), -1.1, 1.1); }
    } else[st, dr] = brain(k, dt);
    if (!go) { st = 0; k.v = 0; k.pit = 0; }
    k.steer = lerp(k.steer, st, 1 - Math.exp(-dt * 11)); const inp = k.me && !k.fin ? In.x : st;
    // derrape: cuanto más dura, mejor turbo
    if (dr && !k.drift && Math.abs(inp) > .3 && k.v > 14 && !k.spin) { k.drift = Math.sign(inp); k.dch = 0; k.hop = .22; if (k.me) Sound.tap(); }
    if (k.drift && (!dr || k.v < 9 || k.spin > 0)) { const n = k.dch > 1.7 ? 2 : k.dch > .75 ? 1 : 0; if (n && !k.spin) { k.boost = Math.max(k.boost, n === 2 ? 1.3 : .65); if (k.me) Sound.boost(); } k.drift = 0; k.dch = 0; }
    if (k.drift) { const o = k.dch; k.dch += dt * (.75 + Math.max(0, inp * k.drift) * .5); if (k.me && ((o < .75 && k.dch >= .75) || (o < 1.7 && k.dch >= 1.7))) Sound.spark(k.dch >= 1.7 ? 2 : 1); }
    if (go) {
      let mx = k.vmax * (1 + Math.min(10, k.sweets) * .009);
      if (!k.me && G.me) { const hs = G.on ? G.karts.filter(o => o.me || (o.peer && Net.fresh(o.peer))) : [G.me], gap = k.prog - hs.reduce((a, o) => a + o.prog, 0) / hs.length; mx *= G.lv.ai * (gap > 0 ? lerp(1, .87, smooth(8, 55, gap)) : lerp(1, 1.09, smooth(8, 70, -gap))); if (G.me.fin) mx = k.vmax; }
      if (k.fin) mx *= .72; const slow = Math.abs(k.lat || 0) > ROAD + .3; if (slow && k.boost <= 0) mx *= .62; mx *= 1 - Math.min(.14, Math.abs(k.steer) * .07); if (k.boost > 0) { k.boost -= dt; mx *= 1.38; }
      mx *= 1 - P.S[k.idx].slope * .5; if (k.spin > 0) mx = 5; k.slow = slow; k.v += k.v < mx ? Math.min(mx - k.v, (k.boost > 0 ? 42 : k.acc * (1.25 - .75 * k.v / mx)) * dt) : -Math.min(k.v - mx, (slow ? 26 : 16) * dt);
      const tr = k.turn * Math.min(1, k.v / 9) * (k.drift ? 1 : 1); let y = k.steer * tr; if (k.drift) y = k.drift * tr * (.98 + inp * k.drift * .62); if (k.spin > 0) y *= .2; k.yaw = wrapPi(k.yaw - y * dt);
    }
    k.sw = lerp(k.sw, k.drift * .42, 1 - Math.exp(-dt * 7)); const dir = k.yaw + k.sw * .5; k.x += Math.sin(dir) * k.v * dt; k.z += Math.cos(dir) * k.v * dt;
    // posición en el circuito, valla y vueltas
    k.idx = P.local(k.x, k.z, k.idx); const s = P.S[k.idx], dx = k.x - s.x, dz = k.z - s.z; let lat = dx * s.rx + dz * s.rz; const al = dx * s.tx + dz * s.tz, mxl = LIM - 1.35;
    if (Math.abs(lat) > mxl) { const g = Math.sign(lat), ov = lat - g * mxl; k.x -= s.rx * ov; k.z -= s.rz * ov; lat = g * mxl; const d = wrapPi(k.yaw - s.yaw), into = -Math.sin(d) * g; if (into > 0) { if (into > .3 && k.v > 12) { k.v *= 1 - into * .35; if (k.me) { Sound.bump(); navigator.vibrate?.(25); } for (let i = 0; i < 4; i++) FX.emit(k.x + s.rx * g * .9, k.y + .7, k.z + s.rz * g * .9, (Math.random() - .5) * 6, 3, (Math.random() - .5) * 6, '#fff', .12, .35); } if (Math.cos(d) > -.2) k.yaw = wrapPi(k.yaw - d * Math.min(1, dt * 9)); } }
    k.lat = lat; const ns = k.idx * P.ds + al; let ds = ns - k.s; if (ds > P.L / 2) ds -= P.L; if (ds < -P.L / 2) ds += P.L; k.s = ns; k.prog += ds; const f = clamp(al / P.ds, -1, 1), n = P.S[(k.idx + (f > 0 ? 1 : P.N - 1)) % P.N]; k.y = lerp(s.y, n.y, Math.abs(f)); k.slope = s.slope * Math.cos(k.yaw - s.yaw);
    if (go && Math.cos(k.yaw - s.yaw) < -.25) { k.wrong += dt; if (k.me && k.wrong > .6 && msgT <= 0) msg('¡Al revés!', .8); if (k.wrong > 2.2) { k.yaw = s.yaw; k.v = 4; k.wrong = 0; } } else k.wrong = 0;
    if (k.spin > 0) k.spin = Math.max(0, k.spin - dt); if (k.inv > 0) k.inv -= dt;
    if (!k.fin && !G.demo) { const lp = Math.floor(k.prog / P.L); if (lp > (k.lp ?? 0) && lp < LAPS) { k.lp = lp; if (k.me) { Sound.lap(); msg(lp === LAPS - 1 ? '¡Última vuelta!' : 'Vuelta ' + (lp + 1)); if (lp === LAPS - 1) Sound.music(trk.T.music, true); } } if (k.prog >= LAPS * P.L) { k.fin = G.t; k.drift = 0; if (k.me) { if (!G.on || !Net.on) G.over = 3.4; const r = rank(k); msg(r === 1 ? '¡Has ganado!' : r === 2 ? '¡Segundo puesto!' : '¡Meta!', 4); Sound.music(null); Sound.win(); } } }
    // objetos de la pista
    if (go && !k.fin) {
      for (const q of trk.items.candy) if (q.off <= 0 && Math.abs(q.x - k.x) < 1.6 && Math.abs(q.z - k.z) < 1.6) { q.off = 9; k.sweets = Math.min(10, k.sweets + 1); if (k.me) Sound.candy(); }
      for (const q of trk.items.boxes) if (q.off <= 0 && Math.abs(q.x - k.x) < 1.9 && Math.abs(q.z - k.z) < 1.9) { q.off = 4; for (let i = 0; i < 8; i++) FX.emit(q.x, k.y + 1.3, q.z, (Math.random() - .5) * 10, 3 + Math.random() * 4, (Math.random() - .5) * 10, i % 2 ? '#ffc21a' : '#fff', .18, .6, -12); give(k); }
      for (const q of trk.items.pads) if (k.boost < .8 && Math.abs(q.x - k.x) < 2.6 && Math.abs(q.z - k.z) < 2.6) { k.boost = 1.05; if (k.me) Sound.boost(); }
      for (const q of G.puds) if (!(q.by === k && q.safe > 0) && Math.hypot(q.x - k.x, q.z - k.z) < 1.9 && k.inv <= 0) { gone(q); hit(k, '¡Natillas!'); if (loud(k)) Sound.splat(); }
    }
  }
  function online(dt) {
    const n = G.on.n, h = Net.host(); if (!h) return;
    Net.events(n, (key, [t, a, x, z, yaw, idx]) => { if (t === 'x') { for (const q of [...G.shots, ...G.puds]) if (q.key === a) q.t = 0; return; } const k = G.karts.find(k => k.id === a); if (!k || k.me) return; if (t === 's') shot(k, x, z, yaw, idx, key); else if (t === 'p') puddle(k, x, z, key); });
    if (Net.isHost) {
      const hu = G.karts.filter(k => k.me || (k.peer && Net.fresh(k.peer)));
      if (G.wait && (G.wt = (G.wt || 0) + dt) > .5 && (G.wt > 20 || hu.every(k => k.me || Net.peers.get(k.peer).st.ld === n))) Net.st.go = n;
      if (!G.over && Net.st.res?.n !== n) { const done = hu.filter(k => k.fin); if (done.length) G.late = (G.late || 0) + dt; if (done.length === hu.length || G.late > 45) G.over = 3.4; }
    } else if (h.res?.n === n) { podium(h.res.l.map(([id, t]) => ({ id, t }))); return; }
    if (G.wait && h.go === n) { G.wait = false; msg('', .1); }
    if (G.me.fin && !G.over && msgT <= 0 && G.karts.some(k => k.peer && Net.fresh(k.peer) && !k.fin)) msg('Faltan los demás…', 30);
  }
  function physics(dt) {
    if (G.on && Net.on) { online(dt); if (!G || screen === 'podium') return; } else if (G.on) { G.wait = false; if (G.me.fin && !G.over) G.over = 2; } if (G.wait) return;
    G.t += G.cd <= 0 ? dt : 0;
    if (G.cd > 0 && !G.demo) { G.cd -= dt; const n = Math.ceil(G.cd - .1); if (n !== G.last && n <= 3 && n >= 0) { G.last = n; if (n > 0) { msg(n, 1); Sound.beep(); } } if (G.cd <= 0) { msg('¡Ya!', .8); Sound.beep(true); Sound.music(trk.T.music); } }
    if (!G.demo) for (const k of G.karts) stepKart(k, dt);
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const a = G.karts[i], b = G.karts[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d < 2.1 && !G.demo) { const p = (2.1 - d) / 2 / d; if (!remote(a)) { a.x -= dx * p; a.z -= dz * p; } if (!remote(b)) { b.x += dx * p; b.z += dz * p; } if ((a.me || b.me) && !(G.bump > 0)) { Sound.bump(); G.bump = .4; } } } G.bump = (G.bump || 0) - dt;
    for (const q of G.shots) {
      q.t -= dt; const P = trk.P, tg = G.karts.filter(k => k !== q.by && !k.fin).map(k => [Math.hypot(k.x - q.x, k.z - q.z), k]).filter(([d, k]) => { const [a, b] = [Math.sin(q.yaw), Math.cos(q.yaw)]; return d < 32 && (k.x - q.x) * a + (k.z - q.z) * b > -1; }).sort((a, b) => a[0] - b[0])[0]; q.idx = P.local(q.x, q.z, q.idx); const s = P.S[(q.idx + 9) % P.N], tx = tg ? tg[1].x : s.x, tz = tg ? tg[1].z : s.z, d = wrapPi(Math.atan2(tx - q.x, tz - q.z) - q.yaw); q.yaw += clamp(d, -4.5 * dt, 4.5 * dt);
      const sp = G.lv.v * 1.75; q.x += Math.sin(q.yaw) * sp * dt; q.z += Math.cos(q.yaw) * sp * dt; q.m.position.set(q.x, P.S[q.idx].y + .7 + Math.abs(Math.sin(q.t * 12)) * .3, q.z); q.m.rotation.set(-q.t * 14, q.yaw + PI / 2, 0, 'YXZ'); if (Math.random() < .5) FX.emit(q.x, q.m.position.y, q.z, 0, 1, 0, '#e8a848', .11, .4);
      if (tg && tg[0] < 1.9) { if (remote(tg[1])) q.t = 0; else gone(q); if (tg[1].inv <= 0) hit(tg[1], '¡Croquetazo!'); if (q.by.me) msg('¡Croquetazo!', .9); }
    }
    G.puds.forEach(q => { q.t -= dt; q.safe -= dt; }); for (const key of ['shots', 'puds']) G[key] = G[key].filter(q => { if (q.t > 0) return true; trk.scene.remove(q.m); disposeTree(q.m); return false; });
    if (G.over > 0 && (G.over -= dt) <= 0) { const l = results(); if (G.on && Net.isHost && Net.on) Net.st.res = { n: G.on.n, l: l.map(r => [r.id, r.t]) }; podium(l); }
  }
  function visuals(dt) {
    for (const k of G.karts) {
      const m = k.m; if (m.tag && G.me) m.tag.visible = (k.x - G.me.x) * Math.sin(G.me.yaw) + (k.z - G.me.z) * Math.cos(G.me.yaw) > 3; const hop = (k.hop = Math.max(0, (k.hop || 0) - dt)), bounce = Math.sin(T * 34) * .012 * Math.min(1, .5 + k.v / 20) + (k.slow ? Math.sin(T * 47) * .05 : 0);
      m.root.position.set(k.x, k.y + bounce + Math.sin(hop / .22 * PI) * .45, k.z); m.root.rotation.set(0, k.yaw - k.sw + (k.spin > 0 ? (1 - k.spin) * TAU * 2 : 0), 0); k.pit = lerp(k.pit, -Math.atan(k.slope || 0) - (k.boost > 0 ? .07 : 0), .16); k.bank = lerp(k.bank, k.steer * .07 + k.sw * -.18, .14); m.tilt.rotation.set(k.pit, 0, k.bank);
      for (const w of m.v.wheels) { w.m.rotation.x += k.v * dt / w.r; if (w.front) w.p.rotation.y = -k.steer * .42 - k.sw * .5; }
      const p = m.p; p.body.rotation.z = lerp(p.body.rotation.z, k.steer * .13, .14); p.head.rotation.y = lerp(p.head.rotation.y, -k.steer * .32, .14); p.tail.rotation.set(-.1 - Math.min(.38, k.v * .011) + Math.sin(T * 9) * .035, 0, k.steer * .16 + Math.sin(T * 6) * .03); if (p.cape) p.cape.rotation.x = .1 + Math.min(1, k.v * .032) + Math.sin(T * 13) * .07;
      m.flames.visible = k.boost > 0; if (k.boost > 0) m.flames.scale.set(1, 1, .8 + Math.random() * .55); if (m.flames.visible) m.flames.children.forEach(f => f.position.z = -1.35 - f.scale.y / 2);
      const [sx, sz] = fw(k), ry = k.yaw - k.sw, bx = Math.sin(ry), bz = Math.cos(ry);
      if (k.drift && Math.random() < .8) { const c = k.dch > 1.7 ? '#ff7a1a' : k.dch > .75 ? '#38b6ff' : '#f1f1f1'; for (const s of [-1, 1]) FX.emit(k.x - bx * 1 + bz * s * .9, k.y + .2, k.z - bz * 1 - bx * s * .9, -sx * 4 + (Math.random() - .5) * 5, 2 + Math.random() * 3, -sz * 4 + (Math.random() - .5) * 5, c, k.dch > .75 ? .15 : .2, .35, -9); }
      if (k.slow && k.v > 6 && Math.random() < .6) FX.emit(k.x - sx * 1.2 + (Math.random() - .5), k.y + .25, k.z - sz * 1.2, (Math.random() - .5) * 2, 1.6, (Math.random() - .5) * 2, trk.T.edge, .32, .5, 0);
    }
  }
  const cp = new THREE.Vector3(), cl = new THREE.Vector3();
  function chase(dt) {
    const k = G.me, port = H > W, s = trk.P.S[(k.idx + Math.round((6 + k.v * .22) / trk.P.ds)) % trk.P.N]; if (!G.cs) G.cs = { yaw: k.yaw, y: k.y, f: 62, o: 0 }; const c = G.cs;
    if (k.fin) c.o += dt * .8; c.yaw = wrapPi(c.yaw + wrapPi(k.yaw - c.yaw) * (1 - Math.exp(-dt * 6.5))); c.y = lerp(c.y, k.y, 1 - Math.exp(-dt * 9)); const intro = clamp(G.cd - .9, 0, 2.6) / 2.6, a = c.yaw + PI * c.o * .5 + intro * intro * 2.6, d = (port ? 8.6 : 6.9) + (k.boost > 0 ? .7 : 0) - intro * 1.5, h = (port ? 4.5 : 3.55) - intro * 1;
    cp.set(k.x - Math.sin(a) * d, c.y + h, k.z - Math.cos(a) * d); cl.set(k.x + Math.sin(c.yaw) * 5 * (1 - intro) * (k.fin ? 0 : 1), lerp(c.y + 1.45, s.y + 1.2, .3), k.z + Math.cos(c.yaw) * 5 * (1 - intro) * (k.fin ? 0 : 1));
    c.f = lerp(c.f, (port ? 74 : 62) + (k.boost > 0 ? 11 : 0), 1 - Math.exp(-dt * 5)); cam.position.copy(cp); cam.lookAt(cl); setCam(c.f);
  }
  function setCam(f, ox = 0, oy = 0) { cam.fov = f; if (ox || oy) cam.setViewOffset(W, H, ox * W, oy * H, W, H); else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix(); }
  const fmt = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0'); let hudN = 0;
  function hud() {
    if (hudN++ % 4) return; const k = G.me; $('pos').textContent = rank(k) + 'º'; $('lap').textContent = 'Vuelta ' + clamp(Math.floor(k.prog / trk.P.L) + 1, 1, LAPS) + '/' + LAPS; $('time').textContent = fmt(k.fin || G.t); $('sweets').textContent = k.sweets; setItem(k.item); drawMap(); Sound.engine(clamp(k.v / 40, 0, 1), G.cd < 3 && !k.fin);
  }

  // ---------- podio ----------
  let pod = null; const PRIZE = ['Paquete de Lacasitos', 'Plato de croquetas', 'Natillas con galleta'];
  const results = () => [...G.karts].sort((a, b) => rank(a) - rank(b)).map(k => ({ id: k.id, t: k.fin || G.t + (LAPS * trk.P.L - k.prog) / (k.vmax * .93) }));
  function podium(res = results()) {
    const kits = Object.fromEntries(G.karts.map(k => [k.id, k.kit])), grp = !!G.on && Net.on; clearRace(); $('pagain').textContent = grp ? 'Volver a la sala' : 'Otra carrera'; $('pgar').textContent = grp ? 'Salir' : 'Garaje'; endPodium(); const s = stage('podium'), b = new Builder(), ps = [], X = [0, -2.15, 2.15], HH = [1.75, 1.15, .7], col = ['#ffc21a', '#e9eef6', '#e08a4c'];
    b.add(Cyl(60), 0, -.2, -.3, '#ffffff', { s: [6, .4, 4] }).add(Cyl(60), 0, -.45, -.3, '#ffc21a', { s: [6.3, .3, 4.3] }); for (let i = 0; i < 3; i++) b.add(Rnd(9), X[i], HH[i] / 2, 0, i ? '#ffffff' : '#ffffff', { s: [2.1, HH[i], 2] }).add(Rnd(9), X[i], HH[i], 0, col[i], { s: [2.2, .16, 2.1] }); s.add(b.build(MAT.gloss));
    res.forEach((r, i) => {
      const t = canvasTex(256, 256, (g, w) => { g.fillStyle = PILOTS[r.id].color; g.beginPath(); g.arc(w / 2, w / 2, 118, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = '170px Titan, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, w / 2, w / 2 + 12); }), n = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true })); n.scale.setScalar(Math.min(.95, HH[i] * .75)); n.position.set(X[i], HH[i] * .47, 1.02); s.add(n);
      const c = kits[r.id], p = buildPilot(r.id, c.fit, 'stand', c.paint); p.g.position.set(X[i], HH[i] + .08, 0); s.add(p.g); const z = prizeMesh(i); z.scale.setScalar([.95, .78, .85][i]); s.add(z); ps.push({ p, z, x: X[i], h: HH[i] + .08, k: PILOTS[r.id].scale, i });
    });
    pod = { s, ps, t: 0 }; scene = s; const w = res[0]; $('ptitle').textContent = '¡Gana ' + PILOTS[w.id].name + '!'; $('results').innerHTML = res.map((r, i) => `<div><b>${i + 1}º ${PILOTS[r.id].name}</b>${PRIZE[i]}</div>`).join(''); show('podium'); Sound.music(1);
  }
  function endPodium() { if (pod) { pod.s.remove(FX.m); disposeTree(pod.s); pod = null; FX.clear(); } }
  function podiumFrame(dt) {
    pod.t += dt; const t = pod.t; for (const q of pod.ps) { const a = t * (5.2 - q.i * .7) + q.i, j = Math.abs(Math.sin(a)) * [.34, .17, .12][q.i], up = 2.55 + Math.sin(a * 2) * .12; q.p.g.position.y = q.h + j; q.p.arms.forEach((m, n) => { const s = n ? 1 : -1; m.rotation.set(-.35, 0, s * (up + .12)); }); q.p.body.rotation.y = Math.sin(t * 1.4 + q.i) * .16; q.p.head.rotation.z = Math.sin(t * 2.6 + q.i) * .1; if (q.p.cape) q.p.cape.rotation.x = .25 + Math.sin(t * 5) * .1; q.z.position.set(q.x, q.h + j + 2.12 * q.k + [.5, .17, .2][q.i], .12); q.z.rotation.y = Math.sin(t * .9 + q.i) * .5; }
    if (Math.random() < .6) FX.emit((Math.random() - .5) * 11, 7.5, (Math.random() - .5) * 4, (Math.random() - .5), -1.2, 0, CANDY[Math.random() * 6 | 0], .13, 4, -.5, 1);
    pod.s.userData.bk.rotation.z = t * .06; const port = H > W; cam.position.set(Math.sin(t * .3) * 1.2, 3, port ? 15.5 : 12); cam.lookAt(0, 2.5, 0); setCam(port ? 38 * clamp(.62 / cam.aspect, 1, 1.5) : (H < 480 ? 36 : 33), port ? 0 : (H < 480 ? -.1 : 0), port ? .04 : (H < 480 ? .075 : .06));
  }

  // ---------- bucle ----------
  let prev = 0, acc = 0, slowN = 0, fpsT = 0, auto = false;
  function frame(dt) {
    T += dt; if (msgT > 0 && (msgT -= dt) <= 0) $('msg').textContent = '';
    const live = () => G && !G.demo && (screen === 'race' || (screen === 'pause' && G.on)); if (live()) { acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 5 && live()) { acc -= 1 / 60; if (auto && G.me) { const [s] = brain(G.me, 1 / 60); In.x = s; } physics(1 / 60); } if (n >= 5) acc = 0; if (G) { visuals(dt); chase(dt); hud(); trk.update(T, dt, G.me); } }
    else if (screen === 'title' && G) { visuals(dt); const port = H > W, a = trk.P.S[0].yaw + .5 + Math.sin(T * .22) * .32, k = G.karts[1], q = G.karts[0], d = port ? 17 : 9.5; cam.position.set(q.x + Math.sin(a) * d, q.y + 2.1, q.z + Math.cos(a) * d); cam.lookAt(q.x, q.y + 1.3, q.z); setCam(port ? 52 : 46, port ? 0 : -.17, port ? .02 : -.06); trk.update(T, dt, q); }
    else if (screen === 'garage') { gk.root.rotation.y = .65 + Math.sin(T * .55) * .75; gk.p.tail.rotation.z = Math.sin(T * 2) * .04; gk.p.head.rotation.y = -Math.sin(T * .55) * .3; gk.p.body.rotation.z = Math.sin(T * 2.2) * .02; gs.userData.bk.rotation.z = T * .04; const port = H > W; cam.position.set(0, 2.5, port ? 9.2 : 7.6); cam.lookAt(0, .95, 0); setCam(port ? 44 : 40, port ? 0 : .24, port ? .26 : 0); }
    else if (screen === 'podium' && pod) podiumFrame(dt);
    if (screen !== 'pause' || G?.on) FX.step(dt); if (!['tracks', 'load', 'join', 'lobby'].includes(screen)) rd.render(scene, cam);
  }
  function loop(t) {
    requestAnimationFrame(loop); const raw = (t - prev) / 1000; prev = t; if (document.hidden) return; frame(clamp(raw, 0, .08));
    if (raw < .3 && screen === 'race') { fpsT += raw; slowN++; if (fpsT > 2.5) { const f = slowN / fpsT; if (f < 44 && dpr > .8) { dpr = Math.max(.8, dpr * .82); resize(); } fpsT = slowN = 0; } } // baja resolución si el móvil va justo
  }

  // ---------- eventos ----------
  const click = (id, f) => $(id).addEventListener('click', e => { Sound.init(); Sound.tap(); f(e); });
  const tap = (id, sel, f) => $(id).addEventListener('click', e => { const b = e.target.closest(sel); if (b) { Sound.init(); Sound.tap(); f(b.dataset); } });
  const full = () => { const d = document.documentElement; if (matchMedia('(pointer:coarse)').matches && !document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); };
  const toGarage = () => { clearRace(); endPodium(); garage(); Sound.music(1); };
  click('play', () => { full(); Net.leave(); toGarage(); }); click('gback', () => { newRace(true); show('title'); }); click('gok', () => Net.on ? lobby() : tracksUI()); click('tback', () => Net.on ? lobby() : garage());
  const start = () => { const b = $('tok'); if (trk?.id === cfg.track) return newRace(false); b.textContent = 'Preparando…'; setTimeout(() => { newRace(false); b.textContent = '¡A correr!'; }, 60); };
  click('tok', () => Net.on ? hostStart() : start()); click('pagain', () => { endPodium(); Sound.music(1); Net.on ? lobby() : tracksUI(); }); click('pgar', () => { Net.leave(); toGarage(); });

  // ---------- jugar juntos ----------
  if (typeof cfg.help !== 'boolean') cfg.help = true; let lastRace = 0;
  const others = () => new Map([...Net.peers].map(([id, p]) => [p.st.id, id])), mine = () => ({ id: cfg.me, c: cfg.k[cfg.me] });
  const joinUI = (t = '') => { clearRace(); endPodium(); $('jmsg').textContent = t; show('join'); };
  function lobby() {
    if (!Net.on) return joinUI(); if (G) clearRace(); endPodium(); $('lcode').textContent = Net.code; $('lgo').hidden = !Net.isHost; $('lshare').hidden = Net.inClaude || native || !navigator.share; show('lobby'); drawLobby(true);
  }
  let drawn = ''; function drawLobby(force) {
    const o = others(), h = Net.host(), busy = h?.rc && h.res?.n !== h.rc.n && !Net.isHost, key = [cfg.me, cfg.help, busy, ...o.keys()].join(); if (key === drawn && !force) return; drawn = key;
    $('seats').innerHTML = IDS.map(i => { const me = i === cfg.me, t = o.has(i); return `<button data-id="${i}" class="${me ? 'mine' : t ? '' : 'free'}" style="--c:${PILOTS[i].color}" ${t && !me ? 'disabled' : ''}><img src="icons/${i}.jpg" alt=""><b>${PILOTS[i].name}</b>${me ? 'Tú' : t ? 'En la sala' : 'La máquina'}</button>`; }).join('');
    $('lhelp').textContent = 'Ayuda al volante: ' + (cfg.help ? 'sí' : 'no'); $('lmsg').textContent = Net.isHost ? (o.size ? (o.size === 2 ? '¡Ya estáis los tres!' : 'Ya sois dos. Falta uno, o corred así y la máquina lleva el otro kart.') : 'Decid este número a los demás para que entren.') : busy ? 'Hay una carrera en marcha. Entras en la siguiente.' : 'Quien ha creado la sala elige el circuito.';
  }
  function hostStart() {
    const p = { [cfg.me]: Net.me }, k = Object.fromEntries(IDS.map(i => [i, cfg.k[i]])); for (const [id, q] of Net.peers) if (!p[q.st.id]) { p[q.st.id] = id; k[q.st.id] = q.st.c; }
    const order = IDS.map(i => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]); Net.st.rc = { n: (Net.st.rc?.n || Math.floor(Math.random() * 1e5)) + 1, track: cfg.track, level: cfg.level, order, p, k }; joinRace(Net.st.rc);
  }
  function joinRace(rc) { lastRace = rc.n; endPodium(); $('tok').textContent = 'Preparando…'; Sound.pause(false); document.activeElement?.blur(); setTimeout(() => { if (!Net.on) return; newRace(false, rc); Net.st.ld = rc.n; $('tok').textContent = '¡A correr!'; }, 60); }
  Net.onTick(() => {
    Object.assign(Net.st, mine()); if (G?.on) { Net.st.id = G.me.id; Net.st.k = pack(G.me); if (Net.isHost) { Net.st.b = {}; for (const k of G.karts) if (!k.me && !remote(k)) Net.st.b[k.id] = pack(k); } }
    const h = Net.host(); if (h?.rc && h.rc.n !== lastRace && Object.values(h.rc.p).includes(Net.me) && h.rc.p[cfg.me] === Net.me && h.res?.n !== h.rc.n) joinRace(h.rc);
    if (!G?.on && ['lobby', 'garage', 'tracks'].includes(screen)) { // dos no pueden llevar el mismo piloto: cede quien llegó después
      const all = [...Net.peers].map(([id, p]) => ({ id, s: p.st })).concat({ id: Net.me, s: Net.st }).sort((a, b) => (b.s.h || 0) - (a.s.h || 0) || a.s.jt - b.s.jt || (a.id < b.id ? -1 : 1)), pos = all.findIndex(a => a.id === Net.me); if (pos > 2) { Net.leave(); return joinUI('La sala ya está llena: jugáis tres como máximo.'); }
      if (all.slice(0, pos).some(a => a.s.id === cfg.me)) { cfg.me = IDS.find(i => !all.some(a => a.id !== Net.me && a.s.id === i)) || cfg.me; save(); if (screen === 'garage') garage(); }
      if (screen === 'lobby') drawLobby(); }
  });
  Net.onClose(t => { if (G?.on && !G.me.fin) { G.wait = false; msg('Sigues contra la máquina', 2); $('quit').textContent = 'Salir al garaje'; } else if (!G?.on && screen !== 'podium') joinUI(t); });
  const enter = async (f, b) => { const t = b.textContent; b.disabled = true; b.textContent = 'Conectando…'; $('jmsg').textContent = ''; try { lastRace = 0; await f(); lobby(); Sound.music(1); } catch (e) { $('jmsg').textContent = e.message; } b.disabled = false; b.textContent = t; };
  click('together', () => { full(); joinUI(); }); click('jback', () => { Net.leave(); newRace(true); show('title'); }); click('mk', () => enter(() => Net.create(mine()), $('mk')));
  $('jf').addEventListener('submit', e => { e.preventDefault(); Sound.init(); const c = $('code').value.trim(); if (!/^\d{4}$/.test(c)) return void ($('jmsg').textContent = 'El número de la sala tiene cuatro cifras.'); $('code').blur(); enter(() => Net.join(c, mine()), $('jf').querySelector('button')); });
  click('lgar', garage); click('lgo', tracksUI); click('lhelp', () => { cfg.help = !cfg.help; save(); drawLobby(true); }); click('lout', () => { Net.leave(); joinUI(); }); tap('seats', '[data-id]', d => { if (!others().has(d.id)) { cfg.me = d.id; save(); drawLobby(true); } });
  click('lshare', () => navigator.share({ title: 'Gran Premio Croqueta', text: 'Entra en mi sala: ' + Net.code, url: location.href.split('#')[0] + '#sala-' + Net.code }).catch(() => { }));
  tap('who', '[data-id]', d => { cfg.me = d.id; garage(); }); tap('paints', '[data-p]', d => { cfg.k[cfg.me].paint = d.p; garage(); });
  const cyc = (o, k, d) => { const a = Object.keys(o), c = cfg.k[cfg.me]; c[k] = a[(a.indexOf(c[k]) + d + a.length) % a.length]; garage(); };
  tap('garage', '[data-v]', d => cyc(VEHS, 'veh', +d.v)); tap('garage', '[data-f]', d => cyc(FITS, 'fit', +d.f)); tap('cards', '[data-t]', d => { cfg.track = d.t; tracksUI(); }); tap('levels', '[data-l]', d => { cfg.level = d.l; tracksUI(); });
  const muteT = () => $('mute').textContent = cfg.muted ? 'Activar sonido' : 'Quitar sonido'; muteT();
  const pause = () => { if (screen === 'race' && (G?.on || !G?.me?.fin)) { show('pause'); Sound.engine(0, false); if (!G.on) Sound.pause(true); reset(); } }, resume = () => { Sound.pause(false); show('race'); prev = performance.now(); };
  click('pausebtn', pause); click('resume', resume); click('restart', () => { Sound.pause(false); newRace(false); }); click('quit', () => { Sound.pause(false); Net.leave(); toGarage(); }); click('mute', () => { cfg.muted = !cfg.muted; Sound.mute(cfg.muted); muteT(); save(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.pause(true); } else if (screen !== 'pause') Sound.pause(false); });
  // volante táctil
  const pad = $('pad'), pl = pad.children[0], pr = pad.children[1]; let pid = null; const key = () => { const k = In.keys; In.x = (k.r ? 1 : 0) - (k.l ? 1 : 0); }, mark = () => { pl.classList.toggle('on', In.x < -.1); pr.classList.toggle('on', In.x > .1); };
  const steer = e => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1; In.x = Math.sign(x) * clamp(.35 + Math.abs(x) * 1.05, 0, 1) * (Math.abs(x) < .05 ? 0 : 1); mark(); };
  pad.addEventListener('pointerdown', e => { pid = e.pointerId; try { pad.setPointerCapture(pid); } catch (x) { } steer(e); e.preventDefault(); }); pad.addEventListener('pointermove', e => e.pointerId === pid && steer(e)); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (e.pointerId === pid) { pid = null; In.x = 0; mark(); } });
  const db = $('drift'), setD = v => { In.drift = v; db.classList.toggle('on', v); }; db.addEventListener('pointerdown', e => { try { db.setPointerCapture(e.pointerId); } catch (x) { } setD(true); e.preventDefault(); }); for (const n of ['pointerup', 'pointercancel']) db.addEventListener(n, () => setD(false));
  $('item').addEventListener('pointerdown', e => { e.preventDefault(); if (screen === 'race' && G?.me && G.cd <= 0) use(G.me); });
  const reset = () => { In.keys = {}; In.x = 0; setD(false); mark(); };
  const KM = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  addEventListener('keydown', e => { if (screen !== 'race') { if (e.code === 'Escape' && screen === 'pause') resume(); return; } if (KM[e.code]) { In.keys[KM[e.code]] = 1; key(); mark(); } else if (e.code.startsWith('Shift') || e.code === 'ArrowDown') setD(true); else if ((e.code === 'Space' || e.code === 'ArrowUp') && !e.repeat) { if (G?.me && G.cd <= 0) use(G.me); } else if (e.code === 'Escape' || e.code === 'KeyP') pause(); else return; e.preventDefault(); });
  addEventListener('keyup', e => { if (KM[e.code]) { delete In.keys[KM[e.code]]; key(); mark(); } else if (e.code.startsWith('Shift') || e.code === 'ArrowDown') setD(false); });
  addEventListener('blur', reset); addEventListener('contextmenu', e => e.preventDefault()); for (const n of ['gesturestart', 'dblclick']) addEventListener(n, e => e.preventDefault(), { passive: false });

  // ---------- arranque ----------
  const web = self === top && !native && (location.protocol === 'https:' || location.hostname === 'localhost');
  if (web && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  if (web && !matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches && !navigator.standalone) {
    const b = $('install'); if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) { b.hidden = false; b.onclick = () => b.textContent = 'En Safari: botón Compartir y luego «Añadir a pantalla de inicio»'; }
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); b.hidden = false; b.onclick = () => { e.prompt(); b.hidden = true; }; });
  }
  // botón Atrás de Android: devuelve false si hay que salir de la app
  const back = () => { if (screen === 'race') pause(); else if (screen === 'pause') resume(); else if (screen === 'tracks') $('tback').click(); else if (screen === 'podium') $('pagain').click(); else if (screen === 'join') $('jback').click(); else if (screen === 'lobby') $('lout').click(); else if (screen === 'garage') $(Net.on ? 'gok' : 'gback').click(); else return false; return true; };
  window.GP = { back, get G() { return G; }, get trk() { return trk; }, cfg, In, rd, cam, frame, newRace, podium, garage, tracksUI, setTrack, show, use, hit, get scene() { return scene; }, set auto(v) { auto = v; }, physics, get screen() { return screen; } };
  Promise.all([document.fonts.load('40px Titan'), document.fonts.load('700 20px Fredoka')]).catch(() => { }).then(() => setTimeout(() => {
    try { newRace(true); show('title'); const inv = /^#sala-(\d{4})$/.exec(location.hash); if (inv) { joinUI('Pulsa Entrar para unirte a la sala.'); $('code').value = inv[1]; history.replaceState(null, '', location.pathname); } requestAnimationFrame(t => { prev = t; loop(t); }); } catch (e) { $('loadmsg').textContent = 'Este dispositivo no puede mostrar gráficos 3D. Prueba con otro navegador.'; console.error(e); }
  }, 30));
}
