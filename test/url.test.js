const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../lib/url.js');

const MODEL_URL = 'https://turbo.az/autos?q%5Bmake%5D%5B%5D=3&q%5Bmodel%5D%5B%5D=1234';
const rec = { id: '1', key: 'toyota prius', year: 2016, engine: 1.8 };

test('targetedSearchUrl il ±2 və mühərrik ±0.2 L əlavə edir', () => {
  const u = new URL(U.targetedSearchUrl(MODEL_URL, rec));
  assert.equal(u.searchParams.get('q[make][]'), '3');
  assert.equal(u.searchParams.get('q[model][]'), '1234');
  assert.equal(u.searchParams.get(U.CANDIDATES.yearFrom), '2014');
  assert.equal(u.searchParams.get(U.CANDIDATES.yearTo), '2018');
  assert.equal(u.searchParams.get(U.CANDIDATES.engineFrom), '1600');
  assert.equal(u.searchParams.get(U.CANDIDATES.engineTo), '2000');
});

test('targetedSearchUrl: litr vahidi, mühərriksiz elan, page parametri', () => {
  const params = { yearFrom: 'q[y1]', yearTo: 'q[y2]', engineFrom: 'q[e1]', engineTo: 'q[e2]', engineUnit: 'l' };
  const u = new URL(U.targetedSearchUrl(MODEL_URL + '&page=3', rec, params));
  assert.equal(u.searchParams.get('q[e1]'), '1.6');
  assert.equal(u.searchParams.get('q[e2]'), '2.0');
  assert.equal(u.searchParams.get('page'), null);
  const noEngine = new URL(U.targetedSearchUrl(MODEL_URL, { year: 2010 }, params));
  assert.equal(noEngine.searchParams.get('q[e1]'), null);
  assert.equal(noEngine.searchParams.get('q[y1]'), '2008');
});

test('targetedSearchUrl: işləməyən filtrlər əlavə olunmur', () => {
  const u = new URL(U.targetedSearchUrl(MODEL_URL, rec, U.CANDIDATES, { engine: 1 }));
  assert.equal(u.searchParams.get(U.CANDIDATES.engineFrom), null);
  assert.equal(u.searchParams.get(U.CANDIDATES.yearFrom), '2014');
  assert.equal(U.targetedSearchUrl(MODEL_URL, rec, U.CANDIDATES, { engine: 1, year: 1 }), null);
  assert.equal(U.targetedSearchUrl('', rec), null);
  assert.equal(U.targetedSearchUrl('yararsız', rec), null);
  assert.equal(U.targetedSearchUrl(MODEL_URL, { engine: 1.8 }), null);
});

test('discoverFilterParams formadakı adları tapır', () => {
  const fields = [
    { name: 'q[make][]' },
    { name: 'q[price_from]' },
    { name: 'q[price_to]' },
    { name: 'q[year_from]', values: ['2024', '2023'] },
    { name: 'q[year_to]', values: ['2024', '2023'] },
    { name: 'q[engine_volume_from]', values: ['50', '100', '1800', '2000'] },
    { name: 'q[engine_volume_to]', values: ['50', '100', '1800', '2000'] },
    { name: 'q[mileage_from]' },
    { name: 'q[mileage_to]' },
    { name: 'q[power_from]' },
  ];
  assert.deepEqual(U.discoverFilterParams(fields), {
    yearFrom: 'q[year_from]',
    yearTo: 'q[year_to]',
    engineFrom: 'q[engine_volume_from]',
    engineTo: 'q[engine_volume_to]',
    engineUnit: 'cc',
    source: 'form',
  });
  const liters = U.discoverFilterParams([
    { name: 'q[reg_year_min]' },
    { name: 'q[reg_year_max]' },
    { name: 'q[engine_min]', values: ['1.0', '1.8', '2.0'] },
    { name: 'q[engine_max]', values: ['1.0', '1.8'] },
  ]);
  assert.equal(liters.yearFrom, 'q[reg_year_min]');
  assert.equal(liters.engineUnit, 'l');
  assert.equal(U.discoverFilterParams([{ name: 'q[make][]' }, { name: 'q[price_from]' }]), null);
  const yearOnly = U.discoverFilterParams([{ name: 'q[year_from]' }, { name: 'q[year_to]' }]);
  assert.equal(yearOnly.engineFrom, undefined);
});

test('filterCheck filtrin tətbiq olunduğunu yoxlayır', () => {
  const mk = (year, engine) => ({ key: 'toyota prius', year, engine });
  const good = [mk(2014, 1.8), mk(2015, 1.8), mk(2016, 1.8), mk(2017, 1.8), mk(2018, 1.8), mk(2010, 1.5)];
  assert.deepEqual(U.filterCheck(good, rec), { year: true, engine: true, relevant: 5 });
  const ignored = [mk(2008, 1.5), mk(2009, 1.8), mk(2010, 1.8), mk(2011, 1.8), mk(2016, 1.8), mk(2020, 1.8)];
  const c = U.filterCheck(ignored, rec);
  assert.equal(c.year, false);
  assert.equal(c.relevant, 1);
  assert.deepEqual(U.filterCheck(good.slice(0, 3), rec), { year: null, engine: null, relevant: 3 }, 'az nəticə ilə hökm verilmir');
});
