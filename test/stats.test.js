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
  // Dublikat yalnız marka/ümumi əmsalların fit-inə düşür: təsiri cüzidir.
  assert.ok(Math.abs(b.fair / a.fair - 1) < 0.01, `${a.fair} vs ${b.fair}`);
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

// ---- Mərhələ 4: xüsusiyyətlər ----

const syn = require('./fixtures/synthetic.js');

test('compatible: sərt filtr yalnız hər iki tərəf məlum olanda', () => {
  const t = { isNew: false, fuel: 'hybrid', market: 'us', damaged: false };
  assert.equal(S.compatible(t, {}), true, 'bilinməyən dəyər uyğundur');
  assert.equal(S.compatible(t, { isNew: true }), false);
  assert.equal(S.compatible(t, { fuel: 'petrol' }), false);
  assert.equal(S.compatible(t, { market: 'eu' }), false);
  assert.equal(S.compatible(t, { market: 'us' }), true);
  assert.equal(S.compatible({ market: 'eu' }, { market: 'kr' }), true, 'Amerikadan başqa bazarlar fərqləndirilmir');
  assert.equal(S.compatible(t, { damaged: true }), false);
  assert.equal(S.compatible(t, { market: 'eu', damaged: true }, true), true, 'relaxed: bazar və vuruq nəzərə alınmır');
  assert.equal(S.compatible(t, { fuel: 'petrol' }, true), false, 'relaxed: yanacaq yenə nəzərə alınır');
});

test('estimate: hibrid benzinli ilə müqayisə olunmur', () => {
  const pool = market(80).map((r, i) => Object.assign(r, { fuel: i % 2 ? 'petrol' : 'hybrid', price: i % 2 ? r.price * 1.5 : r.price }));
  const fair = 30000 * Math.pow(0.988, 14.5);
  const t = { id: 't', key: 'toyota prius', year: 2016, km: 145000, engine: 1.8, price: Math.round(fair), cur: 'AZN', fuel: 'hybrid' };
  const e = S.estimate(t, pool, rates);
  assert.equal(e.verdict, 'normal');
  const petrol = S.estimate(Object.assign({}, t, { fuel: 'petrol' }), pool, rates);
  assert.ok(petrol.diff < -0.25, `benzinli üçün bazar daha bahadır: ${petrol.diff}`);
});

test('featureEffects məlumatdan Amerika və vuruq təsirini tapır', () => {
  const recs = [];
  for (let s = 1; s <= 3; s++) recs.push(...syn.generate({ seed: s, featureShare: 0.8 }));
  const eff = S.featureEffects(recs, syn.RATES, S.DEFAULTS);
  assert.ok(Math.abs(eff.us.effect - syn.EFFECT.us) < 0.06, `us ${eff.us.effect}`);
  assert.ok(Math.abs(eff.damaged.effect - syn.EFFECT.damaged) < 0.06, `damaged ${eff.damaged.effect}`);
  assert.ok(eff.us.rate > 0.05 && eff.us.rate < 0.2);
  const none = S.featureEffects(market(40), rates, S.DEFAULTS);
  assert.equal(none.us.effect, 0, 'məlumat yoxdursa, düzəliş yoxdur');
});

test('estimate: Amerika maşını üçün oxşar elan azdırsa, hökm verilir, amma xəbərdarlıqla', () => {
  const pool = market(80).map((r) => Object.assign(r, { market: 'eu', damaged: false }));
  const fair = 30000 * Math.pow(0.988, 14.5);
  const t = { id: 't', key: 'toyota prius', year: 2016, km: 145000, engine: 1.8, price: Math.round(fair * 0.75), cur: 'AZN', market: 'us' };
  const e = S.estimate(t, pool, rates);
  assert.ok(e.ok);
  assert.equal(e.relaxed, true);
  assert.ok(e.warnings.some((w) => w.kind === 'usFew'));
  const kinds = S.flags(t, pool, e).map((f) => f.kind);
  assert.ok(kinds.includes('usFew') && kinds.includes('usMarket'));
});

test('estimate: kifayət qədər Amerika elanı varsa, xəbərdarlıq yoxdur və onlarla müqayisə olunur', () => {
  const pool = market(80).map((r, i) => Object.assign(r, i % 3 === 0 ? { market: 'us', price: Math.round(r.price * 0.75) } : { market: 'eu' }));
  const fair = 30000 * Math.pow(0.988, 14.5) * 0.75;
  const t = { id: 't', key: 'toyota prius', year: 2016, km: 145000, engine: 1.8, price: Math.round(fair), cur: 'AZN', market: 'us' };
  const e = S.estimate(t, pool, rates);
  assert.ok(e.ok);
  assert.equal(e.relaxed, false);
  assert.equal(e.warnings.length, 0);
  assert.equal(e.verdict, 'normal');
});

test('flags: vuruq və çox sahib', () => {
  const t = { id: 't', key: 'k', year: 2020, km: 60000, price: 1, cur: 'AZN', damaged: true, owners: 3 };
  const kinds = S.flags(t, [t], null, Date.UTC(2026, 0, 1)).map((f) => f.kind);
  assert.ok(kinds.includes('damaged'));
  assert.ok(kinds.includes('owners'));
  assert.ok(!S.flags(Object.assign({}, t, { owners: 2, damaged: false }), [t], null).some((f) => f.kind === 'owners' || f.kind === 'damaged'));
});

test('solveN 4×4 sistemi həll edir', () => {
  const A = [[4, 1, 0, 0], [1, 3, 1, 0], [0, 1, 2, 1], [0, 0, 1, 5]];
  const x = [1, -2, 3, 0.5];
  const y = A.map((row) => row.reduce((s, a, j) => s + a * x[j], 0));
  S.solveN(A, y).forEach((v, i) => assert.ok(Math.abs(v - x[i]) < 1e-9));
  assert.equal(S.solveN([[1, 2], [2, 4]], [1, 2]), null, 'tək həll yoxdursa, null');
});

test('nearest: oxşar elanları hədəfə yaxınlığa görə sıralayır', () => {
  const pool = market(80);
  const t = { id: 't', key: 'toyota prius', year: 2016, km: 145000, engine: 1.8, price: 25000, cur: 'AZN' };
  const list = S.nearest(t, pool, rates);
  assert.ok(list.length >= 5);
  const d = (r) => Math.abs(r.year - t.year) + Math.abs(r.km - t.km) / 30000;
  for (let i = 1; i < list.length; i++) assert.ok(d(list[i - 1]) <= d(list[i]) + 1e-9);
});

// ---- Mərhələ 5: model ----

// Model qanunu: log p = log 30000 + 0.08·(il−2016) − 0.012·km/1e4 + 0.5·log(mühərrik/1.8)
function market2(n, seed, opts = {}) {
  let x = seed || 1;
  const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const out = [];
  for (let i = 0; i < n; i++) {
    const year = 2012 + Math.floor(rnd() * 9);
    const km = Math.round(40000 + rnd() * 200000);
    const engine = [1.6, 1.8, 2.0, 2.4][Math.floor(rnd() * 4)];
    let lp = Math.log(30000) + 0.08 * (year - 2016) - 0.012 * (km / 1e4) + 0.5 * Math.log(engine / 1.8) + (rnd() - 0.5) * 0.06;
    if (opts.outliers && i % 6 === 0) lp += 0.8; // hər 6-cı elan 2.2 dəfə baha
    out.push({ id: 'm' + i, key: opts.key || 'kia optima', title: 'X', year, km, engine, price: Math.round(Math.exp(lp)), cur: 'AZN' });
  }
  return out;
}

test('Huber: kənar dəyərlər il əmsalını pozmur', () => {
  const recs = market2(90, 3, { outliers: true });
  const ols = S.fitCoefs(recs, rates, { robust: 'none', hierarchical: false, shrinkK: 0 });
  const hub = S.fitCoefs(recs, rates, { robust: 'huber', hierarchical: false, shrinkK: 0 });
  assert.ok(Math.abs(hub.yearCoef - 0.08) <= Math.abs(ols.yearCoef - 0.08) + 1e-6, `huber ${hub.yearCoef} ols ${ols.yearCoef}`);
  assert.ok(Math.abs(hub.yearCoef - 0.08) < 0.01, `huber ${hub.yearCoef}`);
  assert.ok(Math.abs(hub.engineCoef - 0.5) < 0.12, `engine ${hub.engineCoef}`);
});

test('shrinkage: az elanda əmsal öncül dəyərə yaxındır, çox elanda fit-ə', () => {
  const o = { hierarchical: false, shrinkK: 10, robust: 'none', engineTerm: false };
  const few = S.fitCoefs(market2(5, 2).map((r) => Object.assign(r, { price: Math.round(r.price * Math.exp(0.07 * (r.year - 2016))) })), rates, o);
  const many = S.fitCoefs(market2(200, 2).map((r) => Object.assign(r, { price: Math.round(r.price * Math.exp(0.07 * (r.year - 2016))) })), rates, o);
  // Həqiqi il əmsalı 0.15, öncül 0.08
  assert.ok(few.yearCoef > 0.08 && few.yearCoef < 0.12, `few ${few.yearCoef}`);
  assert.ok(many.yearCoef > 0.14, `many ${many.yearCoef}`);
  const three = S.fitCoefs(market2(3, 2), rates, o);
  assert.equal(three.yearCoef, S.DEFAULTS.yearCoef, '4 elandan az: fit atılır');
  assert.equal(three.fitted, false);
});

test('ierarxik öncül: az elanlı model markanın əmsalını götürür', () => {
  const steep = (r) => Object.assign(r, { price: Math.round(r.price * Math.exp(0.06 * (r.year - 2016))) }); // il əmsalı 0.14
  const brand = market2(150, 5, { key: 'kia sportage' }).map(steep);
  const other = market2(150, 6, { key: 'toyota camry' });
  const target = market2(3, 7, { key: 'kia rio' }).map(steep);
  const o = { hierarchical: true, shrinkK: 10, engineTerm: false };
  const c = S.fitCoefs(target, rates, o, brand.concat(other, target));
  assert.equal(c.source, 'brand');
  assert.ok(c.yearCoef > 0.12, `marka əmsalı: ${c.yearCoef}`);
  const flat = S.fitCoefs(target, rates, Object.assign({}, o, { hierarchical: false }));
  assert.equal(flat.yearCoef, S.DEFAULTS.yearCoef);
});

test('brandOf çox sözlü markaları tanıyır', () => {
  assert.equal(S.brandOf('mercedes-benz e 220'), 'mercedes-benz');
  assert.equal(S.brandOf('land rover range rover sport'), 'land rover');
  assert.equal(S.brandOf('lada (vaz) 2107'), 'lada (vaz)');
  assert.equal(S.brandOf('toyota prius'), 'toyota');
});

test('kmTerms: xətti, hissə-hissə və log', () => {
  assert.deepEqual(S.kmTerms(150000, 'linear'), [15]);
  assert.deepEqual(S.kmTerms(150000, 'piecewise'), [10, 5]);
  assert.deepEqual(S.kmTerms(50000, 'piecewise'), [5, 0]);
  assert.ok(Math.abs(S.kmTerms(90000, 'log')[0] - Math.log(10)) < 1e-12);
});

test('mühərrik düzəlişi: başqa həcmli elanlar hədəfin həcminə gətirilir', () => {
  const pool = market2(120, 9);
  const fair = 30000 * Math.exp(-0.012 * 14.5 + 0.5 * Math.log(2.0 / 1.8));
  const t = { id: 't', key: 'kia optima', year: 2016, km: 145000, engine: 2.0, price: Math.round(fair), cur: 'AZN' };
  const e = S.estimate(t, pool, rates);
  assert.ok(e.ok);
  assert.ok(Math.abs(e.diff) < 0.04, `diff ${e.diff}`);
});

test('persentil zolağı: ±7%-dən çox fərq, amma bazarın ortasındadırsa, normal', () => {
  // Səpələnmə böyük olan bazar: ±25%
  let x = 11;
  const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const pool = Array.from({ length: 60 }, (_, i) => ({ id: 'w' + i, key: 'k', year: 2016, km: 70000 + i * 1500, engine: 2, price: Math.round(20000 * (0.75 + rnd() * 0.5)), cur: 'AZN' }));
  const est = S.estimate({ id: 't', key: 'k', year: 2016, km: 115000, engine: 2, price: 1, cur: 'AZN' }, pool, rates);
  const t = { id: 't', key: 'k', year: 2016, km: 115000, engine: 2, price: Math.round(est.fair * 1.08), cur: 'AZN' };
  const e = S.estimate(t, pool, rates);
  assert.ok(e.diff >= 0.07 && e.percentile <= 0.7, `diff ${e.diff} pct ${e.percentile}`);
  assert.equal(e.verdict, 'normal');
  assert.equal(S.estimate(t, pool, rates, { percentileBand: false }).verdict, 'expensive');
  const far = S.estimate(Object.assign({}, t, { price: Math.round(est.fair * 1.3) }), pool, rates);
  assert.equal(far.verdict, 'expensive');
  assert.ok(far.percentile > 0.9);
});

// ---- Mərhələ 6: təklif, dəyər itirmə, trend, sıralama ----

const DAYMS = 864e5;

test('offer: başlanğıc low, uzun müddət və endirim aşağı sürüşdürür, 0.93-dən aşağı yox', () => {
  const now = Date.UTC(2026, 11, 1);
  const est = { ok: true, verdict: 'normal', low: 21800, fair: 23000, own: 23500 };
  const fresh = S.offer(est, { firstSeen: now - 3 * DAYMS, price: 23500, cur: 'AZN' }, now);
  assert.equal(fresh.price, 21800);
  assert.equal(fresh.text, 'Bazarın aşağı həddi 21 800 AZN.');
  const t = {
    firstSeen: now - 34 * DAYMS,
    price: 23500,
    cur: 'AZN',
    history: [{ t: 1, price: 24500, cur: 'AZN' }, { t: 2, price: 23500, cur: 'AZN' }],
  };
  const o = S.offer(est, t, now);
  assert.equal(o.days, 34);
  assert.equal(o.drops, 1);
  assert.equal(o.price, Math.round((21800 * (1 - 0.03 - 0.015)) / 100) * 100);
  assert.equal(o.text, 'Bazarın aşağı həddi 21 800 AZN, elan 34 gündür satılmır, qiyməti 1 dəfə endirilib.');
  const old = Object.assign({}, t, {
    firstSeen: now - 200 * DAYMS,
    history: [{ t: 1, price: 26000, cur: 'AZN' }, { t: 2, price: 25000, cur: 'AZN' }, { t: 3, price: 24000, cur: 'AZN' }, { t: 4, price: 23500, cur: 'AZN' }],
  });
  assert.equal(S.offer(est, old, now).price, Math.round((21800 * 0.93) / 100) * 100, 'alt hədd low × 0.93');
  assert.equal(S.offer(Object.assign({}, est, { verdict: 'cheap' }), t, now), null);
  assert.equal(S.offer(Object.assign({}, est, { verdict: 'suspicious' }), t, now), null);
  assert.equal(S.offer({ ok: false }, t, now), null);
  // Elanın qiyməti aşağı həddən ucuzdursa: təklif elanın qiymətindən yuxarı olmur.
  const below = S.offer({ ok: true, verdict: 'normal', low: 33800, fair: 35000, own: 33750 }, { firstSeen: now, price: 33750, cur: 'AZN' }, now);
  assert.equal(below.price, 33700);
  assert.equal(below.text, 'Bazarın aşağı həddi 33 800 AZN.');
  const under = S.offer({ ok: true, verdict: 'normal', low: 33800, fair: 35000, own: 33400 }, { firstSeen: now, price: 33400, cur: 'AZN' }, now);
  assert.equal(under.price, 33400);
  assert.equal(under.text, 'Elanın qiyməti (33 400 AZN) artıq bazarın aşağı həddindən (33 800 AZN) aşağıdır.');
});

test('depreciation: il əmsalı və 15 000 km', () => {
  const est = { ok: true, fair: 24500, coefs: { fitted: true, yearCoef: 0.0725, kmCoef: -0.012, kmMode: 'linear' } };
  const d = S.depreciation(est, { year: 2016, km: 145000 });
  assert.ok(Math.abs(d.yearly - (1 - Math.exp(-0.0725))) < 1e-12);
  assert.ok(Math.abs(d.inYear - 24500 * Math.exp(-0.0725 - 0.012 * 1.5)) < 1e-6);
  assert.equal(S.depreciation(Object.assign({}, est, { coefs: Object.assign({}, est.coefs, { fitted: false }) }), { year: 2016 }), null);
});

test('trend: həftəlik median və dəyişiklik', () => {
  const now = Date.UTC(2026, 11, 1);
  const recs = [];
  // 6 həftə, hər həftə 4 elan; qiymət hər həftə 1% düşür
  for (let w = 0; w < 6; w++) {
    for (let i = 0; i < 4; i++) {
      const price = Math.round(20000 * Math.pow(0.99, w) * (1 + (i - 1.5) * 0.01));
      const t = now - (5 - w) * 7 * DAYMS - DAYMS;
      recs.push({ id: `r${w}-${i}`, key: 'k', year: 2016, km: 100000 + i * 20000 + [3000, 0, 7500, 1500, 6000, 4500][w], engine: 1.8, price, cur: 'AZN', firstSeen: t, lastSeen: t, history: [{ t, price, cur: 'AZN' }] });
    }
  }
  const target = { id: 't', key: 'k', year: 2016, km: 100000, engine: 1.8, price: 20000, cur: 'AZN' };
  const tr = S.trend(target, recs, rates, now);
  assert.ok(tr, 'trend var');
  assert.equal(tr.points.length, 6);
  assert.equal(tr.weeks, 5);
  assert.ok(tr.change < -0.02 && tr.change > -0.08, `dəyişiklik ${tr.change}`);
  // 3 həftə: kifayət deyil
  const few = recs.filter((r) => r.lastSeen > now - 3 * 7 * DAYMS);
  assert.equal(S.trend(target, few, rates, now), null);
  // Həftədə 2 elan: kifayət deyil
  assert.equal(S.trend(target, recs.filter((r) => /-[01]$/.test(r.id)), rates, now), null);
});

test('sortKey: sərfəli əvvəl, şübhəli sonra, hökmsüz ən sonda', () => {
  const keys = [
    { ok: true, verdict: 'expensive', diff: 0.12 },
    { ok: false },
    { ok: true, verdict: 'suspicious', diff: -0.4 },
    { ok: true, verdict: 'cheap', diff: -0.1 },
    { ok: true, verdict: 'normal', diff: 0.01 },
  ].map(S.sortKey);
  const order = keys.map((k, i) => [k, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  assert.deepEqual(order, [3, 4, 0, 2, 1]);
});

test('calculate: kalkulyator qiymətsiz aralıq, qiymətlə hökm verir', () => {
  const recs = market(80);
  const now = Date.now();
  const input = { key: 'toyota prius', year: 2016, engine: 1.8, km: 150000 };
  const free = S.calculate(input, recs, rates, { now });
  assert.ok(free.ok);
  assert.equal(free.verdict, undefined);
  assert.equal(free.target.id, 'calc');
  const expect = 30000 * Math.pow(0.988, 15);
  assert.ok(Math.abs(free.fair / expect - 1) < 0.05, `fair ${free.fair} ~ ${expect}`);
  assert.ok(free.low < free.fair && free.fair < free.high);

  const cheap = S.calculate(Object.assign({}, input, { price: Math.round(free.fair * 0.8) }), recs, rates, { now });
  assert.ok(cheap.ok && cheap.priced);
  assert.equal(cheap.verdict, 'cheap');
  assert.ok(Math.abs(cheap.fair / free.fair - 1) < 0.02);
  // Dollarla daxil edilən qiymət manata çevrilir.
  const usd = S.calculate(Object.assign({}, input, { price: Math.round(free.fair / 1.7), cur: 'USD' }), recs, rates, { now });
  assert.equal(usd.verdict, 'normal');

  assert.equal(S.calculate({ key: '', year: 2016 }, recs, rates).ok, false);
  assert.equal(S.calculate({ key: 'honda fit', year: 2016 }, recs, rates).reason, 'few');
});
