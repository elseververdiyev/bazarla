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
  };

  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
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

  function comparables(target, records, rates) {
    const pool = sameModel(records, target).filter((r) => r.year && priceOf(r, rates) > 0);
    for (const span of [1, 2]) {
      const c = pool.filter((r) => Math.abs(r.year - target.year) <= span && engineClose(r.engine, target.engine));
      if (c.length >= DEFAULTS.minForVerdict || span === 2) return { list: c, yearSpan: span };
    }
    return { list: [], yearSpan: 1 };
  }

  // Bir elan üçün bazar qiymətini və hökmü hesablayır.
  function estimate(target, records, rates, opts) {
    const o = Object.assign({}, DEFAULTS, opts);
    const own = priceOf(target, rates);
    if (!target || !target.key || !target.year || !(own > 0)) return { ok: false, reason: 'data' };

    const coefs = fitCoefs(sameModel(records, target).concat([target]), rates, o);
    const { list, yearSpan } = comparables(target, records, rates);
    const hasKm = target.km >= 0;

    const adjusted = list.map((r) => {
      let lp = Math.log(priceOf(r, rates));
      lp += coefs.yearCoef * (target.year - r.year);
      if (hasKm && r.km >= 0) lp += coefs.kmCoef * ((target.km - r.km) / 1e4);
      return { rec: r, logAdj: lp };
    });

    // Kənar dəyərləri (IQR) at.
    const sortedAll = adjusted.map((a) => a.logAdj).sort((a, b) => a - b);
    const q1 = quantile(sortedAll, 0.25);
    const q3 = quantile(sortedAll, 0.75);
    const iqr = q3 - q1;
    const kept = adjusted.length >= 6
      ? adjusted.filter((a) => a.logAdj >= q1 - 1.5 * iqr && a.logAdj <= q3 + 1.5 * iqr)
      : adjusted;

    const n = kept.length;
    if (n < o.minForVerdict) {
      return { ok: false, reason: 'few', n, own, yearSpan };
    }

    const logs = kept.map((a) => a.logAdj).sort((a, b) => a - b);
    const fair = Math.exp(quantile(logs, 0.5));
    const low = Math.exp(quantile(logs, 0.25));
    const high = Math.exp(quantile(logs, 0.75));
    const diff = own / fair - 1;

    let verdict = 'normal';
    if (diff <= o.suspicious) verdict = 'suspicious';
    else if (diff <= -o.threshold) verdict = 'cheap';
    else if (diff >= o.threshold) verdict = 'expensive';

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
      confidence: n >= o.highConfidence ? 'high' : 'medium',
      coefs,
      alternatives,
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

  const api = { DEFAULTS, toAZN, priceOf, quantile, fitCoefs, comparables, estimate, flags };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BazarlaStats = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
