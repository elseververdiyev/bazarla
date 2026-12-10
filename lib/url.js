// Bazarla — hədəfli axtarış ünvanları (təmiz funksiyalar, DOM və chrome API-dən asılı deyil).
//
// Elan səhifəsində model linki bütün illəri açır, oxunan səhifələrin çoxu isə uyğun gəlməyən illər olur.
// Ona görə model linkinə il (±2) və mühərrik həcmi (±0.2 L) filtrləri əlavə olunur.
//
// Filtr parametrlərinin adları Turbo.az-ın axtarış formasından oxunur (discoverFilterParams).
// Forma hələ görülməyibsə, ehtimal olunan adlar (CANDIDATES) işlədilir. Hər iki halda
// gələn nəticələr yoxlanılır (filterCheck): filtr işləmirsə, köhnə üsula (bütün model) qayıdılır.

(function (root) {
  'use strict';

  // Yoxlanılmamış ehtimal: real formadan adlar tapılana qədər işlədilir.
  const CANDIDATES = {
    yearFrom: 'q[year_from]',
    yearTo: 'q[year_to]',
    engineFrom: 'q[engine_volume_from]',
    engineTo: 'q[engine_volume_to]',
    engineUnit: 'cc',
    source: 'default',
  };

  const YEAR_SPAN = 2;
  const ENGINE_SPAN = 0.2;

  function bound(name) {
    const n = String(name || '').toLowerCase();
    if (/(^|[^a-z])(from|min|start|gte)([^a-z]|$)/.test(n.replace(/_/g, ' '))) return 'from';
    if (/(^|[^a-z])(to|max|end|lte)([^a-z]|$)/.test(n.replace(/_/g, ' '))) return 'to';
    return null;
  }

  // Formadakı sahələrdən il və mühərrik filtrlərinin adlarını tapır.
  // fields: [{ name, values: [select-in option dəyərləri] }]
  function discoverFilterParams(fields) {
    const out = {};
    let engineValues = [];
    for (const f of fields || []) {
      const name = String(f.name || '');
      const n = name.toLowerCase();
      if (!n.startsWith('q[')) continue;
      const b = bound(n);
      if (!b) continue;
      if (/year/.test(n) && !/mileage|price|engine/.test(n)) {
        out[b === 'from' ? 'yearFrom' : 'yearTo'] = out[b === 'from' ? 'yearFrom' : 'yearTo'] || name;
      } else if (/engine|volume|hecm|həcm/.test(n) && !/power|hp|price/.test(n)) {
        out[b === 'from' ? 'engineFrom' : 'engineTo'] = out[b === 'from' ? 'engineFrom' : 'engineTo'] || name;
        engineValues = engineValues.concat(f.values || []);
      }
    }
    if (!out.yearFrom || !out.yearTo) return null;
    if (!(out.engineFrom && out.engineTo)) {
      delete out.engineFrom;
      delete out.engineTo;
    } else {
      // Ölçü vahidi: dəyərlər 100-dən böyükdürsə, sm³ (1800), əks halda litr (1.8).
      const nums = engineValues.map((v) => parseFloat(String(v).replace(',', '.'))).filter((x) => x > 0);
      out.engineUnit = nums.length && Math.max(...nums) > 100 ? 'cc' : nums.length ? 'l' : 'cc';
    }
    out.source = 'form';
    return out;
  }

  function fmtEngine(l, unit) {
    return unit === 'cc' ? String(Math.round(l * 1000)) : (Math.round(l * 10) / 10).toFixed(1);
  }

  // Model linkinə il və mühərrik filtrlərini əlavə edir. Parametr yoxdursa, null qaytarır.
  // params: discoverFilterParams nəticəsi (və ya CANDIDATES); broken: { year, engine } işləməyən filtrlər.
  function targetedSearchUrl(baseUrl, rec, params, broken) {
    const p = params || CANDIDATES;
    const off = broken || {};
    if (!baseUrl || !rec || !rec.year) return null;
    let u;
    try {
      u = new URL(baseUrl);
    } catch (e) {
      return null;
    }
    let changed = false;
    if (p.yearFrom && p.yearTo && !off.year) {
      u.searchParams.set(p.yearFrom, String(rec.year - YEAR_SPAN));
      u.searchParams.set(p.yearTo, String(rec.year + YEAR_SPAN));
      changed = true;
    }
    if (p.engineFrom && p.engineTo && rec.engine > 0 && !off.engine) {
      u.searchParams.set(p.engineFrom, fmtEngine(Math.max(0.1, rec.engine - ENGINE_SPAN), p.engineUnit));
      u.searchParams.set(p.engineTo, fmtEngine(rec.engine + ENGINE_SPAN, p.engineUnit));
      changed = true;
    }
    if (!changed) return null;
    u.searchParams.delete('page');
    return u.href;
  }

  // Hədəfli axtarışın nəticələrini yoxlayır: filtr həqiqətən tətbiq olunubmu?
  // VIP elanlar filtrə tabe olmaya bilər, ona görə tələb 100% deyil.
  // Qaytarır: { year: true|false|null, engine: true|false|null, relevant }
  function filterCheck(recs, target, minShare) {
    const share = minShare || 0.7;
    const list = recs || [];
    const out = { year: null, engine: null, relevant: 0 };
    out.relevant = list.filter((r) => r.key === target.key && Math.abs(r.year - target.year) <= YEAR_SPAN).length;
    if (list.length >= 5) {
      const inYear = list.filter((r) => Math.abs(r.year - target.year) <= YEAR_SPAN).length;
      out.year = inYear / list.length >= share;
      const withEngine = list.filter((r) => r.engine > 0);
      if (target.engine > 0 && withEngine.length >= 5) {
        const inEngine = withEngine.filter((r) => Math.abs(r.engine - target.engine) <= ENGINE_SPAN + 1e-9).length;
        out.engine = inEngine / withEngine.length >= share;
      }
    }
    return out;
  }

  const api = { CANDIDATES, YEAR_SPAN, ENGINE_SPAN, discoverFilterParams, targetedSearchUrl, filterCheck };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BazarlaUrl = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
