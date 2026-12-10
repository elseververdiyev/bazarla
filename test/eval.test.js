const test = require('node:test');
const assert = require('node:assert/strict');
const syn = require('./fixtures/synthetic.js');
const E = require('../scripts/eval.js');

test('sintetik generator deterministikdir və 300–500 qeyd yaradır', () => {
  const a = syn.generate({ seed: 3 });
  const b = syn.generate({ seed: 3 });
  assert.deepEqual(a, b);
  assert.ok(a.length >= 300 && a.length <= 500, `n=${a.length}`);
  assert.ok(new Set(a.map((r) => r.id)).size === a.length, 'id-lər təkrarlanmır');
  for (const r of a) {
    assert.ok(r.key && r.year && r.price > 0 && r.trueFair > 0);
    assert.ok(r.firstSeen <= r.lastSeen && r.lastSeen <= syn.T0);
  }
});

test('sintetik məlumatda il və yürüş qanunu görünür', () => {
  const S = require('../lib/stats.js');
  const recs = syn.generate({ seed: 1, outlierShare: 0 }).filter((r) => r.key === 'toyota prius');
  const c = S.fitCoefs(recs, syn.RATES);
  assert.ok(c.fitted);
  assert.ok(c.yearCoef > 0.04 && c.yearCoef < 0.12, `yearCoef ${c.yearCoef}`);
  assert.ok(c.kmCoef < 0, `kmCoef ${c.kmCoef}`);
});

test('eval metrikləri hesablayır', () => {
  const recs = syn.generate({ seed: 2 });
  const rows = E.evaluate(recs, syn.RATES, {});
  assert.equal(rows.length, recs.length);
  const s = E.summarize(rows);
  assert.ok(s.coverage > 0.3 && s.coverage <= 1, `əhatə ${s.coverage}`);
  assert.ok(s.mdape > 0 && s.mdape < 0.3, `MdAPE ${s.mdape}`);
  assert.ok(s.mape >= s.mdape * 0.5);
  assert.ok(s.mdapeTrue > 0 && s.mdapeTrue < 0.3);
  const sum = Object.values(s.dist).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, 'hökmlərin payları cəmi 1-dir');
});

test('eval: model üzrə hesabat ən çox elanı olan modellərlə başlayır', () => {
  const rows = E.evaluate(syn.generate({ seed: 4 }), syn.RATES, {});
  const rep = E.report(rows, 3);
  assert.equal(rep.models.length, 3);
  assert.ok(rep.models[0].n >= rep.models[1].n && rep.models[1].n >= rep.models[2].n);
});

test('eval: ixrac faylını oxuyur', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const ST = require('../lib/store.js');
  const recs = syn.generate({ seed: 5 });
  const map = Object.fromEntries(recs.map((r) => [r.id, r]));
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bz-')), 'x.json');
  fs.writeFileSync(file, JSON.stringify(ST.exportData(map, { rates: { USD: 1.71, EUR: 1.95 } }, 0)));
  const d = E.loadExport(file);
  assert.equal(d.listings.length, recs.length);
  assert.deepEqual(d.rates, { USD: 1.71, EUR: 1.95 });
  assert.equal(d.listings[0].trueFair, undefined, 'ağ siyahıda olmayan sahə ixrac olunmur');
});

test('parseArgs variantları və məzənnəni oxuyur', () => {
  const a = E.parseArgs(['x.json', '--variant=v1,current', '--usd=1.7', '--eur=1.9']);
  assert.deepEqual(a.files, ['x.json']);
  assert.deepEqual(a.variants, ['v1', 'current']);
  assert.equal(a.usd, 1.7);
  assert.equal(a.eur, 1.9);
});

test('eval: rəy hesabatı hökmü istifadəçinin rəyi ilə müqayisə edir', () => {
  const rows = [
    { id: '1', ok: true, verdict: 'cheap' },
    { id: '2', ok: true, verdict: 'normal' },
    { id: '3', ok: false },
  ];
  const fb = [
    { id: '1', verdict: 'suspicious', says: 'normal' },
    { id: '1', verdict: 'suspicious', says: 'cheap' }, // sonuncu rəy götürülür
    { id: '2', verdict: 'expensive', says: 'cheap' },
    { id: '3', verdict: 'normal', says: 'normal' },
    { id: '4', verdict: 'cheap', says: 'nə bilim' },
  ];
  const r = E.feedbackReport(fb, rows);
  assert.equal(r.n, 3);
  assert.equal(r.stored.n, 3);
  assert.equal(r.stored.agree, 2 / 3);
  assert.equal(r.stored.opposite, 1 / 3);
  assert.equal(r.model.n, 2);
  assert.equal(r.model.agree, 0.5);
  assert.equal(r.confusion.expensive.cheap, 1);
  assert.equal(E.feedbackReport([], rows), null);
});

test('eval: ixrac faylındakı rəylər hesabata düşür', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const ST = require('../lib/store.js');
  const recs = syn.generate({ seed: 6, n: 120 });
  const map = Object.fromEntries(recs.map((r) => [r.id, r]));
  const fb = recs.slice(0, 5).map((r) => ({ id: r.id, verdict: 'normal', says: 'normal' }));
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bz-')), 'x.json');
  fs.writeFileSync(file, JSON.stringify(ST.exportData(map, null, 0, fb)));
  const out = E.run(E.parseArgs([file]));
  assert.equal(out.results.current.feedback.n, 5);
  assert.equal(out.results.current.feedback.stored.agree, 1);
});
