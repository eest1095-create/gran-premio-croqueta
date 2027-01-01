(async function () {
  const B = window.Barra, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const nf = (n, d = 1) => n.toLocaleString('es-ES', { maximumFractionDigits: d });
  const L = (ml, d) => nf(ml / 1000, d ?? (ml < 10000 ? 2 : 1)) + ' L';
  const cl = ml => nf(ml / 10) + ' cl';
  const people = Object.fromEntries(B.PEOPLE.map(p => [p.id, p.name]));
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DAYS = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];
  const many = (n, d) => n + ' ' + (n === 1 ? d.one : d.many).toLowerCase();
  const drinks = n => n + (n === 1 ? ' consumición' : ' consumiciones');
  const longDay = d => +d.slice(8) + ' de ' + MONTHS[+d.slice(5, 7) - 1];
  const keep = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.BARRA_CONFIG) {
    const had = !!navigator.serviceWorker.controller; let fresh = false;
    const swap = () => { if (fresh && !document.querySelector('dialog[open]')) location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { fresh = had; swap(); });
    navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) { swap(); r.update().catch(() => {}); } })).catch(() => {});
  }
  let store;
  try { store = await window.makeStore(); }
  catch (e) { $('loadmsg').textContent = 'No se ha podido abrir. Comprueba la conexión y vuelve a entrar.'; console.error(e); return; }
  const now = () => { const d = new Date(); return store.demo ? new Date(2027, 11, 31, d.getHours(), d.getMinutes(), d.getSeconds()) : d; };
  const today = () => B.dayOf(now());
  $('demo').hidden = !store.demo;

  const pic = (d, s) => glass(s[2], d.id, s[4] || d.color);
  const euros = n => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  let me = null, all = [], props = [], rxs = new Map(), coms = new Map(), unfolded = new Set(), picking = null, target = null, loaded = false, view = 'inicio', person = null, stop = null, stopFaces = null, limit = 30, seenIds = new Set(), seenNow = new Set(), seenBase = 0;
  const season = () => all.filter(e => B.inSeason(e, today()));
  const mine = () => season().filter(e => e.who === me);
  const wrapOpen = () => today() >= B.YEAR + '-12-31';

  // Cara de cada uno: su foto o su inicial. Con tag 'button' lleva a su tarjeta.
  const faces = {};
  const face = (w, tag = 'span', cls = '') => `<${tag} class="who ${cls}${faces[w] ? ' img' : ''}" ${tag === 'button' ? `type="button" data-who="${w}" aria-label="Ver a ${people[w]}"` : 'aria-hidden="true"'}>${faces[w] ? `<img src="${faces[w]}" alt="">` : people[w]?.[0] || ''}</${tag}>`;

  // ---------- entrada ----------
  let picked = null;
  $('names').innerHTML = B.PEOPLE.map(p => `<button type="button" data-p="${p.id}" aria-pressed="false">${p.name}</button>`).join('');
  $('names').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    picked = b.dataset.p; $('loginerr').textContent = '';
    for (const x of $('names').children) x.setAttribute('aria-pressed', x === b);
    if (store.demo) return store.login(picked);
    $('pinbox').hidden = false; $('pin').value = ''; $('pin').focus(); $('pinbox').scrollIntoView({ block: 'nearest' });
  };
  $('form').onsubmit = async e => {
    e.preventDefault(); if (!picked || $('enter').disabled) return;
    $('enter').disabled = true; $('loginerr').textContent = '';
    try { await store.login(picked, $('pin').value); }
    catch (err) {
      console.error(err);
      $('loginerr').textContent = err.code === 'pin' ? 'Ese no es el PIN de ' + people[picked] + '. Prueba otra vez.'
        : err.code === 'auth/network-request-failed' ? 'Sin conexión. La primera vez hace falta internet.'
        : err.code === 'auth/too-many-requests' ? 'Demasiados intentos. Espera unos minutos.'
        : 'No se ha podido entrar (' + (err.code || 'error') + ').';
    }
    $('enter').disabled = false;
  };
  store.onUser(who => {
    if (stop) { stop(); stopFaces(); } stop = null; for (const k in faces) delete faces[k]; loaded = false; all = []; props = [];
    me = people[who] ? who : null; if (me) loadSeen();
    $('loading').hidden = true; $('login').hidden = !!me; $('app').hidden = !me;
    if (!me) { $('toast').hidden = true; return; }
    $('pin').value = ''; $('pinbox').hidden = true;
    sync('Cargando…'); history.replaceState(null, '', '#inicio'); show('inicio');
    stopFaces = store.watchFaces((w, bytes) => {
      if (faces[w]) { const old = faces[w]; setTimeout(() => URL.revokeObjectURL(old), 5000); }
      if (bytes) faces[w] = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })); else delete faces[w];
      render();
    });
    Avisos.refresh(store, me).catch(err => console.warn('Avisos', err));
    stop = store.watch((docs, meta) => {
      const first = !loaded; all = B.flatten(docs); rxs = B.reactions(docs); coms = B.comments(docs); props = B.proposals(docs); loaded = loaded || !meta.cache || docs.length > 0;
      if (first && loaded) renderQuick();
      sync(meta.pending ? 'Guardado en el móvil. Se subirá al recuperar la conexión.' : meta.cache ? 'Sin conexión: puede faltar lo último del grupo.' : store.demo ? 'Datos inventados' : 'Todo guardado', meta.pending || meta.cache);
      render();
      if (!meta.cache && wrapOpen() && mine().length && !store.demo && !keep.get('barra-wrap-' + me)) { keep.set('barra-wrap-' + me, 1); openWrap('yo'); }
    }, err => { console.error(err); sync('Se ha perdido la conexión con los datos. Cierra y vuelve a abrir.', true); });
  });
  let syncTimer;
  function sync(text, warn) { // un guardado normal tarda décimas: el aviso solo sale si se alarga
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { $('sync').textContent = text; $('sync').classList.toggle('warn', !!warn); }, warn ? 2500 : 0);
  }

  // ---------- apuntar ----------
  $('shelves').innerHTML = B.DRINKS.map(d => `<div class="shelf"><h3>${d.one}</h3><div class="glasses">${d.sizes.map((s, i) =>
    `<button type="button" data-k="${d.id}" data-i="${i}" aria-label="Apuntar ${d.one}, ${s[0]}, ${cl(s[1])}"><span>${s[0]}<small>${cl(s[1])}</small></span>${pic(d, s)}<i hidden></i></button>`).join('')}</div></div>`).join('');
  $('shelves').onclick = $('quick').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.go) return go(b.dataset.go);
    const d = B.drink(b.dataset.k), s = d.sizes[b.dataset.i];
    b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
    if (navigator.vibrate) navigator.vibrate(25);
    save(d.id, s[0], s[1], today(), 1);
  };
  // ¿Para quién? Para mí se guarda al momento; para otro se le manda y tiene que aceptarla.
  function renderFor() {
    const to = target || me, x = $('forwho').scrollLeft;
    $('forwho').innerHTML = [me, ...B.PEOPLE.map(p => p.id).filter(p => p !== me)].map(w => `<button type="button" data-for="${w}" aria-pressed="${w === to}">${face(w)}${w === me ? 'Para mí' : people[w]}</button>`).join('');
    $('forwho').scrollLeft = x;
    let m = $('formsg'); if (!m) { m = document.createElement('p'); m.id = 'formsg'; $('forwho').after(m); }
    m.hidden = !target; m.textContent = target ? `Lo que toques se lo mandas a ${people[target]}. Solo cuenta si lo acepta.` : '';
  }
  $('forwho').onclick = e => { const b = e.target.closest('button'); if (!b) return; target = b.dataset.for === me ? null : b.dataset.for; render(); };
  // Lo que más pide cada uno, a mano en Inicio. Se decide al entrar, para que no baile bajo el dedo.
  function renderQuick() {
    const use = new Map();
    const add = (k, m, n) => { const d = B.drink(k), i = d.sizes.findIndex(s => s[0] === m); if (i >= 0) use.set(k + '|' + i, (use.get(k + '|' + i) || 0) + n); };
    all.filter(e => e.who === me).slice(0, 80).forEach(e => add(e.k, e.m, 1));
    add('cerveza', 'Caña', .03); add('cerveza', 'Tercio', .02); add('copa', 'Balón', .01);
    $('quick').innerHTML = `<div class="shelf"><h3>Apuntar rápido</h3><div class="glasses">${[...use].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key]) => {
      const [k, i] = key.split('|'), d = B.drink(k), z = d.sizes[i];
      return `<button type="button" data-k="${k}" data-i="${i}" aria-label="Apuntar ${d.one}, ${z[0]}, ${cl(z[1])}"><span>${d.one}<small>${z[0]}</small></span>${pic(d, z)}<i hidden></i></button>`;
    }).join('')}<button type="button" data-go="apuntar"><span>Más<small>bebidas</small></span><svg class="ic plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div></div>`;
  }
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function save(k, m, ml, d, count) {
    const who = me, to = view === 'apuntar' ? target : null, items = [], saved = [], failed = err => { console.error(err); toast('No se ha podido guardar. Vuelve a apuntarlo.', null, true); };
    for (let i = 0; i < count; i++) { const id = newId(), e = to ? { p: to, q: { k, m, ml }, d, t: +now() + i } : { k, m, ml, d, t: +now() + i }; items.push({ id, ...e }); saved.push(store.add(who, id, e)); saved[i].catch(failed); }
    if (to) Promise.all(saved).then(() => notify([to], `${people[who]} te apunta ${count > 1 ? count + ' consumiciones' : 'una copa'}`, `${B.drink(k).one}, ${m.toLowerCase()} (${cl(ml)}). Entra para aceptar o rechazar.`, items[0].id)).catch(() => {});
    toast(`${to ? 'Enviado a ' + people[to] + ': ' : ''}${count > 1 ? count + ' × ' : ''}${B.drink(k).one}, ${m.toLowerCase()} (${cl(ml)})`, () => items.forEach(e => store.remove(who, e).catch(failed)), false, to ? null : items[items.length - 1].id);
  }
  // Se manda cuando ya está guardado. Si el aviso falla no pasa nada: lo verá al entrar.
  const notify = (to, title, body, tag) => Avisos.send(store, to, { title, body, tag }).catch(err => console.warn('Aviso no enviado', err));
  let toastTimer;
  function toast(text, undo, bad, postId) {
    const t = $('toast'), b = $('tundo'); clearTimeout(toastTimer);
    t.firstElementChild.textContent = text; t.classList.toggle('bad', !!bad); b.hidden = !undo; $('tpost').hidden = !postId; t.hidden = false;
    $('tpost').onclick = () => { t.hidden = true; openPost(postId); };
    b.onclick = () => { undo(); t.hidden = true; };
    toastTimer = setTimeout(() => { t.hidden = true; }, bad ? 12000 : postId ? 9000 : 6000);
  }

  $('ck').innerHTML = B.DRINKS.map(d => `<option value="${d.id}">${d.one}</option>`).join('');
  const fillSizes = () => { $('cs').innerHTML = B.drink($('ck').value).sizes.map((s, i) => `<option value="${i}">${s[0]} (${cl(s[1])})</option>`).join('') + '<option value="x">Otra medida</option>'; sizeBox(); };
  const sizeBox = () => { const x = $('cs').value === 'x'; $('cmlbox').hidden = !x; $('cml').disabled = !x; $('cml').required = x; };
  $('ck').onchange = fillSizes; $('cs').onchange = sizeBox;
  $('other').onclick = () => {
    fillSizes(); $('cn').value = 1; $('cd').value = $('cd').max = today() > '2027-12-31' ? '2027-12-31' : today();
    $('cd').min = today() < B.YEAR ? '2026-12-01' : '2027-01-01'; $('custom').showModal();
  };
  $('ccancel').onclick = () => $('custom').close();
  $('cform').onsubmit = () => {
    const d = B.drink($('ck').value), x = $('cs').value === 'x', s = x ? ['Otra', Math.round($('cml').value * 10)] : d.sizes[$('cs').value];
    save(d.id, s[0], s[1], $('cd').value, Math.round($('cn').value) || 1);
  };

  // ---------- vistas ----------
  // Cada pantalla es un paso del historial: el gesto de volver del móvil funciona.
  function go(v, who) {
    const h = '#' + (who && who !== me ? 'persona-' + who : v);
    if (location.hash === h) return scrollTo({ top: 0, behavior: 'smooth' });
    history.replaceState({ y: scrollY }, ''); history.pushState(null, '', h); show(v, who);
  }
  addEventListener('popstate', e => {
    if (!me) return;
    const h = location.hash.slice(1), w = h.startsWith('persona-') && h.slice(8);
    if (people[w]) show('tarjeta', w); else show(['apuntar', 'grupo', 'tarjeta'].includes(h) ? h : 'inicio');
    scrollTo(0, e.state?.y || 0);
  });
  function show(v, who) {
    view = v; target = null; person = v === 'tarjeta' ? who || me : null; limit = 30;
    for (const x of ['inicio', 'apuntar', 'grupo', 'tarjeta']) $('v-' + x).hidden = x !== v;
    const tab = person && person !== me ? 'grupo' : v;
    for (const b of document.querySelectorAll('nav button')) b.dataset.v === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    if (v === 'inicio') { seenNow = new Set(seenIds); renderQuick(); }
    render(); scrollTo(0, 0);
  }
  document.querySelector('nav').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
  $('me').onclick = () => go('tarjeta');

  function render() {
    if (!me) return;
    const list = mine(), t = today(), hoy = list.filter(e => e.d === t);
    $('navme').innerHTML = face(me);
    $('me').innerHTML = `${face(me)}<div><b>${people[me]}</b><span>${loaded ? `${L(B.ml(list))} en ${t < B.YEAR ? 'pruebas' : B.YEAR}, hoy ${hoy.length}` : ''}</span></div>`;
    $('notice').hidden = !(t < B.YEAR || t > '2027-12-31');
    $('notice').textContent = t < B.YEAR ? 'Ensayo: lo que apuntes antes del 1 de enero no cuenta para 2027.' : '2027 ha terminado. Si se te olvidó algo, añádelo con «Otro día».';
    $('wrapbtn').hidden = !wrapOpen();
    for (const b of document.querySelectorAll('[data-k]')) {
      const d = B.drink(b.dataset.k), n = hoy.filter(e => e.k === d.id && e.m === d.sizes[b.dataset.i][0]).length, i = b.querySelector('i');
      i.hidden = !n || !!target; i.textContent = n;
      b.disabled = t > '2027-12-31';
    }
    renderAsks();
    const fresh = unseen();
    $('newn').hidden = !fresh; $('newn').textContent = fresh > 99 ? '99+' : fresh;
    if (view === 'apuntar') renderFor();
    if (view === 'inicio') { renderOffer(); renderSum(); renderFeed(); }
    if (view === 'grupo') renderGroup();
    if (view === 'tarjeta') renderCard();
  }
  const mix = items => { const t = B.ml(items) || 1; return `<div class="mix">${B.DRINKS.map(d => { const v = B.ml(items.filter(e => e.k === d.id)); return v ? `<i style="width:${v / t * 100}%;background:${d.color}"></i>` : ''; }).join('')}</div>`; };
  const kindBars = list => { const g = B.DRINKS.map(d => { const x = list.filter(e => e.k === d.id); return { d, n: x.length, ml: B.ml(x) }; }).sort((a, b) => b.ml - a.ml), mx = g[0].ml || 1; return `<ul class="bars">${g.map(x => `<li>${x.d.many}<div>${x.ml ? `<i style="width:${x.ml / mx * 100}%;background:${x.d.color}"></i>` : ''}</div><span>${x.n} · ${L(x.ml)}</span></li>`).join('')}</ul>`; };
  const monthBars = list => { const m = B.months(list), mx = Math.max(...m) || 1; return `<div class="months">${m.map((v, i) => `<div title="${MONTHS[i]}: ${L(v)}"><span>${v ? nf(v / 1000, v < 9950 ? 1 : 0) : ''}</span><i style="height:${v / mx * 120}px"></i><b>${MONTHS[i][0].toUpperCase()}</b></div>`).join('')}</div>`; };
  const icon = e => { const d = B.drink(e.k); return pic(d, d.sizes.find(s => s[0] === e.m) || d.sizes[0]); };
  const when = e => { const t = today(), h = B.dayOf(new Date(e.t)) === e.d ? ', ' + new Date(e.t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : ''; return (e.d === t ? 'Hoy' : longDay(e.d)) + h; };
  const row = (e, own) => `<li>${icon(e)}<div>${B.drink(e.k).one}, ${esc(e.m.toLowerCase())}<small>${cl(e.ml)}. ${when(e)}</small></div>${own ? `<button type="button" data-del="${esc(e.id)}">Borrar</button>` : ''}</li>`;

  function renderGroup() {
    const list = season(), days = B.elapsed(today());
    $('v-grupo').innerHTML = `<div class="total"><h2 class="sr">Total del grupo</h2><div class="num">${L(B.ml(list))}</div><p>${drinks(list.length)} entre los ${B.PEOPLE.length}${days && list.length ? `, ${L(B.ml(list) / days)} al día` : ''}</p></div>
      <section><h2>Las tarjetas</h2><div class="cards">${B.ranking(list).map((p, i) => `<button type="button" class="card${p.id === me ? ' mine' : ''}" data-who="${p.id}"><div class="top">${face(p.id)}<span>${p.name}</span>${p.n ? i + 1 + 'º' : ''}</div><div class="num">${L(p.ml)}</div><p>${p.n ? drinks(p.n) : 'Aún nada'}</p>${mix(p.items)}</button>`).join('')}</div></section>
      <section><h2>Qué bebemos</h2>${kindBars(list)}</section>
      ${days ? `<section><h2>Litros por mes</h2>${monthBars(list)}</section>` : ''}`;
  }
  function sent() { // lo que he mandado a otros y sigue pendiente, o me han rechazado esta semana
    const l = props.filter(p => p.from === me && B.inSeason(p, today()) && (p.state === 'espera' || p.state === 'no' && now() - p.t < 7 * 864e5)).slice(0, 20);
    return l.length ? `<section><h2>Enviadas a otros</h2><ul class="log">${l.map(p => `<li>${icon(p)}<div>${people[p.to]}: ${B.drink(p.k).one.toLowerCase()}, ${esc(p.m.toLowerCase())}<small>${p.state === 'no' ? 'La ha rechazado' : 'Esperando a que acepte'}</small></div>${p.state === 'espera' ? `<button type="button" data-cancel="${esc(p.id)}">Cancelar</button>` : ''}</li>`).join('')}</ul></section>` : '';
  }
  $('v-grupo').onclick = e => { const b = e.target.closest('[data-who]'); if (b) go('tarjeta', b.dataset.who); };
  function renderCard() {
    const w = person, own = w === me, list = season().filter(e => e.who === w), s = B.summary(list, today());
    $('v-tarjeta').innerHTML = `<div class="total" style="background:var(--deep)">${own ? '' : '<button type="button" class="back" data-act="back">‹ Volver</button>'}<div class="hello">${own ? `<button type="button" class="who big${faces[me] ? ' img' : ''}" data-act="face" aria-label="Cambiar tu foto de perfil">${faces[me] ? `<img src="${faces[me]}" alt="">` : people[me][0]}</button>` : face(w, 'span', 'big')}<div><h2>${people[w]}</h2>${own ? `<button type="button" data-act="face">${faces[me] ? 'Cambiar foto' : 'Poner foto'}</button>${faces[me] ? '<button type="button" data-act="noface">Quitar</button>' : ''}` : ''}</div></div><div class="num">${L(s.ml)}</div><p>${drinks(s.n)}</p></div>
      ${own ? '' : `<button type="button" class="main give" data-act="give">Apuntarle una copa</button>`}
      <section><h2>${own ? 'Tus números' : 'Sus números'}</h2><div class="tiles">
        <div class="hot"><div class="num">${B.streak(list, today())}</div><p>${B.streak(list, today()) === 1 ? 'día seguido' : 'días seguidos'} sin beber</p></div><div><div class="num">${s.dry}</div><p>${s.dry === 1 ? 'día' : 'días'} sin beber en total</p></div>
        ${own ? `<div><div class="num">${euros(B.spent(list.filter(e => e.d.slice(0, 7) === today().slice(0, 7))))}</div><p>gasto estimado este mes</p></div><div><div class="num">${euros(B.spent(list))}</div><p>gasto estimado en ${today() < B.YEAR ? 'el ensayo' : B.YEAR}</p></div>` : ''}</div>
        ${own ? `<details><summary>Cómo se calcula el gasto</summary><p>Precios orientativos en barra de bares de Madrid, a enero de 2027. En terraza o discoteca suele ser más caro. Cuenta todo lo que has apuntado, aunque te invitaran.</p>${B.DRINKS.map(d => `<p><b>${d.one}:</b> ${d.sizes.map(z => `${z[0].toLowerCase()} ${z[3].toLocaleString('es-ES', { minimumFractionDigits: 2 })} €`).join(', ')}.</p>`).join('')}</details>` : ''}</section>
      ${own ? avisoCard() + sent() : ''}
      <section><h2>Por bebida</h2>${kindBars(list)}</section>
      ${B.elapsed(today()) ? `<section><h2>Litros por mes</h2>${monthBars(list)}</section>` : ''}
      <section><h2>Todo lo apuntado</h2>${list.length ? `<ul class="log">${list.slice(0, limit).map(e => row(e, own)).join('')}</ul>${list.length > limit ? '<div class="row" style="margin-top:12px"><button type="button" data-act="more">Ver más</button></div>' : ''}` : `<p class="empty">${own ? 'Toca un vaso en «Apuntar» y aparecerá aquí.' : 'Todavía no ha apuntado nada.'}</p>`}</section>
      ${own ? `<section class="row"><button type="button" data-act="csv">Descargar copia</button><button type="button" data-act="out">Cambiar de usuario</button></section>` : ''}
      ${wrapOpen() || !own ? '' : '<p class="empty">El Wrap se abre el 31 de diciembre de 2027.</p>'}`;
  }
  // ---------- copas que me apuntan otros ----------
  const asks = () => props.filter(p => p.to === me && p.state === 'espera' && B.inSeason(p, today()));
  function renderAsks() {
    const list = asks(); $('asks').hidden = !list.length;
    $('asks').innerHTML = list.slice(0, 3).map(p => `<div class="ask">${face(p.from)}<p>${people[p.from]} te apunta: ${B.drink(p.k).one.toLowerCase()}, ${esc(p.m.toLowerCase())} (${cl(p.ml)}), ${p.d === today() ? 'hoy' : 'el ' + longDay(p.d)}</p><div class="row"><button type="button" data-no="${esc(p.id)}">Rechazar</button><button type="button" class="main" data-si="${esc(p.id)}">Aceptar</button></div></div>`).join('') + (list.length > 3 ? `<p>Y ${list.length - 3} más después de estas.</p>` : '');
  }
  $('asks').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const p = asks().find(p => p.id === (b.dataset.si || b.dataset.no)); if (!p) return;
    const yes = !!b.dataset.si, { id, k, m, ml, d, t } = p;
    store.add(me, id, yes ? { k, m, ml, d, t, b: p.from } : { no: 1, d, t }).catch(err => { console.error(err); toast('No se ha podido guardar tu respuesta. Inténtalo otra vez.', null, true); });
    toast(yes ? 'Aceptada: ' + B.drink(k).one.toLowerCase() + ', ' + m.toLowerCase() : 'Rechazada. No cuenta.', null, false, yes ? id : null);
  };

  // ---------- avisos en el móvil ----------
  const avisoText = { instalar: 'Para recibir avisos en iPhone: Compartir, «Añadir a pantalla de inicio», y entra desde ese icono.', imposible: 'Este navegador no admite avisos.', bloqueado: 'Los avisos están bloqueados. Actívalos en los ajustes del móvil, en la parte de notificaciones.', si: 'Activados: te avisa cuando te apuntan una copa, alguien publica en el muro o comentan en lo tuyo.', no: 'Te avisa cuando te apuntan una copa, alguien publica en el muro o comentan en lo tuyo, aunque la tengas cerrada.' };
  function renderOffer() {
    const st = Avisos.state(me), on = (st === 'no' || st === 'instalar') && !store.demo && !keep.get('barra-avisos-no-' + me);
    $('offer').hidden = !on; if (!on) return;
    $('offer').innerHTML = `<p>${st === 'no' ? '¿Quieres avisos en el móvil? ' : ''}${avisoText[st]}</p><div class="row"><button type="button" data-a="no">${st === 'no' ? 'Ahora no' : 'Entendido'}</button>${st === 'no' ? '<button type="button" class="main" data-a="si">Activar avisos</button>' : ''}</div>`;
  }
  const avisoCard = () => { const st = store.demo ? '' : Avisos.state(me); return st ? `<section><h2>Avisos en este móvil</h2><p>${avisoText[st]}</p>${st === 'si' ? '<div class="row"><button type="button" data-act="avtest">Probar</button><button type="button" data-act="avoff">Desactivar</button></div>' : st === 'no' ? '<div class="row"><button type="button" class="main" data-act="avon">Activar avisos</button></div>' : ''}</section>` : ''; };
  async function avisosOn() {
    const who = me;
    try { toast(await Avisos.enable(store, who) ? 'Avisos activados en este móvil' : 'No has dado permiso para los avisos.'); }
    catch (err) { console.error(err); toast('No se han podido activar los avisos. Inténtalo otra vez.', null, true); }
    render();
  }
  $('offer').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'si') avisosOn(); else { keep.set('barra-avisos-no-' + me, 1); renderOffer(); } };

  // ---------- resumen de hoy y del mes ----------
  function renderSum() {
    const t = today(), list = season(), box = (name, l) => {
      const k = B.top(B.group(l, e => e.k), 'n');
      return `<div><h3>${name}</h3><div class="num">${L(B.ml(l))}</div><p>${l.length ? `${drinks(l.length)}. Lo que más: ${B.drink(k.k).many.toLowerCase()}` : 'Nadie ha apuntado nada'}</p>${B.ranking(l).filter(p => p.n).slice(0, 3).map((p, i) => `<button type="button" data-who="${p.id}">${face(p.id)}<span>${i + 1}. ${p.name}</span>${L(p.ml)}</button>`).join('')}</div>`;
    };
    const mes = MONTHS[+t.slice(5, 7) - 1];
    $('sum').innerHTML = `<div class="sum">${box('Hoy', list.filter(e => e.d === t))}${box(mes[0].toUpperCase() + mes.slice(1), list.filter(e => e.d.slice(0, 7) === t.slice(0, 7)))}</div>`;
  }
  $('sum').onclick = e => { const b = e.target.closest('button'); if (b) go('tarjeta', b.dataset.who); };

  // ---------- muro ----------
  // Visto o no, en este móvil. seenIds se va llenando al pasar por pantalla; seenNow es la foto fija
  // al entrar en Inicio, para que las entradas no cambien de sitio mientras se leen.
  const seenKey = e => e.id + (e.f ? 'f' : '') + (e.x ? 'x' : '');
  function isSeen(e, set) { return e.who === me || e.t < seenBase || set.has(seenKey(e)); }
  const unseen = () => { // entradas y comentarios que no he visto, más lo que tengo por aceptar
    const list = season();
    return [...list, ...B.commentsOf({ items: list }, coms)].filter(e => !isSeen(e, seenIds)).length + asks().length;
  };
  function loadSeen() {
    let v = null; try { v = JSON.parse(keep.get('barra-visto-' + me)); } catch {}
    seenBase = Math.max(v?.base || +now() - 864e5, +now() - 30 * 864e5);
    seenIds = new Set(v?.ids || []); seenNow = new Set(seenIds);
  }
  let seenTimer;
  const passing = new IntersectionObserver(list => {
    if (document.hidden || $('wrap').open) return;
    let more = false;
    for (const { target: a, isIntersecting } of list) if (isIntersecting) { passing.unobserve(a); for (const k of a.dataset.keys.split(' ')) { seenIds.add(k); more = true; } }
    if (!more) return;
    clearTimeout(seenTimer);
    seenTimer = setTimeout(() => {
      if (!me) return;
      const live = new Set([...all, ...[...coms.values()].flat()].filter(e => e.t >= seenBase).map(seenKey));
      keep.set('barra-visto-' + me, JSON.stringify({ base: seenBase, ids: [...seenIds].filter(k => live.has(k)) }));
      const n = unseen(); $('newn').hidden = !n; $('newn').textContent = n;
    }, 900);
  }, { threshold: .25 });
  const urls = new Map(); // id de foto -> dirección local, una vez cargada
  const ago = t => { const m = Math.floor((now() - t) / 6e4); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h` : longDay(B.dayOf(new Date(t))); };
  function renderFeed() {
    // Un comentario sin ver devuelve la entrada arriba, ordenada por lo último que ha pasado en ella.
    const freshT = p => Math.max(0, ...[...p.items, ...B.commentsOf(p, coms)].filter(e => !isSeen(e, seenNow)).map(e => e.t || 1)), isNew = p => freshT(p) > 0;
    const every = B.feed(season()), news = every.filter(isNew).sort((a, b) => freshT(b) - freshT(a)), posts = [...news, ...every.filter(p => !isNew(p))];
    const head = i => i === 0 && news.length ? `<h3 class="feedh">Nuevo para ti <i>${news.length}</i></h3>` : i === news.length ? `<h3 class="feedh">${news.length ? 'Ya visto' : 'Lo último del grupo'}</h3>` : '';
    $('feed').innerHTML = `${posts.slice(0, limit).map((p, n) => {
      const e = p.items[0], kinds = B.group(p.items, i => i.k + '|' + i.m), other = B.dayOf(new Date(e.t)) !== e.d;
      return `${head(n)}<article class="post${n < news.length ? ' new' : ''}" data-keys="${esc([...p.items, ...B.commentsOf(p, coms)].map(seenKey).join(' '))}">${face(p.who, 'button')}<div>
        <p class="by"><button type="button" class="name" data-who="${p.who}"><b>${people[p.who] || ''}</b></button><small>${ago(p.t)}${other ? ', del ' + longDay(e.d) : ''}${e.b ? '. Se la apuntó ' + people[e.b] : ''}</small></p>
        ${e.x ? `<p class="txt">${esc(e.x)}</p>` : ''}
        ${e.f ? `<button type="button" class="zoomable" data-zoom="${e.f}"><img class="pic" data-f="${e.f}" ${urls.has(e.f) ? `src="${urls.get(e.f)}"` : ''} style="aspect-ratio:${e.r}" alt="Foto de ${people[p.who]}"></button>` : ''}
        ${kinds.map(g => `<p class="what">${icon(g.items[0])}<span>${g.n > 1 ? g.n + ' × ' : ''}${B.drink(g.items[0].k).one}, ${esc(g.items[0].m.toLowerCase())} <small>${cl(g.ml)}</small></span></p>`).join('')}
        ${reacts(p)}${thread(p)}<div class="acts"><button type="button" data-pick="${esc(e.id)}" aria-expanded="${isPicking(p)}">${isPicking(p) ? 'Cerrar' : 'Reaccionar'}</button><button type="button" data-com="${esc(e.id)}">Comentar</button>${p.who === me ? `<button type="button" data-post="${esc(e.id)}">${e.f || e.x ? 'Editar' : 'Añadir foto o texto'}</button>` : ''}</div>${isPicking(p) ? picker(p) : ''}</div></article>`;
    }).join('') || '<p class="empty" style="padding-top:20px">Aquí saldrá lo que vaya apuntando el grupo. Estrénalo tú.</p>'}${posts.length > limit ? '<div class="row" style="margin-top:14px"><button type="button" data-more>Ver más</button></div>' : ''}`;
    for (const a of $('feed').querySelectorAll('.new')) passing.observe(a);
    for (const i of $('feed').querySelectorAll('img:not([src])')) seen.observe(i);
  }
  // Reacciones: los nombres se ven siempre, sin tener que tocar nada.
  const isPicking = p => p.items.some(i => i.id === picking);
  const myReaction = p => B.reactionsOf(p, rxs).find(r => r.who === me)?.g;
  const reacts = p => {
    const l = B.reactionsOf(p, rxs), own = myReaction(p);
    return l.length ? `<div class="rx">${B.REACTIONS.filter(([g]) => l.some(r => r.g === g)).map(([g, name]) => `<button type="button" data-g="${g}" data-on="${esc(p.items[0].id)}" aria-pressed="${g === own}"><span role="img" aria-label="${name}">${g}</span>${l.filter(r => r.g === g).map(r => r.who === me ? 'Tú' : people[r.who]).join(', ')}</button>`).join('')}</div>` : '';
  };
  function thread(p) { // los tres últimos y siempre los que no he visto; el resto, a un toque
    const l = B.commentsOf(p, coms); if (!l.length) return '';
    const isFresh = c => !isSeen(c, seenNow), first = l.findIndex(isFresh), open = p.items.some(i => unfolded.has(i.id));
    const from = open ? 0 : Math.max(0, Math.min(l.length - 3, first < 0 ? l.length : first));
    return `<ul class="coms">${from ? `<li><button type="button" data-unfold="${esc(p.items[0].id)}">Ver los ${l.length} comentarios</button></li>` : ''}${l.slice(from).map(c => `<li${isFresh(c) ? ' class="fresh"' : ''}><b>${people[c.who]}</b> ${esc(c.text)} <small>${ago(c.t)}</small>${c.who === me ? ` <button type="button" class="del" data-delcom="${esc(c.id)}">Borrar</button>` : ''}</li>`).join('')}</ul>`;
  }
  const postOf = id => B.feed(season()).find(p => p.items.some(i => i.id === id));
  let commenting = null;
  function openComment(id) {
    const p = postOf(id); if (!p) return;
    commenting = id; $('cowhat').textContent = p.who === me ? 'En tu publicación' : 'En la publicación de ' + people[p.who]; $('cotext').value = '';
    $('comment').showModal(); $('cotext').focus();
  }
  const comBad = err => { console.error(err); toast('No se ha podido guardar el comentario. Inténtalo otra vez.', null, true); };
  $('cocancel').onclick = () => $('comment').close();
  $('coform').onsubmit = e => {
    const text = $('cotext').value.trim(), p = postOf(commenting), who = me;
    if (!text) { e.preventDefault(); return; }
    if (!p) return toast('Esa publicación ya no existe.', null, true);
    const i = p.items.find(i => i.id === commenting), to = [...new Set([p.who, ...B.commentsOf(p, coms).map(c => c.who)])].filter(w => w !== who);
    store.add(who, 'c' + newId(), { c: i.id, x: text, d: i.d, t: +now() }).then(() => notify(to, `${people[who]} ha comentado${p.who === who ? ' en su publicación' : ''}`, text, 'c' + i.id), comBad);
    toast('Comentario publicado');
  };
  function dropComment(id) {
    const [on, c] = [...coms].flatMap(([on, l]) => l.map(c => [on, c])).find(([, c]) => c.id === id && c.who === me) || [], who = me; if (!c) return;
    store.remove(who, { id, d: c.d }).catch(comBad);
    toast('Comentario borrado', () => store.add(who, id, { c: on, x: c.text, d: c.d, t: c.t }).catch(comBad));
  }
  const picker = p => `<div class="pick" role="group" aria-label="Elige una reacción">${B.REACTIONS.map(([g, name]) => `<button type="button" data-g="${g}" data-on="${esc(p.items[0].id)}" aria-label="${name}" aria-pressed="${g === myReaction(p)}">${g}</button>`).join('')}</div>`;
  function react(id, g) { // la misma otra vez la quita; otra distinta la cambia
    const p = postOf(id); if (!p) return;
    const had = p.items.filter(i => (rxs.get(i.id) || []).some(r => r.who === me)), off = myReaction(p) === g, i = had[0] || p.items[0];
    picking = null;
    const jobs = (off ? had : had.slice(1)).map(i => store.remove(me, { id: 'r' + i.id, d: i.d }));
    if (!off) jobs.push(store.add(me, 'r' + i.id, { v: i.id, g, d: i.d, t: +now() }));
    Promise.all(jobs).catch(err => { console.error(err); toast('No se ha podido guardar tu reacción. Inténtalo otra vez.', null, true); });
    renderFeed();
  }
  const loading = new Map();
  function photoUrl(id) {
    if (urls.has(id)) return Promise.resolve(urls.get(id));
    if (!loading.has(id)) loading.set(id, store.photo(id).then(b => { if (b) urls.set(id, URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }))); return urls.get(id); }).finally(() => loading.delete(id)));
    return loading.get(id);
  }
  const seen = new IntersectionObserver(list => { // solo se descargan las fotos que se van a ver
    for (const { target: i, isIntersecting } of list) if (isIntersecting) {
      seen.unobserve(i);
      photoUrl(i.dataset.f).then(u => { for (const x of document.querySelectorAll(`img[data-f="${i.dataset.f}"]`)) if (u) x.src = u; else x.hidden = true; }, err => { console.error(err); i.alt = 'La foto no se ha podido cargar'; });
    }
  }, { rootMargin: '500px' });
  $('zoom').onclick = () => $('zoom').close();
  $('feed').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.who) return go('tarjeta', b.dataset.who);
    if (b.dataset.zoom) { const u = urls.get(b.dataset.zoom); if (u) { $('zimg').src = u; $('zimg').alt = b.firstElementChild.alt; $('zoom').showModal(); } return; }
    if (b.dataset.com) return openComment(b.dataset.com);
    if (b.dataset.unfold) { unfolded.add(b.dataset.unfold); return renderFeed(); }
    if (b.dataset.delcom) return dropComment(b.dataset.delcom);
    if (b.dataset.g) return react(b.dataset.on, b.dataset.g);
    if (b.dataset.pick) { const open = b.getAttribute('aria-expanded') === 'true'; picking = open ? null : b.dataset.pick; return renderFeed(); }
    if (b.dataset.post) openPost(b.dataset.post); else { limit += 30; renderFeed(); }
  };

  // Reduce la foto en el móvil (y de paso le quita la ubicación) antes de subirla.
  async function shrink(file, square) {
    const src = URL.createObjectURL(file), img = new Image();
    try {
      await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('formato')); img.src = src; });
      if (square) { // perfil: cuadrado centrado
        const n = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 320;
        c.getContext('2d').drawImage(img, (img.naturalWidth - n) / 2, (img.naturalHeight - n) / 2, n, n, 0, 0, 320, 320);
        const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82)); if (!blob) throw new Error('memoria');
        return new Uint8Array(await blob.arrayBuffer());
      }
      for (let side = 1280, q = .76; ; side *= .8, q = .68) {
        const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
        if (!blob) throw new Error('memoria');
        if (blob.size < 320000 || side < 400) return { id: me + '_' + newId(), r: Math.round(c.width / c.height * 1000) / 1000, bytes: new Uint8Array(await blob.arrayBuffer()), url: URL.createObjectURL(blob) };
      }
    } finally { URL.revokeObjectURL(src); }
  }
  let draft = null; // { id, photo }: photo undefined = sin cambios, null = quitar
  const shot = url => { $('pimg').hidden = !url; if (url) $('pimg').src = url; else $('pimg').removeAttribute('src'); $('ppick').textContent = url ? 'Cambiar foto' : 'Añadir foto'; $('pdrop').hidden = !url; };
  function openPost(id) {
    const e = all.find(i => i.id === id && i.who === me); if (!e) return;
    const mineNow = draft = { id, photo: undefined };
    $('pwhat').textContent = `${B.drink(e.k).one}, ${e.m.toLowerCase()} (${cl(e.ml)})`;
    $('ptext').value = e.x || ''; $('pfile').value = ''; $('perr').textContent = ''; $('psend').disabled = false; $('pick').hidden = false; shot(null);
    if (e.f) photoUrl(e.f).then(u => { if (draft === mineNow && draft.photo === undefined) shot(u); }).catch(() => {});
    store.photosOn().then(on => { if (draft === mineNow && !on) { $('pick').hidden = true; $('perr').textContent = 'Las fotos aún no están activadas. De momento, solo texto.'; } });
    $('post').showModal();
  }
  $('pfile').onchange = async () => {
    const file = $('pfile').files[0], d = draft; if (!file) return;
    $('perr').textContent = ''; $('psend').disabled = true; $('ppick').textContent = 'Preparando la foto…';
    try { const p = await shrink(file); if (draft === d) { d.photo = p; shot(p.url); } }
    catch (err) { console.error(err); if (draft === d) { shot($('pimg').getAttribute('src')); $('perr').textContent = 'Esa foto no se puede abrir. Prueba con otra.'; } }
    if (draft === d) $('psend').disabled = false;
  };
  $('pdrop').onclick = () => { draft.photo = null; $('pfile').value = ''; shot(null); };
  $('pcancel').onclick = () => $('post').close();
  $('post').onclose = () => { draft = null; };
  $('pform').onsubmit = () => {
    const d = draft, e = all.find(i => i.id === d.id && i.who === me), text = $('ptext').value.trim(); if (!e) return toast('Esa consumición ya no existe.', null, true);
    if (d.photo === undefined && text === (e.x || '')) return;
    if (d.photo) urls.set(d.photo.id, d.photo.url);
    const sent = store.post(me, e, text, d.photo), who = me;
    if (!e.f && !e.x && (d.photo || text)) sent.then(() => notify(B.PEOPLE.map(p => p.id).filter(p => p !== who), people[who] + ' ha publicado en el muro', text || 'Ha subido una foto.', e.id), () => {});
    sent.catch(err => { console.error(err); toast('No se ha podido publicar. Inténtalo otra vez.', null, true); });
    if (view !== 'inicio') go('inicio');
    toast('Publicado en el muro');
  };

  const faceBad = err => { console.error(err); toast('No se ha podido cambiar la foto. Prueba con otra.', null, true); };
  $('avfile').onchange = async () => {
    const file = $('avfile').files[0], who = me; $('avfile').blur(); if (!file) return;
    try { const bytes = await shrink(file, true); $('avfile').value = ''; store.face(who, bytes).catch(faceBad); toast('Foto de perfil cambiada'); } catch (err) { faceBad(err); }
  };
  $('v-tarjeta').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'back') return history.back();
    if (b.dataset.act === 'avon') return avisosOn();
    if (b.dataset.act === 'avoff') { await Avisos.disable(store, me).catch(err => console.error(err)); toast('Avisos desactivados en este móvil'); return render(); }
    if (b.dataset.act === 'avtest') { toast('Enviado. Debería llegarte en unos segundos.'); return void notify([me], 'Barra Libre', 'Los avisos funcionan en este móvil.', 'prueba'); }
    if (b.dataset.act === 'give') { const w = person; go('apuntar'); target = w; return render(); }
    if (b.dataset.cancel) { const p = props.find(p => p.id === b.dataset.cancel && p.from === me); if (p) store.remove(me, { id: p.id, d: p.d }).catch(err => { console.error(err); toast('No se ha podido cancelar. Inténtalo otra vez.', null, true); }); return; }
    if (b.dataset.act === 'face') return $('avfile').click();
    if (b.dataset.act === 'noface') return void store.face(me, null).catch(faceBad);
    if (b.dataset.del) {
      const x = all.find(i => i.id === b.dataset.del && i.who === me), who = me; if (!x) return;
      const { id, who: _, f, r, ...data } = x, bad = err => { console.error(err); toast('No se ha podido cambiar. Inténtalo otra vez.', null, true); };
      b.disabled = true;
      // La foto se borra con la consumición; se guarda un momento por si se pulsa Deshacer.
      const bytes = f ? await Promise.race([store.photo(f).catch(() => null), new Promise(ok => setTimeout(ok, 2000))]) : null;
      store.remove(who, x).catch(bad);
      toast(B.drink(x.k).one + ' borrada', () => { store.add(who, id, data).catch(bad); if (bytes) store.post(who, { ...data, id }, data.x, { id: f, r, bytes }).catch(bad); });
    } else if (b.dataset.act === 'more') { limit += 100; renderCard(); }
    else if (b.dataset.act === 'out') { if (store.demo || navigator.onLine) { await Avisos.disable(store, me).catch(err => console.error(err)); store.logout(); } else toast('Sin conexión no puedes cambiar de usuario.', null, true); }
    else if (b.dataset.act === 'csv') {
      const q = v => '"' + String(v).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&") + '"';
      const csv = '\ufeffQuién;Día;Bebida;Medida;Centilitros\n' + all.map(e => [q(people[e.who] || e.who), e.d, B.drink(e.k).one, q(e.m), String(e.ml / 10).replace('.', ',')].join(';')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'barra-libre-' + today() + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  };

  // ---------- wrap ----------
  const C = { blue: ['#1c3fc4', '#fff'], red: ['#c81f26', '#fff'], sun: ['#ffc526', '#121a3d'], wine: ['#6d0f34', '#fff'], white: ['#fff', '#121a3d'], ink: ['#121a3d', '#fff'] };
  const art = (k, m) => { const d = B.drink(k), s = d.sizes.find(s => s[0] === m) || d.sizes[0]; return `<div class="art">${pic(d, s)}</div>`; };
  const li = (a, b, svg = '') => `<li>${svg}<b>${a}</b><span>${b}</span></li>`;
  const times = (n, one, more) => nf(n, n < 10 ? 1 : 0) + ' ' + (nf(n, 1) === '1' ? one : more);
  function slidesMe() {
    const list = mine(), s = B.summary(list, today()), rank = B.ranking(season()), pos = rank.findIndex(p => p.id === me) + 1;
    if (!s.n) return [['blue', `<h2>${people[me]}, este año no has apuntado nada</h2><p>O año ejemplar o se te ha olvidado. Mira el del grupo.</p>`]];
    const [sk, sm] = s.size.k.split('|'), [, mo] = s.month.k.split('-');
    return [
      ['blue', `<h2>${people[me]}, este es tu 2027 en la barra</h2>${art(sk, sm)}<p>Del 1 de enero al 31 de diciembre, copa a copa.</p>`],
      ['red', `<h2>Te has bebido</h2><div class="huge">${L(s.ml, 1)}</div><p>Son ${times(s.ml / 5000, 'garrafa', 'garrafas')} de 5 litros, en ${drinks(s.n)}.</p>`],
      ['sun', `<h2>Lo tuyo ha sido ${['vermut', 'vino', 'tinto', 'chupito'].includes(s.kind.k) ? 'el' : 'la'} ${B.drink(s.kind.k).one.toLowerCase()}</h2>${art(s.kind.k)}<p>${many(s.kind.n, B.drink(s.kind.k))} en todo el año. Lo que más has pedido: ${B.drink(sk).one.toLowerCase()}, ${esc(sm.toLowerCase())} (${s.size.n} veces).</p>`],
      ['white', `<h2>La cuenta completa</h2><ul>${s.kinds.map(x => li(many(x.n, B.drink(x.k)), L(x.ml), icon(x.items[0]))).join('')}</ul>`],
      ['wine', `<h2>Tu gran día fue el ${longDay(s.day.k)}</h2><div class="many">${s.day.items.slice(0, 24).map(icon).join('')}</div><p>${s.day.n === 1 ? 'Una consumición' : s.day.n + ' consumiciones'}, ${L(s.day.ml)}. ¿Te acuerdas?</p>`],
      ['blue', `<h2>Tu mes fue ${MONTHS[mo - 1]}</h2><div class="huge">${L(s.month.ml, 1)}</div><p>Y tu día de la semana, los ${DAYS[s.week.k]}, con ${L(s.week.ml)}.</p>`],
      ['sun', `<h2>Días sin probar gota</h2><div class="huge">${s.dry}</div><p>De ${B.elapsed(today())} días. Tu hígado te lo agradece.</p>`],
      ['red', `<h2>En el grupo has quedado</h2><div class="huge">${pos}º</div><p>${pos === 1 ? 'Nadie ha bebido más que tú.' : `A ${L(rank[pos - 2].ml - s.ml)} de ${rank[pos - 2].name}.`}</p>`],
    ];
  }
  function slidesAll() {
    const list = season(), s = B.summary(list, today()); if (!s.n) return [['ink', '<h2>El grupo no ha apuntado nada en 2027</h2>']];
    const rank = B.ranking(list), mo = +s.month.k.slice(5) - 1, crew = B.group(s.day.items, e => e.who).length;
    return [
      ['ink', `<h2>Y ahora, el grupo entero</h2><div class="many">${B.DRINKS.map(d => pic(d, d.sizes[1])).join('')}</div><p>${B.PEOPLE.map(p => p.name).join(', ').replace(/, (\w+)$/, ' y $1')}.</p>`],
      ['red', `<h2>Entre todos nos hemos bebido</h2><div class="huge">${L(s.ml, s.ml < 1e5 ? 1 : 0)}</div><p>Son ${times(s.ml / 50000, 'barril', 'barriles')} de 50 litros, en ${drinks(s.n)}.</p>`],
      ['white', `<h2>Qué nos ha gustado</h2><ul>${s.kinds.map(x => li(many(x.n, B.drink(x.k)), L(x.ml), icon(x.items[0]))).join('')}</ul>`],
      ['sun', `<h2>Quién manda en cada bebida</h2><ul>${B.champions(list).map(c => li(c.best.name, many(c.best.n, c.drink), pic(c.drink, c.drink.sizes[0]))).join('')}</ul>`],
      ['wine', `<h2>El día más grande: ${longDay(s.day.k)}</h2><div class="huge">${L(s.day.ml, 1)}</div><p>${crew === 1 ? 'Obra de una sola persona' : 'Entre ' + crew + ' de nosotros'}. El mes más fuerte fue ${MONTHS[mo]}, con ${L(s.month.ml)}.</p>`],
      ['blue', `<h2>Clasificación final 2027</h2><ol>${rank.map((p, i) => li(`${i + 1}. ${p.name}`, L(p.ml), face(p.id))).join('')}</ol>`],
    ];
  }
  let slides = [], at = 0, part = 'yo';
  function openWrap(p) { part = p; slides = p === 'yo' ? slidesMe() : slidesAll(); at = 0; paint(); if (!$('wrap').open) $('wrap').showModal(); }
  function paint() {
    const [c, html] = slides[at], w = $('wrap'), old = $('slide'), el = old.cloneNode(false); // nodo nuevo: repite la animación
    w.style.setProperty('--bg', C[c][0]); w.style.setProperty('--fg', C[c][1]);
    el.innerHTML = html; old.replaceWith(el);
    $('bars').innerHTML = slides.map((_, i) => `<i class="${i <= at ? 'on' : ''}"></i>`).join('');
    const last = at === slides.length - 1;
    $('wprev').disabled = !at && part === 'yo'; $('wprev').style.visibility = $('wprev').disabled ? 'hidden' : '';
    $('wnext').textContent = !last ? 'Siguiente' : part === 'yo' ? 'Ver el del grupo' : 'Cerrar';
  }
  const next = () => { if (at < slides.length - 1) { at++; paint(); } else if (part === 'yo') openWrap('grupo'); else $('wrap').close(); };
  const prev = () => { if (at) { at--; paint(); } else if (part === 'grupo') { openWrap('yo'); at = slides.length - 1; paint(); } };
  $('wrapbtn').onclick = () => openWrap('yo'); $('wnext').onclick = next; $('wprev').onclick = prev; $('wclose').onclick = () => $('wrap').close();
  $('wrap').onkeydown = e => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); };

  // Si la aplicación se queda abierta de un día para otro, los contadores de hoy se ponen a cero.
  let day = today(); const tick = () => { if (today() !== day) { day = today(); render(); } };
  setInterval(tick, 30000); document.addEventListener('visibilitychange', () => {
    tick(); if (document.hidden || !me || view !== 'inicio') return;
    seenNow = new Set(seenIds); render();
  });
})();
