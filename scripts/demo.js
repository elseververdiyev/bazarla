// Ekran görüntüləri və yoxlama üçün DEMO səhifələr: saxta elanlar, sadə neytral dizayn.
// Turbo.az-ın elan quruluşunu (sinif adlarını) təqlid edir, real məlumat deyil.

const CAR_SVG = (hue) => `
<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="bg${hue}" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="hsl(${hue} 30% 92%)"/><stop offset="1" stop-color="hsl(${hue} 25% 82%)"/></linearGradient></defs>
  <rect width="320" height="200" fill="url(#bg${hue})"/>
  <g fill="hsl(${hue} 18% 52%)" opacity="0.75">
    <path d="M58 132 q6-30 36-34 l26-22 q10-8 26-8 h54 q16 0 28 10 l26 22 q28 4 32 32 v10 h-228z"/>
    <circle cx="104" cy="142" r="18" fill="hsl(${hue} 12% 30%)"/><circle cx="222" cy="142" r="18" fill="hsl(${hue} 12% 30%)"/>
  </g>
  <g fill="hsl(${hue} 35% 94%)" opacity="0.9"><path d="M128 80 l12-10 h36 v24 h-60z"/><path d="M186 70 h22 q10 0 18 8 l10 16 h-50z"/></g>
</svg>`;

function rng(seed) {
  let x = seed;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

const MODELS = {
  prius: { title: 'Toyota Prius', base: 27000, ref: 2016, engines: [1.5, 1.8, 1.8], years: [2006, 2023], n: 150 },
  camry: { title: 'Toyota Camry', base: 38000, ref: 2017, engines: [2.5, 3.5], years: [2012, 2022], n: 40 },
};

function pickMarket(r) {
  return ['Avropa', 'Koreya', 'Dubay', 'Rəsmi diler', 'Avropa'][Math.floor(r() * 5)];
}

function fairPrice(m, year, km) {
  return m.base * Math.pow(1.085, year - m.ref) * Math.pow(0.988, (km - 100000) / 1e4);
}

const CITIES = ['Bakı', 'Bakı', 'Bakı', 'Sumqayıt', 'Gəncə', 'Xırdalan'];
const WHEN = ['bugün 14:20', 'bugün 12:05', 'dünən 19:40', '07.12.2026', 'bugün 09:15', 'dünən 11:30'];

// Hamısı deterministikdir: hər dəfə eyni elanlar.
function listings() {
  const r = rng(42);
  const out = [];
  let id = 7600000;
  for (const [k, m] of Object.entries(MODELS)) {
    for (let i = 0; i < m.n; i++) {
      const year = m.years[0] + Math.floor(r() * (m.years[1] - m.years[0] + 1));
      const age = 2026 - year;
      const km = Math.round((age * (13000 + r() * 12000)) / 500) * 500;
      const engine = m.engines[Math.floor(r() * m.engines.length)];
      const noise = 0.9 + r() * 0.2;
      let price = Math.round((fairPrice(m, year, km) * (engine > 3 ? 1.12 : 1) * noise) / 100) * 100;
      let cur = 'AZN';
      if (r() < 0.15) {
        cur = 'USD';
        price = Math.round(price / 1.7 / 100) * 100;
      }
      const us = r() < 0.12;
      const damaged = us ? r() < 0.4 : r() < 0.06;
      if (us) price = Math.round((price * 0.76) / 100) * 100;
      if (damaged) price = Math.round((price * 0.8) / 100) * 100;
      out.push({ id: String(id++), model: k, title: m.title, year, km, engine, price, cur, city: CITIES[i % 6], when: WHEN[i % 6], hue: Math.floor(r() * 360), market: us ? 'Amerika' : pickMarket(r), damaged, owners: 1 + Math.floor(r() * r() * 4) });
    }
  }
  // Əsas ekranda müxtəlif hökmlər görünsün deyə ilk kartları əl ilə qururuq.
  const P = MODELS.prius;
  const hand = [
    { id: '7654321', year: 2016, km: 145000, k: 0.84 },  // demo elan səhifəsi: ucuz
    { id: '7651002', year: 2017, km: 98000, k: 1.0 },
    { id: '7651003', year: 2015, km: 182000, k: 1.17 },
    { id: '7651004', year: 2016, km: 120000, k: 0.58 },  // şübhəli ucuz
    { id: '7651005', year: 2018, km: 76000, k: 0.93 },
    { id: '7651006', year: 2014, km: 230000, k: 1.02 },
    { id: '7651007', year: 2016, km: 145500, k: 0.86 },  // eyni maşın, təkrar elan
    { id: '7651008', year: 2016, km: 138000, k: 1.04 },  // bazarlıq təklifi: çoxdan satılmır, qiyməti endirilib
    { id: '7651009', year: 2017, km: 64000, k: 0.62, market: 'Amerika', damaged: true },  // xəbərdarlıq nümunəsi
  ];
  const handRecs = hand.map((h, i) => ({
    id: h.id, model: 'prius', title: P.title, year: h.year, km: h.km, engine: 1.8,
    price: Math.round((fairPrice(P, h.year, h.km) * h.k) / 100) * 100, cur: 'AZN',
    city: CITIES[i % 6], when: WHEN[i % 6], hue: [210, 30, 0, 160, 260, 90, 200, 120, 340][i],
    market: h.market, damaged: !!h.damaged,
  }));
  handRecs.splice(4, 0, { id: '7651099', model: 'mirai', title: 'Toyota Mirai', year: 2021, km: 41000, engine: null, price: 58500, cur: 'AZN', city: 'Bakı', when: 'bugün 10:10', hue: 300 });
  // Camry: bir az baha olan nümunə əsas səhifəyə
  const C = MODELS.camry;
  handRecs.push({ id: '7651110', model: 'camry', title: C.title, year: 2018, km: 88000, engine: 2.5, price: Math.round((fairPrice(C, 2018, 88000) * 1.11) / 100) * 100, cur: 'AZN', city: 'Bakı', when: 'bugün 13:00', hue: 20 });
  return handRecs.concat(out);
}

const PER_PAGE = 24;

const fmt = (n) => n.toLocaleString('ru-RU').replace(/ /g, ' ');

function card(l) {
  const attrs = [l.year, l.engine ? `${l.engine.toFixed(1)} L` : null, `${fmt(l.km)} km`].filter(Boolean).join(', ');
  const price = l.cur === 'USD' ? `${fmt(l.price)} <span>$</span>` : `${fmt(l.price)} <span>AZN</span>`;
  return `
  <div class="products-i">
    <a class="products-i__link" href="/autos/${l.id}-${l.title.toLowerCase().replace(/\s+/g, '-')}" target="_self"></a>
    <div class="products-i__top">${CAR_SVG(l.hue)}</div>
    <div class="products-i__bottom">
      <div class="products-i__price products-i__bottom-text"><div class="product-price">${price}</div></div>
      <div class="products-i__name products-i__bottom-text">${l.title}</div>
      <div class="products-i__attributes products-i__bottom-text">${attrs}</div>
      <div class="products-i__datetime">${l.city}, ${l.when}</div>
    </div>
  </div>`;
}

const BASE_CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; background: #f2f3f5; color: #222; font: 14px/1.4 Inter, system-ui, sans-serif; }
  .demo-bar { background: #fff7d6; color: #6b5300; text-align: center; font-size: 12px; padding: 5px; border-bottom: 1px solid #f0e2a8; }
  .site { background: #fff; border-bottom: 1px solid #e4e6ea; }
  .site__in { max-width: 1200px; margin: 0 auto; padding: 14px 20px; display: flex; align-items: center; gap: 28px; }
  .site__logo { font-weight: 800; font-size: 20px; letter-spacing: -0.02em; color: #333; }
  .site__logo b { color: #8a8f98; font-weight: 600; }
  .site nav { display: flex; gap: 20px; color: #666; font-size: 14px; }
  .site__btn { margin-left: auto; background: #333; color: #fff; padding: 8px 14px; border-radius: 8px; font-weight: 600; font-size: 13px; }
  main { max-width: 1200px; margin: 0 auto; padding: 18px 20px 40px; }
  h2 { font-size: 20px; margin: 4px 0 4px; }
  .sub { color: #777; margin-bottom: 14px; font-size: 13px; }
  .filters { display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; }
  .filters span, .filters select { background: #fff; border: 1px solid #e1e3e8; border-radius: 8px; padding: 7px 12px; color: #555; font: 13px Inter, system-ui, sans-serif; }
`;

// Demo axtarış formasının filtrləri (Turbo.az-ın real parametr adları yoxlanılmayıb, bax README).
const YEARS = Array.from({ length: 30 }, (_, i) => 2025 - i);
const VOLUMES = [1000, 1200, 1400, 1500, 1600, 1800, 2000, 2200, 2400, 2500, 3000, 3500];
const sel = (name, label, values, fmtv) =>
  `<select name="${name}"><option value="">${label}</option>${values.map((v) => `<option value="${v}">${fmtv ? fmtv(v) : v}</option>`).join('')}</select>`;

function filterListings(q) {
  const num = (k) => (q[k] != null && q[k] !== '' ? +q[k] : null);
  return listings().filter((l) => {
    if (q['q[model][]'] && l.model !== q['q[model][]']) return false;
    if (num('q[year_from]') != null && l.year < num('q[year_from]')) return false;
    if (num('q[year_to]') != null && l.year > num('q[year_to]')) return false;
    const cc = l.engine ? Math.round(l.engine * 1000) : null;
    if (num('q[engine_volume_from]') != null && !(cc >= num('q[engine_volume_from]'))) return false;
    if (num('q[engine_volume_to]') != null && !(cc <= num('q[engine_volume_to]'))) return false;
    return true;
  });
}

function searchPage(page, q) {
  const all = filterListings(q || {});
  const items = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  return `<!DOCTYPE html><html lang="az"><head><meta charset="utf-8"><title>Demo — Toyota elanları</title>
  <style>${BASE_CSS}
    .products { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
    .products-i { position: relative; background: #fff; border-radius: 10px; overflow: hidden; border: 1px solid #e6e8ec; }
    .products-i__link { position: absolute; inset: 0; z-index: 2; }
    .products-i__top svg { display: block; width: 100%; height: 170px; }
    .products-i__bottom { padding: 10px 12px 12px; }
    .products-i__price { display: flex; align-items: center; flex-wrap: wrap; }
    .product-price { font-size: 18px; font-weight: 700; }
    .product-price span { font-size: 14px; font-weight: 600; }
    .products-i__name { margin-top: 4px; font-size: 14px; }
    .products-i__attributes { color: #555; font-size: 13px; }
    .products-i__datetime { color: #999; font-size: 12px; margin-top: 4px; }
    .pager { display: flex; gap: 6px; margin-top: 18px; }
    .pager a { padding: 6px 11px; background: #fff; border: 1px solid #e1e3e8; border-radius: 7px; color: #444; text-decoration: none; }
  </style></head><body>
  <div class="demo-bar">DEMO SƏHİFƏ · elanlar saxtadır · yalnız Bazarla-nın necə göründüyünü göstərmək üçündür</div>
  <header class="site"><div class="site__in"><div class="site__logo">avto<b>.demo</b></div>
    <nav><span>Avtomobillər</span><span>Ehtiyat hissələri</span><span>Salonlar</span></nav><span class="site__btn">+ Yeni elan</span></div></header>
  <main>
    <h2>Toyota</h2>
    <div class="sub">${all.length} elan · səhifə ${page}</div>
    <form class="filters" action="/autos" method="get"><span>Marka: Toyota</span><span>Model: hamısı</span><span>Qiymət, ₼</span>
      ${sel('q[year_from]', 'İl, min.', YEARS)}${sel('q[year_to]', 'İl, maks.', YEARS)}
      ${sel('q[engine_volume_from]', 'Həcm, min.', VOLUMES, (v) => (v / 1000).toFixed(1) + ' L')}${sel('q[engine_volume_to]', 'Həcm, maks.', VOLUMES, (v) => (v / 1000).toFixed(1) + ' L')}
      <span>Yürüş</span></form>
    <div class="products">${items.map(card).join('')}</div>
    <div class="pager"><a href="/autos?page=1">1</a><a href="/autos?page=2">2</a><a href="/autos?page=3">3</a><a href="/autos?page=4">4</a></div>
  </main></body></html>`;
}

function searchPageFor(url) {
  const u = new URL(url);
  const page = Math.max(1, parseInt(u.searchParams.get('page') || '1', 10));
  const q = Object.fromEntries(u.searchParams.entries());
  const n = filterListings(q).length;
  if (page > 1 && (page - 1) * PER_PAGE >= n) return null;
  return searchPage(page, q);
}

function detailPage(id) {
  const l = listings().find((x) => x.id === id);
  if (!l) return null;
  const usd = l.cur === 'AZN' ? `≈ ${fmt(Math.round(l.price / 1.7))} USD` : `≈ ${fmt(Math.round(l.price * 1.7))} AZN`;
  const priceMain = l.cur === 'USD' ? `${fmt(l.price)} $` : `${fmt(l.price)} AZN`;
  const prop = (name, value) => `<div class="product-properties__i"><label class="product-properties__i-name">${name}</label><span class="product-properties__i-value">${value}</span></div>`;
  const [make, ...rest] = l.title.split(' ');
  return `<!DOCTYPE html><html lang="az"><head><meta charset="utf-8"><title>Demo — ${l.title}</title>
  <style>${BASE_CSS}
    .crumbs { color: #888; font-size: 13px; margin-bottom: 8px; }
    .product-title { font-size: 22px; margin: 0 0 14px; }
    .product-section { display: grid; grid-template-columns: 1fr 380px; gap: 22px; align-items: start; }
    .gallery svg { width: 100%; height: 440px; display: block; border-radius: 12px; }
    .thumbs { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-top: 8px; }
    .thumbs div { height: 64px; border-radius: 8px; background: #e3e5ea; }
    .product-sidebar__box { background: #fff; border: 1px solid #e6e8ec; border-radius: 12px; padding: 16px; }
    .product-price__i--bold { font-size: 28px; font-weight: 800; }
    .product-price__i { color: #777; }
    .seller { margin-top: 14px; padding-top: 12px; border-top: 1px solid #eee; }
    .seller b { display: block; }
    .phone { margin-top: 10px; background: #3b9c4a; color: #fff; text-align: center; border-radius: 8px; padding: 10px; font-weight: 700; }
    .product-properties { background: #fff; border: 1px solid #e6e8ec; border-radius: 12px; padding: 6px 16px; margin-top: 18px; columns: 2; column-gap: 40px; }
    .product-properties__i { display: flex; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid #f0f1f3; break-inside: avoid; }
    .product-properties__i-name { color: #888; }
    .product-properties__i-value a { color: #2a5bd7; text-decoration: none; }
    .desc { margin-top: 18px; background: #fff; border: 1px solid #e6e8ec; border-radius: 12px; padding: 14px 16px; color: #444; }
  </style></head><body>
  <div class="demo-bar">DEMO SƏHİFƏ · elan saxtadır · yalnız Bazarla-nın necə göründüyünü göstərmək üçündür</div>
  <header class="site"><div class="site__in"><div class="site__logo">avto<b>.demo</b></div>
    <nav><span>Avtomobillər</span><span>Ehtiyat hissələri</span><span>Salonlar</span></nav><span class="site__btn">+ Yeni elan</span></div></header>
  <main>
    <div class="crumbs">Avtomobillər › ${make} › ${rest.join(' ')}</div>
    <h1 class="product-title">${l.title}, ${l.engine ? l.engine.toFixed(1) + ' L, ' : ''}${l.year} il, ${fmt(l.km)} km</h1>
    <div class="product-section">
      <div>
        <div class="gallery">${CAR_SVG(l.hue)}</div>
        <div class="thumbs"><div></div><div></div><div></div><div></div><div></div></div>
        <div class="product-properties">
          ${prop('Şəhər', l.city)}
          ${prop('Marka', `<a href="/autos?q%5Bmake%5D%5B%5D=3">${make}</a>`)}
          ${prop('Model', `<a href="/autos?q%5Bmake%5D%5B%5D=3&amp;q%5Bmodel%5D%5B%5D=${l.model}">${rest.join(' ')}</a>`)}
          ${prop('Buraxılış ili', l.year)}
          ${prop('Ban növü', 'Liftbek')}
          ${prop('Rəng', 'Gümüşü')}
          ${prop('Mühərrik', l.engine ? `${l.engine.toFixed(1)} L / 99 a.g. / Hibrid` : 'Hidrogen')}
          ${prop('Yürüş', `${fmt(l.km)} km`)}
          ${prop('Sürətlər qutusu', 'Variator')}
          ${prop('Ötürücü', 'Ön')}
          ${prop('Yeni', 'Xeyr')}
          ${prop('Sahiblər', l.owners || 1)}
          ${prop('Vəziyyəti', l.damaged ? 'Vuruğu var, rənglənib' : 'Vuruğu yoxdur, rənglənməyib')}
          ${prop('Hansı bazar üçün yığılıb', l.market || 'Avropa')}
        </div>
        <div class="desc">Maşın səliqəli saxlanılıb, bütün servisləri vaxtında olunub. Real alıcıya güzəşt ediləcək. (Demo mətn.)</div>
      </div>
      <aside>
        <div class="product-sidebar__box">
          <div class="product-price"><div class="product-price__i product-price__i--bold">${priceMain}</div><div class="product-price__i">${usd}</div></div>
          <div class="seller"><b>Rauf</b><span style="color:#888">${l.city}</span><div class="phone">(055) 000-00-00</div></div>
        </div>
      </aside>
    </div>
  </main></body></html>`;
}

// Yaddaşa əvvəlcədən yazılan demo tarixçə: son 10 həftədə görülmüş Prius elanları (trend qrafiki üçün),
// bazar həftədə ~0.6% ucuzlaşıb. Əsas elanların öz qiymət tarixçəsi də buradadır.
function seedListings(now) {
  const DAY = 864e5;
  const WEEK = 7 * DAY;
  const r = rng(7);
  const rec = (l, extra) => Object.assign({
    id: l.id, key: l.title.toLowerCase(), title: l.title, year: l.year, engine: l.engine, km: l.km,
    price: l.price, cur: l.cur, city: l.city, url: `https://turbo.az/autos/${l.id}-${l.title.toLowerCase().replace(/\s+/g, '-')}`,
  }, extra);
  const out = {};
  const hand = new Set(['7654321', '7651007', '7651008', '7651009']);
  for (const l of listings()) {
    if (l.model !== 'prius' || hand.has(l.id) || l.year < 2013 || l.year > 2019 || r() < 0.25) continue;
    const weeks = [];
    const first = 3 + Math.floor(r() * 8); // 3–10 həftə əvvəl görülüb
    for (let w = first; w >= 1; w -= 1 + Math.floor(r() * 2)) weeks.push(w);
    const history = weeks.map((w) => ({
      t: now - w * WEEK - Math.floor(r() * 3) * DAY,
      price: Math.round((l.price * (1 + 0.006 * w)) / 100) * 100,
      cur: l.cur,
    }));
    history.push({ t: now - 2 * DAY, price: l.price, cur: l.cur });
    out[l.id] = rec(l, { firstSeen: history[0].t, lastSeen: now - 2 * DAY, history });
  }
  const byId = Object.fromEntries(listings().map((l) => [l.id, l]));
  const main = byId['7654321'];
  out[main.id] = rec(main, {
    firstSeen: now - 26 * DAY, lastSeen: now - 2 * DAY,
    history: [
      { t: now - 26 * DAY, price: Math.round((main.price * 1.1) / 100) * 100, cur: 'AZN' },
      { t: now - 11 * DAY, price: Math.round((main.price * 1.045) / 100) * 100, cur: 'AZN' },
      { t: now - 4 * DAY, price: main.price, cur: 'AZN' },
    ],
  });
  const slow = byId['7651008'];
  out[slow.id] = rec(slow, {
    firstSeen: now - 34 * DAY, lastSeen: now - 1 * DAY,
    history: [
      { t: now - 34 * DAY, price: Math.round((slow.price * 1.08) / 100) * 100, cur: 'AZN' },
      { t: now - 9 * DAY, price: slow.price, cur: 'AZN' },
    ],
  });
  return out;
}

// Popup üçün demo izləmə siyahısı.
function seedWatchlist(now) {
  const DAY = 864e5;
  const byId = Object.fromEntries(listings().map((l) => [l.id, l]));
  const entry = (l, first, status, addedDaysAgo) => ({
    id: l.id, url: `https://turbo.az/autos/${l.id}`, title: l.title, year: l.year,
    addedAt: now - addedDaysAgo * DAY, firstPrice: first, price: l.price, cur: l.cur,
    checkedAt: now - 3 * 3600e3, status,
    history: [{ t: now - addedDaysAgo * DAY, price: first, cur: l.cur }].concat(first !== l.price ? [{ t: now - 2 * DAY, price: l.price, cur: l.cur }] : []),
  });
  const a = byId['7651008'];
  const b = byId['7651110'];
  const c = byId['7651005'];
  return {
    [a.id]: entry(a, Math.round((a.price * 1.08) / 100) * 100, 'active', 12),
    [b.id]: entry(b, b.price, 'active', 5),
    [c.id]: entry(c, c.price, 'gone', 20),
  };
}

module.exports = { listings, searchPageFor, detailPage, seedListings, seedWatchlist, MODELS };
