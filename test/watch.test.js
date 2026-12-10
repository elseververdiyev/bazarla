const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../lib/watch.js');
const P = require('../lib/parse.js');

const rec = { id: '7654321', url: 'https://turbo.az/autos/7654321', title: 'Toyota Prius', year: 2016, price: 24500, cur: 'AZN' };

test('toggle elanı əlavə edir və çıxarır', () => {
  const a = W.toggle({}, rec, 100);
  assert.equal(a[rec.id].price, 24500);
  assert.equal(a[rec.id].status, 'active');
  assert.deepEqual(a[rec.id].history, [{ t: 100, price: 24500, cur: 'AZN' }]);
  const b = W.toggle(a, rec, 200);
  assert.deepEqual(b, {});
  assert.ok(a[rec.id], 'əvvəlki obyekt dəyişmir');
});

test('applyCheck: qiymət enəndə bildiriş', () => {
  const e = W.toggle({}, rec, 100)[rec.id];
  const r = W.applyCheck(e, { price: 22900, cur: 'AZN' }, 200);
  assert.deepEqual(r.notify, { title: 'Bazarla: qiymət endi', message: 'Toyota Prius 2016: 24 500 → 22 900 AZN (−7%)' });
  assert.equal(r.entry.price, 22900);
  assert.equal(r.entry.checkedAt, 200);
  assert.equal(r.entry.history.length, 2);
  assert.ok(Math.abs(W.change(r.entry) - (22900 / 24500 - 1)) < 1e-12);
  const up = W.applyCheck(r.entry, { price: 23500, cur: 'AZN' }, 300);
  assert.equal(up.notify, null, 'qiymət artanda bildiriş yoxdur');
  assert.equal(up.entry.price, 23500);
  const same = W.applyCheck(up.entry, { price: 23500, cur: 'AZN' }, 400);
  assert.equal(same.entry.history.length, 3, 'eyni qiymət tarixçəyə yazılmır');
});

test('applyCheck: elan silinib', () => {
  const e = W.toggle({}, rec, 100)[rec.id];
  const r = W.applyCheck(e, { gone: true }, 200);
  assert.equal(r.entry.status, 'gone');
  assert.equal(r.notify, null);
  assert.equal(W.dueForCheck({ [rec.id]: r.entry }).length, 0, 'silinmiş elan yenidən yoxlanılmır');
  assert.equal(W.applyCheck(e, null, 300).entry.status, 'active', 'oxunmayanda status dəyişmir');
});

test('dueForCheck: ən çoxdan yoxlanılanlar əvvəl, ən çox 30', () => {
  const list = {};
  for (let i = 0; i < 40; i++) list[i] = { id: String(i), checkedAt: 1000 - i, status: 'active' };
  const due = W.dueForCheck(list);
  assert.equal(due.length, 30);
  assert.equal(due[0].id, '39');
});

test('liteDetail: DOM-suz qiymət və silinmiş elan', () => {
  const html = '<div class="product-price"><div class="product-price__i product-price__i--bold">22 900 AZN</div><div class="product-price__i">≈ 13 470 USD</div></div>';
  assert.deepEqual(P.liteDetail(html, 200), { price: 22900, cur: 'AZN' });
  assert.deepEqual(P.liteDetail('<div class="product-price__i product-price__i--bold">12 500 $</div>', 200), { price: 12500, cur: 'USD' });
  assert.deepEqual(P.liteDetail('{"@type":"Offer","price":"18000","priceCurrency":"EUR"}', 200), { price: 18000, cur: 'EUR' });
  assert.deepEqual(P.liteDetail('<meta itemprop="price" content="15000"><meta itemprop="priceCurrency" content="USD">', 200), { price: 15000, cur: 'USD' });
  assert.deepEqual(P.liteDetail('', 404), { gone: true });
  assert.deepEqual(P.liteDetail('<div class="alert">Elan aktiv deyil</div>', 200), { gone: true });
  assert.equal(P.liteDetail('<html>boş</html>', 200), null);
});
