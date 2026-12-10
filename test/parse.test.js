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

// ---- Elan səhifəsi: xüsusiyyətlər cədvəli (HTML parçası ilə) ----

const { parseHTML } = require('./fixtures/minidom.js');

function detailHTML(rows, price = '24 500 AZN') {
  const row = ([name, value]) =>
    `<div class="product-properties__i"><label class="product-properties__i-name">${name}</label><span class="product-properties__i-value">${value}</span></div>`;
  return `<html><body>
    <div class="product-price"><div class="product-price__i product-price__i--bold">${price}</div></div>
    <div class="product-properties">${rows.map(row).join('')}</div>
  </body></html>`;
}

const BASE_ROWS = [
  ['Şəhər', 'Bakı'],
  ['Marka', '<a href="/autos?q%5Bmake%5D%5B%5D=3">Toyota</a>'],
  ['Model', '<a href="/autos?q%5Bmake%5D%5B%5D=3&amp;q%5Bmodel%5D%5B%5D=99">Prius</a>'],
  ['Buraxılış ili', '2016'],
  ['Yürüş', '145 000 km'],
];

function detail(extraRows) {
  const doc = parseHTML(detailHTML(BASE_ROWS.concat(extraRows)));
  return P.extractDetail(doc, 'https://turbo.az/autos/7654321-toyota-prius');
}

test('extractDetail əsas sahələri və model linkini oxuyur', () => {
  const d = detail([['Mühərrik', '1.8 L / 99 a.g. / Hibrid']]);
  assert.equal(d.rec.id, '7654321');
  assert.equal(d.rec.key, 'toyota prius');
  assert.equal(d.rec.year, 2016);
  assert.equal(d.rec.km, 145000);
  assert.equal(d.rec.engine, 1.8);
  assert.equal(d.rec.price, 24500);
  assert.equal(d.rec.city, 'Bakı');
  assert.match(d.searchUrl, /q%5Bmodel%5D%5B%5D=99/);
});

test('Mühərrik sətri: həcm, güc və yanacaq birlikdə', () => {
  const d = detail([['Mühərrik', '1.8 L/99 a.g./Hibrid']]);
  assert.equal(d.rec.engine, 1.8);
  assert.equal(d.rec.hp, 99);
  assert.equal(d.rec.fuel, 'hybrid');
  const d2 = detail([['Mühərrik', '2.0 L / 245 a.g. / Plug-in Hibrid']]);
  assert.equal(d2.rec.fuel, 'plugin');
  assert.equal(d2.rec.hp, 245);
  const d3 = detail([['Mühərrik', '3.0 L / 249 a.g. / Dizel']]);
  assert.equal(d3.rec.fuel, 'diesel');
});

test('market: hansı bazar üçün yığılıb', () => {
  const cases = { Amerika: 'us', Avropa: 'eu', Koreya: 'kr', Dubay: 'ae', Rusiya: 'ru', Yaponiya: 'jp', 'Çin': 'cn', 'Rəsmi diler': 'other' };
  for (const [text, want] of Object.entries(cases)) {
    assert.equal(detail([['Hansı bazar üçün yığılıb', text]]).rec.market, want, text);
  }
  assert.equal(detail([]).rec.market, undefined, 'sahə yoxdursa, dəyər də yoxdur');
});

test('damaged və painted: vəziyyəti sətrindən', () => {
  let r = detail([['Vəziyyəti', 'Vuruğu var, rənglənib']]).rec;
  assert.equal(r.damaged, true);
  assert.equal(r.painted, true);
  r = detail([['Vəziyyəti', 'Vuruğu yoxdur, rənglənməyib']]).rec;
  assert.equal(r.damaged, false);
  assert.equal(r.painted, false);
  r = detail([['Vəziyyəti', 'Vuruğu yoxdur, rənglənib']]).rec;
  assert.equal(r.damaged, false);
  assert.equal(r.painted, true);
});

test('fuel: ayrıca yanacaq sahəsi', () => {
  assert.equal(detail([['Yanacaq növü', 'Benzin']]).rec.fuel, 'petrol');
  assert.equal(detail([['Yanacaq növü', 'Elektro']]).rec.fuel, 'electric');
  assert.equal(detail([['Yanacaq növü', 'Qaz']]).rec.fuel, 'gas');
});

test('gearbox: sürətlər qutusu', () => {
  const cases = { Avtomat: 'auto', Mexaniki: 'manual', 'Robotlaşdırılmış': 'robot', Variator: 'cvt' };
  for (const [text, want] of Object.entries(cases)) assert.equal(detail([['Sürətlər qutusu', text]]).rec.gearbox, want, text);
});

test('drive: ötürücü', () => {
  assert.equal(detail([['Ötürücü', 'Ön']]).rec.drive, 'fwd');
  assert.equal(detail([['Ötürücü', 'Arxa']]).rec.drive, 'rwd');
  assert.equal(detail([['Ötürücü', 'Tam']]).rec.drive, 'awd');
});

test('body, isNew, owners, hp', () => {
  const r = detail([['Ban növü', 'Sedan'], ['Yeni', 'Xeyr'], ['Sahiblər', '2'], ['Mühərrikin gücü, a.g.', '150']]).rec;
  assert.equal(r.body, 'sedan');
  assert.equal(r.isNew, false);
  assert.equal(r.owners, 2);
  assert.equal(r.hp, 150);
  const r2 = detail([['Yeni', 'Bəli'], ['Sahiblər', '4 və daha çox']]).rec;
  assert.equal(r2.isNew, true);
  assert.equal(r2.owners, 4);
});

// ---- Siyahı səhifəsi ----

function cardHTML(id, extra = '') {
  return `<div class="products-i">
    <a class="products-i__link" href="/autos/${id}-toyota-prius"></a>
    ${extra}
    <div class="products-i__price"><div class="product-price">21 500 <span>AZN</span></div></div>
    <div class="products-i__name">Toyota Prius</div>
    <div class="products-i__attributes">2016, 1.8 L, 145 000 km</div>
    <div class="products-i__datetime">Bakı, bugün 14:20</div>
  </div>`;
}

test('extractCards kartları oxuyur, "Yeni" nişanını tanıyır', () => {
  const doc = parseHTML(`<div class="products">${cardHTML(7000111)}${cardHTML(7000222, '<div class="products-i__label">Yeni</div>')}</div>`);
  const cards = P.extractCards(doc);
  assert.equal(cards.length, 2);
  assert.deepEqual(
    { id: cards[0].rec.id, key: cards[0].rec.key, year: cards[0].rec.year, km: cards[0].rec.km, price: cards[0].rec.price, city: cards[0].rec.city },
    { id: "7000111", key: "toyota prius", year: 2016, km: 145000, price: 21500, city: "Bakı" }
  );
  assert.equal(cards[0].rec.isNew, undefined);
  assert.equal(cards[1].rec.isNew, true);
});
