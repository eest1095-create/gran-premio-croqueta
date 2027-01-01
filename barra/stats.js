// Datos fijos y cálculos. Sin DOM, para poder probarlos con Node (stats.test.js).
(function (root) {
  const YEAR = '2027';
  const PEOPLE = ['Aka', 'Ferchi', 'Carlitos', 'Edu', 'Peter', 'Andrew', 'Ruben', 'Emi', 'Nico', 'Rober'].map(name => ({ id: name.toLowerCase(), name }));
  // Cada medida: [nombre, mililitros, dibujo, precio orientativo en euros, color propio si no es el de la bebida]
  // Precios de barra en Madrid, redondeados a partir de cartas de bares consultadas en enero de 2027.
  const DRINKS = [
    { id: 'cerveza', one: 'Cerveza', many: 'Cervezas', color: '#f5b417', sizes: [['Caña', 200, 'cana', 2], ['Tercio', 330, 'tercio', 3.3], ['Doble', 400, 'doble', 3.3], ['Pinta', 500, 'pinta', 4.3]] },
    { id: 'clara', one: 'Clara', many: 'Claras', color: '#f3e04f', sizes: [['Caña', 200, 'cana', 2.1], ['Doble', 400, 'doble', 3.3], ['Jarra', 500, 'jarra', 4.3]] },
    { id: 'vermut', one: 'Vermut', many: 'Vermuts', color: '#8f2d14', sizes: [['Corto', 100, 'corto', 2.3], ['Normal', 150, 'medio', 3], ['Largo', 200, 'tubo', 3.8]] },
    { id: 'vino', one: 'Vino', many: 'Vinos', color: '#7a0f38', sizes: [['Copa', 150, 'vino', 3], ['Copa grande', 250, 'balon', 4.5]] },
    { id: 'tinto', one: 'Tinto de verano', many: 'Tintos de verano', color: '#cf3350', sizes: [['Vaso', 300, 'tubo', 3.2], ['Jarra', 500, 'jarra', 4.5]] },
    { id: 'copa', one: 'Copa', many: 'Copas', color: '#a9dfe6', sizes: [['Vaso', 250, 'tubo', 8], ['Balón', 350, 'balon', 9], ['Mini', 500, 'mini', 10], ['Vaso de sidra', 120, 'sidra', 1.5, '#e3c04a']] },
    { id: 'margarita', one: 'Margarita', many: 'Margaritas', color: '#a9d36b', sizes: [['Copa', 200, 'margarita', 8], ['Grande', 350, 'margaritona', 11]] },
    { id: 'chupito', one: 'Chupito', many: 'Chupitos', color: '#e8762c', sizes: [['Normal', 40, 'chupito', 2.5], ['Doble', 60, 'chupitol', 3.5]] },
  ];
  const drink = id => DRINKS.find(d => d.id === id);
  const isPerson = id => PEOPLE.some(p => p.id === id);
  const pad = n => String(n).padStart(2, '0');
  const dayOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const inSeason = (e, today) => today < YEAR ? e.d < YEAR : e.d.startsWith(YEAR);

  // docs: [{who, e:{id:{k,m,ml,d,t, x?: texto, f?: id de la foto, r?: ancho/alto, b?: quién se la apuntó}}}] -> lista plana, de más reciente a más antiguo
  function flatten(docs) {
    const out = [];
    for (const doc of docs) for (const [id, e] of Object.entries(doc.e || {}))
      if (e && !e.no && drink(e.k) && e.ml > 0 && /^\d{4}-\d\d-\d\d$/.test(e.d)) {
        const o = { id, who: doc.who, k: e.k, m: String(e.m), ml: +e.ml, d: e.d, t: +e.t || 0 };
        if (e.x) o.x = String(e.x).slice(0, 280);
        if (/^[a-z]+_[a-z0-9]+$/.test(e.f)) { o.f = e.f; o.r = Math.min(3, Math.max(.4, +e.r || 1)); }
        if (isPerson(e.b)) o.b = e.b;
        out.push(o);
      }
    return out.sort((a, b) => b.d.localeCompare(a.d) || b.t - a.t);
  }
  // Copas que alguien apunta a otro. La propuesta vive en el documento de quien la manda:
  //   {p: para quién, q: {k,m,ml}, d, t}
  // y la respuesta en el de quien la recibe, con el mismo id: la consumición {k,…,b} si acepta, {no: 1} si no.
  function proposals(docs) {
    const answer = new Map(), out = [];
    for (const doc of docs) for (const [id, e] of Object.entries(doc.e || {})) if (e && !e.p) answer.set(doc.who + '|' + id, e.no ? 'no' : e.k ? 'si' : undefined);
    for (const doc of docs) for (const [id, e] of Object.entries(doc.e || {}))
      if (e && isPerson(e.p) && e.p !== doc.who && e.q && drink(e.q.k) && e.q.ml > 0 && /^\d{4}-\d\d-\d\d$/.test(e.d))
        out.push({ id, from: doc.who, to: e.p, k: e.q.k, m: String(e.q.m), ml: +e.q.ml, d: e.d, t: +e.t || 0, state: answer.get(e.p + '|' + id) || 'espera' });
    return out.sort((a, b) => b.t - a.t);
  }
  // Reacciones del muro. Cada uno guarda las suyas en su propio documento, así nadie puede poner las de otro:
  //   id 'r' + consumición -> {v: consumición, g: reacción, d: día de la consumición, t}
  const REACTIONS = [['🍻', 'Brindo'], ['❤️', 'Me encanta'], ['😂', 'Me parto'], ['🔥', 'Fuego'], ['😮', 'Madre mía'], ['🤢', 'Qué asco']];
  function reactions(docs) { // consumición -> [{who, g, t}]
    const out = new Map();
    for (const doc of docs) if (isPerson(doc.who)) for (const [id, e] of Object.entries(doc.e || {}))
      if (e && e.v && id === 'r' + e.v && REACTIONS.some(r => r[0] === e.g)) out.set(e.v, [...(out.get(e.v) || []), { who: doc.who, g: e.g, t: +e.t || 0 }]);
    return out;
  }
  // Las de una entrada, que puede juntar varias consumiciones: una por persona, la última.
  function reactionsOf(post, map) {
    const by = new Map();
    for (const r of post.items.flatMap(i => map.get(i.id) || []).sort((a, b) => a.t - b.t)) by.set(r.who, r);
    return [...by.values()].sort((a, b) => a.t - b.t);
  }
  // Comentarios, también en el documento de quien los escribe: id 'c…' -> {c: consumición, x: texto, d: día de la consumición, t}
  function comments(docs) { // consumición -> [{id, who, text, d, t}]
    const out = new Map();
    for (const doc of docs) if (isPerson(doc.who)) for (const [id, e] of Object.entries(doc.e || {}))
      if (e && typeof e.c === 'string' && typeof e.x === 'string' && e.x.trim()) out.set(e.c, [...(out.get(e.c) || []), { id, who: doc.who, text: e.x.slice(0, 280), d: e.d, t: +e.t || 0 }]);
    return out;
  }
  const commentsOf = (post, map) => post.items.flatMap(i => map.get(i.id) || []).sort((a, b) => a.t - b.t);
  // Una medida a mano se cobra en proporción a la más parecida.
  function price(e) {
    const z = drink(e.k).sizes, s = z.find(s => s[0] === e.m);
    if (s) return s[3];
    const n = z.slice().sort((a, b) => Math.abs(a[1] - e.ml) - Math.abs(b[1] - e.ml))[0];
    return n[3] * e.ml / n[1];
  }
  const spent = list => list.reduce((s, e) => s + price(e), 0);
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
  function streak(list, today) { // días seguidos sin beber, hasta hoy
    const end = today > YEAR + '-12-31' ? YEAR + '-12-31' : today, last = list.reduce((m, e) => e.d > m ? e.d : m, '');
    if (!last) return elapsed(today);
    const n = d => { const [y, m, x] = d.split('-').map(Number); return Date.UTC(y, m - 1, x) / 864e5; };
    return Math.max(0, n(end) - n(last));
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
      if (p && plain && p.plain && p.who === e.who && p.d === e.d && p.items[0].b === e.b && p.items[p.items.length - 1].t - e.t < H3) p.items.push(e);
      else posts.push({ who: e.who, d: e.d, t: e.t, plain, items: [e] });
    }
    return posts;
  }
  const champions = list => DRINKS.map(d => ({ drink: d, best: ranking(list.filter(e => e.k === d.id))[0] })).filter(c => c.best.ml > 0);

  const api = { YEAR, PEOPLE, DRINKS, drink, dayOf, inSeason, flatten, ml, group, top, ranking, months, weekday, elapsed, summary, streak, proposals, REACTIONS, reactions, reactionsOf, comments, commentsOf, price, spent, feed, champions };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Barra = api;
})(this);
