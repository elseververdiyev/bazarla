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

test('weightedQuantile: bərabər çəkilərdə quantile ilə eynidir', () => {
  const vs = [5, 1, 9, 3, 7, 2];
  const sorted = vs.slice().sort((a, b) => a - b);
  for (const q of [0, 0.25, 0.5, 0.75, 1]) {
    assert.equal(S.weightedQuantile(vs.map((v) => ({ v, w: 2 })), q), S.quantile(sorted, q));
  }
});

test('weightedQuantile: ağır çəkili dəyər medianı özünə çəkir, sıfır çəki nəzərə alınmır', () => {
  const items = [{ v: 1, w: 1 }, { v: 2, w: 1 }, { v: 10, w: 8 }];
  assert.ok(S.weightedQuantile(items, 0.5) >= 8, 'median ağır dəyərə yaxındır');
  assert.equal(S.weightedQuantile([{ v: 1, w: 1 }, { v: 100, w: 0 }, { v: 3, w: 1 }], 0.5), 2);
  // Çox kiçik çəkili element medianı demək olar dəyişmir
  const m = S.weightedQuantile([{ v: 0, w: 1 }, { v: 5, w: 0.001 }, { v: 10, w: 1 }], 0.5);
  assert.ok(Math.abs(m - 5) < 0.1, `median ${m}`);
  // Monotonluq
  let prev = -Infinity;
  for (let q = 0; q <= 1.0001; q += 0.05) {
    const x = S.weightedQuantile(items, q);
    assert.ok(x >= prev);
    prev = x;
  }
  assert.ok(Number.isNaN(S.weightedQuantile([], 0.5)));
});

test('dedupe: təkrar elanlar bir qrupdur, ən təzəsi saxlanılır', () => {
  const base = { key: 'toyota prius', year: 2016, engine: 1.8, price: 20000, cur: 'AZN' };
  const recs = [
    Object.assign({ id: 'a', km: 100000, lastSeen: 10 }, base),
    Object.assign({ id: 'b', km: 100600, lastSeen: 30 }, base),
    Object.assign({ id: 'c', km: 101400, lastSeen: 20 }, base), // b ilə 800 km fərq: zəncir
    Object.assign({ id: 'd', km: 140000, lastSeen: 5 }, base),
    Object.assign({ id: 'e', km: 100000, lastSeen: 50 }, base, { engine: 2.0 }), // başqa mühərrik
    Object.assign({ id: 'f', km: 100000, lastSeen: 50 }, base, { year: 2017 }),
    Object.assign({ id: 'g', km: null, lastSeen: 1 }, base),
    Object.assign({ id: 'h', km: null, lastSeen: 2 }, base), // yürüş məlum deyil: dublikat deyil
  ];
  const ids = S.dedupe(recs).map((r) => r.id).sort();
  assert.deepEqual(ids, ['b', 'd', 'e', 'f', 'g', 'h']);
  assert.ok(S.isTwin(recs[0], Object.assign({}, recs[0], { id: 'z', engine: 1.9 })));
  assert.ok(!S.isTwin(recs[0], Object.assign({}, recs[0], { id: 'z', engine: 2.0 })));
  assert.ok(!S.isTwin(recs[0], Object.assign({}, recs[0], { id: 'z', km: 101001 })));
});

test('estimate: dublikatlar medianı özünə çəkmir', () => {
  const pool = market(40);
  const fair = 30000 * Math.pow(0.988, 14.5);
  // Eyni baha maşın 12 dəfə yerləşdirilib
  const copies = Array.from({ length: 12 }, (_, i) => ({ id: 'dup' + i, key: 'toyota prius', title: 'Toyota Prius', year: 2016, km: 150000 + i * 50, engine: 1.8, price: Math.round(fair * 1.4), cur: 'AZN', lastSeen: 1000 + i }));
  const t = { id: 't', key: 'toyota prius', year: 2016, km: 145000, engine: 1.8, price: Math.round(fair), cur: 'AZN' };
  const withDedupe = S.estimate(t, pool.concat(copies), rates);
  const without = S.estimate(t, pool.concat(copies), rates, { dedupe: false });
  assert.ok(withDedupe.fair < without.fair, `${withDedupe.fair} < ${without.fair}`);
  assert.equal(withDedupe.verdict, 'normal');
});

test('estimate: hədəfin öz dublikatı müqayisəyə qatılmır', () => {
  const pool = market(80);
  const t = { id: 't', key: 'toyota prius', year: 2016, km: 145000, engine: 1.8, price: 50000, cur: 'AZN' };
  const twin = Object.assign({}, t, { id: 'tw', km: 145300 });
  const a = S.estimate(t, pool, rates);
  const b = S.estimate(t, pool.concat(twin), rates);
  assert.equal(a.n, b.n);
  assert.equal(a.fair, b.fair);
});

test('estimate: 120 gündən köhnə elanlar müqayisəyə qatılmır', () => {
  const now = Date.UTC(2026, 11, 1);
  const fresh = market(80).map((r) => Object.assign(r, { lastSeen: now - 10 * 864e5 }));
  const stale = market(80, 7).map((r) => Object.assign(r, { id: 's' + r.id, price: r.price * 2, lastSeen: now - 200 * 864e5 }));
  const fair = 30000 * Math.pow(0.988, 14.5);
  const t = { id: 't', key: 'toyota prius', year: 2016, km: 145000, engine: 1.8, price: Math.round(fair), cur: 'AZN' };
  const e = S.estimate(t, fresh.concat(stale), rates, { now });
  assert.equal(e.verdict, 'normal');
  assert.ok(Math.abs(e.diff) < 0.06, `diff ${e.diff}`);
  const old = S.estimate(t, fresh.concat(stale), rates, { now, maxAgeDays: Infinity });
  assert.ok(old.fair > e.fair * 1.03, `filtr olmadan köhnə baha qiymətlər medianı qaldırır: ${old.fair} / ${e.fair}`);
});

test('estimate: yaş çəkisi təzə elanlara üstünlük verir', () => {
  const now = Date.UTC(2026, 11, 1);
  const fresh = market(40).map((r) => Object.assign(r, { lastSeen: now }));
  const older = market(40, 9).map((r) => Object.assign(r, { id: 'o' + r.id, price: r.price * 1.2, lastSeen: now - 100 * 864e5 }));
  const t = { id: 't', key: 'toyota prius', year: 2016, km: 145000, engine: 1.8, price: 25000, cur: 'AZN' };
  const flat = S.estimate(t, fresh.concat(older), rates, { now });
  const weighted = S.estimate(t, fresh.concat(older), rates, { now, ageTau: 60 });
  assert.ok(weighted.fair < flat.fair, `${weighted.fair} < ${flat.fair}`);
});

test('estimate: təzə elan azdırsa, köhnələr ehtiyat kimi götürülür', () => {
  const now = Date.UTC(2026, 11, 1);
  const old = market(40).map((r) => Object.assign(r, { lastSeen: now - 150 * 864e5 }));
  const t = { id: 't', key: 'toyota prius', year: 2016, km: 145000, engine: 1.8, price: 25000, cur: 'AZN' };
  const e = S.estimate(t, old, rates, { now });
  assert.ok(e.ok);
  assert.equal(e.stale, true);
  assert.equal(S.estimate(t, old, rates, { now, staleFallback: false }).ok, false);
});
