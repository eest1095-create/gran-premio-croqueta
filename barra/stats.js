// Datos fijos y cálculos. Sin DOM, para poder probarlos con Node (stats.test.js).
(function (root) {
  const YEAR = '2027';
  const PEOPLE = ['Aka', 'Ferchi', 'Carlitos', 'Edu', 'Peter', 'Andrew', 'Ruben', 'Emi', 'Nico'].map(name => ({ id: name.toLowerCase(), name }));
  // Cada medida: [nombre, mililitros, dibujo, color propio si no es el de la bebida]
  const DRINKS = [
    { id: 'cerveza', one: 'Cerveza', many: 'Cervezas', color: '#f5b417', sizes: [['Caña', 200, 'cana'], ['Tercio', 330, 'tercio'], ['Doble', 400, 'doble'], ['Pinta', 500, 'pinta']] },
    { id: 'clara', one: 'Clara', many: 'Claras', color: '#f3e04f', sizes: [['Caña', 200, 'cana'], ['Doble', 400, 'doble'], ['Jarra', 500, 'jarra']] },
    { id: 'vermut', one: 'Vermut', many: 'Vermuts', color: '#8f2d14', sizes: [['Corto', 100, 'corto'], ['Normal', 150, 'medio'], ['Largo', 200, 'tubo']] },
    { id: 'vino', one: 'Vino', many: 'Vinos', color: '#7a0f38', sizes: [['Copa', 150, 'vino'], ['Copa grande', 250, 'balon']] },
    { id: 'tinto', one: 'Tinto de verano', many: 'Tintos de verano', color: '#cf3350', sizes: [['Vaso', 300, 'tubo'], ['Jarra', 500, 'jarra']] },
    { id: 'copa', one: 'Copa', many: 'Copas', color: '#a9dfe6', sizes: [['Vaso', 250, 'tubo'], ['Balón', 350, 'balon'], ['Mini', 500, 'mini'], ['Vaso de sidra', 120, 'sidra', '#e3c04a']] },
    { id: 'chupito', one: 'Chupito', many: 'Chupitos', color: '#e8762c', sizes: [['Normal', 40, 'chupito'], ['Doble', 60, 'chupitol']] },
  ];
  const drink = id => DRINKS.find(d => d.id === id);
  const pad = n => String(n).padStart(2, '0');
  const dayOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const inSeason = (e, today) => today < YEAR ? e.d < YEAR : e.d.startsWith(YEAR);

  // docs: [{who, e:{id:{k,m,ml,d,t, x?: texto, f?: id de la foto, r?: ancho/alto}}}] -> lista plana, de más reciente a más antiguo
  function flatten(docs) {
    const out = [];
    for (const doc of docs) for (const [id, e] of Object.entries(doc.e || {}))
      if (e && drink(e.k) && e.ml > 0 && /^\d{4}-\d\d-\d\d$/.test(e.d)) {
        const o = { id, who: doc.who, k: e.k, m: String(e.m), ml: +e.ml, d: e.d, t: +e.t || 0 };
        if (e.x) o.x = String(e.x).slice(0, 280);
        if (/^[a-z]+_[a-z0-9]+$/.test(e.f)) { o.f = e.f; o.r = Math.min(3, Math.max(.4, +e.r || 1)); }
        out.push(o);
      }
    return out.sort((a, b) => b.d.localeCompare(a.d) || b.t - a.t);
  }
  const ml = list => list.reduce((s, e) => s + e.ml, 0);
  function group(list, key) {
    const m = new Map();
    for (const e of list) { const k = key(e); if (!m.has(k)) m.set(k, []); m.get(k).push(e); }
    return [...m].map(([k, items]) => ({ k, items, n: items.length, ml: ml(items) }));
  }
  const top = (groups, by = 'ml') => groups.slice().sort((a, b) => b[by] - a[by] || b.ml - a.ml)[0];
  const ranking = list => PEOPLE.map(p => { const items = list.filter(e => e.who === p.id); return { ...p, items, n: items.length, ml: ml(items) }; }).sort((a, b) => b.ml - a.ml);
  const months = list => Array.from({ length: 12 }, (_, i) => ml(list.filter(e => +e.d.slice(5, 7) === i + 1)));
  const weekday = d => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).getDay(); };
  function elapsed(today) { // días transcurridos de 2027, hoy incluido
    const end = today > YEAR + '-12-31' ? YEAR + '-12-31' : today;
    if (end < YEAR) return 0;
    const [y, m, d] = end.split('-').map(Number);
    return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 864e5) + 1;
  }
  function summary(list, today) {
    const days = group(list, e => e.d);
    return {
      n: list.length, ml: ml(list),
      kind: top(group(list, e => e.k), 'n'), size: top(group(list, e => e.k + '|' + e.m), 'n'),
      kinds: group(list, e => e.k).sort((a, b) => b.n - a.n),
      day: top(days), month: top(group(list, e => e.d.slice(0, 7))), week: top(group(list, e => weekday(e.d))),
      dry: Math.max(0, elapsed(today) - days.length),
    };
  }
  // Muro: lo más reciente primero. Lo que alguien apunta seguido, sin foto ni texto, va en una sola entrada.
  function feed(list) {
    const posts = [], H3 = 3 * 36e5;
    for (const e of list.slice().sort((a, b) => b.t - a.t)) {
      const p = posts[posts.length - 1], plain = !e.f && !e.x;
      if (p && plain && p.plain && p.who === e.who && p.d === e.d && p.items[p.items.length - 1].t - e.t < H3) p.items.push(e);
      else posts.push({ who: e.who, d: e.d, t: e.t, plain, items: [e] });
    }
    return posts;
  }
  const champions = list => DRINKS.map(d => ({ drink: d, best: ranking(list.filter(e => e.k === d.id))[0] })).filter(c => c.best.ml > 0);

  const api = { YEAR, PEOPLE, DRINKS, drink, dayOf, inSeason, flatten, ml, group, top, ranking, months, weekday, elapsed, summary, feed, champions };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Barra = api;
})(this);
