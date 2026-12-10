// Bazarla — görülən elanların yerli yaddaşı (chrome.storage.local).
// Hər elan üçün qiymət tarixçəsi saxlanılır: qiymət dəyişəndə yeni sətir əlavə olunur.

(function (root) {
  'use strict';

  const KEY = 'listings';
  const MAX_RECORDS = 6000;
  const MAX_AGE_DAYS = 180; // bundan köhnə görülmüş elanlar silinir

  // Elan səhifəsindən gələn xüsusiyyətlər (lib/parse.js FEATURES) siyahı kartında olmur.
  const FEATURE_FIELDS = ['market', 'damaged', 'painted', 'fuel', 'gearbox', 'drive', 'body', 'isNew', 'owners', 'hp'];
  // Siyahı kartından gələn boş dəyər bu sahələri silməməlidir.
  const STICKY_FIELDS = ['engine', 'km', 'city', 'url', 'detailAt'].concat(FEATURE_FIELDS);

  // Mövcud qeydlə yeni oxunan məlumatı birləşdirir (təmiz funksiya).
  function mergeRecord(prev, next, now) {
    if (!prev) {
      return Object.assign({}, next, {
        firstSeen: now,
        lastSeen: now,
        history: [{ t: now, price: next.price, cur: next.cur }],
      });
    }
    const history = (prev.history || []).slice();
    const last = history[history.length - 1];
    if (!last || last.price !== next.price || last.cur !== next.cur) {
      history.push({ t: now, price: next.price, cur: next.cur });
    }
    const merged = Object.assign({}, prev, next, {
      firstSeen: prev.firstSeen || now,
      lastSeen: now,
      history: history.slice(-20),
    });
    // Siyahı kartında olmayan, amma elan səhifəsindən gələn dəqiq dəyərləri itirmə.
    for (const k of STICKY_FIELDS) {
      if ((next[k] == null || next[k] === '') && prev[k] != null) merged[k] = prev[k];
    }
    return merged;
  }

  // Köhnə qeydləri (180 gündən çox görünməyən) və say limitini aşanları silir.
  // keep: silinməməli id-lər (izləmə siyahısı).
  function prune(all, now, keep) {
    const keepSet = keep instanceof Set ? keep : new Set(keep || []);
    const cutoff = now ? now - MAX_AGE_DAYS * 864e5 : -Infinity;
    let ids = Object.keys(all).filter((id) => keepSet.has(id) || !(all[id].lastSeen < cutoff));
    if (ids.length > MAX_RECORDS) {
      ids.sort((a, b) => (keepSet.has(b) - keepSet.has(a)) || (all[b].lastSeen || 0) - (all[a].lastSeen || 0));
      ids = ids.slice(0, MAX_RECORDS);
    }
    if (ids.length === Object.keys(all).length) return all;
    const out = {};
    for (const id of ids) out[id] = all[id];
    return out;
  }

  // İxrac: yalnız bilinən sahələr götürülür (ağ siyahı). Satıcı məlumatı onsuz da saxlanılmır,
  // amma gələcəkdə qeydə təsadüfən başqa sahə düşsə, ixraca keçməsin.
  const EXPORT_FIELDS = ['id', 'key', 'title', 'year', 'engine', 'km', 'price', 'cur', 'city', 'url', 'firstSeen', 'lastSeen', 'detailAt'].concat(FEATURE_FIELDS);

  function pickFields(obj, fields) {
    const out = {};
    for (const k of fields) if (obj[k] !== undefined) out[k] = obj[k];
    return out;
  }

  function exportRecord(rec) {
    const out = pickFields(rec, EXPORT_FIELDS);
    if (Array.isArray(rec.history)) {
      out.history = rec.history.map((x) => pickFields(x, ['t', 'price', 'cur']));
    }
    return out;
  }

  // listings: { id: qeyd }, rates: background.js-in saxladığı { rates: { USD, EUR }, source, date }.
  // "Hökm səhvdir" rəyləri (feedback açarı): yalnız bu sahələr ixraca düşür.
  const FEEDBACK_FIELDS = ['id', 't', 'key', 'year', 'engine', 'km', 'price', 'cur', 'verdict', 'diff', 'fair', 'says', 'note'];
  const SAYS = ['cheap', 'normal', 'expensive'];

  function exportFeedback(f) {
    const out = pickFields(f, FEEDBACK_FIELDS);
    if (!SAYS.includes(out.says)) return null;
    if (out.note != null) out.note = String(out.note).slice(0, 500);
    return out;
  }

  function exportData(listings, rates, now, feedback) {
    const r = (rates && rates.rates) || {};
    return {
      format: 'bazarla-export',
      version: 1,
      exportedAt: now,
      rates: { USD: r.USD || null, EUR: r.EUR || null, source: (rates && rates.source) || null, date: (rates && rates.date) || null },
      listings: Object.values(listings || {}).map(exportRecord),
      feedback: (Array.isArray(feedback) ? feedback : []).map(exportFeedback).filter(Boolean),
    };
  }

  function exportFileName(now) {
    const d = new Date(now);
    const pad = (n) => String(n).padStart(2, '0');
    return `bazarla-export-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
  }

  let queue = Promise.resolve();

  function chromeStore() {
    return root.chrome && root.chrome.storage && root.chrome.storage.local;
  }

  async function loadAll() {
    const s = chromeStore();
    if (!s) return {};
    const got = await s.get(KEY);
    return got[KEY] || {};
  }

  // İzləmə siyahısındakı elanlar heç vaxt silinmir.
  async function keepIds() {
    const got = await chromeStore().get('watchlist');
    return Object.keys(got.watchlist || {});
  }

  // Yazmalar ardıcıl gedir ki, eyni anda iki səhifədən gələn yeniləmələr bir-birini silməsin.
  function upsertMany(recs, now) {
    const task = queue.then(async () => {
      const all = await loadAll();
      const t = now || Date.now();
      for (const r of recs) all[r.id] = mergeRecord(all[r.id], r, t);
      const kept = prune(all, t, await keepIds());
      await chromeStore().set({ [KEY]: kept });
      return kept;
    });
    queue = task.catch(() => {});
    return task;
  }

  // Mövcud qeydlərə sahə əlavə edir (lastSeen və tarixçə dəyişmir). patches: [{ id, ...sahələr }]
  function patchMany(patches) {
    const task = queue.then(async () => {
      const all = await loadAll();
      for (const p of patches) if (all[p.id]) all[p.id] = Object.assign({}, all[p.id], p);
      await chromeStore().set({ [KEY]: all });
      return all;
    });
    queue = task.catch(() => {});
    return task;
  }

  async function clearAll() {
    const s = chromeStore();
    if (s) await s.remove([KEY, 'fetchedSearches', 'feedback', 'filterParams', 'watchlist']);
  }

  const api = { KEY, MAX_RECORDS, MAX_AGE_DAYS, FEATURE_FIELDS, EXPORT_FIELDS, FEEDBACK_FIELDS, mergeRecord, prune, exportRecord, exportData, exportFileName, loadAll, upsertMany, patchMany, clearAll };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BazarlaStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
