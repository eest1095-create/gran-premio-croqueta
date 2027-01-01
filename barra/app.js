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

  const pic = (d, s) => glass(s[2], d.id, s[3] || d.color);
  let me = null, all = [], loaded = false, view = 'apuntar', stop = null, limit = 30;
  const season = () => all.filter(e => B.inSeason(e, today()));
  const mine = () => season().filter(e => e.who === me);
  const wrapOpen = () => today() >= B.YEAR + '-12-31';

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
    if (stop) stop(); stop = null; loaded = false; all = [];
    me = people[who] ? who : null;
    $('loading').hidden = true; $('login').hidden = !!me; $('app').hidden = !me;
    if (!me) { $('toast').hidden = true; return; }
    $('pin').value = ''; $('pinbox').hidden = true;
    sync('Cargando…'); show('apuntar');
    stop = store.watch((docs, meta) => {
      all = B.flatten(docs); loaded = loaded || !meta.cache || docs.length > 0;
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
  $('shelves').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = B.drink(b.dataset.k), s = d.sizes[b.dataset.i];
    b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
    if (navigator.vibrate) navigator.vibrate(25);
    save(d.id, s[0], s[1], today(), 1);
  };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function save(k, m, ml, d, count) {
    const who = me, items = [], failed = err => { console.error(err); toast('No se ha podido guardar. Vuelve a apuntarlo.', null, true); };
    for (let i = 0; i < count; i++) { const id = newId(), e = { k, m, ml, d, t: +now() + i }; items.push({ id, ...e }); store.add(who, id, e).catch(failed); }
    toast(`${count > 1 ? count + ' × ' : ''}${B.drink(k).one}, ${m.toLowerCase()} (${cl(ml)})`, () => items.forEach(e => store.remove(who, e).catch(failed)), false, items[items.length - 1].id);
  }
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
  function show(v) {
    view = v; limit = 30;
    for (const x of ['apuntar', 'muro', 'grupo', 'tarjeta']) $('v-' + x).hidden = x !== v;
    for (const b of document.querySelectorAll('nav button')) b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    render(); scrollTo(0, 0);
  }
  document.querySelector('nav').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); };

  function render() {
    if (!me) return;
    const list = mine(), t = today(), hoy = list.filter(e => e.d === t);
    $('me').innerHTML = `<b>${people[me]}</b><span>${loaded ? `${L(B.ml(list))} en ${t < B.YEAR ? 'pruebas' : B.YEAR}, hoy ${hoy.length}` : ''}</span>`;
    $('notice').hidden = !(t < B.YEAR || t > '2027-12-31');
    $('notice').textContent = t < B.YEAR ? 'Ensayo: lo que apuntes antes del 1 de enero no cuenta para 2027.' : '2027 ha terminado. Si se te olvidó algo, añádelo con «Otro día».';
    $('wrapbtn').hidden = !wrapOpen();
    for (const b of $('shelves').querySelectorAll('button')) {
      const d = B.drink(b.dataset.k), n = hoy.filter(e => e.k === d.id && e.m === d.sizes[b.dataset.i][0]).length, i = b.querySelector('i');
      i.hidden = !n; i.textContent = n;
      b.disabled = t > '2027-12-31';
    }
    if (view === 'muro') renderFeed();
    if (view === 'grupo') renderGroup();
    if (view === 'tarjeta') renderCard();
  }
  const mix = items => { const t = B.ml(items) || 1; return `<div class="mix">${B.DRINKS.map(d => { const v = B.ml(items.filter(e => e.k === d.id)); return v ? `<i style="width:${v / t * 100}%;background:${d.color}"></i>` : ''; }).join('')}</div>`; };
  const kindBars = list => { const g = B.DRINKS.map(d => { const x = list.filter(e => e.k === d.id); return { d, n: x.length, ml: B.ml(x) }; }).sort((a, b) => b.ml - a.ml), mx = g[0].ml || 1; return `<ul class="bars">${g.map(x => `<li>${x.d.many}<div><i style="width:${x.ml / mx * 100}%;background:${x.d.color}"></i></div><span>${x.n} · ${L(x.ml)}</span></li>`).join('')}</ul>`; };
  const monthBars = list => { const m = B.months(list), mx = Math.max(...m) || 1; return `<div class="months">${m.map((v, i) => `<div title="${MONTHS[i]}: ${L(v)}"><span>${v ? nf(v / 1000, 0) : ''}</span><i style="height:${v / mx * 120}px"></i><b>${MONTHS[i][0].toUpperCase()}</b></div>`).join('')}</div>`; };
  const icon = e => { const d = B.drink(e.k); return pic(d, d.sizes.find(s => s[0] === e.m) || d.sizes[0]); };
  const when = e => { const t = today(), h = B.dayOf(new Date(e.t)) === e.d ? ', ' + new Date(e.t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : ''; return (e.d === t ? 'Hoy' : longDay(e.d)) + h; };
  const row = e => `<li>${icon(e)}<div>${B.drink(e.k).one}, ${esc(e.m.toLowerCase())}<small>${cl(e.ml)}. ${when(e)}</small></div><button type="button" data-del="${esc(e.id)}">Borrar</button></li>`;

  function renderGroup() {
    const list = season(), days = B.elapsed(today());
    $('v-grupo').innerHTML = `<div class="total"><h2 class="sr">Total del grupo</h2><div class="num">${L(B.ml(list))}</div><p>${list.length} consumiciones entre los nueve${days && list.length ? `, ${L(B.ml(list) / days)} al día` : ''}</p></div>
      <section><h2>Las tarjetas</h2><div class="cards">${B.ranking(list).map((p, i) => `<article class="card${p.id === me ? ' mine' : ''}"><header><span>${p.name}</span><span>${p.n ? i + 1 + 'º' : ''}</span></header><div class="num">${L(p.ml)}</div><p>${p.n ? p.n + (p.n === 1 ? ' consumición' : ' consumiciones') : 'Aún nada'}</p>${mix(p.items)}</article>`).join('')}</div></section>
      <section><h2>Qué bebemos</h2>${kindBars(list)}</section>
      ${days ? `<section><h2>Litros por mes</h2>${monthBars(list)}</section>` : ''}`;
  }
  function renderCard() {
    const list = mine(), s = B.summary(list, today());
    $('v-tarjeta').innerHTML = `<div class="total" style="background:var(--deep)"><h2 class="sr">Mi tarjeta</h2><div class="num">${L(s.ml)}</div><p>${s.n} consumiciones${B.elapsed(today()) ? ` y ${s.dry} ${s.dry === 1 ? 'día' : 'días'} sin beber` : ''}</p></div>
      <section><h2>Lo mío, por bebida</h2>${kindBars(list)}</section>
      ${B.elapsed(today()) ? `<section><h2>Mis litros por mes</h2>${monthBars(list)}</section>` : ''}
      <section><h2>Todo lo apuntado</h2>${list.length ? `<ul class="log">${list.slice(0, limit).map(row).join('')}</ul>${list.length > limit ? '<div class="row" style="margin-top:12px"><button type="button" data-act="more">Ver más</button></div>' : ''}` : '<p class="empty">Toca un vaso en «Apuntar» y aparecerá aquí.</p>'}</section>
      <section class="row"><button type="button" data-act="csv">Descargar copia</button><button type="button" data-act="out">Cambiar de usuario</button></section>
      ${wrapOpen() ? '' : '<p class="empty">El Wrap se abre el 31 de diciembre de 2027.</p>'}`;
  }
  // ---------- muro ----------
  const urls = new Map(); // id de foto -> dirección local, una vez cargada
  const ago = t => { const m = Math.floor((now() - t) / 6e4); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h` : longDay(B.dayOf(new Date(t))); };
  function renderFeed() {
    const posts = B.feed(season());
    $('v-muro').innerHTML = `<h2 class="sr">Muro</h2>${posts.slice(0, limit).map(p => {
      const e = p.items[0], kinds = B.group(p.items, i => i.k + '|' + i.m), other = B.dayOf(new Date(e.t)) !== e.d;
      return `<article class="post"><div class="who" aria-hidden="true">${people[p.who]?.[0] || ''}</div><div>
        <p class="by"><b>${people[p.who] || ''}</b><small>${ago(p.t)}${other ? ', del ' + longDay(e.d) : ''}</small></p>
        ${e.x ? `<p class="txt">${esc(e.x)}</p>` : ''}
        ${e.f ? `<img class="pic" data-f="${e.f}" ${urls.has(e.f) ? `src="${urls.get(e.f)}"` : ''} style="aspect-ratio:${e.r}" alt="Foto de ${people[p.who]}">` : ''}
        ${kinds.map(g => `<p class="what">${icon(g.items[0])}<span>${g.n > 1 ? g.n + ' × ' : ''}${B.drink(g.items[0].k).one}, ${esc(g.items[0].m.toLowerCase())} <small>${cl(g.ml)}</small></span></p>`).join('')}
        ${p.who === me ? `<button type="button" data-post="${esc(e.id)}">${e.f || e.x ? 'Editar' : 'Añadir foto o texto'}</button>` : ''}</div></article>`;
    }).join('') || '<p class="empty" style="padding-top:20px">Aquí saldrá lo que vaya apuntando el grupo. Estrénalo tú.</p>'}${posts.length > limit ? '<div class="row" style="margin-top:14px"><button type="button" data-more>Ver más</button></div>' : ''}`;
    for (const i of $('v-muro').querySelectorAll('img:not([src])')) seen.observe(i);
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
  $('v-muro').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.post) openPost(b.dataset.post); else { limit += 30; renderFeed(); } };

  // Reduce la foto en el móvil (y de paso le quita la ubicación) antes de subirla.
  async function shrink(file) {
    const src = URL.createObjectURL(file), img = new Image();
    try {
      await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('formato')); img.src = src; });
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
    store.post(me, e, text, d.photo).catch(err => { console.error(err); toast('No se ha podido publicar. Inténtalo otra vez.', null, true); });
    if (view === 'apuntar') show('muro');
    toast('Publicado en el muro');
  };

  $('v-tarjeta').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.del) {
      const x = all.find(i => i.id === b.dataset.del && i.who === me), who = me; if (!x) return;
      const { id, who: _, f, r, ...data } = x, bad = err => { console.error(err); toast('No se ha podido cambiar. Inténtalo otra vez.', null, true); };
      b.disabled = true;
      // La foto se borra con la consumición; se guarda un momento por si se pulsa Deshacer.
      const bytes = f ? await Promise.race([store.photo(f).catch(() => null), new Promise(ok => setTimeout(ok, 2000))]) : null;
      store.remove(who, x).catch(bad);
      toast(B.drink(x.k).one + ' borrada', () => { store.add(who, id, data).catch(bad); if (bytes) store.post(who, { ...data, id }, data.x, { id: f, r, bytes }).catch(bad); });
    } else if (b.dataset.act === 'more') { limit += 100; renderCard(); }
    else if (b.dataset.act === 'out') { if (store.demo || navigator.onLine) store.logout(); else toast('Sin conexión no puedes cambiar de usuario.', null, true); }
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
      ['red', `<h2>Te has bebido</h2><div class="huge">${L(s.ml, 1)}</div><p>Son ${times(s.ml / 5000, 'garrafa', 'garrafas')} de 5 litros, repartidas en ${s.n} consumiciones.</p>`],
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
      ['red', `<h2>Entre todos nos hemos bebido</h2><div class="huge">${L(s.ml, s.ml < 1e5 ? 1 : 0)}</div><p>Son ${times(s.ml / 50000, 'barril', 'barriles')} de 50 litros, en ${s.n} consumiciones.</p>`],
      ['white', `<h2>Qué nos ha gustado</h2><ul>${s.kinds.map(x => li(many(x.n, B.drink(x.k)), L(x.ml), icon(x.items[0]))).join('')}</ul>`],
      ['sun', `<h2>Quién manda en cada bebida</h2><ul>${B.champions(list).map(c => li(c.best.name, many(c.best.n, c.drink), pic(c.drink, c.drink.sizes[0]))).join('')}</ul>`],
      ['wine', `<h2>El día más grande: ${longDay(s.day.k)}</h2><div class="huge">${L(s.day.ml, 1)}</div><p>${crew === 1 ? 'Obra de una sola persona' : 'Entre ' + crew + ' de nosotros'}. El mes más fuerte fue ${MONTHS[mo]}, con ${L(s.month.ml)}.</p>`],
      ['blue', `<h2>Clasificación final 2027</h2><ol>${rank.map((p, i) => li(`${i + 1}. ${p.name}`, L(p.ml))).join('')}</ol>`],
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
  setInterval(tick, 30000); document.addEventListener('visibilitychange', tick);
})();
