// Circuitos: trazado, terreno y decorado.
const ROAD = 7.6, LIM = 11.6; // medio ancho de calzada y límite con la valla
const TRACKS = {
  puerto: {
    name: 'El Puerto de Santa María', sub: 'Playa, bodegas y el vapor en el Guadalete', arch: 'EL PUERTO', seed: 12,
    pts: [[-135, 92, 1], [-100, 95, 5], [-62, 94, 1], [0, 92, 0], [70, 93, 0], [128, 84, 1], [166, 50, 3], [160, 8, 6], [172, -34, 7], [150, -72, 6], [104, -78, 4], [74, -46, 2], [40, -26, 1], [8, -44, 1], [-14, -80, 1], [-55, -98, 2], [-100, -96, 5], [-146, -92, 2], [-186, -62, 1], [-176, -18, 1], [-152, 14, 1], [-182, 52, 1], [-172, 84, 1]],
    start: .163, sky: ['#1668c9', '#5cb4ee', '#d5f0fa'], fog: '#cfeaf4', sun: '#fff1d2', sunI: 2.5, hemi: ['#d9efff', '#d9b877', 1.55], sunDir: [60, 95, 55],
    ground: '#e3c27a', ground2: '#d3ad61', edge: '#e8cd8e', kerb: ['#ffffff', '#1f5fc0'], road: '#68676d', water: '#1c9cc4', music: 0,
    river: (x, z) => Math.abs(x + 100 + Math.sin(z * .02) * 6),
    natural(x, z) {
      let h = 1 + Math.sin(x * .021) * 1.2 + Math.cos(z * .025) * 1.1 + smooth(60, 160, x) * 4;
      if (z > 100) h = lerp(h, .4, smooth(90, 112, z));
      h = lerp(h, -9, smooth(128, 178, z)); return h;
    },
  },
  moraleja: {
    name: 'La Moraleja', sub: 'Pinos, chalets y un green por el medio', arch: 'LA MORALEJA', seed: 31,
    pts: [[130, 108, 2], [80, 118, 1], [10, 114, 1], [-60, 116, 2], [-124, 118, 4], [-172, 90, 6], [-168, 46, 7], [-124, 26, 6], [-84, 4, 4], [-86, -38, 3], [-126, -68, 5], [-140, -112, 7], [-96, -146, 8], [-36, -138, 6], [4, -104, 3], [48, -88, 2], [92, -108, 4], [142, -112, 7], [180, -78, 8], [170, -34, 6], [120, -14, 3], [96, 22, 2], [134, 50, 3], [160, 78, 3]],
    start: .07, sky: ['#2f6fb8', '#8fc4e4', '#ffe3b8'], fog: '#e6e2cf', sun: '#ffdca4', sunI: 2.7, hemi: ['#dbeaff', '#7d9450', 1.35], sunDir: [-75, 70, 45],
    ground: '#6fa13d', ground2: '#5b8c33', edge: '#7fb046', kerb: ['#ffffff', '#d5352c'], road: '#5b5c66', water: '#3a9fc0', music: 1,
    river: () => 999,
    natural(x, z) {
      let h = 3 + Math.sin(x * .023 + 1) * 2 + Math.cos(z * .027) * 2; const d = Math.hypot((x - 18) / 34, (z - 26) / 22);
      return d < 1.7 ? lerp(-3.4, h, smooth(.75, 1.7, d)) : h;
    },
  },
};

function makePath(T) {
  if (T.path) return T.path;
  const curve = new THREE.CatmullRomCurve3(T.pts.map(p => new THREE.Vector3(p[0], p[2], p[1])), true, 'centripetal');
  curve.arcLengthDivisions = 1200; const L = curve.getLength(), N = Math.round(L / 1.25), raw = curve.getSpacedPoints(N), s0 = Math.round(T.start * N);
  const P = []; for (let i = 0; i < N; i++) P.push(raw[(i + s0) % N]);
  const S = P.map((p, i) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); return { x: p.x, y: p.y, z: p.z, tx: dx / l, tz: dz / l, rx: -dz / l, rz: dx / l, yaw: Math.atan2(dx, dz), slope: (b.y - a.y) / l }; });
  S.forEach((s, i) => s.k = wrapPi(S[(i + 6) % N].yaw - S[(i + N - 6) % N].yaw) / (12 * L / N));
  const near = (x, z) => { let d = 1e9, j = 0; for (let i = 0; i < N; i++) { const q = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (q < d) { d = q; j = i; } } return [Math.sqrt(d), j]; };
  // índice local más cercano a partir de uno conocido
  const local = (x, z, i, w = 14) => { let d = 1e9, j = i; for (let k = -w; k <= w; k++) { const n = (i + k + N) % N, q = (S[n].x - x) ** 2 + (S[n].z - z) ** 2; if (q < d) { d = q; j = n; } } return j; };
  const height = (x, z) => {
    const [d, j] = near(x, z); let h = lerp(S[j].y - .55, T.natural(x, z), smooth(20, 40, d));
    const r = T.river(x, z); if (r < 24) h = Math.min(h, lerp(-6, h, smooth(13, 24, r))); return h;
  };
  return T.path = { S, N, L, ds: L / N, near, local, height };
}

const at = (P, s) => P.S[((Math.round(s / P.ds) % P.N) + P.N) % P.N];

function ribbon(P, offs, heights, v, uvs) {
  const p = [], n = [], u = [], ix = [], w = offs.length;
  for (let i = 0; i <= P.N; i++) { const s = P.S[i % P.N]; for (let k = 0; k < w; k++) { p.push(s.x + s.rx * offs[k], s.y + heights[k], s.z + s.rz * offs[k]); u.push(uvs[k], i * P.ds / v); } }
  for (let i = 0; i < P.N; i++) for (let k = 0; k < w - 1; k++) { const a = i * w + k; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// ---------- piezas del decorado ----------
const DECO = {
  pino(b, x, y, z, R, k = 1) { // pino piñonero
    const h = (7 + R() * 3) * k, l = (R() - .5) * 1.6;
    b.at(x, y, z, R() * TAU).tube([[0, -1, 0], [l * .4, h * .5, 0], [l, h, 0]], .42 * k, '#8d5e41', { rad: 7, seg: 5, to: '#a8714c' });
    for (const [dx, dy, dz, s] of [[0, .5, 0, 3.4], [2.2, 0, .6, 2.3], [-2, .1, -.8, 2.4], [.4, .2, 2.1, 2.2], [-.3, 0, -2.2, 2.1]]) b.add(Ico(1), l + dx * k, h + dy * k, dz * k, '#3b6b2c', { s: [s * k, s * .55 * k, s * k], r: [0, R() * 3, 0], to: '#7ba545' });
  },
  palmera(b, x, y, z, R) {
    const h = 7 + R() * 3.5, l = R() * 1.6; b.at(x, y, z, R() * TAU).tube([[0, -1, 0], [l * .3, h * .5, 0], [l, h, 0]], .3, '#9a7650', { rad: 7, seg: 6, to: '#b8946a' });
    const leaf = geo('leaf', () => { const g = new THREE.PlaneGeometry(1, 1, 2, 7), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const t = a.getY(i) + .5, w = a.getX(i) * Math.sin(PI * Math.min(1, t * .9 + .12)) * 1.15; a.setXYZ(i, w, .9 * t - 1.5 * t * t - Math.abs(w) * .45, t * 3.6); } g.computeVertexNormals(); const g2 = g.clone(); g2.index.array.reverse(); return mergeTwo(g, g2); });
    for (let i = 0; i < 11; i++) b.add(leaf, l, h, 0, '#2f7a35', { r: [(i % 2) * -.35, i / 11 * TAU, 0], s: .95 + R() * .25, to: '#8cbf4a' });
    b.add(Sph(8), l, h - .15, 0, '#c98a2c', { s: .42 });
  },
  cipres(b, x, y, z, R) { const h = 5 + R() * 3; b.at(x, y, z).add(Cone(9), 0, h * .5 + .2, 0, '#264f2b', { s: [.85, h, .85], to: '#4c8038' }); },
  arbol(b, x, y, z, R) { const o = R(), c = o < .25 ? ['#c9852a', '#eebd45'] : ['#477a30', '#86b34a'], h = 3 + R() * 1.5; b.at(x, y, z, R() * 6).add(Cyl(7, .7), 0, h * .5 - .5, 0, '#7a5336', { s: [.28, h + 1, .28] }); for (const [a, e, d, s] of [[0, 1.2, 0, 2], [1.1, .4, .5, 1.4], [-1, .5, -.4, 1.5], [.2, .3, -1.1, 1.3]]) b.add(Ico(1), a, h + e, d, c[0], { s, r: [R(), R() * 3, 0], to: c[1] }); },
  farola(b, x, y, z, ry) { b.at(x, y, z, ry).add(Cyl(8, .7), 0, 2.6, 0, '#3f4a55', { s: [.11, 6, .11] }).add(Cyl(10), 0, 5.6, 0, '#3f4a55', { s: [.24, .14, .24] }).add(Sph(12), 0, 5.98, 0, '#fff3cf', { s: .42 }); },
  ventana(b, x, y, z, ry, w, h, c) { const dx = Math.cos(ry), dz = -Math.sin(ry); b.add(Box(), x, y, z, '#4d6f86', { s: [w, h, .12], r: [0, ry, 0], to: '#9cc4d8' }); for (const s of [-1, 1]) b.add(Box(), x + dx * s * (w * .5 + .22), y, z + dz * s * (w * .5 + .22), c, { s: [.4, h + .1, .16], r: [0, ry, 0] }); b.add(Box(), x, y - h * .5 - .08, z, '#ffffff', { s: [w + .3, .14, .34], r: [0, ry, 0] }); },
  casaBlanca(b, x, y, z, ry, R) {
    const w = 8 + R() * 4, d = 8, h = R() < .4 ? 9.5 : 6.4, zc = ['#e6b23c', '#2456ad', '#c4632f', '#8fb0c9'][R() * 4 | 0], sc = ['#2f6b45', '#1f5fc0', '#7b4425'][R() * 3 | 0];
    b.at(x, y, z, ry).add(Box(), 0, h * .5 - .8, 0, '#f3ece0', { s: [w, h + 1.6, d], to: '#ffffff' }).add(Box(), 0, .3, 0, zc, { s: [w + .12, 1.8, d + .12] }).add(Box(), 0, h, 0, zc, { s: [w + .35, .3, d + .35] }).add(Box(), 0, h + .5, 0, '#ffffff', { s: [w, .8, d] });
    b.add(Box(), 0, 1.35, d / 2 + .03, sc, { s: [1.5, 2.7, .18] }).add(Box(), 0, 2.85, d / 2 + .03, '#fff', { s: [1.9, .28, .24] });
    for (let f = 0; f < (h > 7 ? 2 : 1); f++) for (const s of [-1, 0, 1]) { const yy = 4.6 + f * 3.1; DECO.ventana(b, s * w * .3, yy, d / 2 + .03, 0, .95, 1.6, sc); if (s) { b.add(Box(), s * w * .3, yy - .95, d / 2 + .4, '#fff', { s: [1.9, .14, .9] }); b.add(Box(), s * w * .3, yy - .55, d / 2 + .82, '#2b3038', { s: [1.9, .06, .05] }); for (let i = 0; i < 6; i++) b.add(Box(), s * w * .3 - .9 + i * .36, yy - .75, d / 2 + .82, '#2b3038', { s: [.04, .45, .04] }); b.add(Ico(0), s * w * .3 + .5, yy - .7, d / 2 + .9, R() < .5 ? '#e4312b' : '#ec5fa0', { s: .24 }); } }
    for (const s of [-1, 1]) DECO.ventana(b, s * w * .32, 1.9, d / 2 + .06, 0, 1, 1.4, sc);
  },
  bodega(b, x, y, z, ry, name) {
    b.at(x, y, z, ry).add(Box(), 0, 3, 0, '#f6efe2', { s: [26, 8, 12], to: '#fff' }).add(Box(), 0, .2, 0, '#e6b23c', { s: [26.2, 1.6, 12.2] }).add(Gable(), 0, 7, 0, '#b4552d', { s: [27, 3.6, 13.4], to: '#dc8450' });
    for (let i = -2; i <= 2; i++) { b.add(Box(), i * 5, 1.8, 6.05, i ? '#6b3a1f' : '#2f6b45', { s: [2.6, 3.6, .2] }); b.add(Cyl(18), i * 5, 3.6, 6.05, i ? '#6b3a1f' : '#2f6b45', { s: [1.3, .2, 1.3], r: [PI / 2, 0, 0] }); b.add(Tor(.1, PI), i * 5, 3.6, 6.12, '#e6b23c', { s: [1.42, 1.42, 1] }); }
    DECO.barriles(b, 0, 0, 9.5);
  },
  barriles(b, x, y, z) { for (const [dx, dy] of [[-1.3, .7], [0, .7], [1.3, .7], [-.65, 1.85], [.65, 1.85], [0, 3]]) { b.add(geo('barrel', () => new THREE.LatheGeometry([[0, -.8], [.48, -.8], [.62, -.3], [.65, 0], [.62, .3], [.48, .8], [0, .8]].map(p => new THREE.Vector2(...p)), 16)), x + dx, y + dy, z, '#3a2a22', { r: [PI / 2, 0, 0], paint: (a, h) => Math.abs(h) > .79 ? '#8a5a34' : undefined }); for (const s of [-.5, .5]) b.add(Tor(.06), x + dx, y + dy, z + s, '#a9b0b8', { s: [.6, .6, .8] }); } },
  castillo(b, x, y, z, ry) {
    const c = '#d6ac68', t = '#f0d198'; b.at(x, y, z, ry).add(Box(), 0, 4, 0, c, { s: [22, 12, 16], to: t });
    const merlon = (cx, cz, w, d, h) => { for (let i = 0; i <= w / 1.8; i++) for (const s of [-1, 1]) b.add(Box(), cx - w / 2 + i * 1.8, h, cz + s * d / 2, t, { s: [.95, 1.3, .7] }); for (let i = 0; i <= d / 1.8; i++) for (const s of [-1, 1]) b.add(Box(), cx + s * w / 2, h, cz - d / 2 + i * 1.8, t, { s: [.7, 1.3, .95] }); };
    merlon(0, 0, 21.6, 15.4, 10.5);
    for (const [tx, tz, h, n] of [[-11, 8, 15, 6], [11, 8, 13, 4], [-11, -8, 13, 4], [11, -8, 16, 6], [0, -4, 19, 6]]) { b.add(Cyl(n), tx, h / 2 - 1, tz, c, { s: [3.1, h + 2, 3.1], r: [0, PI / n, 0], to: t }); b.add(Cyl(n), tx, h + .1, tz, '#c99b55', { s: [3.5, .6, 3.5], r: [0, PI / n, 0] }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.add(Box(), tx + Math.sin(a) * 2.9, h + 1, tz + Math.cos(a) * 2.9, t, { s: [.95, 1.3, .8], r: [0, a, 0] }); } b.add(Cone(6), tx, h + 1.5, tz, '#c99b55', { s: [1.6, 2, 1.6] }); }
    b.add(Box(), 0, 2, 8.05, '#5b3720', { s: [3, 4.4, .3] }); b.add(Cyl(18), 0, 4.2, 8.05, '#5b3720', { s: [1.5, .3, 1.5], r: [PI / 2, 0, 0] }); for (const s of [-1, 1]) b.add(Box(), s * 5.5, 5.4, 8.06, '#6b4a2b', { s: [.5, 2.2, .2] });
  },
  plaza(b, x, y, z) { // plaza de toros
    b.at(x, y, z).add(Cyl(40), 0, 4.2, 0, '#c98350', { s: [19, 11, 19], to: '#e0a56c' }).add(Cyl(40), 0, 9.9, 0, '#fff4de', { s: [19.5, .7, 19.5] }).add(Cyl(40), 0, 5, 0, '#fff4de', { s: [19.35, .5, 19.35] }).add(Cyl(40, .82), 0, 11.2, 0, '#b4552d', { s: [19.6, 2, 19.6], to: '#dc8450' }).add(Cyl(40), 0, 12.25, 0, '#e8c680', { s: [15.6, .1, 15.6] });
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, s = Math.sin(a), c = Math.cos(a); for (const [yy, h] of [[1.6, 3], [6.8, 2]]) { b.add(Box(), s * 19, yy, c * 19, '#5d3320', { s: [1.7, h, .4], r: [0, a, 0] }); b.add(Cyl(14), s * 19, yy + h / 2, c * 19, '#5d3320', { s: [.85, .4, .85], r: [PI / 2, 0, -a].map((v, k) => k === 2 ? 0 : v).concat().slice(0, 3) }); } if (i % 3 === 0) { b.add(Cyl(5), s * 18.8, 12.6, c * 18.8, '#eee', { s: [.06, 4, .06] }); b.add(Box(), s * 18.8 + .75, 14, c * 18.8, i % 2 ? '#e4312b' : '#ffc21a', { s: [1.4, .9, .05] }); } }
  },
  chiringuito(b, x, y, z, ry) { b.at(x, y, z, ry).add(Box(), 0, 1.2, 0, '#ffffff', { s: [7, 3, 4.5] }).add(Box(), 0, 1.2, 2.35, '#2f8be6', { s: [7.2, .9, .3] }).add(Cone(4), 0, 4.2, 0, '#b98e4c', { s: [6.6, 2.4, 5], r: [0, PI / 4, 0], to: '#e3c07c' }); for (const s of [-1, 1]) b.add(Cyl(6), s * 4.2, 1.5, 3, '#8a5f38', { s: [.13, 4, .13] }); },
  sombrilla(b, x, y, z, R) { const c = CANDY[R() * 6 | 0]; b.at(x, y, z, R() * 6).add(Cyl(6), 0, 1.1, 0, '#fff', { s: [.06, 2.6, .06] }); b.add(geo('umb', () => new THREE.ConeGeometry(1, 1, 12, 1)), 0, 2.45, 0, c, { s: [1.7, .75, 1.7], paint: (a, h, d) => (Math.round((Math.atan2(a, d) / TAU + 1) * 12) % 2 && h < .4) ? '#ffffff' : c }); b.add(Box(), 1.3, .28, .2, '#ffffff', { s: [.8, .12, 2] }); b.add(Box(), 1.3, .55, -.95, c, { s: [.8, .12, .8], r: [.8, 0, 0] }); b.add(Box(), -1.2, .1, .5, CANDY[R() * 6 | 0], { s: [1, .05, 2] }); },
  barca(b, x, y, z, ry, c, vela) { b.at(x, y, z, ry).add(geo('boat', () => { const g = new THREE.SphereGeometry(1, 16, 8, 0, TAU, PI / 2, PI / 2); return g; }), 0, .9, 0, c, { s: [1.3, 1.3, 3.4], paint: (a, h) => h > -.18 ? '#ffffff' : c }); b.add(Cyl(18), 0, .82, 0, '#b9793f', { s: [1.2, .1, 3.2] }); if (vela) { b.add(Cyl(6), 0, 4.4, .3, '#fff', { s: [.08, 7.4, .08] }); b.add(geo('sail', () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, -1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, -1], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([1, .3, 0, 1, .3, 0, 1, .3, 0, -1, .3, 0, -1, .3, 0, -1, .3, 0], 3)); return g; }), 0, 1.8, .2, '#ffffff', { s: [1, 6, 2.9] }); b.add(GEO.sail, 0, 1.8, .45, c, { s: [1, 5, -2.2] }); } else b.add(Rnd(4), 0, 1.4, -.8, '#ffffff', { s: [1.2, 1.2, 1.3] }).add(Box(), 0, 2.05, -.8, c, { s: [1.5, .14, 1.6] }); },
  vapor(b) { b.at().add(geo('boat', () => new THREE.SphereGeometry(1, 16, 8, 0, TAU, PI / 2, PI / 2)), 0, 1.4, 0, '#fff', { s: [3, 2.2, 10], paint: (a, h) => h > -.2 ? '#fff' : h > -.45 ? '#1f5fc0' : '#a5332a' }); b.add(Cyl(22), 0, 1.35, 0, '#b9793f', { s: [2.9, .15, 9.6] }); b.add(Rnd(6), 0, 2.6, -.5, '#fff', { s: [4, 2.4, 11] }); for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) b.add(Box(), s * 2, 2.8, -.5 + i * 1.1, '#3d6e92', { s: [.1, .9, .75] }); b.add(Rnd(6), 0, 3.95, -.5, '#1f5fc0', { s: [4.4, .25, 11.6] }); b.add(Rnd(5), 0, 4.8, 2.4, '#fff', { s: [2.8, 1.7, 2.6] }); b.add(Box(), 0, 5, 3.72, '#3d6e92', { s: [2.3, .7, .1] }); b.add(Cyl(18), 0, 5.5, -1.6, '#ffc21a', { s: [.75, 3.2, .75], paint: (a, h) => h > .25 ? '#22242c' : '#ffc21a' }); b.add(Cyl(6), 0, 5.6, 6.5, '#fff', { s: [.07, 6, .07] }); b.add(Box(), .6, 8, 6.5, '#e4312b', { s: [1.2, .8, .06], paint: (a, h) => Math.abs(h) < .3 ? '#ffc21a' : '#e4312b' }); },
  chalet(b, x, y, z, ry, R) {
    const c = ['#e39a72', '#c9785a', '#efd6ab', '#e8b48e'][R() * 4 | 0], c2 = '#' + C(c).lerp(C('#ffffff'), .22).getHexString(), rf = R() < .5 ? ['#a54f2f', '#cf7a4c'] : ['#5e4a45', '#8a6f64'];
    b.at(x, y, z, ry).add(Box(), 0, 2.6, 0, c, { s: [12, 7.4, 8], to: c2 }).add(Hip(), 0, 6.2, 0, rf[0], { s: [14, 3.4, 9.8], to: rf[1] }).add(Box(), 4.6, 2.2, 3.6, c, { s: [5, 6.4, 5], to: c2 }).add(Gable(), 4.6, 5.3, 3.8, rf[0], { s: [6.2, 2.2, 6], r: [0, PI / 2, 0], to: rf[1] });
    b.add(Box(), -1.6, 1.3, 4.05, '#5c3a24', { s: [1.5, 2.8, .2] }).add(Box(), -1.6, 3, 4.8, '#fff', { s: [3, .2, 1.8] }); for (const s of [-2.9, -.3]) b.add(Cyl(8), s, 1.4, 5.5, '#fff', { s: [.13, 3, .13] });
    for (const wx of [-4.4, -1.6]) DECO.ventana(b, wx, 4.7, 4.05, 0, 1.2, 1.4, '#ffffff'); DECO.ventana(b, -4.4, 1.7, 4.05, 0, 1.6, 1.5, '#ffffff'); DECO.ventana(b, 4.6, 3.9, 6.12, 0, 1.3, 1.4, '#ffffff'); b.add(Box(), 4.6, 1.1, 6.12, '#f4efe6', { s: [3.4, 2.4, .15] });
    b.add(Box(), -3, 8.8, -1, c, { s: [1, 3, 1] }).add(Box(), -3, 10.3, -1, '#fff', { s: [1.3, .22, 1.3] }); b.add(Box(), 1, 7.6, 2.6, c2, { s: [1.7, 1.6, 2] }).add(Gable(), 1, 8.3, 2.7, rf[0], { s: [2.5, .9, 2.3], r: [0, PI / 2, 0], to: rf[1] }).add(Box(), 1, 7.7, 3.62, '#7fb2cb', { s: [.9, .9, .1] });
  },
  moderna(b, x, y, z, ry) { b.at(x, y, z, ry).add(Box(), 0, 1.4, 0, '#f7f5f0', { s: [13, 4.6, 8] }).add(Box(), 2, 5, .9, '#ffffff', { s: [10, 3, 8] }).add(Box(), 2, 6.6, .9, '#4c5058', { s: [10.8, .25, 8.8] }).add(Box(), -4, 3.85, 0, '#4c5058', { s: [6, .22, 9] }).add(Box(), 1.6, 1.6, 4.05, '#4a7f9c', { s: [7, 2.8, .1], to: '#a9d6e6' }).add(Box(), 2, 5, 4.95, '#4a7f9c', { s: [7.4, 1.9, .1], to: '#a9d6e6' }).add(Box(), -4.6, 1.6, 4.05, '#9b6a3f', { s: [3, 3.4, .14] }); },
  padel(b, x, y, z, ry) { b.at(x, y, z, ry).add(Box(), 0, .1, 0, '#2368b8', { s: [10, .5, 20] }); for (const [a, c, w, d] of [[0, 0, .08, 19], [-4.9, 0, .1, 19.8], [4.9, 0, .1, 19.8], [0, 6, 9.8, .1], [0, -6, 9.8, .1]]) b.add(Box(), a, .37, c, '#fff', { s: [w, .02, d] }); b.add(Box(), 0, .85, 0, '#22303c', { s: [10, .9, .06] }).add(Box(), 0, 1.3, 0, '#fff', { s: [10, .08, .08] }); for (const s of [-1, 1]) { b.add(Box(), 0, 3.3, s * 10, '#27435c', { s: [10, .1, .1] }); for (let i = -2; i <= 2; i++) b.add(Box(), i * 2.5, 1.8, s * 10, '#27435c', { s: [.1, 3.2, .1] }); for (let i = -4; i <= 4; i++) b.add(Box(), s * 5, 1.8, i * 2.5, '#27435c', { s: [.1, 3.2, .1] }); b.add(Box(), s * 5, 3.3, 0, '#27435c', { s: [.1, .1, 20] }); } },
  hoyo(b, x, y, z, c) { b.at(x, y, z).add(Cyl(28), 0, .12, 0, '#8fd052', { s: [7.5, .3, 5.5] }).add(Cyl(6), 1, 2.4, 0, '#fff', { s: [.07, 4.6, .07] }).add(Box(), 1.75, 4.2, 0, c, { s: [1.5, .95, .06] }).add(Cyl(20), -8.5, .1, 2, '#f1dfae', { s: [3, .35, 2] }).add(Cyl(20), 6.5, .1, -5.5, '#f1dfae', { s: [2.4, .35, 1.7] }); },
  torre(b, x, y, z, k) { const g = ['#6b8398', '#a9bccb']; b.at(x, y, z, k * .3); const H = [104, 98, 108, 95][k]; if (k === 0) { b.add(Box(), 0, H / 2, 0, '#58708a', { s: [15, H, 13], to: g[1] }); for (let i = 0; i < 3; i++) b.add(Box(), 0, H * (i + .5) / 3, 0, '#c4d0d9', { s: [11, H * .27, 13.6] }); for (const s of [-1, 1]) b.add(Box(), s * 8.5, H / 2, 0, '#8d9baa', { s: [3, H + 5, 7] }); } else if (k === 1) b.add(geo('torreT', () => { const t = new THREE.CylinderGeometry(1, 1, 1, 3, 20), a = t.attributes.position; for (let i = 0; i < a.count; i++) { const h = a.getY(i), r = h * 1.1, q = 1 - Math.abs(h) * .1, X = a.getX(i), Z = a.getZ(i); a.setXYZ(i, (X * Math.cos(r) - Z * Math.sin(r)) * q, h, (X * Math.sin(r) + Z * Math.cos(r)) * q); } t.computeVertexNormals(); return t; }), 0, H / 2, 0, '#617d95', { s: [11, H, 11], to: '#bfd0dc' }); else if (k === 2) b.add(Cyl(4, .55), 0, H / 2, 0, '#54718c', { s: [11.5, H, 11.5], to: '#c6dae6' }); else b.add(Box(), 0, H / 2, 0, '#6f7f8f', { s: [14, H, 14], to: '#c9cfd2' }).add(Box(), 0, H, 0, '#8c9aa6', { s: [10, 8, 10] }); },
};
function mergeTwo(a, b) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const x = a.attributes[k].array, y = b.attributes[k].array, r = new Float32Array(x.length + y.length); r.set(x); r.set(y, x.length); if (k === 'normal') for (let i = 0; i < x.length; i++) r[x.length + i] = -y[i]; g.setAttribute(k, new THREE.BufferAttribute(r, 3)); } const n = a.attributes.position.count; g.setIndex([...a.index.array, ...Array.from(b.index.array, v => v + n)]); return g; }

function buildTrack(id) {
  const T = TRACKS[id], P = makePath(T), root = new THREE.Group(), R = rng(T.seed), anim = [], port = id === 'puerto';
  // cielo
  const sky = new THREE.Mesh(new THREE.SphereGeometry(760, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: C(T.sky[0]) }, b: { value: C(T.sky[1]) }, c: { value: C(T.sky[2]) }, s: { value: new THREE.Vector3(...T.sunDir).normalize() } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b,c,s;void main(){float h=max(p.y,0.);vec3 k=mix(c,b,smoothstep(0.,.22,h));k=mix(k,a,smoothstep(.15,.8,h));float d=max(dot(normalize(p),s),0.);k+=vec3(1.,.85,.55)*(pow(d,9.)*.18+pow(d,350.)*1.2);gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' }));
  root.add(sky);
  const cl = new Builder(); for (let i = 0; i < 17; i++) { const a = i / 17 * TAU + R() * .3, d = 420 + R() * 170, y = 105 + R() * 120, k = 12 + R() * 14; cl.at(Math.sin(a) * d, y, Math.cos(a) * d, a); for (let j = 0; j < 6; j++) cl.add(Ico(2), (j - 2.5) * k * .75, Math.sin(j * 1.3) * k * .22, (R() - .5) * k * .5, '#dfe9f2', { s: [k * (.7 + R() * .4), k * (.42 + R() * .25), k * .6], to: '#ffffff' }); }
  const clouds = cl.build(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), false); root.add(clouds); anim.push(t => clouds.rotation.y = t * .004);

  // terreno
  const SZ = 1040, SEG = 136, g = new THREE.PlaneGeometry(SZ, SZ, SEG, SEG); g.rotateX(-PI / 2);
  const a = g.attributes.position, col = new Float32Array(a.count * 3), c1 = C(T.ground), c2 = C(T.ground2), c = new THREE.Color(), wet = C(port ? '#c4a05a' : '#c9b57c'), lawn = C('#8fae4e'), town = C('#d9c49a');
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), z = a.getZ(i), h = P.height(x, z); a.setY(i, h);
    const n = Math.sin(x * .13 + Math.sin(z * .09) * 2) * Math.cos(z * .11) * .5 + .5; c.copy(c1).lerp(c2, n * .8 + R() * .2);
    if (port && z < 72) c.lerp(z < -10 && x < -120 ? lawn : x > -60 ? town : lawn, .75 * smooth(72, 40, z)); if (h < .1) c.lerp(wet, smooth(.1, -1.2, h));
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); const ter = new THREE.Mesh(g, MAT.matte); ter.receiveShadow = true; root.add(ter);

  // agua
  const wt = canvasTex(256, 256, (q, w) => { q.fillStyle = '#fff'; q.fillRect(0, 0, w, w); q.fillStyle = 'rgba(0,60,110,.16)'; q.fillRect(0, 0, w, w); const r = rng(2); q.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * w, l = 12 + r() * 34; q.strokeStyle = i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(0,50,100,.16)'; q.lineWidth = 2 + r() * 2.5; for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { q.beginPath(); q.moveTo(x + ox, y + oy); q.quadraticCurveTo(x + ox + l / 2, y + oy - 6, x + ox + l, y + oy); q.stroke(); } } });
  wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(75, 75); const wat = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), new THREE.MeshPhongMaterial({ color: T.water, map: wt, shininess: 90, specular: 0x446677 })); wat.rotation.x = -PI / 2; wat.position.y = -1.5; root.add(wat); anim.push(t => { wt.offset.set(t * .012, Math.sin(t * .4) * .03 + t * .006); });

  // calzada
  const rt = canvasTex(1024, 1024, (q, w) => {
    q.fillStyle = T.road; q.fillRect(0, 0, w, w); const r = rng(8); for (let i = 0; i < 9000; i++) { q.fillStyle = r() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; q.fillRect(r() * w, r() * w, 3, 3); }
    const k = 58; for (let i = 0; i < 8; i++) { q.fillStyle = T.kerb[i % 2]; q.fillRect(0, i * 128, k, 128); q.fillRect(w - k, i * 128, k, 128); } q.fillStyle = 'rgba(0,0,0,.18)'; q.fillRect(k, 0, 7, w); q.fillRect(w - k - 7, 0, 7, w);
    q.fillStyle = 'rgba(255,255,255,.88)'; q.fillRect(k + 24, 0, 12, w); q.fillRect(w - k - 36, 0, 12, w); for (let i = 0; i < 2; i++) q.fillRect(w / 2 - 9, i * 512 + 90, 18, 260);
  }); rt.wrapT = THREE.RepeatWrapping; rt.anisotropy = 8;
  const road = new THREE.Mesh(ribbon(P, [-ROAD, 0, ROAD], [.03, .06, .03], P.L / Math.round(P.L / 16), [0, .5, 1]), new THREE.MeshLambertMaterial({ map: rt })); road.receiveShadow = true; root.add(road);
  const eg = new THREE.MeshLambertMaterial({ color: T.edge, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const o = [ROAD, LIM + .7, LIM + .9], h = [0, 0, -4]; const e = new THREE.Mesh(s > 0 ? ribbon(P, o, h, 8, [0, 1, 1]) : ribbon(P, o.map(v => -v).reverse(), h.slice().reverse(), 8, [0, 1, 1]), eg); e.receiveShadow = true; root.add(e); }

  const b = new Builder(130);
  // vallas: murete encalado / seto recortado
  const segs = Math.round(P.L / 3);
  for (let i = 0; i < segs; i++) {
    const p0 = at(P, i * P.L / segs), p1 = at(P, (i + 1) * P.L / segs), bridge = port && T.river((p0.x + p1.x) / 2, (p0.z + p1.z) / 2) < 27;
    for (const s of [-1, 1]) {
      const x0 = p0.x + p0.rx * s * LIM, z0 = p0.z + p0.rz * s * LIM, x1 = p1.x + p1.rx * s * LIM, z1 = p1.z + p1.rz * s * LIM, len = Math.hypot(x1 - x0, z1 - z0) + .12, ry = Math.atan2(x1 - x0, z1 - z0), y = (p0.y + p1.y) / 2, rx = -Math.atan2(p1.y - p0.y, len);
      b.at((x0 + x1) / 2, y, (z0 + z1) / 2, ry);
      if (bridge) { b.add(Box(), 0, .55, 0, '#eef3f6', { s: [.35, .18, len], r: [rx, 0, 0] }).add(Box(), 0, 1.15, 0, '#1f5fc0', { s: [.4, .22, len], r: [rx, 0, 0] }).add(Box(), 0, .5, 0, '#eef3f6', { s: [.3, 1.4, .3] }); if (i % 3 === 0) b.add(Box(), -s * .4, -5, 0, '#cbb48a', { s: [1.4, 10, 1.4] }); }
      else if (port) b.add(Box(), 0, .35, 0, '#f1e8d8', { s: [.55, 1.1, len], r: [rx, 0, 0], to: '#ffffff' }).add(Box(), 0, .96, 0, i % 2 ? '#1f5fc0' : '#ffffff', { s: [.72, .2, len], r: [rx, 0, 0] });
      else b.add(Box(), 0, .15, 0, '#b9653f', { s: [.8, .7, len], r: [rx, 0, 0] }).add(Rnd(7), 0, .95, 0, '#33682c', { s: [1.05, 1.3, len * 1.12], r: [rx, 0, 0], to: '#74a83f' });
    }
  }
  // colocación sin solapes
  const used = [], free = (x, z, r) => P.near(x, z)[0] > LIM + 1.2 + r && !used.some(u => Math.hypot(u[0] - x, u[1] - z) < u[2] + r) && P.height(x, z) > -.6;
  const put = (x, z, r, f) => { if (!free(x, z, r)) return false; used.push([x, z, r]); f(x, P.height(x, z) - .1, z); return true; };
  const row = (from, to, side, dist, step, r, f) => { for (let s = from * P.L; s < to * P.L; s += step) { const q = at(P, s); const x = q.x + q.rx * side * dist, z = q.z + q.rz * side * dist; put(x, z, r, (x, y, z) => f(x, y, z, q.yaw + (side > 0 ? PI / 2 : -PI / 2) + PI * 0, s)); } };
  // orientación: fachada (+z local) mirando a la pista
  const face = (x, z) => { const [, j] = P.near(x, z); return Math.atan2(P.S[j].x - x, P.S[j].z - z); };
  if (port) {
    put(40, 30, 21, (x, y, z) => DECO.plaza(b, x, y, z)); put(116, -30, 17, (x, y, z) => DECO.castillo(b, x, y, z, face(x, z)));
    put(-22, 38, 15, (x, y, z) => DECO.bodega(b, x, y, z, 0)); put(-30, -8, 15, (x, y, z) => DECO.bodega(b, x, y, z, PI)); put(108, 30, 15, (x, y, z) => DECO.bodega(b, x, y, z, 1.9));
    put(28, 121, 5, (x, y, z) => DECO.chiringuito(b, x, y, z, PI)); put(-40, 122, 5, (x, y, z) => DECO.chiringuito(b, x, y, z, PI));
    row(.12, .62, 1, 21, 13.5, 6, (x, y, z) => DECO.casaBlanca(b, x, y, z, face(x, z), R)); row(.12, .62, -1, 21, 13.5, 6, (x, y, z) => DECO.casaBlanca(b, x, y, z, face(x, z), R));
    row(.14, .5, -1, 38, 16, 6, (x, y, z) => z < 100 && DECO.casaBlanca(b, x, y, z, face(x, z), R));
    row(0, 1, 1, 15.5, 17, 1, (x, y, z) => DECO.palmera(b, x, y, z, R)); row(0, 1, -1, 15.5, 17, 1, (x, y, z) => DECO.palmera(b, x, y, z, R));
    row(0, 1, 1, 13.6, 34, .3, (x, y, z) => DECO.farola(b, x, y, z)); row(.01, 1, -1, 13.6, 34, .3, (x, y, z) => DECO.farola(b, x, y, z));
    for (let i = 0; i < 90; i++) { const x = -90 + R() * 260, z = 112 + R() * 19; put(x, z, 1.7, (x, y, z) => DECO.sombrilla(b, x, y, z, R)); }
    for (let i = 0; i < 70; i++) { const x = -330 + R() * 560, z = -260 + R() * 330; if (x > -120 && z > -120 && x < 200) continue; put(x, z, 3.5, (x, y, z) => DECO.pino(b, x, y, z, R)); }
    for (let i = 0; i < 13; i++) { const x = -260 + i * 42 + R() * 14, z = 205 + R() * 110; DECO.barca(b, x, -2, z, R() * 6, CANDY[i % 6], i % 4 !== 3); }
    for (const [x, z, r] of [[-92, 48, .2], [-110, -30, 2.9], [-91, -130, .3], [-109, 125, 3], [-93, -58, .1]]) DECO.barca(b, x - Math.sin(z * .02) * 6, -2, z, r, CANDY[(z + 200) % 6 | 0], 0);
    const vb = new Builder(); DECO.vapor(vb); const vap = vb.build(MAT.matte); root.add(vap); anim.push(t => { const q = Math.sin(t * .055), z = 2 + q * 58, dz = Math.cos(t * .055); vap.position.set(-100 - Math.sin(z * .02) * 6, -2.4 + Math.sin(t * 1.3) * .12, z); vap.rotation.y = lerp(PI, 0, smooth(-.18, .18, dz)); vap.rotation.z = Math.sin(t) * .02; });
  } else {
    put(-20, 58, 18, (x, y, z) => { }); DECO.hoyo(b, -26, P.height(-26, 60) + .1, 60, '#e4312b'); put(34, 74, 12, (x, y, z) => DECO.hoyo(b, x, y + .1, z, '#ffc21a')); put(-14, -26, 12, (x, y, z) => DECO.hoyo(b, x, y + .1, z, '#2f8be6')); put(52, -34, 12, (x, y, z) => DECO.hoyo(b, x, y + .1, z, '#e4312b'));
    put(-128, 74, 12, (x, y, z) => DECO.padel(b, x, y, z, .3)); put(136, -62, 12, (x, y, z) => DECO.padel(b, x, y, z, 1.2)); put(-96, -96, 12, (x, y, z) => DECO.padel(b, x, y, z, .8));
    for (const s of [-1, 1]) row(.02, 1, s, 27, 24, 8.8, (x, y, z) => R() < .2 ? DECO.moderna(b, x, y, z, face(x, z)) : DECO.chalet(b, x, y, z, face(x, z), R));
    for (const s of [-1, 1]) { row(0, 1, s, 16.5, 14, 1.6, (x, y, z) => { const q = R(); q < .5 ? DECO.pino(b, x, y, z, R, .95) : q < .75 ? DECO.arbol(b, x, y, z, R) : DECO.cipres(b, x, y, z, R); }); row(0, 1, s, 13.9, 38, .3, (x, y, z) => DECO.farola(b, x, y, z)); }
    for (let i = 0; i < 230; i++) { const x = -290 + R() * 590, z = -270 + R() * 520; if (Math.hypot(x - 10, z - 25) < 62 && R() < .75) continue; put(x, z, 3.4, (x, y, z) => R() < .55 ? DECO.pino(b, x, y, z, R, 1.1) : DECO.arbol(b, x, y, z, R)); }
    const sk = new Builder(); [[-70, 0], [-24, 1], [22, 2], [66, 3]].forEach(([x, k]) => DECO.torre(sk, x + 60, -4, -430, k));
    for (let i = 0; i < 26; i++) { const x = -420 + i * 34; sk.at(x, -4, -440 - R() * 60); sk.add(Box(), 0, 12, 0, '#a9a49c', { s: [18, 18 + R() * 26, 14], to: '#d9d2c4' }); }
    for (let i = 0; i < 30; i++) { const q = -1.5 + i * .1, h = 60 + R() * 60; sk.at(Math.sin(q) * 640, -8, -Math.cos(q) * 640).add(Cone(7), 0, h / 2, 0, '#7f93a8', { s: [95, h, 70], r: [0, R() * 6, 0], paint: (x, y) => y > .22 ? '#f4f6fa' : '#8fa1b5' }); }
    root.add(sk.build(new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }), false));
  }
  // arco de meta, banderines y tribuna
  const st = P.S[0]; b.at(st.x, st.y, st.z, st.yaw);
  for (const s of [-1, 1]) { b.add(Rnd(6), s * 10.4, 4, 0, port ? '#1f5fc0' : '#b9653f', { s: [1.3, 9.6, 1.3] }).add(Sph(14), s * 10.4, 9.3, 0, '#ffc21a', { s: .8 }); }
  b.add(Rnd(8), 0, 7.4, 0, '#ffffff', { s: [22, 2.9, .9] });
  const sign = canvasTex(2048, 256, (q, w, h) => { q.fillStyle = port ? '#1f5fc0' : '#d5352c'; q.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { q.fillStyle = (i + j) % 2 ? '#fff' : '#1d1f27'; q.fillRect(i * 16, 0 + j * 128, 0, 0); } q.fillStyle = '#fff'; q.font = '168px Titan, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(T.arch, w / 2, h / 2 + 10, w * .72); for (const x of [170, w - 170]) CANDY.slice(0, 3).forEach((c, i) => { q.fillStyle = c; q.beginPath(); q.ellipse(x + (i - 1) * 78, h / 2 + (i % 2 ? -22 : 22), 40, 33, 0, 0, TAU); q.fill(); }); });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(20.4, 2.3), new THREE.MeshLambertMaterial({ map: sign })); m.position.set(st.x - st.tx * .5 * s, st.y + 7.4, st.z - st.tz * .5 * s); m.rotation.y = st.yaw + (s > 0 ? PI : 0); root.add(m); }
  const ck = canvasTex(512, 96, (q, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { q.fillStyle = (i + j) % 2 ? '#f7f7f7' : '#1d1f27'; q.fillRect(i * 32, j * 32, 32, 32); } }), line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD * 2, 2.6), new THREE.MeshLambertMaterial({ map: ck, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  line.geometry.rotateX(-PI / 2); line.position.set(st.x, st.y + .08, st.z); line.rotation.y = st.yaw; line.receiveShadow = true; root.add(line);
  for (let k = 1; k < 7; k++) { const q = at(P, k * P.L / 7 + 9), hy = q.y; b.at(q.x, hy, q.z, q.yaw); if (port && T.river(q.x, q.z) < 30) continue; for (const s of [-1, 1]) b.add(Cyl(7), s * 11.6, 3.6, 0, '#f4f4f4', { s: [.12, 8, .12] }); b.tube([[-11.6, 7.5, 0], [0, 6.3, 0], [11.6, 7.5, 0]], .035, '#ffffff', { rad: 4 }); for (let i = 0; i < 17; i++) { const x = -10.6 + i * 1.325, y = 6.3 + 1.2 * (x / 11.6) ** 2; b.add(Cone(3), x, y - .55, 0, CANDY[i % 6], { s: [.48, 1, .03], r: [PI, 0, 0] }); } }
  root.add(b.build(MAT.matte));
  // flechas en curvas cerradas
  const ar = canvasTex(512, 128, (q, w, h) => { q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); q.fillStyle = '#d5352c'; for (let i = 0; i < 4; i++) { const x = i * 128 + 20; q.beginPath(); q.moveTo(x, 14); q.lineTo(x + 40, 14); q.lineTo(x + 88, 64); q.lineTo(x + 40, 114); q.lineTo(x, 114); q.lineTo(x + 48, 64); q.fill(); } }), am = new THREE.MeshLambertMaterial({ map: ar, side: THREE.DoubleSide }); let last = -99;
  for (let i = 0; i < P.N; i += 4) { const s = P.S[i]; if (Math.abs(s.k) > .021 && i - last > 22) { last = i; const o = s.k > 0 ? 1 : -1, m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), am); m.position.set(s.x + s.rx * o * (LIM + .1), s.y + 2.3, s.z + s.rz * o * (LIM + .1)); m.rotation.y = s.yaw + (o > 0 ? PI / 2 : -PI / 2); if (o > 0) m.scale.x = -1; m.rotation.y = Math.atan2(-s.rx * o, -s.rz * o); root.add(m); } }

  // turbos, cajas y lacasitos
  const items = { boxes: [], pads: [], candy: [] };
  const pt = canvasTex(256, 256, (q, w) => { q.fillStyle = '#ff7a1a'; q.fillRect(0, 0, w, w); q.fillStyle = '#ffe36b'; for (let i = 0; i < 3; i++) { const y = 10 + i * 84; q.beginPath(); q.moveTo(24, y + 66); q.lineTo(128, y); q.lineTo(232, y + 66); q.lineTo(232, y + 90); q.lineTo(128, y + 28); q.lineTo(24, y + 90); q.fill(); } });
  const pm = new THREE.MeshBasicMaterial({ map: pt, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const straight = f => { let best = 0, v = 1e9; for (let k = -24; k <= 24; k++) { const i = ((Math.round(f * P.N) + k) % P.N + P.N) % P.N, w = Math.abs(P.S[i].k) + Math.abs(P.S[(i + 12) % P.N].k); if (w < v) { v = w; best = i; } } return best; };
  for (const [f, l] of [[.13, -3], [.34, 3], [.55, -2.5], [.8, 2.5]]) { const i = straight(f), s = P.S[i], m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5), pm); m.geometry.rotateX(-PI / 2); m.rotation.order = 'YXZ'; m.position.set(s.x + s.rx * l, s.y + .1, s.z + s.rz * l); m.rotation.y = s.yaw; m.rotation.x = -Math.atan(s.slope); root.add(m); items.pads.push({ i, l, x: m.position.x, z: m.position.z }); }
  const qt = canvasTex(256, 256, (q, w) => { const gr = q.createLinearGradient(0, 0, w, w); gr.addColorStop(0, '#ffcf3a'); gr.addColorStop(1, '#ff7a1a'); q.fillStyle = gr; q.fillRect(0, 0, w, w); q.strokeStyle = '#fff'; q.lineWidth = 20; q.strokeRect(10, 10, w - 20, w - 20); q.fillStyle = '#fff'; q.font = '190px Titan, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('?', w / 2, w / 2 + 14); });
  const bm = new THREE.MeshPhongMaterial({ map: qt, transparent: true, opacity: .93, shininess: 90, emissive: 0x553300 }), bg = new THREE.BoxGeometry(1.5, 1.5, 1.5);
  for (const f of [.09, .27, .45, .64, .87]) { const i = straight(f), s = P.S[i]; for (const l of [-4.8, -1.6, 1.6, 4.8]) { const m = new THREE.Mesh(bg, bm); m.castShadow = true; m.position.set(s.x + s.rx * l, s.y + 1.25, s.z + s.rz * l); root.add(m); items.boxes.push({ m, x: m.position.x, z: m.position.z, off: 0 }); } }
  const cg = new THREE.SphereGeometry(.42, 14, 10); cg.scale(1, .62, 1); const list = [];
  for (let k = 0; k < 11; k++) { const s0 = (k + .45) / 11 * P.L, lo = (R() - .5) * 8; for (let j = 0; j < 6; j++) { const s = at(P, s0 + j * 3.2), l = lo + Math.sin(j * .6 + k) * 1.6; list.push({ x: s.x + s.rx * l, y: s.y + .62, z: s.z + s.rz * l, off: 0 }); } }
  const im = new THREE.InstancedMesh(cg, new THREE.MeshPhongMaterial({ shininess: 110, specular: 0x888888 }), list.length); im.frustumCulled = false; im.castShadow = true; list.forEach((q, i) => im.setColorAt(i, C(CANDY[i % 6]))); items.candy = list; root.add(im);
  const mt = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), pp = new THREE.Vector3(), ss = new THREE.Vector3();
  anim.push((t, dt) => {
    for (const q of items.boxes) { if (q.off > 0) q.off -= dt; const k = q.off > 0 ? 0 : 1; q.m.scale.setScalar(lerp(q.m.scale.x, k, .18) || .001); q.m.visible = q.m.scale.x > .02; q.m.rotation.set(t * .7, t * 1.1, 0); }
    list.forEach((q, i) => { if (q.off > 0) q.off -= dt; mt.compose(pp.set(q.x, q.y + Math.sin(t * 3 + i) * .08, q.z), qq.setFromEuler(ee.set(.9, t * 2.2 + i, 0)), ss.setScalar(q.off > 0 ? 0 : 1)); im.setMatrixAt(i, mt); }); im.instanceMatrix.needsUpdate = true;
  });

  const hemi = new THREE.HemisphereLight(...T.hemi); const sun = new THREE.DirectionalLight(T.sun, T.sunI); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = sc.bottom = -46; sc.right = sc.top = 46; sc.near = 1; sc.far = 260; sun.shadow.bias = -.0012; sun.shadow.normalBias = .05; root.add(hemi, sun, sun.target);
  return { T, P, root, items, sky, update(t, dt, f) { anim.forEach(k => k(t, dt)); sky.position.copy(f); const k = 92 / 1024, fx = Math.round(f.x / k) * k, fz = Math.round(f.z / k) * k; sun.target.position.set(fx, f.y, fz); sun.position.set(fx + T.sunDir[0], f.y + T.sunDir[1], fz + T.sunDir[2]); } };
}
