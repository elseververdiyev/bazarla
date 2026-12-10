const test = require('node:test');
const assert = require('node:assert/strict');
const ST = require('../lib/store.js');

test('mergeRecord qiymət dəyişəndə tarixçəyə yazır', () => {
  const a = ST.mergeRecord(null, { id: '1', price: 24000, cur: 'AZN', km: 100000 }, 100);
  assert.equal(a.firstSeen, 100);
  const b = ST.mergeRecord(a, { id: '1', price: 24000, cur: 'AZN', km: null }, 200);
  assert.equal(b.history.length, 1, 'eyni qiymət təkrar yazılmır');
  assert.equal(b.km, 100000, 'boş dəyər köhnəni silmir');
  const c = ST.mergeRecord(b, { id: '1', price: 22000, cur: 'AZN' }, 300);
  assert.deepEqual(c.history.map((x) => x.price), [24000, 22000]);
  assert.equal(c.firstSeen, 100);
  assert.equal(c.lastSeen, 300);
});

test('exportData yalnız ağ siyahıdakı sahələri götürür', () => {
  const listings = {
    1: { id: '1', key: 'toyota prius', title: 'Toyota Prius', year: 2016, km: 1, price: 2, cur: 'AZN', seller: 'Rauf', phone: '055', history: [{ t: 1, price: 2, cur: 'AZN', note: 'x' }] },
  };
  const d = ST.exportData(listings, { rates: { USD: 1.7, EUR: 1.9 }, source: 'AMB', date: '01.12.2026' }, 123);
  assert.equal(d.exportedAt, 123);
  assert.deepEqual(d.rates, { USD: 1.7, EUR: 1.9, source: 'AMB', date: '01.12.2026' });
  assert.equal(d.listings.length, 1);
  assert.equal(d.listings[0].seller, undefined);
  assert.equal(d.listings[0].phone, undefined);
  assert.deepEqual(d.listings[0].history, [{ t: 1, price: 2, cur: 'AZN' }]);
  assert.equal(ST.exportFileName(new Date(2026, 11, 9, 12).getTime()), 'bazarla-export-2026-12-09.json');
});

test('prune 180 gündən köhnə qeydləri silir, izlənənləri saxlayır', () => {
  const now = Date.UTC(2026, 11, 1);
  const day = 864e5;
  const all = {
    a: { id: 'a', lastSeen: now - 10 * day },
    b: { id: 'b', lastSeen: now - 200 * day },
    c: { id: 'c', lastSeen: now - 365 * day },
    d: { id: 'd' }, // tarixsiz köhnə qeyd: saxlanılır
  };
  const out = ST.prune(all, now, ['c']);
  assert.deepEqual(Object.keys(out).sort(), ['a', 'c', 'd']);
  const small = { a: all.a };
  assert.equal(ST.prune(small, now), small, 'dəyişiklik yoxdursa, eyni obyekt qaytarılır');
});

test('prune say limitini aşanda ən köhnələri silir', () => {
  const now = Date.UTC(2026, 11, 1);
  const all = {};
  for (let i = 0; i < ST.MAX_RECORDS + 5; i++) all['x' + i] = { id: 'x' + i, lastSeen: now - i * 1000 };
  const out = ST.prune(all, now, ['x' + (ST.MAX_RECORDS + 4)]);
  assert.equal(Object.keys(out).length, ST.MAX_RECORDS);
  assert.ok(out['x' + (ST.MAX_RECORDS + 4)], 'izlənən qeyd saxlanılır');
  assert.ok(out.x0);
  assert.ok(!out['x' + (ST.MAX_RECORDS + 3)]);
});
