// Pilotos, trajes, vehículos y premios.
const PILOTS = {
  rocio: { name: 'Rocío', color: '#e8467c', scale: 1, skin: '#f2b48b', veh: 'rayo', fit: 'foto' },
  lourdes: { name: 'Lourdes', color: '#ffb81c', scale: .86, skin: '#f8c19b', veh: 'natillas', fit: 'foto' },
  carlos: { name: 'Carlos', color: '#1f6fe0', scale: 1.06, skin: '#f0b087', veh: 'croqueton', fit: 'foto' },
};
const IDS = Object.keys(PILOTS);
const FITS = {
  foto: 'El de la foto', piloto: 'Piloto de carreras', marinero: 'Marinero', heroe: 'Superhéroe', feria: 'De feria', astro: 'Astronauta',
};
const VEHS = {
  rayo: { name: 'Rayo', note: 'El kart de toda la vida', st: [4, 3, 4] },
  vaporcito: { name: 'Vaporcito', note: 'Directo desde el muelle', st: [5, 2, 3] },
  birdie: { name: 'Birdie', note: 'Carrito de golf trucado', st: [2, 5, 4] },
  croqueton: { name: 'Croquetón', note: 'Crujiente por fuera', st: [5, 3, 2] },
  natillas: { name: 'Natillas GT', note: 'Con galleta y todo', st: [3, 4, 4] },
  lacasito: { name: 'Lacasito', note: 'Pequeño y con mucho color', st: [3, 3, 5] },
};
const PAINTS = ['#e4312b', '#1f6fe0', '#ffb81c', '#e8467c', '#1fa896', '#7a4fd0'];
const CANDY = ['#e4312b', '#ffc21a', '#2f8be6', '#ff7a1a', '#3fae49', '#ec5fa0', '#7b4a2b'];

function torsoGeo() {
  return geo('torso', () => {
    const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40, y = t * .66; let r = lerp(.33, .25, t); if (t > .8) r *= Math.sqrt(1 - ((t - .8) / .2) ** 2 * .8); if (t < .08) r *= .8 + t * 2.5; p.push(new THREE.Vector2(r, y)); }
    return new THREE.LatheGeometry(p, 26);
  });
}

// pose: 'sit' (al volante) o 'stand' (podio)
function buildPilot(id, fit = 'foto', pose = 'sit', paint = '#e4312b') {
  const P = PILOTS[id], g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const R = rng(id.length * 77 + 5), sit = pose === 'sit';
  const denim = id === 'rocio' ? '#2c4a7c' : '#2f5c9c';
  const look = {
    foto: id === 'carlos' ? { top: '#2467dd', sl: '#2467dd', leg: '#8f8c88', shoe: '#f2efe9' } : { top: '#fbf7f4', sl: '#fbf7f4', leg: denim, shoe: id === 'rocio' ? '#f2efe9' : '#4a4a6a' },
    piloto: { top: paint, sl: paint, leg: paint, shoe: '#22242c', long: 1 },
    marinero: { top: '#ffffff', sl: '#ffffff', leg: '#1d3f86', shoe: '#ffffff', long: 1 },
    heroe: { top: '#7a35c9', sl: '#7a35c9', leg: '#5b22a0', shoe: '#ffc21a', long: 1 },
    feria: { top: '#d81f35', sl: '#d81f35', leg: '#23201f', shoe: '#7b4425', long: 1 },
    astro: { top: '#f4f6fa', sl: '#f4f6fa', leg: '#e6eaf1', shoe: '#6a7a95', long: 1 },
  }[fit];
  const b = new Builder();
  const stripes = (y, c1, c2) => (Math.floor(y / .055) % 2 && y > .1 && y < .56) ? c2 : c1;
  b.add(torsoGeo(), 0, 0, 0, look.top, {
    paint: (x, y, z) => {
      if (fit === 'foto' && id === 'carlos') return y < .07 ? '#7d7a77' : (z > .1 && Math.abs(x) < .035 && y > .4 ? '#174fb4' : look.top);
      if (fit === 'foto') { if (y < .3 || (z > .05 && Math.abs(x) < .19 && y < .47)) return denim; return id === 'rocio' ? stripes(y, '#fbf7f4', '#3b4767') : look.top; }
      if (fit === 'piloto') return y < .06 ? '#22242c' : (Math.abs(x) < .07 ? '#ffffff' : look.top);
      if (fit === 'marinero') return stripes(y, '#ffffff', '#2456ad');
      if (fit === 'heroe') return y > .07 && y < .14 ? '#ffc21a' : look.top;
      if (fit === 'feria') return y < .1 ? '#23201f' : look.top;
      if (fit === 'astro') return y > .08 && y < .13 ? '#ff7a1a' : look.top;
    }
  });
  const sh = .52;
  if (fit === 'foto' && id !== 'carlos') {
    for (const s of [-1, 1]) {
      b.tube([[s * .15, .44, .27], [s * .17, .6, .17], [s * .16, .645, 0], [s * .11, .55, -.2], [s * .03, .3, -.31]], .032, denim);
      b.add(Sph(10), s * .15, .43, .285, '#e9c46a', { s: [.034, .034, .02] });
    }
    b.add(Rnd(4), 0, .32, .295, '#3a6db3', { s: [.2, .14, .04] });
  }
  if (fit === 'foto' && id === 'carlos') { b.add(Tor(.34), 0, .62, .0, '#1b58c6', { s: [.17, .17, .2], r: [PI / 2 + .12, 0, 0] }); for (const s of [-1, 1]) b.add(Rnd(4), s * .085, .575, .2, '#1d5cd0', { s: [.17, .13, .04], r: [-.5, s * .3, s * -.5] }); }
  if (fit === 'marinero') { b.add(Tor(.32), 0, .6, .02, '#1d3f86', { s: [.17, .17, .2], r: [PI / 2 + .2, 0, 0] }); b.add(Rnd(4), 0, .5, -.25, '#1d3f86', { s: [.42, .26, .06], r: [.22, 0, 0] }); b.add(Cone(4), 0, .47, .27, '#e4312b', { s: [.09, .16, .05], r: [PI, 0, 0] }); }
  if (fit === 'heroe') { b.add(Cyl(5), 0, .38, .285, '#ffc21a', { s: [.12, .04, .12], r: [PI / 2 - .1, 0, 0] }); }
  if (fit === 'feria') { for (let i = 0; i < 46; i++) { const a = i * 2.4, y = .13 + (i / 46) * .42, r = lerp(.33, .25, y / .66) + .004; b.add(Sph(8), Math.sin(a) * r, y, Math.cos(a) * r, '#ffffff', { s: [.032, .032, .012], r: [0, a, 0] }); } b.add(Tor(.36), 0, .6, .02, '#ffffff', { s: [.17, .17, .2], r: [PI / 2 + .1, 0, 0] }); }
  if (fit === 'astro') { b.add(Rnd(5), 0, .4, -.32, '#c9d2e0', { s: [.46, .5, .2] }); b.add(Rnd(4), 0, .36, .28, '#2f8be6', { s: [.2, .13, .06] }); b.add(Sph(8), -.05, .37, .315, '#e4312b', { s: .022 }); b.add(Sph(8), .03, .37, .315, '#ffc21a', { s: .022 }); b.add(Tor(.3), 0, .62, 0, '#ff7a1a', { s: [.23, .23, .22], r: [PI / 2, 0, 0] }); }
  // piernas
  for (const s of [-1, 1]) {
    if (sit) { b.tube([[s * .15, .1, .05], [s * .19, .2, .35], [s * .18, .06, .66]], .115, look.leg); b.add(Rnd(3), s * .18, .03, .76, look.shoe, { s: [.19, .17, .32] }); }
    else { b.tube([[s * .15, .1, 0], [s * .17, -.18, .01], [s * .18, -.46, 0]], .125, look.leg); b.add(Rnd(3), s * .185, -.52, .07, look.shoe, { s: [.22, .19, .4] }); }
  }
  body.add(b.build(MAT.soft));
  // brazos
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new Builder(), hand = fit === 'astro' || fit === 'piloto' ? (fit === 'astro' ? '#ff7a1a' : '#22242c') : fit === 'heroe' ? '#ffc21a' : P.skin;
    const pt = sit ? [[0, 0, 0], [s * .13, -.2, .2], [-s * .1, -.12, .52]] : [[0, 0, 0], [s * .09, -.34, .02], [0, -.72, .04]];
    a.tube(pt, .078, look.long ? look.sl : P.skin, { seg: 12 });
    if (!look.long) a.tube([pt[0], pt[0].map((v, i) => lerp(v, pt[1][i], .85))], .115, look.sl, { seg: 4 });
    a.add(Sph(12), 0, 0, 0, look.sl, { s: look.long ? .1 : .12 }); a.add(Sph(12), ...pt[2], hand, { s: .1 });
    const ag = a.build(MAT.soft); ag.position.set(s * .27, sh, 0); body.add(ag); arms.push(ag);
  }
  // cabeza
  const head = new THREE.Group(); head.position.y = 1.0; body.add(head);
  const h = new Builder(), tail = new THREE.Group(); head.add(tail); buildHead(id, fit, h, tail);
  if (fit === 'piloto') {
    h.add(geo('helm', () => new THREE.SphereGeometry(1, 28, 18, 0, TAU, 0, PI * .5)), 0, .1, -.05, paint, { s: [.535, .5, .56], r: [-.12, 0, 0], paint: x => Math.abs(x) < .16 ? '#ffffff' : paint });
    h.add(geo('helmb', () => new THREE.CylinderGeometry(1, .93, 1, 28, 1, true, PI * .34, PI * 1.32)), 0, -.06, -.05, paint, { s: [.53, .36, .555] });
    h.add(Tor(.05), 0, .12, -.04, '#22242c', { s: [.535, .56, .8], r: [PI / 2 - .12, 0, 0] });
    h.add(Rnd(3), 0, .19, .5, '#22242c', { s: [.5, .06, .2], r: [.25, 0, 0] });
  }
  h.base.makeTranslation(0, -.085, 0);
  if (fit === 'marinero') { h.add(Cyl(24, 1.12), 0, .5, -.05, '#ffffff', { s: [.4, .16, .4], r: [-.12, 0, .08] }); h.add(Sph(20), 0, .57, -.06, '#ffffff', { s: [.42, .12, .42], r: [-.12, 0, .08] }); h.add(Cyl(24), 0, .43, -.04, '#1d3f86', { s: [.43, .07, .43], r: [-.12, 0, .08] }); h.add(Sph(10), 0, .7, -.07, '#e4312b', { s: .07 }); }
  if (fit === 'feria') { h.add(Cyl(28), 0, .42, -.02, '#26221f', { s: [.78, .035, .74], r: [-.1, 0, .06] }); h.add(Cyl(24, .94), 0, .56, -.03, '#26221f', { s: [.42, .26, .4], r: [-.1, 0, .06] }); h.add(Cyl(24), 0, .47, -.03, '#d81f35', { s: [.43, .07, .41], r: [-.1, 0, .06] }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; h.add(Sph(8), .43 + Math.cos(a) * .06, .5 + Math.sin(a) * .06, .12, '#ff4d6d', { s: [.055, .055, .04] }); } h.add(Sph(8), .43, .5, .15, '#ffc21a', { s: .04 }); }
  h.base.identity();
  if (fit === 'heroe') { for (const s of [-1, 1]) h.add(Tor(.24), s * .165, .035, .44, '#ffc21a', { s: [.115, .125, .12], r: [0, s * .34, 0] }); h.tube([[-.05, .04, .485], [0, .05, .492], [.05, .04, .485]], .03, '#ffc21a'); h.tube([[-.28, .05, .41], [-.42, .06, .28], [-.5, .06, .05]], .03, '#ffc21a'); h.tube([[.28, .05, .41], [.42, .06, .28], [.5, .06, .05]], .03, '#ffc21a'); }
  head.add(h.build(MAT.soft)); head.add(facePatch(id));
  if (fit === 'astro') { const m = new THREE.Mesh(new THREE.SphereGeometry(.74, 28, 20), new THREE.MeshPhongMaterial({ color: '#bfe4ff', transparent: true, opacity: .2, shininess: 160, specular: 0xffffff, depthWrite: false })); m.position.y = .02; head.add(m); }
  let cape = null;
  if (fit === 'heroe') {
    cape = new THREE.Group(); cape.position.set(0, .58, -.2); const c = new Builder();
    const cg = new THREE.PlaneGeometry(1, 1, 8, 8), a = cg.attributes.position;
    for (let i = 0; i < a.count; i++) { const v = .5 - a.getY(i), x = a.getX(i); a.setXYZ(i, x * (.5 + v * .5), -v * .95, -.08 - v * .28 - Math.cos(x * 9) * .035 * v); }
    cg.computeVertexNormals(); c.add(cg, 0, 0, 0, '#c4142f', { to: '#ff3b4f' }); const cm = c.build(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); cape.add(cm); body.add(cape);
  }
  if (!sit) body.position.y = .62;
  g.scale.setScalar(P.scale);
  return { g, body, head, tail, arms, cape };
}

function wheelMesh(r, w, hub, tire = '#24262d') {
  const b = new Builder();
  b.add(Cyl(22), 0, 0, 0, tire, { s: [r, w, r], r: [0, 0, PI / 2] });
  b.add(Tor(.3), 0, 0, 0, tire, { s: [r * .84, r * .84, w * 1.5], r: [0, PI / 2, 0] });
  for (const s of [-1, 1]) { b.add(Cyl(18), s * w * .5, 0, 0, hub, { s: [r * .58, w * .2, r * .58], r: [0, 0, PI / 2] }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.add(Sph(6), s * w * .61, Math.cos(a) * r * .36, Math.sin(a) * r * .36, '#ffffff', { s: r * .1 }); } }
  return b.build(MAT.gloss);
}
function buildVehicle(id, paint) {
  const g = new THREE.Group(), b = new Builder(), dark = '#2b2e38', chrome = '#d4dae4';
  const deep = '#' + C(paint).multiplyScalar(.62).getHexString();
  let W = { x: .82, zf: .88, zr: -.82, r: .36, rr: .42, w: .3, hub: paint }, seat = [0, .5, -.22];
  const wheel = (y, z) => { b.add(Tor(.14), 0, y, z, dark, { s: [.21, .21, .21], r: [-.55, 0, 0] }); b.tube([[0, y - .02, z], [0, y - .3, z + .28]], .035, dark); };
  const lights = (x, y, z, r = .11) => { for (const s of [-1, 1]) { b.add(Sph(12), s * x, y, z, '#fff6cf', { s: [r, r, r * .6] }); b.add(Tor(.2), s * x, y, z - .02, chrome, { s: [r, r, r] }); } };
  const exhaust = (x, y, z) => { for (const s of [-1, 1]) { b.add(Cyl(12), s * x, y, z, chrome, { s: [.09, .34, .09], r: [PI / 2 - .2, 0, 0] }); b.add(Cyl(12), s * x, y + .03, z - .17, '#1b1d24', { s: [.065, .03, .065], r: [PI / 2 - .2, 0, 0] }); } };
  if (id === 'rayo') {
    b.add(Rnd(4), 0, .34, 0, dark, { s: [1.25, .22, 2.5] });
    b.add(Rnd(3), 0, .5, .88, paint, { s: [.86, .42, 1.15], paint: x => Math.abs(x) < .1 ? '#ffffff' : paint });
    b.add(Rnd(4), 0, .3, 1.42, '#ffffff', { s: [1.5, .16, .36] });
    for (const s of [-1, 1]) b.add(Rnd(3), s * .72, .43, .02, paint, { s: [.36, .4, 1.05], to: paint });
    b.add(Rnd(4), 0, .72, -.62, dark, { s: [.74, .78, .22], r: [-.18, 0, 0] }); b.add(Rnd(3), 0, .55, -1.05, deep, { s: [.95, .42, .6] });
    for (const s of [-1, 1]) b.add(Box(), s * .42, .95, -1.22, dark, { s: [.06, .5, .1] }); b.add(Rnd(5), 0, 1.22, -1.26, paint, { s: [1.5, .1, .42], r: [-.12, 0, 0] });
    lights(.27, .54, 1.36); exhaust(.3, .55, -1.38); wheel(.86, .42);
  } else if (id === 'vaporcito') {
    W = { x: .86, zf: .8, zr: -.9, r: .34, rr: .34, w: .24, hub: '#ffffff' }; seat = [0, .62, -.12];
    const hull = geo('hull', () => { const h = new THREE.BoxGeometry(1, 1, 1, 6, 4, 14), a = h.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), t = z + .5, k = t > .55 ? Math.sqrt(Math.max(0, 1 - ((t - .55) / .45) ** 2)) : 1; a.setXYZ(i, x * k * (.78 + (y + .5) * .3), y + (t > .5 ? (t - .5) ** 2 * .7 * (y + .5) : 0), z + (y + .5) * (t > .5 ? (t - .5) * .2 : 0)); } h.computeVertexNormals(); return h; });
    b.add(hull, 0, .5, .1, '#ffffff', { s: [1.42, .62, 2.9], paint: (x, y) => y > .28 ? '#ffffff' : y > .12 ? paint : y > -.2 ? '#ffffff' : deep });
    b.add(Rnd(5), 0, .78, -.1, '#b9793f', { s: [1.12, .1, 1.7] });
    b.add(Rnd(4), 0, 1.02, -.72, '#ffffff', { s: [.8, .62, .2] }); b.add(Cyl(18), 0, 1.25, -1.02, paint, { s: [.2, .86, .2], paint: (x, y) => y > .32 ? dark : y > .12 ? '#ffffff' : paint });
    for (const s of [-1, 1]) { b.add(Tor(.3), s * .74, .62, -.05, '#ff6a2b', { s: [.2, .2, .2], r: [0, PI / 2, 0] }); b.tube([[s * .62, .95, -.9], [s * .66, .98, 0], [s * .45, 1.08, .9], [s * .05, 1.2, 1.5]], .03, '#b9793f'); }
    b.tube([[0, 1.1, 1.4], [0, 1.75, 1.42]], .025, '#b9793f'); b.add(Cone(3), 0, 1.62, 1.28, '#e4312b', { s: [.1, .28, .02], r: [-PI / 2, 0, 0] });
    wheel(1.03, .46);
  } else if (id === 'birdie') {
    W = { x: .76, zf: .92, zr: -.86, r: .34, rr: .34, w: .26, hub: '#ffffff' }; seat = [0, .62, -.18];
    b.add(Rnd(4), 0, .36, 0, dark, { s: [1.3, .18, 2.4] }); b.add(Rnd(3.4), 0, .58, .98, paint, { s: [1.24, .62, .8] }); b.add(Rnd(3.4), 0, .56, -.7, paint, { s: [1.3, .56, 1.15] });
    b.add(Rnd(4), 0, .72, -.3, '#f4ead6', { s: [1.02, .18, .6] }); b.add(Rnd(4), 0, 1.0, -.66, '#f4ead6', { s: [1.02, .56, .16], r: [-.1, 0, 0] });
    for (const s of [-1, 1]) { b.tube([[s * .56, .8, .95], [s * .58, 1.6, .6], [s * .58, 2.22, .42]], .035, '#ffffff'); b.tube([[s * .58, .75, -.95], [s * .58, 2.22, -.85]], .035, '#ffffff'); }
    b.add(Rnd(5), 0, 2.27, -.2, '#ffffff', { s: [1.42, .13, 1.75] }); b.add(Rnd(5), 0, 2.33, -.2, paint, { s: [1.18, .1, 1.45] });
    b.add(Cyl(14), .28, 1.0, -1.18, '#2f6b3f', { s: [.19, .8, .19], r: [-.12, 0, 0] }); for (let i = 0; i < 4; i++) { b.tube([[.2 + i * .055, 1.3, -1.2], [.17 + i * .075, 1.7, -1.28]], .016, chrome); b.add(Sph(8), .17 + i * .075, 1.72, -1.27, i % 2 ? '#e4312b' : dark, { s: [.055, .05, .075] }); }
    b.add(Cyl(14), -.28, 1.0, -1.18, '#c65a2b', { s: [.17, .7, .17], r: [-.12, 0, 0] });
    lights(.36, .64, 1.36); wheel(1.02, .42);
  } else if (id === 'croqueton') {
    seat = [0, .62, -.2]; W.x = .84; const R = rng(9);
    b.add(geo('croq', () => new THREE.CapsuleGeometry(.5, 1.1, 14, 28)), 0, .66, 0, '#d98a2c', { s: [1.28, 1.22, 1.02], r: [PI / 2, 0, 0], paint: (x, y, z) => { const n = Math.sin(x * 31) * Math.sin(y * 27) * Math.sin(z * 33); return n > .12 ? '#edaa48' : n < -.18 ? '#b96a1c' : '#d98a2c'; } });
    for (let i = 0; i < 150; i++) { const t = R() * 2 - 1, a = R() * TAU, z = t * 1.05, k = Math.abs(z) > .56 ? Math.sqrt(Math.max(0, 1 - ((Math.abs(z) - .56) / .53) ** 2)) : 1; const x = Math.cos(a) * .64 * k, y = Math.sin(a) * .52 * k; if (y > .3 * k && Math.abs(z + .15) < .45) continue; b.add(Ico(0), x, .66 + y, z, ['#f3bd62', '#c97a22', '#e59b3a'][i % 3], { s: .035 + R() * .035 }); }
    b.add(Cyl(22), 0, 1.06, -.16, '#fff1cf', { s: [.44, .18, .44] }); b.add(Tor(.18), 0, 1.13, -.16, '#c97a22', { s: [.45, .45, .5], r: [PI / 2, 0, 0] });
    b.add(Rnd(4), 0, .32, 1.12, paint, { s: [1.3, .16, .36] }); b.add(Rnd(4), 0, .32, -1.12, paint, { s: [1.3, .16, .36] });
    b.add(Rnd(5), 0, 1.35, -1.02, paint, { s: [1.35, .09, .36], r: [-.12, 0, 0] }); for (const s of [-1, 1]) b.add(Box(), s * .36, 1.12, -.94, dark, { s: [.06, .46, .08] });
    lights(.3, .72, 1.08); exhaust(.3, .5, -1.12); wheel(1.17, .34);
  } else if (id === 'natillas') {
    seat = [0, .62, -.1]; W = { x: .92, zf: .72, zr: -.72, r: .36, rr: .4, w: .28, hub: '#ffd76a' };
    b.add(geo('bowl', () => new THREE.LatheGeometry([[.45, 0], [.7, .05], [.92, .3], [1.03, .62], [1.08, .7], [1.0, .7], [.96, .62]].map(p => new THREE.Vector2(...p)), 34)), 0, .3, 0, '#ffffff', { s: [.92, 1, 1.16], paint: (x, y) => y > .34 && y < .52 ? paint : '#ffffff' });
    b.add(Sph(26), 0, .93, 0, '#ffd661', { s: [.9, .12, 1.12] }); const R = rng(3);
    for (let i = 0; i < 70; i++) { const a = R() * TAU, q = Math.sqrt(R()) * .8; b.add(Ico(0), Math.cos(a) * q * .9, .945 + (1 - q) * .1, Math.sin(a) * q * 1.12, '#9a5524', { s: .02 + R() * .014 }); }
    b.add(Cyl(26), 0, 1.28, -.78, '#d59a50', { s: [.44, .09, .44], r: [PI / 2 - .22, 0, 0] }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.add(Sph(6), Math.cos(a) * .3, 1.28 + Math.sin(a) * .3, -.72 + Math.sin(a) * -.07, '#a86a2c', { s: .034 }); }
    b.tube([[.55, 1.0, -.5], [.72, 1.5, -.95], [.8, 1.75, -1.2]], .045, chrome); b.add(Sph(12), .82, 1.83, -1.27, chrome, { s: [.13, .18, .06], r: [-.6, 0, 0] });
    lights(.32, .72, 1.14); exhaust(.3, .45, -1.02); wheel(1.15, .42);
  } else {
    seat = [0, .6, -.15]; W = { x: .8, zf: .74, zr: -.74, r: .4, rr: .4, w: .28, hub: '#ffffff', candy: 1 };
    b.add(Sph(34), 0, .68, 0, paint, { s: [.86, .56, 1.24], to: paint }); b.add(Sph(20), 0, .93, .62, '#ffffff', { s: [.3, .2, .38] });
    b.add(Cyl(22), 0, 1.1, -.16, '#4a2a18', { s: [.45, .2, .45] }); b.add(Tor(.18), 0, 1.2, -.16, '#ffffff', { s: [.45, .45, .5], r: [PI / 2, 0, 0] });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.add(Sph(12), Math.sin(a) * .87, .52, Math.cos(a) * 1.24, CANDY[i % 6], { s: [.15, .12, .15] }); }
    for (let i = 0; i < 3; i++) b.add(Sph(12), (i - 1) * .34, 1.24 + (i === 1 ? .1 : 0), -.98, CANDY[(i + 1) % 6], { s: [.18, .18, .09] });
    lights(.3, .76, 1.13); wheel(1.3, .32);
  }
  g.add(b.build(MAT.gloss));
  const wheels = [];
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => {
    const r = sz > 0 ? W.r : W.rr, p = new THREE.Group(), m = wheelMesh(r, W.w, W.candy ? '#ffffff' : W.hub, W.candy ? CANDY[i] : undefined);
    p.position.set(sx * W.x, r, sz > 0 ? W.zf : W.zr); p.add(m); g.add(p); wheels.push({ p, m, front: sz > 0, r });
  });
  return { g, wheels, seat };
}
function buildKart(id, cfg) {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const v = buildVehicle(cfg.veh, cfg.paint), p = buildPilot(id, cfg.fit, 'sit', cfg.paint);
  p.g.position.set(...v.seat); tilt.add(v.g, p.g);
  const flames = new THREE.Group(); for (const s of [-1, 1]) for (const [c, r, l] of [['#ff8a1f', .15, .95], ['#fff0a0', .08, .6]]) { const f = new THREE.Mesh(Cone(10), new THREE.MeshBasicMaterial({ color: c })); f.rotation.x = -PI / 2; f.scale.set(r, l, r); f.position.set(s * .3, .52, -1.35 - l / 2); flames.add(f); }
  flames.visible = false; tilt.add(flames);
  return { root, tilt, v, p, flames };
}

// ---- premios y objetos ----
function croquetaMesh(k = 1) {
  const b = new Builder(), R = rng(21);
  b.add(geo('croqS', () => new THREE.CapsuleGeometry(.5, .8, 8, 16)), 0, 0, 0, '#d98a2c', { s: .6 * k, r: [PI / 2, 0, 0], paint: (x, y, z) => Math.sin(x * 21) * Math.sin(y * 19 + z * 13) > .2 ? '#eeb050' : '#cf7d24' });
  for (let i = 0; i < 40; i++) { const a = R() * TAU, z = (R() * 2 - 1) * .45; b.add(Ico(0), Math.cos(a) * .3 * k, Math.sin(a) * .3 * k, z * .9 * k, i % 2 ? '#f6c46c' : '#c0701c', { s: .045 * k }); }
  return b.build(MAT.matte);
}
function prizeMesh(n) {
  const g = new THREE.Group(), b = new Builder();
  if (n === 0) {
    const lab = canvasTex(1024, 512, (c, w, h) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); const R = rng(4); for (let i = 0; i < 90; i++) { c.fillStyle = CANDY[i % 6]; c.beginPath(); c.ellipse(R() * w, R() < .5 ? R() * 130 : h - R() * 130, 27, 22, 0, 0, TAU); c.fill(); }
      c.fillStyle = '#d3202b'; c.fillRect(0, 160, w, 192); c.fillStyle = '#fff'; c.font = '84px Titan, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const u of [0, .5, 1]) c.fillText('Lacasitos', w * u, 262, 380);
    });
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, 1.05, 30, 1, true), new THREE.MeshPhongMaterial({ map: lab, shininess: 40 })); t.castShadow = true; g.add(t);
    b.add(Cyl(30), 0, .52, 0, '#ffc21a', { s: [.365, .14, .365] }); b.add(Cyl(30), 0, -.5, 0, '#ffc21a', { s: [.35, .06, .35] });
    for (let i = 0; i < 9; i++) { const a = i * 2.4; b.add(Sph(14), Math.sin(a) * .22 * (i ? 1 : 0), .63 + (i < 4 ? .06 : 0), Math.cos(a) * .22 * (i ? 1 : 0), CANDY[i % 6], { s: [.12, .08, .12], r: [a, 0, .4] }); }
  } else if (n === 1) {
    b.add(Cyl(34, 1.15), 0, -.16, 0, '#ffffff', { s: [.62, .07, .62] }); b.add(Tor(.05), 0, -.125, 0, '#2456ad', { s: [.68, .68, .5], r: [PI / 2, 0, 0] });
    [[-.28, 0, .12, .4], [.02, 0, .24, 1.2], [.3, 0, .06, 2], [-.08, 0, -.22, 2.7], [-.12, .24, .05, .9], [.16, .24, .02, 2.3], [.02, .46, .04, 1.6]].forEach(([x, y, z, r]) => { const c = croquetaMesh(.68); c.position.set(x, y + .06, z); c.rotation.y = r; g.add(c); });
  } else {
    b.add(geo('nat', () => new THREE.LatheGeometry([[.3, 0], [.5, .06], [.62, .3], [.65, .4], [.59, .4], [.55, .32]].map(p => new THREE.Vector2(...p)), 30)), 0, -.22, 0, '#c4632f', { to: '#dd7d42' });
    b.add(Sph(24), 0, .1, 0, '#ffd661', { s: [.57, .06, .57] }); const R = rng(6); for (let i = 0; i < 60; i++) { const a = R() * TAU, q = Math.sqrt(R()) * .42; b.add(Ico(0), Math.cos(a) * q, .152 - q * q * .1, Math.sin(a) * q, '#94501f', { s: .013 + R() * .012 }); }
    b.add(Cyl(24), .08, .3, -.12, '#d59a50', { s: [.3, .07, .3], r: [PI / 2 - .3, 0, -.2] }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.add(Sph(6), .08 + Math.cos(a) * .2, .3 + Math.sin(a) * .19, -.075 - Math.sin(a) * .06, '#a86a2c', { s: .022 }); }
  }
  g.add(b.build(MAT.gloss)); return g;
}
