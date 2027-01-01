// Dibuja cada vaso en SVG, a escala entre sí, con su líquido.
(function () {
  const S = { // p: silueta, y: borde del líquido, x: extras detrás
    cana: { p: 'M15 34H45L41 88H19Z', y: 38 },
    doble: { p: 'M12 18H48L43 88H17Z', y: 22 },
    pinta: { p: 'M12 6H48Q51 24 45 34L42 88H18L15 34Q9 24 12 6Z', y: 11 },
    jarra: { p: 'M8 14H42V84Q42 88 38 88H12Q8 88 8 84Z', y: 19, x: '<path d="M42 32h7q7 0 7 7v22q0 7-7 7h-7" fill="none" stroke="var(--ink)" stroke-width="5"/>' },
    tercio: { p: 'M25 4H35V28Q35 33 39 38Q42 42 42 48V83Q42 88 37 88H23Q18 88 18 83V48Q18 42 21 38Q25 33 25 28Z', y: 24, label: 1 },
    corto: { p: 'M13 56H47L43 88H17Z', y: 64 },
    medio: { p: 'M13 46H47L43 88H17Z', y: 53 },
    tubo: { p: 'M17 22H43L41 88H19Z', y: 29 },
    vino: { p: 'M19 22H41Q46 50 30 53Q14 50 19 22Z', y: 35, stem: 53 },
    balon: { p: 'M13 16H47Q56 53 30 56Q4 53 13 16Z', y: 27, stem: 56 },
    margarita: { p: 'M9 30H51Q50 45 38 47Q37 56 30 57Q23 56 22 47Q10 45 9 30Z', y: 35, stem: 57 },
    margaritona: { p: 'M3 16H57Q56 35 41 38Q40 50 30 51Q20 50 19 38Q4 35 3 16Z', y: 22, stem: 51 },
    sidra: { p: 'M10 16H50L45 88H15Z', y: 64 },
    mini: { p: 'M9 8H51L44 88H16Z', y: 16 },
    chupito: { p: 'M20 62H40L37 88H23Z', y: 66 },
    chupitol: { p: 'M19 50H41L37 88H23Z', y: 54 },
  };
  let n = 0;
  window.glass = function (shape, kind, color) {
    const s = S[shape] || S.tubo, id = 'g' + (++n), beer = kind === 'cerveza' || kind === 'clara';
    let inside = `<rect class="liq" x="0" y="${s.y}" width="60" height="90" fill="${color}"/>`;
    if (beer && !s.label) inside += `<rect x="0" y="${s.y - 6}" width="60" height="13" fill="#fff"/>`;
    if (kind === 'vermut' || kind === 'copa' && shape !== 'sidra' || shape === 'tubo' && kind === 'tinto') inside += `<g fill="#ffffff70" stroke="#ffffffc0" stroke-width="1.5"><rect x="20" y="${s.y + 5}" width="11" height="11" rx="2" transform="rotate(-12 25 ${s.y + 10})"/><rect x="31" y="${s.y + 11}" width="10" height="10" rx="2" transform="rotate(16 36 ${s.y + 16})"/></g>`;
    let front = '';
    if (s.label) front += '<path d="M18 54H42V74H18Z" fill="#fff" stroke="var(--ink)" stroke-width="2"/><circle cx="30" cy="64" r="5" fill="var(--red)"/><path d="M24 4H36V9H24Z" fill="var(--red)" stroke="var(--ink)" stroke-width="2"/>';
    if (s.stem) front += `<path d="M30 ${s.stem}V86M19 87H41" fill="none" stroke="var(--ink)" stroke-width="3.5" stroke-linecap="round"/>`;
    if (kind === 'vermut') front += `<circle cx="43" cy="${s.y - 9}" r="8" fill="#f58a1f" stroke="var(--ink)" stroke-width="2"/><path d="M12 ${s.y - 14}L30 ${s.y + 4}" stroke="var(--ink)" stroke-width="2"/><circle cx="20" cy="${s.y - 6}" r="5" fill="#8fae2d" stroke="var(--ink)" stroke-width="2"/>`;
    if (kind === 'copa' && shape !== 'sidra') front += `<circle cx="44" cy="${s.y - 7}" r="8" fill="#c6e05a" stroke="var(--ink)" stroke-width="2"/><path d="M44 ${s.y - 13}v12M38 ${s.y - 7}h12" stroke="#fff" stroke-width="1.5"/>`;
    if (kind === 'margarita') { // borde de sal y rodaja de lima
      const [l, r, top] = shape === 'margaritona' ? [3, 57, 16] : [9, 51, 30];
      front += `<path d="M${l} ${top}H${r}" stroke="var(--ink)" stroke-width="7" stroke-linecap="round"/><path d="M${l} ${top}H${r}" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><circle cx="${r - 9}" cy="${top - 4}" r="8" fill="#c6e05a" stroke="var(--ink)" stroke-width="2"/><path d="M${r - 9} ${top - 10}v12M${r - 15} ${top - 4}h12" stroke="#fff" stroke-width="1.5"/>`;
    }
    if (kind === 'clara' && !s.label) front += `<circle cx="42" cy="${s.y - 5}" r="7" fill="#ffe94a" stroke="var(--ink)" stroke-width="2"/>`;
    return `<svg viewBox="0 0 60 91" aria-hidden="true"><clipPath id="${id}"><path d="${s.p}"/></clipPath>${s.x || ''}<path d="${s.p}" fill="#ffffffd9"/><g clip-path="url(#${id})">${inside}</g><path d="${s.p}" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linejoin="round"/>${front}</svg>`;
  };
})();
