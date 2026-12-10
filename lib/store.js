// Bazarla — görülən elanların yerli yaddaşı (chrome.storage.local).
// Hər elan üçün qiymət tarixçəsi saxlanılır: qiymət dəyişəndə yeni sətir əlavə olunur.

(function (root) {
  'use strict';

  const KEY = 'listings';
  const MAX_RECORDS = 6000;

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
    for (const k of ['engine', 'km', 'city', 'url']) {
      if ((next[k] == null || next[k] === '') && prev[k] != null) merged[k] = prev[k];
    }
    return merged;
  }

  function prune(all) {
    const ids = Object.keys(all);
    if (ids.length <= MAX_RECORDS) return all;
    ids.sort((a, b) => (all[b].lastSeen || 0) - (all[a].lastSeen || 0));
    const out = {};
    for (const id of ids.slice(0, MAX_RECORDS)) out[id] = all[id];
    return out;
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

  // Yazmalar ardıcıl gedir ki, eyni anda iki səhifədən gələn yeniləmələr bir-birini silməsin.
  function upsertMany(recs, now) {
    const task = queue.then(async () => {
      const all = await loadAll();
      const t = now || Date.now();
      for (const r of recs) all[r.id] = mergeRecord(all[r.id], r, t);
      await chromeStore().set({ [KEY]: prune(all) });
      return all;
    });
    queue = task.catch(() => {});
    return task;
  }

  async function clearAll() {
    const s = chromeStore();
    if (s) await s.remove([KEY, 'fetchedSearches']);
  }

  const api = { KEY, mergeRecord, prune, loadAll, upsertMany, clearAll };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BazarlaStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
