// Bazarla — izləmə siyahısı (təmiz funksiyalar, DOM və chrome API-dən asılı deyil).
//
// İzlənən elanlar chrome.storage.local-da `watchlist` açarında saxlanılır: { id: qeyd }.
// Arxa planda (background.js) 6 saatdan bir elan səhifələri ardıcıl oxunur, qiymət düşübsə bildiriş göstərilir.

(function (root) {
  'use strict';

  const KEY = 'watchlist';
  const MAX_CHECK = 30;           // bir yoxlamada ən çox bu qədər elan
  const CHECK_EVERY_MIN = 6 * 60; // 6 saat

  function fmtNum(x) {
    return Math.round(x)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  // Elanı izləmə siyahısına əlavə edir və ya çıxarır. Yeni siyahı qaytarır.
  function toggle(list, rec, now) {
    const out = Object.assign({}, list);
    if (out[rec.id]) {
      delete out[rec.id];
      return out;
    }
    out[rec.id] = {
      id: rec.id,
      url: rec.url || '',
      title: rec.title || '',
      year: rec.year || null,
      addedAt: now,
      firstPrice: rec.price,
      price: rec.price,
      cur: rec.cur || 'AZN',
      checkedAt: now,
      status: 'active',
      history: [{ t: now, price: rec.price, cur: rec.cur || 'AZN' }],
    };
    return out;
  }

  // Yoxlanacaq elanlar: aktivlər, ən çoxdan yoxlanılanlar əvvəl, ən çox MAX_CHECK.
  function dueForCheck(list, max) {
    return Object.values(list || {})
      .filter((e) => e.status !== 'gone')
      .sort((a, b) => (a.checkedAt || 0) - (b.checkedAt || 0))
      .slice(0, max || MAX_CHECK);
  }

  // "Toyota Prius 2016: 24 500 → 22 900 AZN (−7%)"
  function dropText(entry, oldPrice, newPrice) {
    const pct = Math.round((newPrice / oldPrice - 1) * 100);
    const name = [entry.title, entry.year].filter(Boolean).join(' ');
    return `${name}: ${fmtNum(oldPrice)} → ${fmtNum(newPrice)} ${entry.cur} (${pct < 0 ? '−' : '+'}${Math.abs(pct)}%)`;
  }

  // Yoxlamanın nəticəsini tətbiq edir.
  // result: { gone: true } və ya { price, cur }; qaytarır { entry, notify: { title, message } | null }
  function applyCheck(entry, result, now) {
    const e = Object.assign({}, entry, { checkedAt: now });
    if (!result) return { entry: e, notify: null };
    if (result.gone) {
      e.status = 'gone';
      e.goneAt = now;
      return { entry: e, notify: null };
    }
    if (!(result.price > 0)) return { entry: e, notify: null };
    let notify = null;
    const sameCur = !result.cur || result.cur === e.cur;
    if (sameCur && result.price !== e.price) {
      if (result.price < e.price) notify = { title: 'Bazarla: qiymət endi', message: dropText(e, e.price, result.price) };
      e.history = (e.history || []).concat([{ t: now, price: result.price, cur: e.cur }]).slice(-20);
      e.price = result.price;
    } else if (!sameCur) {
      e.history = (e.history || []).concat([{ t: now, price: result.price, cur: result.cur }]).slice(-20);
      e.price = result.price;
      e.cur = result.cur;
    }
    e.status = 'active';
    return { entry: e, notify };
  }

  // İlk qiymətə görə dəyişiklik: −0.07 = 7% ucuzlaşıb.
  function change(entry) {
    const first = (entry.history || []).find((h) => h.cur === entry.cur);
    if (!first || !(first.price > 0)) return 0;
    return entry.price / first.price - 1;
  }

  const api = { KEY, MAX_CHECK, CHECK_EVERY_MIN, toggle, dueForCheck, dropText, applyCheck, change, fmtNum };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BazarlaWatch = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
