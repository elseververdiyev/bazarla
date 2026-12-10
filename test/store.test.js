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
