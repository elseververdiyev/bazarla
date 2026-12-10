const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../lib/parse.js');

test('parsePrice müxtəlif formatları oxuyur', () => {
  assert.deepEqual(P.parsePrice('21 500 AZN'), { amount: 21500, cur: 'AZN' });
  assert.deepEqual(P.parsePrice('12 500 $'), { amount: 12500, cur: 'USD' });
  assert.deepEqual(P.parsePrice('$ 9 900'), { amount: 9900, cur: 'USD' });
  assert.deepEqual(P.parsePrice('≈ 36 550 ₼'), { amount: 36550, cur: 'AZN' });
  assert.deepEqual(P.parsePrice('18 000 EUR'), { amount: 18000, cur: 'EUR' });
  assert.equal(P.parsePrice('Razılaşma yolu ilə'), null);
});

test('parseAttributes il, mühərrik və yürüşü oxuyur', () => {
  assert.deepEqual(P.parseAttributes('2016, 1.8 L, 145 000 km'), { year: 2016, engine: 1.8, km: 145000 });
  assert.deepEqual(P.parseAttributes('2023, 0 km'), { year: 2023, engine: null, km: 0 });
  assert.deepEqual(P.parseAttributes('2008, 2,0 L, 310 500 km'), { year: 2008, engine: 2, km: 310500 });
});

test('idFromHref elan nömrəsini çıxarır', () => {
  assert.equal(P.idFromHref('/autos/7654321-toyota-prius'), '7654321');
  assert.equal(P.idFromHref('https://turbo.az/autos/123456'), '123456');
  assert.equal(P.idFromHref('/autos?q[make][]=3'), null);
});

test('modelKey normallaşdırır', () => {
  assert.equal(P.modelKey('  Toyota   Prius '), 'toyota prius');
});
