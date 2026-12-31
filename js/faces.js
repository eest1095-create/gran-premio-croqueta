// Caras y pelo: rasgos de cada piloto, a partir de la foto.
const LOOKS = {
  // y: caras más alargadas > 1 · jaw: anchura de la barbilla · cheek: mofletes
  rocio: { sx: .438, zoom: 1.4, sy: 1.12, jaw: .74, cheek: .035, iris: ['#7a5230', '#3c2413'], eye: [.98, .92], browW: 18, brow: '#3a251a' },
  lourdes: { sx: .455, zoom: 1.5, sy: 1.0, jaw: .86, cheek: .1, iris: ['#5b3a22', '#2a180e'], eye: [1.0, 1.0], browW: 14, brow: '#33211a' },
  carlos: { sx: .438, zoom: 1.42, sy: 1.16, jaw: .76, cheek: .03, iris: ['#7a6238', '#3b2c16'], eye: [.98, .9], browW: 25, brow: '#231712' },
};
// Deforma una esfera unidad hasta darle forma de cabeza (mandíbula, mofletes, sien)
function headShape(id, g, r = 1) {
  const L = LOOKS[id], a = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i).normalize(); let { x, y, z } = v; const low = clamp(-y, 0, 1), k = lerp(1, L.jaw, Math.pow(low, 1.7));
    const ck = L.cheek * Math.exp(-((y + .3) ** 2) / .05) * Math.max(0, z) * (1 + Math.abs(x)); x = x * k * (1 - .04 * Math.max(0, y)) * (1 + ck * 1.6); z = z * lerp(1, .93, low) * (1 + ck * .5);
    if (y < 0) y *= L.sy; a.setXYZ(i, x * r, y * r, z * r);
  }
  g.computeVertexNormals(); return g;
}
function faceTex(id) {
  const L = LOOKS[id], P = PILOTS[id];
  return canvasTex(1024, 1024, g => {
    g.lineCap = 'round'; g.lineJoin = 'round'; g.translate(512, 590); g.scale(L.zoom, L.zoom * (id === 'lourdes' ? 1 : 1.03)); g.translate(-512, -590); const cx = 512, ey = id === 'lourdes' ? 530 : 506, dx = id === 'lourdes' ? 146 : 138;
    const soft = (x, y, rx, ry, c, o) => { g.save(); g.translate(x, y); g.scale(1, ry / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, `rgba(${c},${o})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); };
    soft(cx, 632, 60, 44, '190,96,62', .26); // sombra bajo la nariz
    for (const s of [-1, 1]) {
      const x = cx + s * dx; soft(x + s * 52, ey + 128, 100, 84, '226,84,66', id === 'lourdes' ? .42 : .36); soft(x, ey - 6, 104, 66, '150,84,54', .26);
      const w = 66 * L.eye[0], h = 50 * L.eye[1], tilt = id === 'rocio' ? 7 : id === 'carlos' ? 3 : 0;
      const top = () => { g.moveTo(x - s * w, ey + 12 + tilt); g.bezierCurveTo(x - s * w * .55, ey - h * 1.12, x + s * w * .45, ey - h * 1.22, x + s * w, ey - tilt); };
      const almond = () => { g.beginPath(); top(); g.bezierCurveTo(x + s * w * .55, ey + h * .82, x - s * w * .45, ey + h * .92, x - s * w, ey + 12 + tilt); g.closePath(); };
      almond(); g.fillStyle = '#fbf6f1'; g.fill(); g.save(); g.clip();
      const ix = x + (id === 'lourdes' ? -4 : 0), iy = ey - 1, r = h * .93, q = g.createRadialGradient(ix, iy + r * .3, r * .1, ix, iy, r); q.addColorStop(0, L.iris[0]); q.addColorStop(.72, L.iris[0]); q.addColorStop(1, L.iris[1]); g.fillStyle = q; g.beginPath(); g.arc(ix, iy, r, 0, TAU); g.fill();
      g.fillStyle = '#100a07'; g.beginPath(); g.arc(ix, iy, r * .5, 0, TAU); g.fill(); g.fillStyle = 'rgba(40,20,12,.34)'; g.fillRect(x - w, ey - h * 1.3, w * 2, h * .66); g.fillStyle = '#fff'; g.beginPath(); g.arc(ix + r * .32, iy - r * .34, r * .21, 0, TAU); g.fill(); g.globalAlpha = .55; g.beginPath(); g.arc(ix - r * .36, iy + r * .4, r * .11, 0, TAU); g.fill(); g.restore();
      g.strokeStyle = '#24140e'; g.lineWidth = 8; g.beginPath(); top(); g.stroke();
      g.strokeStyle = 'rgba(130,70,48,.55)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - s * w * .7, ey - h * .92); g.quadraticCurveTo(x + s * w * .2, ey - h * 1.55, x + s * w * .98, ey - h * .62); g.stroke();
      if (id !== 'carlos') { g.strokeStyle = '#24140e'; g.lineWidth = 4.5; for (let k = 0; k < 3; k++) { const t = .7 + k * .14, u = 1 - t, px = -w * u ** 3 - .55 * w * 3 * u * u * t + .45 * w * 3 * u * t * t + w * t ** 3, py = (12 + tilt) * u ** 3 - h * 1.12 * 3 * u * u * t - h * 1.22 * 3 * u * t * t - tilt * t ** 3; g.beginPath(); g.moveTo(x + s * px, ey + py); g.quadraticCurveTo(x + s * (px + 8), ey + py - 5, x + s * (px + 13 + k * 2), ey + py - 9 + k * 2); g.stroke(); } }
      // ceja: pelitos sobre una forma suave
      const by = ey - (id === 'lourdes' ? 82 : 84), A = id === 'lourdes' ? [[-66, 20], [6, -8], [76, 6]] : id === 'carlos' ? [[-78, 14], [14, -24], [98, 16]] : [[-78, 8], [16, -20], [92, 12]];
      const R = rng(11 + s); for (let k = 0; k < 74; k++) { const t = k / 73, u = 1 - t, px = A[0][0] * u * u + 2 * A[1][0] * u * t + A[2][0] * t * t, py = A[0][1] * u * u + 2 * A[1][1] * u * t + A[2][1] * t * t, th = L.browW * (t < .25 ? .75 + t : 1.1 - (t - .25) * 1.15); g.strokeStyle = L.brow; g.globalAlpha = .55 + R() * .4; g.lineWidth = 4.5; const o = (R() - .5) * th; g.beginPath(); g.moveTo(x + s * (px - 9), by + py + o + 5); g.lineTo(x + s * (px + 12), by + py + o - 4 + t * 9); g.stroke(); } g.globalAlpha = 1;
    }
    // boca
    const lip = ['#d97f6e', '#d8695c', '#d17c68'][IDS.indexOf(id)];
    if (id === 'lourdes') {
      const y = 700; soft(cx, y + 64, 60, 22, '170,80,56', .3); g.fillStyle = '#7a201f'; g.beginPath(); g.ellipse(cx, y + 6, 46, 19, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx, y - 4, 24, 7, 0, 0, TAU); g.fill();
      g.fillStyle = lip; g.beginPath(); g.moveTo(cx - 54, y + 2); g.quadraticCurveTo(cx - 28, y - 26, cx - 5, y - 17); g.quadraticCurveTo(cx, y - 15, cx + 5, y - 20); g.quadraticCurveTo(cx + 28, y - 26, cx + 54, y + 2); g.quadraticCurveTo(cx, y - 14, cx - 54, y + 2); g.fill();
      g.beginPath(); g.moveTo(cx - 52, y + 4); g.quadraticCurveTo(cx, y + 26, cx + 52, y + 4); g.quadraticCurveTo(cx + 34, y + 46, cx, y + 46); g.quadraticCurveTo(cx - 34, y + 46, cx - 52, y + 4); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(cx - 8, y + 33, 20, 6, 0, 0, TAU); g.fill();
    } else {
      const C0 = id === 'carlos', w = C0 ? 108 : 108, y = C0 ? 672 : 682, h = C0 ? 116 : 80;
      const mouth = (o = 0) => { g.beginPath(); g.moveTo(cx - w - o, y - 8 - o * .4); g.quadraticCurveTo(cx, y + 22 - o * 1.5, cx + w + o, y - 8 - o * .4); g.bezierCurveTo(cx + w * .86 + o, y + h * .8 + o, cx + w * .36, y + h + o * 1.5, cx, y + h + o * 1.5); g.bezierCurveTo(cx - w * .36, y + h + o * 1.5, cx - w * .86 - o, y + h * .8 + o, cx - w - o, y - 8 - o * .4); g.closePath(); };
      soft(cx, y + h + 34, 90, 26, '170,80,56', .26); mouth(13); g.fillStyle = lip; g.fill(); mouth(); g.fillStyle = '#64191a'; g.fill(); g.save(); g.clip();
      g.fillStyle = '#d9696a'; g.beginPath(); g.ellipse(cx, y + h + 4, 66, C0 ? 44 : 30, 0, 0, TAU); g.fill(); g.fillStyle = '#fffaf2'; g.strokeStyle = 'rgba(150,110,90,.4)'; g.lineWidth = 3;
      const tooth = (x, tw, th, ty = y - 14) => { g.beginPath(); g.roundRect(x, ty, tw, th, [2, 2, 11, 11]); g.fill(); g.stroke(); };
      if (C0) { for (const s of [-1, 1]) { const f = (a, tw, th) => tooth(s > 0 ? cx + a : cx - a - tw, tw, th); f(15, 38, 44); f(56, 26, 36); f(84, 22, 30); } g.beginPath(); g.ellipse(cx, y + h - 6, 58, 15, 0, 0, TAU); g.fill(); }
      else { for (let i = -3; i < 3; i++) tooth(cx + i * 30 + 1, 29, i === -1 || i === 0 ? 50 : 44); g.beginPath(); g.ellipse(cx, y + h - 1, 62, 13, 0, 0, TAU); g.fill(); }
      g.restore();
    }
  });
}
function facePatch(id) {
  const g = headShape(id, new THREE.SphereGeometry(1, 34, 34, PI * .5 - .95, 1.9, PI * .5 - .85, 1.75), 1.006);
  const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ map: faceTex(id), transparent: true, shininess: 14, specular: 0x1c1816, polygonOffset: true, polygonOffsetFactor: -2 })); m.scale.set(LOOKS[id].sx, .47, .47); return m;
}
// Añade a h la cabeza y el pelo; devuelve en tail la melena que se mueve
function buildHead(id, fit, h, tail) {
  const P = PILOTS[id], L = LOOKS[id], S = [L.sx, .47, .47], R = rng(id.length * 91 + 3), hat = fit === 'piloto' || fit === 'marinero' || fit === 'feria';
  h.add(geo('head_' + id, () => headShape(id, new THREE.SphereGeometry(1, 40, 30))), 0, 0, 0, P.skin, { s: S });
  h.add(Cyl(12), 0, -.5, -.03, P.skin, { s: [.125, .24, .125] });
  const ny = id === 'lourdes' ? -.09 : -.085, nk = id === 'lourdes' ? .86 : 1; // nariz
  h.add(Sph(16), 0, ny - .03, .468, P.skin, { s: [.058 * nk, .047 * nk, .05] }); for (const s of [-1, 1]) h.add(Sph(10), s * .044 * nk, ny - .044, .455, P.skin, { s: [.03, .027, .034] });
  for (const s of [-1, 1]) { const k = id === 'carlos' ? 1.18 : 1, x = s * (L.sx + (id === 'carlos' ? .008 : -.012)); h.add(Sph(12), x, -.06, -.02, P.skin, { s: [.05 * k, .105 * k, .072 * k], r: [0, s * -.35, s * -.12] }); h.add(Sph(10), x + s * .024, -.055, .01, '#d98f6d', { s: [.028, .06, .04], r: [0, s * -.35, s * -.12] }); if (id === 'rocio') h.add(Sph(10), s * (L.sx + .004), -.17, .025, '#fffaf0', { s: .03 }); }
  if (id === 'rocio') { // melena castaña hacia atrás, volumen a los lados y puntas claras al viento
    const dk = '#261711', md = '#3b251b', lt = '#4d3324', tip = '#63422d', pick = i => [dk, md, dk, lt, md][i % 5], tp = t => (t < .12 ? .35 + t * 5.4 : 1) * (t > .6 ? 1 - (t - .6) * 1.9 : 1);
    h.add(Sph(30), 0, .06, -.075, dk, { s: [.462, .478, .455] });
    for (let i = 0; i < 74; i++) { // mechones finos desde la línea del pelo hacia la nuca
      const u = (i % 37) / 36 * 2 - 1 + (i > 36 ? .027 : 0), a = u * 1.5, j = (R() - .5) * .035, hx = Math.sin(a) * .437, hy = .33 * Math.cos(a * .92) + .02 + j, hz = .315 * Math.cos(a) + .02; if (fit === 'piloto' && Math.abs(u) < .66) continue;
      const up = .522 * Math.cos(a * .72) + R() * .02, sw = R() * .05; h.tube([[hx * .99, hy, hz], [hx * 1.03 + sw * .3, lerp(hy, up, .72) + .022, hz * .5], [hx * 1.07 - sw, up * .94, -.17], [hx * .98, up * .45, -.46], [hx * .92, -.2 - R() * .15, -.54], [hx * .95, -.5 - R() * .2, -.5]], .026 + R() * .012, pick(i), { seg: 15, rad: 6, taper: t => t < .15 ? .3 + t * 4.7 : t > .75 ? 1 - (t - .75) * 3.4 : 1 });
    }
    const t = new Builder(); t.add(Sph(20), 0, -.16, -.31, dk, { s: [.41, .52, .19] });
    for (let i = 0; i < 64; i++) { const u = R() * 2 - 1, wind = u < 0 ? .2 : .07, x = u * .45, lay = R(), z = -.36 - lay * .12 + Math.abs(u) ** 2 * .34, len = .8 + R() * .42 - Math.abs(u) * .1, q = R() * 6, pt = []; for (let k = 0; k <= 7; k++) { const v = k / 7; pt.push([x * (1.03 + v * .34) + Math.sin(v * 8.5 + q) * .042 * v * 1.6 + Math.sign(u) * wind * v * v, .24 - v * len, z - Math.sin(v * PI) * .08 + Math.cos(v * 7 + q) * .04 * v]); } t.tube(pt, .034 + R() * .022, i % 5 === 0 ? '#7d5539' : tip, { seg: 16, rad: 6, to: pick(i), taper: tp }); }
    for (const s of [-1, 1]) for (let k = 0; k < 15; k++) { const f = R(), o = R() * .05, q = R() * 6, w = s < 0 ? .22 : .05, pt = [[s * (.40 + o * .3), .2 - f * .05, .17 - f * .2]]; for (let j = 1; j <= 6; j++) { const v = j / 6; pt.push([s * (.455 + o + Math.sin(v * 2.4) * .06 + w * v * v) + Math.sin(v * 8 + q) * .028, .2 - v * (.85 + f * .25), .15 - f * .26 - v * .06 + Math.cos(v * 7 + q) * .03]); } t.tube(pt, .03 + R() * .018, tip, { seg: 16, rad: 6, to: pick(k), taper: tp }); }
    tail.add(t.build(MAT.soft)); return;
  }
  // rizos: aros abiertos y pequeños sobre una base oscura
  const lou = id === 'lourdes', cols = lou ? ['#21130e', '#36211a', '#4d3125', '#2a1913'] : ['#17100d', '#251914', '#35241c', '#1d1410'], curl = geo('curl', () => new THREE.TorusGeometry(1, .44, 6, 10, 5));
  h.add(Sph(24), 0, .06, -.075, cols[0], { s: lou ? [.475, .475, .46] : [.452, .47, .455] }); const n = lou ? 430 : 400;
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (lou) { if (z > .1 && y < .52 - .34 * x * x + .1 * Math.sin(x * 9)) { if (!(Math.abs(x) > .8 && z < .45)) continue; } if (y < -.72) continue; }
    else { if (z > .02 && y < .50 + .13 * x - .1 * Math.cos(x * 7)) { if (!(Math.abs(x) > .86 && z < .34 && y > -.02)) continue; } if (y < -.42 || (Math.abs(x) > .82 && y < .06 && z > -.3)) continue; }
    if (hat && y > (fit === 'piloto' ? .1 : .58)) continue;
    const vol = lou ? 1.02 + .2 * Math.exp(-((y + .25) ** 2) / .16) * Math.abs(x) + R() * .09 : .995 + Math.max(0, y) * .1 + R() * .07, s = (lou ? .066 : .056) + R() * .022;
    h.add(curl, x * (lou ? .485 : .455) * vol, y * .49 * vol + .035, z * .48 * vol - .045, cols[R() * 4 | 0], { s: [s, s, s * 1.15], r: [R() * 6, R() * 6, R() * 6] });
  }
  if (lou && !hat) for (const [x, y, q] of [[-.2, .3, 1], [-.05, .335, -1], [.12, .32, 1], [.27, .25, -1]]) { const p = []; for (let k = 0; k <= 8; k++) { const v = k / 8; p.push([x + Math.sin(v * 8) * .03 * q + v * .04 * q, y + .06 - v * .17, .375 + v * .06 - x * x * .5 + Math.cos(v * 8) * .02]); } h.tube(p, .013, cols[1], { seg: 16, rad: 5 }); }
}
