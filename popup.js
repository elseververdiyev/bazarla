// Bazarla — popup: statistika və ayarlar.

(async function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const DEFAULT_SETTINGS = { enabled: true, extraPages: 2, threshold: 7, readDetails: false };

  async function loadSettings() {
    const { settings } = await chrome.storage.local.get('settings');
    return Object.assign({}, DEFAULT_SETTINGS, settings || {});
  }

  async function save(patch) {
    const s = Object.assign(await loadSettings(), patch);
    await chrome.storage.local.set({ settings: s });
  }

  async function renderStats() {
    const all = Object.values(await globalThis.BazarlaStore.loadAll());
    const models = new Set(all.map((r) => r.key));
    const drops = all.filter((r) => {
      const h = (r.history || []).filter((x) => x.cur === r.cur);
      return h.length > 1 && h[h.length - 1].price < h[0].price;
    });
    $('nListings').textContent = all.length.toLocaleString('ru-RU');
    $('nModels').textContent = models.size.toLocaleString('ru-RU');
    $('nDrops').textContent = drops.length.toLocaleString('ru-RU');
  }

  function renderRates(data) {
    if (!data || !data.rates) {
      $('rateInfo').textContent = 'Alınmadı: ehtiyat məzənnə işlədilir';
      return;
    }
    const usd = data.rates.USD ? data.rates.USD.toFixed(4) : '—';
    const eur = data.rates.EUR ? data.rates.EUR.toFixed(4) : '—';
    $('rateInfo').textContent = `1 USD = ${usd} ₼ · 1 EUR = ${eur} ₼ · ${data.source || ''} ${data.date || ''}${data.stale ? ' (köhnə)' : ''}`;
  }

  async function loadRates(force) {
    try {
      const res = await chrome.runtime.sendMessage({ type: 'getRates', force });
      renderRates(res && res.ok ? res.data : null);
    } catch (e) {
      renderRates(null);
    }
  }

  const s = await loadSettings();
  $('enabled').checked = s.enabled;
  $('extraPages').value = String(s.extraPages);
  $('threshold').value = String(s.threshold);
  $('readDetails').checked = !!s.readDetails;
  $('thresholdVal').textContent = s.threshold;

  $('enabled').addEventListener('change', (e) => save({ enabled: e.target.checked }));
  $('extraPages').addEventListener('change', (e) => save({ extraPages: +e.target.value }));
  $('readDetails').addEventListener('change', (e) => save({ readDetails: e.target.checked }));
  $('threshold').addEventListener('input', (e) => {
    $('thresholdVal').textContent = e.target.value;
    save({ threshold: +e.target.value });
  });
  $('refreshRates').addEventListener('click', () => {
    $('rateInfo').textContent = 'Yenilənir…';
    loadRates(true);
  });
  $('export').addEventListener('click', async () => {
    const ST = globalThis.BazarlaStore;
    const got = await chrome.storage.local.get([ST.KEY, 'rates']);
    const now = Date.now();
    const data = ST.exportData(got[ST.KEY] || {}, got.rates, now);
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = ST.exportFileName(now);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  $('clear').addEventListener('click', async () => {
    if (!confirm('Yığılmış bütün elanlar və qiymət tarixçəsi silinsin?')) return;
    await globalThis.BazarlaStore.clearAll();
    renderStats();
  });

  renderStats();
  loadRates(false);
})();
