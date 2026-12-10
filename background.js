// Bazarla — service worker.
// 1) Dollar və avro elanlarını manata çevirmək üçün məzənnələr.
//    Əsas mənbə: Azərbaycan Mərkəzi Bankı (CBAR) gündəlik rəsmi məzənnəsi. Ehtiyat: open.er-api.com (pulsuz, açarsız).
// 2) İzləmə siyahısı: 6 saatdan bir istifadəçinin özünün izlədiyi elanların səhifələri turbo.az-dan ardıcıl
//    oxunur; qiymət düşübsə, bildiriş göstərilir. Başqa heç bir yerə sorğu getmir.

importScripts('lib/parse.js', 'lib/store.js', 'lib/watch.js');

const P = globalThis.BazarlaParse;
const ST = globalThis.BazarlaStore;
const W = globalThis.BazarlaWatch;

const CACHE_MS = 3 * 60 * 60 * 1000; // 3 saat
let inflight = null;

const pad = (n) => String(n).padStart(2, '0');

async function fetchCbar() {
  for (let back = 0; back < 6; back++) {
    const d = new Date(Date.now() - back * 864e5);
    const ds = `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
    try {
      const r = await fetch(`https://www.cbar.az/currencies/${ds}.xml`, { cache: 'no-store' });
      if (!r.ok) continue;
      const xml = await r.text();
      const rates = {};
      const re = /<Valute\s+Code="([A-Z]{3})"\s*>\s*<Nominal>\s*([\d.]+)[^<]*<\/Nominal>[\s\S]*?<Value>\s*([\d.]+)\s*<\/Value>/g;
      let m;
      while ((m = re.exec(xml))) {
        const nominal = parseFloat(m[2]);
        const value = parseFloat(m[3]);
        if (nominal > 0 && value > 0) rates[m[1]] = value / nominal; // 1 vahid = X AZN
      }
      if (rates.USD && rates.EUR) return { rates, source: 'AMB (cbar.az)', date: ds };
    } catch (e) {
      // növbəti günə bax
    }
  }
  throw new Error('CBAR məzənnəsi alınmadı');
}

async function fetchFallback() {
  const r = await fetch('https://open.er-api.com/v6/latest/AZN', { cache: 'no-store' });
  const j = await r.json();
  if (j.result !== 'success' || !j.rates) throw new Error('open.er-api xətası');
  const rates = {};
  for (const [code, v] of Object.entries(j.rates)) if (v > 0) rates[code] = 1 / v;
  const d = new Date(j.time_last_update_unix * 1000);
  return { rates, source: 'open.er-api.com', date: `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}` };
}

async function getRates(force) {
  const { rates: cached } = await chrome.storage.local.get('rates');
  if (!force && cached && Date.now() - cached.fetchedAt < CACHE_MS) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    let data;
    try {
      data = await fetchCbar();
    } catch (e) {
      try {
        data = await fetchFallback();
      } catch (e2) {
        if (cached) return Object.assign({}, cached, { stale: true });
        throw e2;
      }
    }
    data.fetchedAt = Date.now();
    await chrome.storage.local.set({ rates: data });
    return data;
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

// ---------- izləmə siyahısı ----------

const WATCH_ALARM = 'bz-watch';
const WATCH_GAP_MS = 1500; // sorğular arası fasilə (content.js-dəki FETCH_GAP_MS-dən az deyil)
let watchRunning = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function ensureAlarm() {
  chrome.alarms.get(WATCH_ALARM, (a) => {
    if (!a) chrome.alarms.create(WATCH_ALARM, { delayInMinutes: 5, periodInMinutes: W.CHECK_EVERY_MIN });
  });
}

async function checkOne(entry) {
  try {
    const r = await fetch(entry.url || `https://turbo.az/autos/${entry.id}`, { credentials: 'include', cache: 'no-store' });
    // Elan səhifəsindən başqa yerə yönləndirilibsə (məs. ana səhifəyə), elan yoxdur.
    if (r.redirected && !new RegExp(`/autos/${entry.id}`).test(r.url)) return { gone: true };
    return P.liteDetail(await r.text(), r.status);
  } catch (e) {
    return null; // şəbəkə xətası: növbəti dəfə yenidən yoxlanılır
  }
}

async function checkWatchlist() {
  if (watchRunning) return watchRunning;
  watchRunning = (async () => {
    const { watchlist = {} } = await chrome.storage.local.get(W.KEY);
    const due = W.dueForCheck(watchlist);
    let checked = 0;
    for (const entry of due) {
      if (checked > 0) await sleep(WATCH_GAP_MS);
      const result = await checkOne(entry);
      checked++;
      const { entry: next, notify } = W.applyCheck(entry, result, Date.now());
      // Yoxlama zamanı istifadəçi elanı siyahıdan çıxarıbsa, geri qaytarma.
      const cur = (await chrome.storage.local.get(W.KEY))[W.KEY] || {};
      if (!cur[entry.id]) continue;
      cur[entry.id] = next;
      await chrome.storage.local.set({ [W.KEY]: cur });
      if (result && result.price > 0) await updateListing(entry.id, result);
      if (notify) {
        chrome.notifications.create(`bz-watch-${entry.id}`, {
          type: 'basic',
          iconUrl: 'icons/icon128.png',
          title: notify.title,
          message: notify.message,
          priority: 1,
        });
      }
    }
    return checked;
  })();
  try {
    return await watchRunning;
  } finally {
    watchRunning = null;
  }
}

// Yaddaşdakı elanın qiymətini də yenilə (yalnız elan artıq yaddaşdadırsa).
async function updateListing(id, result) {
  const all = await ST.loadAll();
  const prev = all[id];
  if (!prev || !prev.key) return;
  // mergeRecord tarixçəni, firstSeen və lastSeen-i özü hesablayır.
  await ST.upsertMany([Object.assign({}, prev, { price: result.price, cur: result.cur || prev.cur })]);
}

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === WATCH_ALARM) checkWatchlist().catch(() => {});
});

chrome.notifications.onClicked.addListener(async (nid) => {
  const m = String(nid).match(/^bz-watch-(\d+)$/);
  if (!m) return;
  const { watchlist = {} } = await chrome.storage.local.get(W.KEY);
  const e = watchlist[m[1]];
  chrome.tabs.create({ url: (e && e.url) || `https://turbo.az/autos/${m[1]}` });
  chrome.notifications.clear(nid);
});

chrome.runtime.onStartup.addListener(ensureAlarm);

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'checkWatchlist') {
    checkWatchlist()
      .then((n) => sendResponse({ ok: true, checked: n }))
      .catch((e) => sendResponse({ ok: false, error: String(e && e.message ? e.message : e) }));
    return true;
  }
  if (msg && msg.type === 'getRates') {
    getRates(!!msg.force)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((e) => sendResponse({ ok: false, error: String(e && e.message ? e.message : e) }));
    return true; // asinxron cavab
  }
  return false;
});

chrome.runtime.onInstalled.addListener((details) => {
  getRates(true).catch(() => {});
  ensureAlarm();
  if (details.reason === 'install') {
    chrome.storage.local.get('settings').then(({ settings }) => {
      if (!settings) chrome.storage.local.set({ settings: { enabled: true, extraPages: 2, threshold: 7, readDetails: false } });
    });
  }
});
