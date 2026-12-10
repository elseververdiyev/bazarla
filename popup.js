// Bazarla — popup: statistika, ayarlar, izləmə siyahısı və qiymət kalkulyatoru.

(async function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const ST = globalThis.BazarlaStore;
  const S = globalThis.BazarlaStats;
  const W = globalThis.BazarlaWatch;
  const FALLBACK_RATES = { USD: 1.7, EUR: 1.9 };
  const fmt = (x) => W.fmtNum(x);
  const fmt100 = (x) => W.fmtNum(Math.round(x / 100) * 100);

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
    return el;
  }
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
    const all = Object.values(await ST.loadAll());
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
    const got = await chrome.storage.local.get([ST.KEY, 'rates', 'feedback']);
    const now = Date.now();
    const data = ST.exportData(got[ST.KEY] || {}, got.rates, now, got.feedback);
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
    if (!confirm('Yığılmış bütün elanlar, qiymət tarixçəsi, izləmə siyahısı və rəyləriniz silinsin?')) return;
    await ST.clearAll();
    renderStats();
    renderWatch();
  });

  // ---------- tablar ----------

  function showTab(name) {
    document.querySelectorAll('.tabs [data-tab]').forEach((b) => {
      b.classList.toggle('is-on', b.dataset.tab === name);
      b.setAttribute('aria-selected', b.dataset.tab === name ? 'true' : 'false');
    });
    document.querySelectorAll('[data-pane]').forEach((p) => (p.hidden = p.dataset.pane !== name));
    if (name === 'calc') prepareCalc();
  }
  document.querySelectorAll('.tabs [data-tab]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // ---------- izləmə siyahısı ----------

  function ago(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 60) return `${Math.max(m, 1)} dəq əvvəl`;
    if (m < 60 * 24) return `${Math.round(m / 60)} saat əvvəl`;
    return `${Math.round(m / 1440)} gün əvvəl`;
  }

  async function renderWatch() {
    const list = (await chrome.storage.local.get(W.KEY))[W.KEY] || {};
    const entries = Object.values(list).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
    $('nWatch').textContent = entries.length ? String(entries.length) : '';
    const ul = $('watchList');
    if (!entries.length) {
      ul.replaceChildren(h('li', { class: 'empty' }, 'Hələ izlənən elan yoxdur.'));
      return;
    }
    ul.replaceChildren(...entries.map((e) => {
      const ch = W.change(e);
      const gone = e.status === 'gone';
      const rm = h('button', { type: 'button', class: 'rm', title: 'İzləmədən çıxar' }, '✕');
      rm.addEventListener('click', async () => {
        const cur = (await chrome.storage.local.get(W.KEY))[W.KEY] || {};
        delete cur[e.id];
        await chrome.storage.local.set({ [W.KEY]: cur });
        renderWatch();
      });
      return h('li', { class: gone ? 'gone' : null },
        h('div', null,
          h('a', { href: e.url || `https://turbo.az/autos/${e.id}`, target: '_blank', rel: 'noopener' }, [e.title, e.year].filter(Boolean).join(' ') || `Elan ${e.id}`),
          h('div', { class: 'sub' }, gone ? h('span', { class: 'gone-tag' }, 'satılıb / silinib') : `yoxlanılıb: ${ago(e.checkedAt || e.addedAt)}`)),
        h('div', { class: 'price' },
          `${fmt(e.price)} ${e.cur}`,
          Math.abs(ch) >= 0.005 ? h('span', { class: 'chg ' + (ch < 0 ? 'down' : 'up') }, `${ch < 0 ? '−' : '+'}${Math.round(Math.abs(ch) * 100)}%`) : null),
        rm);
    }));
  }

  $('checkNow').addEventListener('click', async () => {
    const btn = $('checkNow');
    btn.disabled = true;
    $('watchInfo').textContent = 'Turbo.az-dan yoxlanılır…';
    try {
      const res = await chrome.runtime.sendMessage({ type: 'checkWatchlist' });
      $('watchInfo').textContent = res && res.ok ? `${res.checked} elan yoxlanıldı.` : 'Yoxlamaq alınmadı.';
    } catch (e) {
      $('watchInfo').textContent = 'Yoxlamaq alınmadı.';
    }
    btn.disabled = false;
    renderWatch();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[W.KEY]) renderWatch();
  });

  // ---------- qiymət kalkulyatoru ----------

  let calcData = null;

  async function prepareCalc() {
    if (calcData) return;
    const got = await chrome.storage.local.get([ST.KEY, 'rates']);
    const records = Object.values(got[ST.KEY] || {});
    const rates = Object.assign({}, FALLBACK_RATES, (got.rates && got.rates.rates) || {});
    const byKey = new Map();
    for (const r of records) {
      if (!r.key) continue;
      const k = byKey.get(r.key) || { n: 0, title: r.title || r.key, engines: new Map() };
      k.n++;
      if (r.engine > 0) k.engines.set(r.engine, (k.engines.get(r.engine) || 0) + 1);
      byKey.set(r.key, k);
    }
    calcData = { records, rates, byKey };
    const keys = [...byKey.entries()].sort((a, b) => b[1].n - a[1].n);
    $('cKeys').replaceChildren(...keys.map(([key, k]) => h('option', { value: key }, `${k.title} · ${k.n} elan`)));
    if (!keys.length) $('calcOut').replaceChildren(h('div', { class: 'note' }, 'Yaddaşda elan yoxdur: əvvəl Turbo.az-da axtarış səhifələrini açın.'));
  }

  // Model seçiləndə ən çox rast gəlinən mühərriki təklif et.
  $('cKey').addEventListener('change', () => {
    const k = calcData && calcData.byKey.get($('cKey').value.trim().toLowerCase());
    if (!k || $('cEngine').value) return;
    const top = [...k.engines.entries()].sort((a, b) => b[1] - a[1])[0];
    if (top) $('cEngine').value = top[0];
  });

  const CALC_VERDICT = {
    cheap: (e) => ['cheap', `Bazardan ${Math.round(-e.diff * 100)}% ucuz`],
    expensive: (e) => ['expensive', `Bazardan ${Math.round(e.diff * 100)}% baha`],
    normal: () => ['normal', 'Bazar qiymətinə uyğundur'],
    suspicious: (e) => ['suspicious', `Şübhəli dərəcədə ucuz: −${Math.round(-e.diff * 100)}%`],
  };

  $('calcForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await prepareCalc();
    const settings = await loadSettings();
    const input = {
      key: $('cKey').value.trim().toLowerCase(),
      year: $('cYear').value,
      engine: $('cEngine').value,
      km: $('cKm').value,
      price: $('cPrice').value,
      cur: $('cCur').value,
    };
    const k = calcData.byKey.get(input.key);
    if (k) input.title = k.title;
    const e = S.calculate(input, calcData.records, calcData.rates, { threshold: settings.threshold / 100 });
    const out = $('calcOut');
    if (!e.ok) {
      out.replaceChildren(h('div', { class: 'note' }, e.reason === 'few'
        ? `Oxşar elan azdır (${e.n || 0}). Bu model üçün Turbo.az-da bir neçə axtarış səhifəsi açın.`
        : 'Marka/model və ili daxil edin.'));
      return;
    }
    const kids = [
      h('div', { class: 'label' }, 'Bazar qiyməti'),
      h('div', { class: 'fair' }, `${fmt100(e.fair)} AZN`),
      h('div', { class: 'range' }, `Aralıq: ${fmt100(e.low)} – ${fmt100(e.high)} AZN · ${e.n} oxşar elan, ${e.yearSpan ? `±${e.yearSpan} il` : 'eyni il'}`),
    ];
    if (e.priced && e.verdict) {
      const [cls, text] = CALC_VERDICT[e.verdict](e);
      kids.push(h('span', { class: 'pill ' + cls }, text));
    }
    if (e.stale) kids.push(h('div', { class: 'note' }, 'Təzə elan azdır: köhnə elanlar da nəzərə alınıb.'));
    if (e.confidence !== 'high') kids.push(h('div', { class: 'note' }, 'Elan sayı azdır: nəticə təxminidir.'));
    out.replaceChildren(...kids);
  });

  renderStats();
  renderWatch();
  loadRates(false);
})();
