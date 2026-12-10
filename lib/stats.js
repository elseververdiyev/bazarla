// Bazarla — bazar qiyməti hesablaması (təmiz funksiyalar, DOM və chrome API-dən asılı deyil).
//
// Model: eyni marka/model daxilində log(qiymət) ≈ a + b·il + c·(yürüş / 10 000 km) + d·log(mühərrik).
// Əmsallar həmin modelin elanlarından kənar dəyərlərə davamlı reqressiya (Huber) ilə tapılır və
// elan az olanda markanın, o da az olanda bütün məlumatın əmsallarına doğru çəkilir (shrinkage).
// Sonra hər oxşar elanın qiyməti hədəf maşının ilinə, yürüşünə, mühərrikinə və xüsusiyyətlərinə
// (bazar, vuruq, rəng) "gətirilir"; təkrar elanlar bir dəfə sayılır, köhnə elanlar atılır və
// bunların çəkili medianı bazar qiyməti sayılır. Hər dəyişikliyin təsiri: docs/EVAL.md.

(function (root) {
  'use strict';

  const DEFAULTS = {
    yearCoef: 0.08,      // hər il təxminən +8%
    kmCoef: -0.012,      // hər 10 000 km təxminən −1.2%
    minForFit: 8,        // əmsalları tapmaq üçün minimum elan
    minForVerdict: 5,    // hökm vermək üçün minimum oxşar elan
    highConfidence: 12,
    threshold: 0.07,     // ±7% "normal" sayılır
    suspicious: -0.30,   // bazardan 30%+ ucuz: şübhəli
    maxAgeDays: 120,     // bundan köhnə görülmüş elanlar müqayisəyə qatılmır
    ageTau: Infinity,    // yaş çəkisi w = exp(−yaş_gün / ageTau). 60 gün eval-da MdAPE-ni pisləşdirdi
                         // (docs/EVAL.md), ona görə standart olaraq sönülüdür.
    staleFallback: true, // təzə oxşar elan azdırsa, köhnələri də götür (əhatə üçün)
    dedupe: true,        // təkrar yerləşdirilmiş elanlar bir dəfə sayılır
    features: true,      // elanın xüsusiyyətləri (bazar, vuruq, yanacaq, yeni) nəzərə alınır
    unknownWeight: 0.7,  // hədəfdə məlum, oxşar elanda bilinməyən xüsusiyyət: çəki əmsalı
    atypicalWeight: 1,   // hədəfin xüsusiyyəti bilinmir, oxşar elan Amerika/vuruqludur: çəki (featureAdjust ilə lazım deyil)
    featureAdjust: true, // bazar/vuruq/rəng təsirini məlumatdan öyrənib düzəliş et
    fewSimilar: 3,       // Amerika/vuruqlu hədəf üçün bundan az eyni cür elan varsa, xəbərdarlıq
    // Mərhələ 5: reqressiya
    robust: 'huber',     // 'huber': kənar dəyərlərə davamlı IRLS (eval: MdAPE 6.87% → 6.50%)
    huberIter: 8,
    huberK: 1.0,         // eval-da 0.7 / 1.0 / 1.345 / 2 yoxlanıldı
    shrinkK: 10,         // > 0: coef = (n·fit + k·öncül) / (n + k); 0: köhnə kəskin keçid (minForFit)
    minForShrinkFit: 4,  // shrinkage ilə fit üçün minimum elan
    hierarchical: true,  // öncül əmsal: marka → bütün məlumat → sabit dəyərlər
    engineTerm: true,    // reqressiyada log(mühərrik) (eval: MdAPE 6.54% → 6.44%)
    engineTol: 0.5,      // oxşar elanın mühərrik fərqi, L (mühərrik düzəlişi ilə ±0.25-dən genişləndirildi)
    engineCoef: 0.4,     // log(mühərrik) üçün standart əmsal
    kmMode: 'linear',    // 'linear' | 'piecewise' (0–100 min, 100 min+) | 'log' (log(1 + km/10 000))
    kmLogCoef: -0.13,    // log rejimində standart əmsal
    percentileBand: [0.3, 0.7], // "normal": ±threshold və ya 30–70 persentil, hansı genişdirsə
    saleWeight: 1,       // tez yox olan (ehtimal ki, satılmış) elanların çəkisi; 1 = sönülü (eval-da fərq yoxdur)
    saleMaxDays: 10,     // ən çox bu qədər gün görünüb...
    saleGoneDays: 14,    // ...və bu qədər gündür görünmür
  };

  const DAY_MS = 864e5;

  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  // Çəkili kvantil. i-ci elementin mövqeyi onun çəki "kütləsinin" ortasıdır:
  // p_i = (C_i − w_i / 2) / W, burada C_i yığılmış çəkidir; aralıq xətti interpolyasiya olunur.
  // Bütün çəkilər bərabərdirsə, quantile() ilə tam eyni nəticə qaytarılır.
  // items: [{ v, w }]
  function weightedQuantile(items, q) {
    const xs = items.filter((x) => x.w > 0 && isFinite(x.v)).sort((a, b) => a.v - b.v);
    if (!xs.length) return NaN;
    if (xs.every((x) => Math.abs(x.w - xs[0].w) <= 1e-12 * xs[0].w)) return quantile(xs.map((x) => x.v), q);
    const W = xs.reduce((s, x) => s + x.w, 0);
    let c = 0;
    const pos = xs.map((x) => {
      c += x.w;
      return (c - x.w / 2) / W;
    });
    if (q <= pos[0]) return xs[0].v;
    for (let i = 1; i < xs.length; i++) {
      if (pos[i] >= q) {
        const f = (q - pos[i - 1]) / (pos[i] - pos[i - 1]);
        return xs[i - 1].v + (xs[i].v - xs[i - 1].v) * f;
      }
    }
    return xs[xs.length - 1].v;
  }

  // Elanın neçə gün əvvəl görüldüyü (lastSeen yoxdursa, 0).
  function ageDays(rec, now) {
    if (!rec.lastSeen || !now) return 0;
    return Math.max(0, (now - rec.lastSeen) / DAY_MS);
  }

  // Elan tez yox olubsa (≤ 10 gün görünüb, sonra 14+ gün görünmür), ehtimal ki, satılıb:
  // onun qiyməti real satış qiymətinə daha yaxın ola bilər.
  function saleWeight(rec, now, o) {
    if (o.saleWeight === 1 || !rec.firstSeen || !rec.lastSeen || !now) return 1;
    const shown = (rec.lastSeen - rec.firstSeen) / DAY_MS;
    const gone = (now - rec.lastSeen) / DAY_MS;
    return shown <= o.saleMaxDays && gone >= o.saleGoneDays ? o.saleWeight : 1;
  }

  function ageWeight(rec, now, o) {
    const tau = o.ageTau;
    if (!(tau > 0) || !isFinite(tau)) return 1;
    return Math.exp(-ageDays(rec, now) / tau);
  }

  // Eyni maşının təkrar elanı: eyni model və il, mühərrik ±0.1 L, yürüş ±1000 km.
  // Yürüş məlum deyilsə, dublikat sayılmır.
  function isTwin(a, b) {
    if (a.key !== b.key || a.year !== b.year) return false;
    if (!(a.km >= 0) || !(b.km >= 0) || a.km == null || b.km == null) return false;
    if (Math.abs(a.km - b.km) > 1000) return false;
    const ea = a.engine > 0;
    const eb = b.engine > 0;
    if (ea !== eb) return false;
    return !ea || Math.abs(a.engine - b.engine) <= 0.1 + 1e-9;
  }

  // Dublikat qrupları birləşdirilir, hər qrupdan ən təzə görülən (lastSeen) qeyd saxlanılır.
  function dedupe(records) {
    const buckets = new Map();
    for (const r of records) {
      const k = r.key + '|' + r.year;
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(r);
    }
    const out = [];
    for (const list of buckets.values()) {
      const parent = list.map((_, i) => i);
      const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) if (isTwin(list[i], list[j])) parent[find(i)] = find(j);
      const best = new Map();
      list.forEach((r, i) => {
        const g = find(i);
        const cur = best.get(g);
        if (!cur || (r.lastSeen || 0) > (cur.lastSeen || 0)) best.set(g, r);
      });
      out.push(...best.values());
    }
    return out;
  }

  function toAZN(amount, cur, rates) {
    if (!(amount > 0)) return NaN;
    if (!cur || cur === 'AZN') return amount;
    const r = rates && rates[cur];
    return r > 0 ? amount * r : NaN;
  }

  function priceOf(rec, rates) {
    return toAZN(rec.price, rec.cur, rates);
  }

  // N×N xətti sistemi Qauss üsulu ilə həll edir (seçilmiş aparıcı elementlə).
  function solveN(A, y) {
    const n = y.length;
    const m = A.map((row, i) => row.concat([y[i]]));
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[piv][col])) piv = r;
      if (Math.abs(m[piv][col]) < 1e-9) return null;
      [m[col], m[piv]] = [m[piv], m[col]];
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const f = m[r][col] / m[col][col];
        for (let k = col; k <= n; k++) m[r][k] -= f * m[col][k];
      }
    }
    return m.map((row, i) => row[n] / row[i]);
  }

  // Çəkili ən kiçik kvadratlar: X·β ≈ t. rows: [{ x: [...], t, w }]
  function leastSquares(rows, k) {
    const AtA = Array.from({ length: k }, () => new Array(k).fill(0));
    const Aty = new Array(k).fill(0);
    for (const r of rows) {
      const w = r.w == null ? 1 : r.w;
      for (let i = 0; i < k; i++) {
        Aty[i] += w * r.x[i] * r.t;
        for (let j = 0; j < k; j++) AtA[i][j] += w * r.x[i] * r.x[j];
      }
    }
    return solveN(AtA, Aty);
  }

  // ---- Reqressiya ----
  //
  // log(qiymət) ≈ a_model + yearCoef·il + kmCoef·g(yürüş) [+ kmCoef2·g2(yürüş)] [+ engineCoef·log(mühərrik)]
  //
  // a_model hər model üçün ayrıdır. Bir neçə modeli birlikdə fit edəndə (marka və ya bütün məlumat)
  // "within" üsulu işlədilir: hər modelin daxilində orta çıxılır, sonra sabit həddsiz reqressiya.
  // Tək model üçün bu, adi sabit həddli OLS ilə eynidir.

  // Yürüşün reqressiyadakı forması.
  function kmTerms(km, mode) {
    const k = km / 1e4;
    if (mode === 'piecewise') return [Math.min(k, 10), Math.max(0, k - 10)]; // 0–100 min və 100 min+ km
    if (mode === 'log') return [Math.log1p(k)];
    return [k];
  }

  function coefNames(o) {
    const names = ['yearCoef', 'kmCoef'];
    if (o.kmMode === 'piecewise') names.push('kmCoef2');
    if (o.engineTerm) names.push('engineCoef');
    return names;
  }

  // Ağlabatan hüdudlar: köhnə maşın ucuz, çox yürüşlü maşın ucuz, böyük mühərrik baha olmalıdır.
  const BOUNDS = {
    yearCoef: [0.02, 0.2],
    kmCoef: [-0.06, -0.002],
    kmCoef2: [-0.06, 0],
    engineCoef: [0, 1.5],
  };

  function priorCoefs(o) {
    const out = { yearCoef: o.yearCoef, kmCoef: o.kmMode === 'log' ? o.kmLogCoef : o.kmCoef };
    if (o.kmMode === 'piecewise') out.kmCoef2 = o.kmCoef;
    if (o.engineTerm) out.engineCoef = o.engineCoef;
    return out;
  }

  function bounds(name, o) {
    if (name === 'kmCoef' && o.kmMode === 'log') return [-0.6, -0.02];
    return BOUNDS[name];
  }

  // Qeydin reqressiya göstəriciləri (sabit həddsiz). Mühərrik bilinmirsə, null.
  function regressors(r, o) {
    const x = [r.year].concat(kmTerms(r.km, o.kmMode));
    if (o.engineTerm) x.push(r.engine > 0 ? Math.log(r.engine) : null);
    return x;
  }

  // Bir neçə qrup (model) üzrə birgə "within" fit. Huber çəkili IRLS istəyə bağlıdır.
  // Qaytarır: { coefs: { ad: dəyər }, n } və ya null.
  function fitWithin(groups, rates, o) {
    const names = coefNames(o);
    const k = names.length;
    const data = [];
    groups.forEach((list, g) => {
      const rows = list.filter((r) => r.year && r.km >= 0 && priceOf(r, rates) > 0);
      if (rows.length < 2) return;
      const xs = rows.map((r) => regressors(r, o));
      if (o.engineTerm) {
        // Bilinməyən mühərrik: modelin median mühərriki
        const known = xs.map((x) => x[k - 1]).filter((v) => v != null).sort((a, b) => a - b);
        const med = known.length ? quantile(known, 0.5) : 0;
        xs.forEach((x) => {
          if (x[k - 1] == null) x[k - 1] = med;
        });
      }
      rows.forEach((r, i) => data.push({ g, x: xs[i], t: Math.log(priceOf(r, rates)) }));
    });
    if (data.length < k + 2) return null;
    let w = data.map(() => 1);
    const iters = o.robust === 'huber' ? o.huberIter : 0;
    let beta = null;
    for (let it = 0; it <= iters; it++) {
      // Qrup daxilində çəkili ortalar
      const sums = new Map();
      data.forEach((d, i) => {
        if (!sums.has(d.g)) sums.set(d.g, { w: 0, x: new Array(k).fill(0), t: 0 });
        const s = sums.get(d.g);
        s.w += w[i];
        s.t += w[i] * d.t;
        for (let j = 0; j < k; j++) s.x[j] += w[i] * d.x[j];
      });
      const centered = data.map((d, i) => {
        const s = sums.get(d.g);
        return { x: d.x.map((v, j) => v - s.x[j] / s.w), t: d.t - s.t / s.w, w: w[i] };
      });
      let b = leastSquares(centered, k);
      if (!b && o.engineTerm) {
        // Mühərrik dəyişmirsə (hamısı eyni), onsuz fit et.
        const sub = centered.map((c) => ({ x: c.x.slice(0, k - 1), t: c.t, w: c.w }));
        const b2 = leastSquares(sub, k - 1);
        b = b2 ? b2.concat([NaN]) : null;
      }
      if (!b || b.slice(0, 2).some((v) => !isFinite(v))) return beta ? { coefs: beta, n: data.length } : null;
      beta = {};
      names.forEach((nm, j) => (beta[nm] = b[j]));
      if (it < iters) {
        // Huber çəkiləri: |qalıq| ≤ c olanda 1, böyük qalıqlarda c / |qalıq|
        const res = centered.map((c) => c.t - c.x.reduce((s, v, j) => s + v * (isFinite(b[j]) ? b[j] : 0), 0));
        const mad = quantile(res.map(Math.abs).sort((a, b2) => a - b2), 0.5) * 1.4826;
        const c = o.huberK * Math.max(mad, 0.01);
        w = res.map((r) => (Math.abs(r) <= c ? 1 : c / Math.abs(r)));
      }
    }
    return { coefs: beta, n: data.length };
  }

  // Fit nəticəsini öncül (prior) dəyərlərə doğru çəkir və hüdudlara salır.
  // shrinkK = 0: köhnə üsul (n ≥ minForFit olanda fit, əks halda öncül dəyərlər).
  function combine(fit, prior, o) {
    const out = {};
    const n = fit ? fit.n : 0;
    for (const nm of Object.keys(prior)) {
      const f = fit && isFinite(fit.coefs[nm]) ? fit.coefs[nm] : null;
      let v;
      if (f == null) v = prior[nm];
      else if (o.shrinkK > 0) v = n >= o.minForShrinkFit ? (n * f + o.shrinkK * prior[nm]) / (n + o.shrinkK) : prior[nm];
      else v = n >= o.minForFit ? f : prior[nm];
      const bd = bounds(nm, o);
      out[nm] = bd ? clamp(v, bd[0], bd[1]) : v;
    }
    return out;
  }

  function groupByKey(records) {
    const m = new Map();
    for (const r of records) {
      if (!m.has(r.key)) m.set(r.key, []);
      m.get(r.key).push(r);
    }
    return [...m.values()];
  }

  // Bir neçə sözdən ibarət markalar (açarın əvvəlində).
  const MULTI_WORD_BRANDS = ['land rover', 'alfa romeo', 'aston martin', 'great wall', 'lada (vaz)', 'rolls royce', 'mercedes-maybach'];

  function brandOf(key) {
    const k = String(key || '').toLowerCase();
    for (const b of MULTI_WORD_BRANDS) if (k === b || k.startsWith(b + ' ')) return b;
    return k.split(' ')[0];
  }

  // Marka və bütün məlumat üzrə fit bahalıdır, amma səhifədə hər elan üçün eyni məlumatla təkrarlanır:
  // nəticə qısa müddətli keşdə saxlanılır (açar: qeydlərin sayı və cəmləri + ayarlar).
  const fitCache = new Map();
  function cachedFitWithin(list, rates, o, tag) {
    let a = 0;
    let b = 0;
    for (const r of list) {
      a += (r.price || 0) + (r.km || 0) * 1e-3;
      b += (r.year || 0) * (r.engine || 1) + (r.cur === 'AZN' ? 0 : 1);
    }
    const sig = [tag, list.length, a.toFixed(2), b.toFixed(3), o.robust, o.huberK, o.huberIter, o.engineTerm, o.kmMode, rates && rates.USD, rates && rates.EUR].join('|');
    if (fitCache.has(sig)) return fitCache.get(sig);
    const f = fitWithin(groupByKey(list), rates, o);
    if (fitCache.size >= 64) fitCache.delete(fitCache.keys().next().value);
    fitCache.set(sig, f);
    return f;
  }

  // Modelin əmsalları. hierarchical: öncül dəyər sabit deyil, əvvəlcə bütün məlumatdan,
  // sonra eyni markanın modellərindən tapılan əmsaldır.
  function fitCoefs(records, rates, opts, all) {
    const o = Object.assign({}, DEFAULTS, opts);
    let prior = priorCoefs(o);
    let source = 'default';
    if (o.hierarchical && all && all.length) {
      const key = records.length ? records[0].key : null;
      const glob = cachedFitWithin(all, rates, o, '*');
      if (glob && glob.n >= o.minForShrinkFit) {
        prior = combine(glob, prior, Object.assign({}, o, { shrinkK: o.shrinkK || 15 }));
        source = 'all';
      }
      const brand = brandOf(key);
      const brandRecs = all.filter((r) => brandOf(r.key) === brand);
      const bf = cachedFitWithin(brandRecs, rates, o, brand);
      if (bf && bf.n >= o.minForShrinkFit) {
        prior = combine(bf, prior, Object.assign({}, o, { shrinkK: o.shrinkK || 15 }));
        source = 'brand';
      }
    }
    const fit = fitWithin([records], rates, o);
    const n = fit ? fit.n : records.filter((r) => r.year && r.km >= 0 && priceOf(r, rates) > 0).length;
    const fitted = !!fit && n >= (o.shrinkK > 0 ? o.minForShrinkFit : o.minForFit);
    const coefs = combine(fit, prior, o);
    return Object.assign(coefs, { fitted, n, source: fitted ? 'model' : source, kmMode: o.kmMode, engineTerm: !!o.engineTerm });
  }

  // r elanının qiymətini hədəfin ilinə, yürüşünə və mühərrikinə gətirmək üçün log fərqi.
  function coefShift(target, r, c) {
    let d = c.yearCoef * (target.year - r.year);
    if (target.km >= 0 && r.km >= 0 && target.km != null && r.km != null) {
      const a = kmTerms(target.km, c.kmMode);
      const b = kmTerms(r.km, c.kmMode);
      d += c.kmCoef * (a[0] - b[0]);
      if (c.kmCoef2 != null && a.length > 1) d += c.kmCoef2 * (a[1] - b[1]);
    }
    if (c.engineTerm && c.engineCoef && target.engine > 0 && r.engine > 0) d += c.engineCoef * (Math.log(target.engine) - Math.log(r.engine));
    return d;
  }

  // Qeydin il/yürüş/mühərrik hissəsi (sabit həddsiz): qalıqları hesablamaq üçün.
  function linPart(r, c) {
    return coefShift(r, { year: 0, km: 0, engine: r.engine }, c);
  }

  function engineClose(a, b, tol) {
    if (!(a > 0) || !(b > 0)) return true;
    return Math.abs(a - b) <= (tol || 0.25) + 1e-9;
  }

  function sameModel(records, target) {
    return records.filter((r) => r.key === target.key && r.id !== target.id);
  }

  // ---- Xüsusiyyətlər ----

  const known = (v) => v !== undefined && v !== null && v !== '';

  // Sərt filtr: yalnız hər iki tərəfdə dəyər məlum olanda tətbiq olunur.
  // relaxed: bazar və vuruq filtrləri tətbiq olunmur (uyğun elan az olanda).
  function compatible(target, r, relaxed) {
    if (known(target.isNew) && known(r.isNew) && !!target.isNew !== !!r.isNew) return false;
    if (known(target.fuel) && known(r.fuel) && target.fuel !== r.fuel) return false;
    if (relaxed) return true;
    if (known(target.market) && known(r.market) && (target.market === 'us') !== (r.market === 'us')) return false;
    if (known(target.damaged) && known(r.damaged) && !!target.damaged !== !!r.damaged) return false;
    return true;
  }

  const atypical = (r) => r.market === 'us' || r.damaged === true;

  // Bilinməyən dəyər uyğun sayılır, amma çəkisi azaldılır.
  function featureWeight(target, r, o) {
    let w = 1;
    const keys = ['isNew', 'fuel', 'market', 'damaged'];
    if (keys.some((k) => known(target[k]) && !known(r[k]))) w *= o.unknownWeight;
    // Hədəf haqqında heç nə bilinmirsə, ən ehtimallı hal adi (Amerika olmayan, vuruqsuz) maşındır.
    if (!known(target.market) && !known(target.damaged) && atypical(r)) w *= o.atypicalWeight;
    return w;
  }

  // Xüsusiyyətlərin qiymətə təsirini məlumatdan öyrənir: hər model daxilində il/yürüş düzəlişindən sonrakı
  // qalıqlar götürülür, xüsusiyyəti olan və olmayan elanların qalıqlarının medianları müqayisə olunur.
  // Hər qrupda ən azı 5 məlum elan yoxdursa, təsir 0 sayılır (düzəliş edilmir).
  const SOFT_FEATURES = {
    us: (r) => (known(r.market) ? r.market === 'us' : null),
    damaged: (r) => (known(r.damaged) ? !!r.damaged : null),
    painted: (r) => (known(r.painted) ? !!r.painted : null),
  };

  function featureEffects(records, rates, o) {
    const byKey = new Map();
    for (const r of records) {
      if (!r.year || !(priceOf(r, rates) > 0)) continue;
      if (!byKey.has(r.key)) byKey.set(r.key, []);
      byKey.get(r.key).push(r);
    }
    const names = Object.keys(SOFT_FEATURES);
    const fns = Object.values(SOFT_FEATURES);
    const rows = [];
    const counts = names.map(() => ({ yes: 0, no: 0 }));
    for (const list of byKey.values()) {
      if (!list.some((r) => fns.some((fn) => fn(r) != null))) continue;
      const c = fitCoefs(list, rates, o);
      const res = list.map((r) => Math.log(priceOf(r, rates)) - linPart(r, c));
      const mid = quantile(res.slice().sort((a, b) => a - b), 0.5);
      list.forEach((r, i) => {
        const vals = fns.map((fn) => fn(r));
        if (vals.some((v) => v == null)) return;
        vals.forEach((v, j) => counts[j][v ? 'yes' : 'no']++);
        rows.push({ vals, t: clamp(res[i] - mid, -0.8, 0.8) });
      });
    }
    // Hər xüsusiyyətin təsiri birlikdə tapılır (Amerika maşınları daha tez-tez vuruqlu olur:
    // ayrı-ayrı hesablasaq, eyni təsir iki dəfə sayılardı).
    const use = names.map((_, j) => counts[j].yes >= 5 && counts[j].no >= 5);
    const cols = names.map((_, j) => j).filter((j) => use[j]);
    const out = {};
    let beta = null;
    if (cols.length) beta = leastSquares(rows.map((r) => ({ x: [1].concat(cols.map((j) => (r.vals[j] ? 1 : 0))), t: r.t })), cols.length + 1);
    names.forEach((f, j) => {
      const fn = fns[j];
      const kn = records.filter((r) => fn(r) != null);
      const rate = kn.length ? kn.filter((r) => fn(r)).length / kn.length : 0;
      const idx = cols.indexOf(j);
      const effect = beta && idx >= 0 && isFinite(beta[idx + 1]) ? clamp(beta[idx + 1], -0.6, 0.3) : 0;
      out[f] = { effect, rate, n: counts[j].yes + counts[j].no };
    });
    return out;
  }

  // Xüsusiyyətin dəyəri: məlumdursa 1/0. Bilinmirsə, ən çox rast gəlinən hal götürülür (adətən 0:
  // Amerika olmayan, vuruqsuz). Orta pay (rate) götürmək eval-da pis nəticə verdi: median metrik üçün
  // tipik maşını düzgün qiymətləndirmək daha vacibdir.
  function expected(fn, r, eff) {
    const v = fn(r);
    if (v == null) return eff.rate > 0.5 ? 1 : 0;
    return v ? 1 : 0;
  }

  // Oxşar elanın qiymətini hədəfin xüsusiyyətlərinə gətirir.
  function featureShift(target, r, effects) {
    let d = 0;
    for (const [f, fn] of Object.entries(SOFT_FEATURES)) {
      const e = effects[f];
      if (!e || !e.effect) continue;
      d += e.effect * (expected(fn, target, e) - expected(fn, r, e));
    }
    return d;
  }

  // Müqayisə hovuzu: eyni model, hədəfin öz dublikatları çıxarılır, qalanlar dublikatsız edilir.
  function modelPool(records, target, o) {
    let pool = sameModel(records, target);
    if (o.dedupe) pool = dedupe(pool.filter((r) => !isTwin(r, target)));
    return pool;
  }

  function comparables(target, records, rates, opts) {
    const o = Object.assign({}, DEFAULTS, opts);
    const now = o.now || Date.now();
    const all = (o.pool || modelPool(records, target, o)).filter((r) => r.year && priceOf(r, rates) > 0);
    const fresh = all.filter((r) => ageDays(r, now) <= o.maxAgeDays);
    const pick = (pool, span, relaxed) =>
      pool.filter(
        (r) => Math.abs(r.year - target.year) <= span && engineClose(r.engine, target.engine, o.engineTol) && (!o.features || compatible(target, r, relaxed))
      );
    // Ardıcıllıq: təzə elanlar, sonra köhnələr də (ehtiyat), sonra bazar/vuruq filtri olmadan.
    // Amerika və ya vuruqlu maşın üçün eyni cür elan azdırsa, hökm yenə verilir, amma xəbərdarlıqla.
    const steps = [{ pool: fresh, stale: false, relaxed: false }];
    if (o.staleFallback && fresh.length < all.length) steps.push({ pool: all, stale: true, relaxed: false });
    const special = o.features && (target.market === 'us' || target.damaged === true);
    if (special) steps.push({ pool: o.staleFallback ? all : fresh, stale: o.staleFallback && fresh.length < all.length, relaxed: true });
    for (const st of steps) {
      for (const span of [1, 2]) {
        const c = pick(st.pool, span, st.relaxed);
        if (c.length >= o.minForVerdict) return { list: c, yearSpan: span, stale: st.stale, relaxed: st.relaxed };
      }
    }
    return { list: pick(fresh, 2, false), yearSpan: 2, stale: false, relaxed: false };
  }

  // Hədəfə ən yaxın oxşar elanlar (il, yürüş, mühərrik fərqinə görə sıralanmış).
  // Elan səhifələrini oxumaq üçün hansı elanların seçiləcəyini müəyyən edir.
  function nearest(target, records, rates, opts) {
    const { list } = comparables(target, records, rates, opts);
    const dist = (r) =>
      Math.abs(r.year - target.year) +
      (target.km >= 0 && r.km >= 0 ? Math.abs(r.km - target.km) / 30000 : 1) +
      (target.engine > 0 && r.engine > 0 ? Math.abs(r.engine - target.engine) * 2 : 0.2);
    return list.slice().sort((a, b) => dist(a) - dist(b));
  }

  // Bir elan üçün bazar qiymətini və hökmü hesablayır.
  function estimate(target, records, rates, opts) {
    const o = Object.assign({}, DEFAULTS, opts);
    const own = priceOf(target, rates);
    if (!target || !target.key || !target.year || !(own > 0)) return { ok: false, reason: 'data' };

    const now = o.now || Date.now();
    const pool = modelPool(records, target, o);
    // Əmsallar bütün (köhnə də daxil) elanlardan tapılır: eval-da yalnız təzələrlə fit pis nəticə verdi.
    const coefs = fitCoefs(pool.concat([target]), rates, o, o.hierarchical ? records.concat([target]) : null);
    const { list, yearSpan, stale, relaxed } = comparables(target, records, rates, Object.assign({}, o, { now, pool }));
    const effects = o.features && o.featureAdjust ? featureEffects(records.concat([target]), rates, o) : null;

    const adjusted = list.map((r) => {
      let lp = Math.log(priceOf(r, rates));
      lp += coefShift(target, r, coefs);
      if (effects) lp += featureShift(target, r, effects);
      return { rec: r, logAdj: lp, w: ageWeight(r, now, o) * saleWeight(r, now, o) * (o.features ? featureWeight(target, r, o) : 1) };
    });
    const wq = (arr, q) => weightedQuantile(arr.map((a) => ({ v: a.logAdj, w: a.w })), q);

    // Kənar dəyərləri (IQR) at.
    const q1 = wq(adjusted, 0.25);
    const q3 = wq(adjusted, 0.75);
    const iqr = q3 - q1;
    const kept = adjusted.length >= 6
      ? adjusted.filter((a) => a.logAdj >= q1 - 1.5 * iqr && a.logAdj <= q3 + 1.5 * iqr)
      : adjusted;

    const n = kept.length;
    if (n < o.minForVerdict) {
      return { ok: false, reason: 'few', n, own, yearSpan };
    }

    const fair = Math.exp(wq(kept, 0.5));
    const low = Math.exp(wq(kept, 0.25));
    const high = Math.exp(wq(kept, 0.75));
    const diff = own / fair - 1;

    // Persentil: düzəldilmiş oxşar elanların neçə faizi bu qiymətdən ucuzdur (çəkili).
    const lo = Math.log(own);
    let below = 0;
    let total = 0;
    for (const a of kept) {
      total += a.w;
      if (a.logAdj < lo - 1e-9) below += a.w;
      else if (Math.abs(a.logAdj - lo) <= 1e-9) below += a.w / 2;
    }
    const percentile = total > 0 ? below / total : 0.5;

    // "Normal" zolağı: ±threshold və ya 30–70 persentil, hansı daha genişdirsə.
    let verdict = 'normal';
    const band = o.percentileBand;
    if (diff <= o.suspicious) verdict = 'suspicious';
    else if (diff <= -o.threshold && (!band || percentile < band[0])) verdict = 'cheap';
    else if (diff >= o.threshold && (!band || percentile > band[1])) verdict = 'expensive';

    // Hədəf Amerika bazarı üçündür və ya vuruqludur, amma müqayisədə belə elan azdır.
    const warnings = [];
    if (o.features && target.market === 'us' && kept.filter((a) => a.rec.market === 'us').length < o.fewSimilar) {
      warnings.push({
        kind: 'usFew',
        level: 'warn',
        text: 'Bu maşın Amerika bazarı üçündür; bu cür elanlar adətən 20–30% ucuz olur, müqayisədə az belə elan var.',
      });
    }
    if (o.features && target.damaged === true && kept.filter((a) => a.rec.damaged === true).length < o.fewSimilar) {
      warnings.push({
        kind: 'damagedFew',
        level: 'warn',
        text: 'Bu maşın vuruqludur, müqayisədə isə az belə elan var: bazar qiyməti təxminidir. Vuruqlu maşınlar adətən xeyli ucuz satılır.',
      });
    }

    // Alternativlər: öz bazar dəyərinə görə bu elandan daha sərfəli olanlar.
    const targetResid = Math.log(own) - Math.log(fair);
    const alternatives = kept
      .map((a) => ({ rec: a.rec, resid: a.logAdj - Math.log(fair) }))
      .filter((a) => a.resid < targetResid - 0.02 && a.resid > o.suspicious)
      .sort((a, b) => a.resid - b.resid)
      .slice(0, 4)
      .map((a) => ({ rec: a.rec, priceAZN: priceOf(a.rec, rates), diff: Math.exp(a.resid) - 1 }));

    return {
      ok: true,
      own,
      fair,
      low,
      high,
      diff,
      verdict,
      n,
      yearSpan,
      stale: !!stale,
      relaxed: !!relaxed,
      percentile,
      confidence: n >= o.highConfidence ? 'high' : 'medium',
      coefs,
      alternatives,
      warnings,
    };
  }

  // ---- Mərhələ 6: elan paneli üçün əlavə hesablamalar ----

  function priceDrops(target) {
    const hist = (target.history || []).filter((h) => h.cur === target.cur);
    let drops = 0;
    for (let i = 1; i < hist.length; i++) if (hist[i].price < hist[i - 1].price) drops++;
    return drops;
  }

  const round100 = (x) => Math.round(x / 100) * 100;
  const fmtAZN = (x) => round100(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' AZN';

  // Bazarlıq təklifi. Başlanğıc: bazarın 25% kvartili (low). Elan uzun müddət satılmayıbsa
  // (14 gündən sonra hər 10 gün −1%, ən çox −4%) və ya qiyməti endirilibsə (hər dəfə −1.5%, ən çox −3%),
  // aşağı sürüşür, amma low × 0.93-dən aşağı düşmür. Hökm "ucuz" və ya "şübhəli"dirsə, təklif yoxdur.
  function offer(est, target, now) {
    if (!est || !est.ok || est.verdict === 'cheap' || est.verdict === 'suspicious') return null;
    const t = now || Date.now();
    const days = target.firstSeen ? Math.max(0, Math.floor((t - target.firstSeen) / DAY_MS)) : 0;
    const drops = priceDrops(target);
    const base = Math.min(est.low, est.own);
    let k = 1;
    if (days >= 14) k -= Math.min(0.04, 0.01 * (1 + Math.floor((days - 14) / 10)));
    if (drops > 0) k -= Math.min(0.03, 0.015 * drops);
    let price = round100(Math.max(base * k, base * 0.93));
    // Yuvarlaqlaşdırma təklifi elanın öz qiymətindən yuxarı qaldırmasın.
    if (price > est.own) price = Math.floor(est.own / 100) * 100;
    const why = round100(est.own) < round100(est.low)
      ? [`Elanın qiyməti (${fmtAZN(est.own)}) artıq bazarın aşağı həddindən (${fmtAZN(est.low)}) aşağıdır`]
      : [`Bazarın aşağı həddi ${fmtAZN(est.low)}`];
    if (days >= 14) why.push(`elan ${days} gündür satılmır`);
    if (drops > 0) why.push(`qiyməti ${drops} dəfə endirilib`);
    return { price, base, days, drops, text: why.join(', ') + '.' };
  }

  // Bir il sonra təxmini dəyər: il əmsalı + ildə 15 000 km yürüş. Əmsallar fit olunmayıbsa, null.
  function depreciation(est, target) {
    if (!est || !est.ok || !est.coefs || !est.coefs.fitted) return null;
    const next = { year: target.year - 1, km: target.km >= 0 && target.km != null ? target.km + 15000 : null, engine: target.engine };
    const ratio = Math.exp(coefShift(next, target, est.coefs));
    return { yearly: 1 - Math.exp(-est.coefs.yearCoef), inYear: est.fair * ratio, ratio };
  }

  // Model üzrə həftəlik qiymət trendi: oxşar elanlar (il ±2) hədəfin ilinə və yürüşünə gətirilir,
  // hər həftənin medianı götürülür. Ən azı 4 həftə, hər həftədə ən azı 3 elan olmalıdır.
  function trend(target, records, rates, now, opts) {
    const o = Object.assign({}, DEFAULTS, opts);
    const t0 = now || Date.now();
    const WEEK = 7 * DAY_MS;
    const maxWeeks = o.trendWeeks || 12;
    const pool = modelPool(records, target, o).filter(
      (r) => r.year && Math.abs(r.year - target.year) <= 2 && engineClose(r.engine, target.engine, o.engineTol) && (!o.features || compatible(target, r, false))
    );
    if (pool.length < 3) return null;
    const coefs = fitCoefs(pool.concat([target]), rates, o, o.hierarchical ? records.concat([target]) : null);
    const weeks = new Map();
    for (const r of pool) {
      const obs = (r.history || []).map((h) => ({ t: h.t, price: h.price, cur: h.cur }));
      if (r.lastSeen) obs.push({ t: r.lastSeen, price: r.price, cur: r.cur });
      const perWeek = new Map();
      for (const ob of obs) {
        const w = Math.floor((t0 - ob.t) / WEEK);
        if (w < 0 || w >= maxWeeks) continue;
        const azn = toAZN(ob.price, ob.cur, rates);
        if (!(azn > 0)) continue;
        if (!perWeek.has(w) || perWeek.get(w).t < ob.t) perWeek.set(w, { t: ob.t, lp: Math.log(azn) + coefShift(target, r, coefs) });
      }
      for (const [w, v] of perWeek) {
        if (!weeks.has(w)) weeks.set(w, []);
        weeks.get(w).push(v.lp);
      }
    }
    const points = [...weeks.entries()]
      .filter(([, xs]) => xs.length >= 3)
      .map(([w, xs]) => ({ weeksAgo: w, median: Math.exp(quantile(xs.sort((a, b) => a - b), 0.5)), n: xs.length }))
      .sort((a, b) => b.weeksAgo - a.weeksAgo);
    if (points.length < 4) return null;
    const last = points[points.length - 1];
    const ref = points.find((p) => p.weeksAgo - last.weeksAgo <= 8) || points[0];
    // Dəyişiklik iki nöqtənin fərqi deyil, son 8 həftənin bütün nöqtələrindən keçən çəkili xəttin meylidir:
    // hər həftə fərqli elanlar düşdüyü üçün ayrı-ayrı medianlar səs-küylüdür.
    const span = points.filter((p) => p.weeksAgo <= ref.weeksAgo);
    let sw = 0, sx = 0, sy = 0;
    for (const p of span) {
      sw += p.n;
      sx += p.n * -p.weeksAgo;
      sy += p.n * Math.log(p.median);
    }
    const mx = sx / sw;
    const my = sy / sw;
    let sxx = 0, sxy = 0;
    for (const p of span) {
      sxx += p.n * (-p.weeksAgo - mx) ** 2;
      sxy += p.n * (-p.weeksAgo - mx) * (Math.log(p.median) - my);
    }
    const slope = sxx > 0 ? sxy / sxx : 0;
    const weeksN = ref.weeksAgo - last.weeksAgo;
    return { points, change: Math.exp(slope * weeksN) - 1, weeks: weeksN, slope };
  }

  // Axtarışda "Ən sərfəli" sıralaması üçün açar (kiçik = yuxarıda): hökmü olanlar bazardan fərqə görə,
  // şübhəli ucuzlar onlardan sonra, hökmü olmayanlar ən sonda.
  function sortKey(est) {
    if (!est || !est.ok) return 1000;
    if (est.verdict === 'suspicious') return 100 + est.diff;
    return est.diff;
  }

  // Popup kalkulyatoru: istifadəçinin daxil etdiyi maşın üçün bazar aralığı.
  // input: { key, year, engine, km, price?, cur? }. Hədəf saxta qeyddir (id: 'calc').
  // Qiymət verilməyibsə, əvvəl modelin median qiyməti, sonra tapılan bazar qiyməti ilə hesablanır
  // (hədəf əmsalların fit-inə daxil olduğu üçün təsadüfi qiymət nəticəni əyməsin); hökm qaytarılmır.
  function calculate(input, records, rates, opts) {
    const o = Object.assign({}, DEFAULTS, opts);
    const now = o.now || Date.now();
    const year = Math.round(+input.year);
    if (!input.key || !(year > 1950)) return { ok: false, reason: 'data' };
    const target = {
      id: 'calc',
      key: input.key,
      title: input.title || input.key,
      year,
      engine: +input.engine > 0 ? +input.engine : null,
      km: input.km === '' || input.km == null || !(+input.km >= 0) ? null : Math.round(+input.km),
      price: +input.price > 0 ? +input.price : null,
      cur: input.cur || 'AZN',
      firstSeen: now,
      lastSeen: now,
    };
    const run = (t) => estimate(t, records, rates, Object.assign({}, o, { now }));
    if (target.price) return Object.assign(run(target), { target, priced: true });

    const prices = sameModel(records, target).map((r) => priceOf(r, rates)).filter((x) => x > 0);
    if (!prices.length) return { ok: false, reason: 'few', n: 0, target, priced: false };
    let guess = quantile(prices.sort((a, b) => a - b), 0.5);
    let est = null;
    for (let i = 0; i < 2; i++) {
      est = run(Object.assign({}, target, { price: Math.round(guess), cur: 'AZN' }));
      if (!est.ok) break;
      guess = est.fair;
    }
    const out = Object.assign({}, est, { target, priced: false });
    delete out.verdict;
    delete out.diff;
    delete out.percentile;
    delete out.own;
    delete out.alternatives;
    return out;
  }

  // Şübhəli işarələr və tarixçə.
  function flags(target, records, est, now) {
    const out = [];
    const year = new Date(now || Date.now()).getFullYear();
    const age = year - target.year;
    if (target.km > 0 && age >= 2 && target.km < 4000 * age) {
      out.push({
        kind: 'lowKm',
        level: 'warn',
        text: `Yürüş ilinə görə çox azdır: ildə təxminən ${Math.round(target.km / age).toLocaleString('ru-RU')} km. Orta göstərici 15–20 min km-dir.`,
      });
    }
    if (est && est.ok && est.verdict === 'suspicious') {
      out.push({
        kind: 'tooCheap',
        level: 'warn',
        text: `Bazardan ${Math.round(-est.diff * 100)}% ucuzdur. Bu qədər fərq çox vaxt gizli problem və ya fırıldaq əlamətidir: beh ödəməzdən əvvəl maşını yerində yoxlayın.`,
      });
    }
    if (est && est.ok && est.warnings) out.push(...est.warnings);
    if (target.market === 'us') {
      out.push({
        kind: 'usMarket',
        level: 'warn',
        text: 'Amerika bazarı üçün yığılıb: belə maşınlar çox vaxt qəzadan sonra gətirilir. VIN kodu ilə tarixçəni yoxlayın.',
      });
    }
    if (target.damaged === true) {
      out.push({ kind: 'damaged', level: 'warn', text: 'Satıcı maşının vuruğu olduğunu qeyd edib. Ustaya yoxlatdırmadan beh verməyin.' });
    }
    if (target.owners >= 3) {
      out.push({
        kind: 'owners',
        level: 'info',
        text: `Maşının ${target.owners >= 4 ? '4 və ya daha çox' : target.owners} sahibi olub. Sahib çox olanda servis tarixçəsini yoxlamaq xüsusilə vacibdir.`,
      });
    }
    const hist = (target.history || []).filter((h) => h.cur === target.cur);
    let drops = 0;
    for (let i = 1; i < hist.length; i++) if (hist[i].price < hist[i - 1].price) drops++;
    if (drops > 0) {
      const first = hist[0].price;
      const cut = first - target.price;
      out.push({
        kind: 'priceDrops',
        level: 'info',
        text: `Qiymət ${drops} dəfə endirilib: cəmi ${Math.round((cut / first) * 100)}%. Satıcı tələsir, bazarlıq üçün yer var.`,
      });
    }
    if (target.km > 0) {
      const twins = records.filter(
        (r) =>
          r.key === target.key &&
          r.id !== target.id &&
          r.year === target.year &&
          r.km > 0 &&
          Math.abs(r.km - target.km) <= 1000 &&
          engineClose(r.engine, target.engine)
      );
      if (twins.length) {
        out.push({
          kind: 'duplicate',
          level: 'info',
          text: `Eyni il, mühərrik və yürüşlə ${twins.length} başqa elan var. Ola bilsin, eyni maşın təkrar yerləşdirilib.`,
          ids: twins.map((t) => t.id),
        });
      }
    }
    if (target.firstSeen) {
      const days = Math.floor(((now || Date.now()) - target.firstSeen) / 864e5);
      if (days >= 14) {
        out.push({ kind: 'old', level: 'info', text: `Bazarla bu elanı ilk dəfə ${days} gün əvvəl görüb. Uzun müddət satılmayan maşında güzəşt almaq asandır.` });
      }
    }
    return out;
  }

  const api = { DEFAULTS, toAZN, priceOf, quantile, weightedQuantile, ageDays, isTwin, dedupe, compatible, featureEffects, solveN, leastSquares, brandOf, kmTerms, coefShift, fitCoefs, comparables, nearest, estimate, flags, offer, depreciation, trend, sortKey, calculate, priceDrops };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BazarlaStats = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
