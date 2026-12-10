// Bazarla — bazar qiyməti hesablaması (təmiz funksiyalar, DOM və chrome API-dən asılı deyil).
//
// Model: eyni marka/model daxilində log(qiymət) ≈ a + b·il + c·(yürüş / 10 000 km).
// b və c əmsalları həmin modelin bütün elanlarından tapılır (kifayət qədər elan yoxdursa,
// ehtiyatlı standart dəyərlər götürülür). Sonra hər oxşar elanın qiyməti hədəf maşının
// ilinə və yürüşünə "gətirilir" və bunların medianı bazar qiyməti sayılır.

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

  // 3×3 xətti sistemi Qauss üsulu ilə həll edir.
  function solve3(A, y) {
    const m = A.map((row, i) => row.concat([y[i]]));
    for (let col = 0; col < 3; col++) {
      let piv = col;
      for (let r = col + 1; r < 3; r++) if (Math.abs(m[r][col]) > Math.abs(m[piv][col])) piv = r;
      if (Math.abs(m[piv][col]) < 1e-9) return null;
      [m[col], m[piv]] = [m[piv], m[col]];
      for (let r = 0; r < 3; r++) {
        if (r === col) continue;
        const f = m[r][col] / m[col][col];
        for (let k = col; k < 4; k++) m[r][k] -= f * m[col][k];
      }
    }
    return [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
  }

  // Modelin bütün elanlarından il və yürüş əmsallarını tapır.
  function fitCoefs(records, rates, opts) {
    const o = Object.assign({}, DEFAULTS, opts);
    const rows = records.filter((r) => r.year && r.km >= 0 && priceOf(r, rates) > 0);
    const fallback = { yearCoef: o.yearCoef, kmCoef: o.kmCoef, fitted: false, n: rows.length };
    if (rows.length < o.minForFit) return fallback;
    const y0 = rows.reduce((s, r) => s + r.year, 0) / rows.length;
    const AtA = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const Aty = [0, 0, 0];
    for (const r of rows) {
      const x = [1, r.year - y0, r.km / 1e4];
      const t = Math.log(priceOf(r, rates));
      for (let i = 0; i < 3; i++) {
        Aty[i] += x[i] * t;
        for (let j = 0; j < 3; j++) AtA[i][j] += x[i] * x[j];
      }
    }
    const sol = solve3(AtA, Aty);
    if (!sol || !isFinite(sol[1]) || !isFinite(sol[2])) return fallback;
    // Ağlabatan hüdudlar: köhnə maşın ucuz, çox yürüşlü maşın ucuz olmalıdır.
    return {
      yearCoef: clamp(sol[1], 0.02, 0.2),
      kmCoef: clamp(sol[2], -0.06, -0.002),
      fitted: true,
      n: rows.length,
    };
  }

  function engineClose(a, b) {
    if (!(a > 0) || !(b > 0)) return true;
    return Math.abs(a - b) <= 0.25;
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
      const y0 = list.reduce((s, r) => s + r.year, 0) / list.length;
      const res = list.map((r) => Math.log(priceOf(r, rates)) - c.yearCoef * (r.year - y0) - (r.km >= 0 ? c.kmCoef * (r.km / 1e4) : 0));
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
        (r) => Math.abs(r.year - target.year) <= span && engineClose(r.engine, target.engine) && (!o.features || compatible(target, r, relaxed))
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
    const coefs = fitCoefs(pool.concat([target]), rates, o);
    const { list, yearSpan, stale, relaxed } = comparables(target, records, rates, Object.assign({}, o, { now, pool }));
    const hasKm = target.km >= 0;
    const effects = o.features && o.featureAdjust ? featureEffects(records.concat([target]), rates, o) : null;

    const adjusted = list.map((r) => {
      let lp = Math.log(priceOf(r, rates));
      lp += coefs.yearCoef * (target.year - r.year);
      if (hasKm && r.km >= 0) lp += coefs.kmCoef * ((target.km - r.km) / 1e4);
      if (effects) lp += featureShift(target, r, effects);
      return { rec: r, logAdj: lp, w: ageWeight(r, now, o) * (o.features ? featureWeight(target, r, o) : 1) };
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

    let verdict = 'normal';
    if (diff <= o.suspicious) verdict = 'suspicious';
    else if (diff <= -o.threshold) verdict = 'cheap';
    else if (diff >= o.threshold) verdict = 'expensive';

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
      confidence: n >= o.highConfidence ? 'high' : 'medium',
      coefs,
      alternatives,
      warnings,
    };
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

  const api = { DEFAULTS, toAZN, priceOf, quantile, weightedQuantile, ageDays, isTwin, dedupe, compatible, featureEffects, solveN, leastSquares, fitCoefs, comparables, nearest, estimate, flags };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BazarlaStats = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
