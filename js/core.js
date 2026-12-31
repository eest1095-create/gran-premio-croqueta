// Utilidades y constructor de geometría con color por vértice.
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapPi = a => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; };
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

const GEO = {};
const geo = (k, f) => GEO[k] || (GEO[k] = f());
const Box = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1));
const Sph = (n = 14) => geo('sph' + n, () => new THREE.SphereGeometry(1, n, Math.max(6, n * .7 | 0)));
const Ico = (d = 1) => geo('ico' + d, () => new THREE.IcosahedronGeometry(1, d));
const Cyl = (n = 14, t = 1) => geo('cyl' + n + '_' + t, () => new THREE.CylinderGeometry(t, 1, 1, n));
const Cone = (n = 12) => geo('cone' + n, () => new THREE.ConeGeometry(1, 1, n));
const Tor = (r = .3, a = TAU) => geo('tor' + r + a, () => new THREE.TorusGeometry(1, r, 8, 22, a));
const Cap = (r = .3) => geo('cap' + r, () => new THREE.CapsuleGeometry(r, 1 - 2 * r, 6, 14));
// Caja de cantos redondeados: superelipsoide
const Rnd = (p = 4) => geo('rnd' + p, () => {
  const g = new THREE.BoxGeometry(1, 1, 1, 8, 8, 8), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i) * 2, y = a.getY(i) * 2, z = a.getZ(i) * 2;
    const k = Math.pow(Math.abs(x) ** p + Math.abs(y) ** p + Math.abs(z) ** p, -1 / p) / 2;
    a.setXYZ(i, x * k, y * k, z * k);
  }
  // normales suaves: gradiente de la superelipse
  const n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) {
    const f = t => Math.sign(t) * Math.abs(t * 2) ** (p - 1);
    v.set(f(a.getX(i)), f(a.getY(i)), f(a.getZ(i))).normalize(); n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
});
// Tejado a dos aguas (cumbrera en X)
const Gable = () => geo('gable', () => {
  const s = new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); g.rotateY(PI / 2); return g;
});
const Hip = () => geo('hip', () => { const g = new THREE.CylinderGeometry(.35, .7071, 1, 4, 1).toNonIndexed(); g.rotateY(PI / 4); g.translate(0, .5, 0); g.computeVertexNormals(); return g; });

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
const C = c => new THREE.Color(c);

class Builder {
  constructor(cell = 0) { this.cell = cell; this.cells = new Map(); this.base = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) {
    this.base.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(s, s, s)); return this;
  }
  // o: s escala (n o [x,y,z]) · r rotación [x,y,z] · to color superior (degradado) · paint(x,y,z)
  add(g, x, y, z, color, o = {}) {
    const sc = o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s], r = o.r || [0, 0, 0];
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...sc)).premultiply(this.base);
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const key = this.cell ? Math.floor(m.elements[12] / this.cell) + ',' + Math.floor(m.elements[14] / this.cell) : '0';
    let c = this.cells.get(key); if (!c) this.cells.set(key, c = { p: [], n: [], c: [], i: [] });
    const P = g.attributes.position, N = g.attributes.normal, off = c.p.length / 3;
    const c0 = C(color), c1 = o.to !== undefined ? C(o.to) : null, t = new THREE.Color();
    if (c1 && !g.boundingBox) g.computeBoundingBox();
    const y0 = g.boundingBox?.min.y, yh = g.boundingBox ? g.boundingBox.max.y - y0 : 1;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); t.copy(c0);
      if (o.paint) { const q = o.paint(_v.x, _v.y, _v.z); if (q !== undefined && q !== null) t.set(q); }
      else if (c1) t.lerp(c1, (_v.y - y0) / yh);
      _v.applyMatrix4(m); _n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      c.p.push(_v.x, _v.y, _v.z); c.n.push(_n.x, _n.y, _n.z); c.c.push(t.r, t.g, t.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) c.i.push(g.index.getX(i) + off);
    else for (let i = 0; i < P.count; i++) c.i.push(i + off);
    return this;
  }
  tube(pts, r, color, o = {}) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), o.seg || 10, r, o.rad || 8, false);
    if (o.taper) { const a = g.attributes.position, n = (o.rad || 8) + 1, m = a.count / n; for (let i = 0; i < m; i++) { const k = o.taper(i / (m - 1)); let x = 0, y = 0, z = 0; for (let j = 0; j < n - 1; j++) { x += a.getX(i * n + j); y += a.getY(i * n + j); z += a.getZ(i * n + j); } x /= n - 1; y /= n - 1; z /= n - 1; for (let j = 0; j < n; j++) { const q = i * n + j; a.setXYZ(q, x + (a.getX(q) - x) * k, y + (a.getY(q) - y) * k, z + (a.getZ(q) - z) * k); } } }
    this.add(g, 0, 0, 0, color, o); g.dispose(); return this;
  }
  build(mat, shadow = true) {
    const g = new THREE.Group();
    for (const c of this.cells.values()) {
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3));
      b.setAttribute('normal', new THREE.Float32BufferAttribute(c.n, 3));
      b.setAttribute('color', new THREE.Float32BufferAttribute(c.c, 3));
      b.setIndex(c.i); const m = new THREE.Mesh(b, mat); m.castShadow = shadow; m.receiveShadow = true; g.add(m);
    }
    return g;
  }
}
const MAT = {
  matte: new THREE.MeshLambertMaterial({ vertexColors: true }),
  gloss: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x555555 }),
  soft: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 12, specular: 0x1a1614 }),
};
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function disposeTree(o) {
  o.traverse(m => {
    if (m.geometry && !Object.values(GEO).includes(m.geometry)) m.geometry.dispose();
    for (const k of [].concat(m.material || [])) if (!Object.values(MAT).includes(k)) { k.map?.dispose(); k.dispose(); }
  });
}
