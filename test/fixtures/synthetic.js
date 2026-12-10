// Bazarla — sintetik bazar generatoru (testlər və scripts/eval.js üçün).
//
// Qeydlər məlum qanunla yaradılır ki, real ixrac olmadan da modelin dəqiqliyini ölçmək mümkün olsun:
//
//   log p = a + b·(il − ref) + c·g(km) + d·log(mühərrik) + drift·gün + xüsusiyyətlər + səs-küy
//
// - b ≈ 0.08 (marka üzrə bir az fərqli), c ≈ −0.012 / 10 000 km, 100 min km-dən sonra yürüşün təsiri zəifləyir;
// - bazar zamanla dəyişir (drift), ona görə köhnə qeydlər bugünkü qiyməti pis göstərir;
// - xüsusiyyətlər (Amerika bazarı, vuruq, rəng, yeni maşın, yanacaq) qiymətə təsir edir, amma
//   qeydlərin yalnız bir hissəsində məlumdur (elan səhifəsi oxunubsa);
// - bəzi maşınlar təkrar yerləşdirilir (dublikat), bəzi qiymətlər kənar dəyərdir (ağır quyruq);
// - USD ilə elanlar da var.
//
// Hər qeyddə `trueFair` (AZN) saxlanılır: səs-küysüz həqiqi bazar dəyəri. Eval bunu əlavə metrik kimi göstərir.
// Bu, real bazar deyil: nəticələr yalnız bu fərziyyələr daxilində doğrudur.

'use strict';

const DAY = 864e5;
const T0 = Date.UTC(2026, 11, 1); // "bugün": 1 dekabr 2026
const RATES = { USD: 1.7, EUR: 1.9 };

const BRANDS = {
  toyota: { yearCoef: 0.075, kmCoef: -0.011 },
  hyundai: { yearCoef: 0.09, kmCoef: -0.013 },
  'mercedes-benz': { yearCoef: 0.1, kmCoef: -0.015 },
  kia: { yearCoef: 0.085, kmCoef: -0.012 },
  'lada (vaz)': { yearCoef: 0.06, kmCoef: -0.008 },
};

const MODELS = [
  { key: 'toyota prius', title: 'Toyota Prius', brand: 'toyota', base: 27000, ref: 2016, years: [2010, 2021], engines: [1.8], fuel: 'hybrid', share: 0.24, drift: -0.0005 },
  { key: 'toyota camry', title: 'Toyota Camry', brand: 'toyota', base: 38000, ref: 2017, years: [2012, 2022], engines: [2.5, 2.5, 3.5], fuel: 'petrol', share: 0.16, drift: -0.0002 },
  { key: 'hyundai elantra', title: 'Hyundai Elantra', brand: 'hyundai', base: 24000, ref: 2017, years: [2011, 2022], engines: [1.6, 2.0], fuel: 'petrol', share: 0.16, drift: 0.0002 },
  { key: 'hyundai sonata', title: 'Hyundai Sonata', brand: 'hyundai', base: 30000, ref: 2017, years: [2012, 2022], engines: [2.0, 2.4], fuel: 'petrol', share: 0.08, drift: 0 },
  { key: 'mercedes-benz e 220', title: 'Mercedes-Benz E 220', brand: 'mercedes-benz', base: 52000, ref: 2015, years: [2008, 2020], engines: [2.1, 2.2], fuel: 'diesel', share: 0.1, drift: -0.0003 },
  { key: 'mercedes-benz c 200', title: 'Mercedes-Benz C 200', brand: 'mercedes-benz', base: 40000, ref: 2015, years: [2008, 2020], engines: [1.8, 2.0], fuel: 'petrol', share: 0.06, drift: -0.0003 },
  { key: 'kia optima', title: 'Kia Optima', brand: 'kia', base: 26000, ref: 2017, years: [2011, 2021], engines: [2.0, 2.4], fuel: 'petrol', share: 0.12, drift: 0.0001 },
  { key: 'lada (vaz) 2107', title: 'LADA (VAZ) 2107', brand: 'lada (vaz)', base: 6500, ref: 2008, years: [1995, 2012], engines: [1.5, 1.6], fuel: 'petrol', share: 0.08, drift: 0.0003 },
];

const EFFECT = {
  us: -0.25,       // Amerika bazarı üçün yığılıb: adətən vuruqlu gətirilir
  damaged: -0.22,
  painted: -0.05,
  isNew: 0.08,
  hybridInPetrol: 0.06,
};

function rng(seed) {
  let x = (seed * 7919 + 17) % 2147483647 || 1;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

function gauss(r) {
  const u = Math.max(1e-9, r());
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Yürüşün təsiri: 100 min km-ə qədər tam, sonra 60%.
function kmEffect(km, coef) {
  const k = km / 1e4;
  return coef * (Math.min(k, 10) + 0.6 * Math.max(0, k - 10));
}

function pick(r, arr) {
  return arr[Math.floor(r() * arr.length)];
}

// opts: { seed, n, featureShare, dupShare, outlierShare, usdShare, days }
function generate(opts) {
  const o = Object.assign({ seed: 1, n: 420, featureShare: 0.35, dupShare: 0.08, outlierShare: 0.06, usdShare: 0.15, days: 240 }, opts);
  const r = rng(o.seed);
  const out = [];
  let id = 8000000 + o.seed * 10000;

  const counts = MODELS.map((m) => Math.round(m.share * o.n));
  MODELS.forEach((m, mi) => {
    const br = BRANDS[m.brand];
    // Model əmsalları markanın əmsalından bir az fərqlənir.
    const yearCoef = br.yearCoef + (r() - 0.5) * 0.02;
    const kmCoef = br.kmCoef * (0.85 + r() * 0.3);
    for (let i = 0; i < counts[mi]; i++) {
      const year = m.years[0] + Math.floor(r() * (m.years[1] - m.years[0] + 1));
      const isNew = year >= 2021 && r() < 0.12;
      const age = Math.max(0.3, 2026.9 - year);
      const km = isNew ? 0 : Math.round((age * (9000 + r() * 16000)) / 500) * 500;
      const engine = pick(r, m.engines);
      const market = r() < 0.12 ? 'us' : pick(r, ['eu', 'kr', 'ae', 'ru', 'other', 'other']);
      const damaged = market === 'us' ? r() < 0.35 : r() < 0.05;
      const painted = r() < 0.2;
      const fuel = m.fuel === 'petrol' && m.key === 'toyota camry' && r() < 0.25 ? 'hybrid' : m.fuel;
      const owners = 1 + Math.floor(r() * r() * 5);
      const firstSeen = T0 - Math.floor(r() * o.days * DAY);
      const dom = Math.round(-Math.log(Math.max(1e-6, r())) * 25 * DAY);

      let logFair = Math.log(m.base) + yearCoef * (year - m.ref) + kmEffect(km, kmCoef) + 0.45 * Math.log(engine / m.engines[0]);
      logFair += m.drift * ((firstSeen - T0) / DAY);
      if (market === 'us') logFair += EFFECT.us;
      if (damaged) logFair += EFFECT.damaged;
      if (painted) logFair += EFFECT.painted;
      if (isNew) logFair += EFFECT.isNew;
      if (fuel === 'hybrid' && m.fuel === 'petrol') logFair += EFFECT.hybridInPetrol;

      let noise = gauss(r) * 0.06;
      if (r() < o.outlierShare) noise += (r() < 0.6 ? 1 : -1) * (0.25 + r() * 0.3);
      // Ucuz elanlar tez satılır.
      const lastSeen = Math.min(T0, firstSeen + Math.max(0, dom * Math.exp(noise * 4)));
      const priceAZN = Math.exp(logFair + noise);
      const known = r() < o.featureShare;
      const usd = r() < o.usdShare;

      const rec = {
        id: String(id++),
        key: m.key,
        title: m.title,
        year,
        engine,
        km,
        price: usd ? Math.round(priceAZN / RATES.USD / 100) * 100 : Math.round(priceAZN / 100) * 100,
        cur: usd ? 'USD' : 'AZN',
        city: 'Bakı',
        url: `https://turbo.az/autos/${id - 1}`,
        firstSeen,
        lastSeen: Math.round(lastSeen),
        trueFair: Math.exp(logFair),
      };
      if (known) {
        Object.assign(rec, { market, damaged, painted, fuel, isNew, owners, gearbox: 'auto' });
      } else if (isNew) {
        rec.isNew = true; // "Yeni" nişanı siyahı kartında da görünür
      }
      // Bəzən qiymət endirilir.
      rec.history = [{ t: firstSeen, price: rec.price, cur: rec.cur }];
      if (r() < 0.15) {
        const first = Math.round((rec.price * (1.04 + r() * 0.08)) / 100) * 100;
        rec.history = [{ t: firstSeen, price: first, cur: rec.cur }, { t: Math.round((firstSeen + rec.lastSeen) / 2), price: rec.price, cur: rec.cur }];
      }
      out.push(rec);

      // Təkrar yerləşdirmə: eyni maşın, yeni nömrə, bir az fərqli yürüş və qiymət.
      if (km > 0 && r() < o.dupShare) {
        const copies = r() < 0.7 ? 1 : 2;
        for (let c = 0; c < copies; c++) {
          const fs = Math.min(T0, rec.lastSeen + Math.floor(r() * 20 * DAY));
          out.push(Object.assign({}, rec, {
            id: String(id++),
            km: km + Math.round((r() * 800) / 100) * 100,
            price: Math.round((rec.price * (0.97 + r() * 0.05)) / 100) * 100,
            firstSeen: fs,
            lastSeen: Math.min(T0, fs + Math.floor(r() * 15 * DAY)),
            history: undefined,
          }));
          out[out.length - 1].history = [{ t: fs, price: out[out.length - 1].price, cur: rec.cur }];
          out[out.length - 1].url = `https://turbo.az/autos/${id - 1}`;
        }
      }
    }
  });
  return out;
}

module.exports = { generate, RATES, T0, DAY, MODELS, BRANDS, EFFECT };
