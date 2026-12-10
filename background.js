// Bazarla — service worker: dollar və avro elanlarını manata çevirmək üçün məzənnələri yükləyir.
// Əsas mənbə: Azərbaycan Mərkəzi Bankı (CBAR) gündəlik rəsmi məzənnəsi.
// Ehtiyat: open.er-api.com (pulsuz, açarsız).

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

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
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
  if (details.reason === 'install') {
    chrome.storage.local.get('settings').then(({ settings }) => {
      if (!settings) chrome.storage.local.set({ settings: { enabled: true, extraPages: 2, threshold: 7, readDetails: false } });
    });
  }
});
