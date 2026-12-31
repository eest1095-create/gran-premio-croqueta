// node barra/stats.test.js
const B = require('./stats.js'), a = require('assert');
const e = (k, m, ml, d, t = 0) => ({ k, m, ml, d, t });
const all = B.flatten([
  { who: 'aka', e: { x: e('cerveza', 'Caña', 200, '2027-01-01', 1), y: e('cerveza', 'Caña', 200, '2027-01-01', 2), z: e('copa', 'Balón', 350, '2027-02-06') } },
  { who: 'nico', e: { p: e('chupito', 'Normal', 40, '2027-01-01'), raro: e('agua', 'x', 100, '2027-01-01'), roto: null } },
  { who: 'edu', e: { v: e('vermut', 'Largo', 200, '2026-12-31') } }]);
a.equal(all.length, 5);
a.deepEqual(all.map(x => x.id), ['z', 'y', 'x', 'p', 'v']);
a.equal(all.filter(x => B.inSeason(x, '2026-12-31')).length, 1, 'el ensayo solo ve 2026');
const y = all.filter(x => B.inSeason(x, '2027-03-01'));
a.equal(B.ml(y), 790);
a.equal(B.ranking(y)[0].name, 'Aka');
a.equal(B.ranking(y).length, 9);
a.deepEqual(B.months(y).slice(0, 3), [440, 350, 0]);
a.equal(B.elapsed('2026-12-31'), 0); a.equal(B.elapsed('2027-01-01'), 1); a.equal(B.elapsed('2027-12-31'), 365); a.equal(B.elapsed('2028-05-01'), 365);
const s = B.summary(y.filter(x => x.who === 'aka'), '2027-02-06');
a.equal(s.kind.k, 'cerveza'); a.equal(s.size.k, 'cerveza|Caña'); a.equal(s.day.k, '2027-01-01'); a.equal(s.month.k, '2027-01'); a.equal(s.dry, 35);
a.equal(B.summary([], '2027-01-01').kind, undefined);
a.equal(B.champions(y).find(c => c.drink.id === 'chupito').best.name, 'Nico');
a.equal(B.dayOf(new Date(2027, 0, 1, 0, 5)), '2027-01-01');
console.log('ok');
