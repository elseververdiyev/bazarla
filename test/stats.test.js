const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../lib/stats.js');

const rates = { USD: 1.7, EUR: 1.9 };

// Sintetik bazar: qiymət = 30 000 · 1.08^(il−2016) · 0.988^(km/10k) ± səs-küy
function market(n, seed = 1) {
  let x = seed;
  const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const out = [];
  for (let i = 0; i < n; i++) {
    const year = 2013 + Math.floor(rnd() * 7);
    const km = Math.round(60000 + rnd() * 200000);
    const base = 30000 * Math.pow(1.08, year - 2016) * Math.pow(0.988, km / 1e4);
    out.push({ id: String(1000 + i), key: 'toyota prius', title: 'Toyota Prius', year, km, engine: 1.8, price: Math.round(base * (0.95 + rnd() * 0.1)), cur: 'AZN' });
  }
  return out;
}

test('toAZN dolları manata çevirir', () => {
  assert.equal(S.toAZN(1000, 'USD', rates), 1700);
  assert.equal(S.toAZN(1000, 'AZN', rates), 1000);
  assert.ok(Number.isNaN(S.toAZN(1000, 'GBP', rates)));
});

test('fitCoefs il və yürüş əmsallarını tapır', () => {
  const c = S.fitCoefs(market(80), rates);
  assert.ok(c.fitted);
  assert.ok(Math.abs(c.yearCoef - Math.log(1.08)) < 0.02, `yearCoef ${c.yearCoef}`);
  assert.ok(Math.abs(c.kmCoef - Math.log(0.988)) < 0.006, `kmCoef ${c.kmCoef}`);
});

test('bazar qiymətindəki maşın "normal" çıxır', () => {
  const pool = market(80);
  const fair = 30000 * Math.pow(0.988, 14.5);
  const t = { id: 't', key: 'toyota prius', title: 'Toyota Prius', year: 2016, km: 145000, engine: 1.8, price: Math.round(fair), cur: 'AZN' };
  const e = S.estimate(t, pool.concat(t), rates);
  assert.ok(e.ok);
  assert.equal(e.verdict, 'normal');
  assert.ok(Math.abs(e.diff) < 0.05, `diff ${e.diff}`);
  assert.ok(e.low < e.fair && e.fair < e.high);
});

test('ucuz, baha və şübhəli hökmlər', () => {
  const pool = market(80);
  const fair = 30000 * Math.pow(0.988, 14.5);
  const mk = (k) => ({ id: 'x' + k, key: 'toyota prius', title: 'Toyota Prius', year: 2016, km: 145000, engine: 1.8, price: Math.round(fair * k), cur: 'AZN' });
  assert.equal(S.estimate(mk(0.88), pool, rates).verdict, 'cheap');
  assert.equal(S.estimate(mk(1.15), pool, rates).verdict, 'expensive');
  assert.equal(S.estimate(mk(0.6), pool, rates).verdict, 'suspicious');
});

test('dollarla elan düzgün müqayisə olunur', () => {
  const pool = market(80);
  const fair = 30000 * Math.pow(0.988, 14.5);
  const t = { id: 'usd', key: 'toyota prius', title: 'Toyota Prius', year: 2016, km: 145000, engine: 1.8, price: Math.round(fair / 1.7), cur: 'USD' };
  assert.equal(S.estimate(t, pool, rates).verdict, 'normal');
});

test('az məlumat olanda hökm verilmir', () => {
  const pool = market(3);
  const t = Object.assign({}, pool[0], { id: 'few' });
  const e = S.estimate(t, pool, rates);
  assert.equal(e.ok, false);
  assert.equal(e.reason, 'few');
});

test('başqa model müqayisəyə qatılmır', () => {
  const pool = market(40).map((r) => Object.assign({}, r, { key: 'kia rio', title: 'Kia Rio' }));
  const t = { id: 't', key: 'toyota prius', title: 'Toyota Prius', year: 2016, km: 145000, price: 25000, cur: 'AZN' };
  assert.equal(S.estimate(t, pool, rates).ok, false);
});

test('alternativlər hədəfdən sərfəlidir', () => {
  const pool = market(80);
  const fair = 30000 * Math.pow(0.988, 14.5);
  const t = { id: 't', key: 'toyota prius', title: 'Toyota Prius', year: 2016, km: 145000, engine: 1.8, price: Math.round(fair * 1.1), cur: 'AZN' };
  const e = S.estimate(t, pool, rates);
  assert.ok(e.alternatives.length > 0);
  for (const a of e.alternatives) assert.ok(a.diff < 0.1);
});

test('flags: az yürüş, qiymət endirimi, dublikat', () => {
  const now = new Date('2026-12-09').getTime();
  const t = {
    id: 't', key: 'toyota prius', year: 2015, km: 30000, engine: 1.8, price: 20000, cur: 'AZN',
    firstSeen: now - 30 * 864e5,
    history: [{ t: 1, price: 24000, cur: 'AZN' }, { t: 2, price: 22000, cur: 'AZN' }, { t: 3, price: 20000, cur: 'AZN' }],
  };
  const twin = { id: 'tw', key: 'toyota prius', year: 2015, km: 30500, engine: 1.8, price: 20500, cur: 'AZN' };
  const kinds = S.flags(t, [t, twin], null, now).map((f) => f.kind);
  assert.deepEqual(kinds.sort(), ['duplicate', 'lowKm', 'old', 'priceDrops']);
});
