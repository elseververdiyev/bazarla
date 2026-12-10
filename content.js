// Bazarla — Turbo.az səhifələrində nişanları və analiz panelini göstərir.

(function () {
  'use strict';

  const P = globalThis.BazarlaParse;
  const S = globalThis.BazarlaStats;
  const ST = globalThis.BazarlaStore;
  const U = globalThis.BazarlaUrl;

  const FALLBACK_RATES = { USD: 1.7, EUR: 1.9 };
  const SEARCH_CACHE_MS = 6 * 60 * 60 * 1000;
  const FETCH_GAP_MS = 1200;
  const FILTER_RETRY_MS = 7 * 24 * 60 * 60 * 1000; // işləməyən filtri 7 gündən sonra yenidən yoxla
  const DETAIL_CACHE_MS = 7 * 24 * 60 * 60 * 1000; // oxşar elanın səhifəsi 7 gün ərzində təkrar oxunmur
  const MAX_DETAIL_FETCHES = 10; // bir səhifə açılışında ən çox bu qədər elan səhifəsi

  const state = { settings: null, rates: FALLBACK_RATES, all: {} };

  // ---------- köməkçilər ----------

  const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avq', 'sen', 'okt', 'noy', 'dek'];

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function money(x) {
    if (!isFinite(x)) return '—';
    const step = x >= 10000 ? 100 : 10;
    return (Math.round(x / step) * step).toLocaleString('ru-RU') + ' ₼';
  }

  function pct(x) {
    return Math.round(Math.abs(x) * 100) + '%';
  }

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  function absUrl(u) {
    try {
      return new URL(u, location.origin).href;
    } catch (e) {
      return '';
    }
  }

  async function getSettings() {
    const got = await chrome.storage.local.get('settings');
    return Object.assign({ enabled: true, extraPages: 2, threshold: 7, readDetails: false }, got.settings || {});
  }

  async function getRates() {
    try {
      const res = await chrome.runtime.sendMessage({ type: 'getRates' });
      if (res && res.ok && res.data && res.data.rates) return Object.assign({}, FALLBACK_RATES, res.data.rates);
    } catch (e) {
      // service worker oyanmayıbsa, ehtiyat məzənnə ilə davam et
    }
    return FALLBACK_RATES;
  }

  function records() {
    return Object.values(state.all);
  }

  function estimateFor(rec) {
    const full = state.all[rec.id] || rec;
    return S.estimate(full, records(), state.rates, { threshold: state.settings.threshold / 100 });
  }

  const VERDICT = {
    cheap: (e) => ({ cls: 'cheap', short: `${pct(e.diff)} ucuz`, long: `Bazardan ${pct(e.diff)} ucuz` }),
    expensive: (e) => ({ cls: 'expensive', short: `${pct(e.diff)} baha`, long: `Bazardan ${pct(e.diff)} baha` }),
    normal: () => ({ cls: 'normal', short: 'Normal', long: 'Bazar qiymətinə uyğundur' }),
    suspicious: (e) => ({ cls: 'suspicious', short: `${pct(e.diff)} ucuz ⚠`, long: `Şübhəli dərəcədə ucuz: −${pct(e.diff)}` }),
  };

  // ---------- status çipi ----------

  let chip;
  function status(textMsg, busy) {
    if (!chip) {
      chip = h('div', { class: 'bz-chip' });
      document.body.append(chip);
    }
    chip.replaceChildren(
      ...[
        h('img', { class: 'bz-logo', src: chrome.runtime.getURL('icons/icon32.png'), alt: '' }),
        h('span', null, textMsg),
        busy ? h('span', { class: 'bz-spin' }) : null,
      ].filter(Boolean)
    );
    chip.classList.toggle('bz-chip--busy', !!busy);
  }

  // ---------- əlavə səhifələri oxumaq ----------

  // URL-i müqayisə üçün eyni formaya salır: searchParams dəyişəndə brauzer "q[make][]"
  // kimi parametrləri "q%5Bmake%5D%5B%5D" kimi yenidən yazır, ona görə hər iki tərəf
  // eyni yolla normallaşdırılmalıdır. "page=1" ilə page-siz ünvan eyni səhifədir.
  function normUrl(x) {
    const u = new URL(x, location.origin);
    if (u.searchParams.get('page') === '1') u.searchParams.delete('page');
    u.searchParams.sort();
    u.hash = '';
    return u.href;
  }

  // baseUrl-in səhifəsindən başlayaraq ardıcıl `pages` səhifəni oxuyur (açıq olan səhifə istisna).
  // Qaytarır: { recs: oxunan elanlar, fetched: şəbəkədən oxunan səhifə sayı, cached: keşdə olduğu üçün buraxılan }
  async function fetchListPages(baseUrl, pages) {
    const { fetchedSearches = {} } = await chrome.storage.local.get('fetchedSearches');
    const found = [];
    let fetched = 0;
    let cached = 0;
    const here = normUrl(location.href);
    const start = parseInt(new URL(baseUrl, location.origin).searchParams.get('page'), 10) || 1;
    for (let p = start; p < start + pages; p++) {
      const u = new URL(baseUrl, location.origin);
      u.searchParams.set('page', String(p));
      const key = normUrl(u.href);
      if (key === here) continue;
      if (fetchedSearches[key] && Date.now() - fetchedSearches[key] < SEARCH_CACHE_MS) {
        cached++;
        continue;
      }
      try {
        fetched++;
        const r = await fetch(key, { credentials: 'include' });
        if (!r.ok) break;
        const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
        const cards = P.extractCards(doc);
        if (!cards.length) break;
        for (const c of cards) found.push(Object.assign({}, c.rec, { url: absUrl(c.rec.url) }));
        fetchedSearches[key] = Date.now();
      } catch (e) {
        break;
      }
      await sleep(FETCH_GAP_MS);
    }
    // Köhnə keş qeydlərini təmizlə
    for (const [k, t] of Object.entries(fetchedSearches)) if (Date.now() - t > SEARCH_CACHE_MS) delete fetchedSearches[k];
    await chrome.storage.local.set({ fetchedSearches });
    return { recs: found, fetched, cached };
  }

  // ---------- hədəfli axtarışın filtr parametrləri ----------

  // Axtarış səhifəsindəki formadan il və mühərrik filtrlərinin adlarını oxuyub yadda saxlayır.
  async function learnFilterParams(doc) {
    const fields = [...doc.querySelectorAll('form [name^="q["]')].map((el) => ({
      name: el.getAttribute('name'),
      values: el.tagName === 'SELECT' ? [...el.options].map((o) => o.value).filter(Boolean) : [],
    }));
    const found = U.discoverFilterParams(fields);
    if (!found) return;
    const { filterParams } = await chrome.storage.local.get('filterParams');
    const same = filterParams && ['yearFrom', 'yearTo', 'engineFrom', 'engineTo', 'engineUnit'].every((k) => filterParams.params[k] === found[k]);
    if (same) return;
    await chrome.storage.local.set({ filterParams: { params: found, broken: {}, learnedAt: Date.now() } });
  }

  async function getFilterParams() {
    const { filterParams } = await chrome.storage.local.get('filterParams');
    const fp = filterParams || { params: U.CANDIDATES, broken: {} };
    const broken = {};
    for (const [k, t] of Object.entries(fp.broken || {})) if (Date.now() - t < FILTER_RETRY_MS) broken[k] = t;
    return { params: fp.params, broken };
  }

  async function markBroken(params, check) {
    const { filterParams } = await chrome.storage.local.get('filterParams');
    const fp = filterParams || { params, broken: {} };
    fp.broken = Object.assign({}, fp.broken);
    if (check.year === false) fp.broken.year = Date.now();
    if (check.engine === false) fp.broken.engine = Date.now();
    await chrome.storage.local.set({ filterParams: fp });
  }

  // ---------- siyahı səhifəsi ----------

  let tip;
  function showTip(anchor, content) {
    if (!tip) {
      tip = h('div', { class: 'bz-tip' });
      document.body.append(tip);
    }
    tip.replaceChildren(content);
    tip.style.display = 'block';
    const r = anchor.getBoundingClientRect();
    const w = tip.offsetWidth;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
    tip.style.left = left + window.scrollX + 'px';
    tip.style.top = r.bottom + window.scrollY + 8 + 'px';
  }
  function hideTip() {
    if (tip) tip.style.display = 'none';
  }

  function tipContent(rec, e) {
    if (!e.ok) {
      return h(
        'div',
        null,
        h('div', { class: 'bz-tip__title' }, 'Az məlumat'),
        h(
          'div',
          { class: 'bz-tip__muted' },
          e.reason === 'few'
            ? `Bu model üçün hələ ${e.n || 0} oxşar elan var. Daha çox səhifəyə baxdıqca hesab dəqiqləşəcək.`
            : 'Elanın ili və ya qiyməti oxunmadı.'
        )
      );
    }
    const v = VERDICT[e.verdict](e);
    return h(
      'div',
      null,
      h('div', { class: 'bz-tip__title' }, v.long),
      percentileText(e) ? h('div', { class: 'bz-tip__muted bz-tip__pct' }, percentileText(e)) : null,
      h('div', { class: 'bz-tip__row' }, h('span', null, 'Bazar qiyməti'), h('b', null, `${money(e.low)} – ${money(e.high)}`)),
      h('div', { class: 'bz-tip__row' }, h('span', null, 'Orta'), h('b', null, money(e.fair))),
      h('div', { class: 'bz-tip__row' }, h('span', null, 'Bu elan'), h('b', null, money(e.own))),
      h('div', { class: 'bz-tip__muted' }, `${e.n} oxşar elan · il ±${e.yearSpan} · il, yürüş və mühərrikə görə düzəliş edilib`)
    );
  }

  // "Bu qiymət oxşar elanların 82%-dən bahadır."
  function percentileText(e) {
    if (!e.ok || e.percentile == null) return '';
    const p = Math.round(e.percentile * 100);
    if (p >= 100) return 'Bu qiymət bütün oxşar elanlardan bahadır.';
    if (p <= 0) return 'Bu qiymət bütün oxşar elanlardan ucuzdur.';
    if (p >= 50) return `Bu qiymət oxşar elanların ${p}%-dən bahadır.`;
    return `Bu qiymət oxşar elanların ${100 - p}%-dən ucuzdur.`;
  }

  function badge(rec, e) {
    let el;
    if (!e.ok) {
      el = h('span', { class: 'bz-badge bz-badge--few' }, 'Az məlumat');
    } else {
      const v = VERDICT[e.verdict](e);
      el = h('span', { class: `bz-badge bz-badge--${v.cls}` }, v.short);
    }
    el.addEventListener('mouseenter', () => showTip(el, tipContent(rec, e)));
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
    });
    return el;
  }

  function renderBadges(cards) {
    for (const c of cards) {
      c.el.querySelectorAll('.bz-badge').forEach((b) => b.remove());
      const e = estimateFor(c.rec);
      const host = c.priceEl || c.el;
      host.classList.add('bz-host');
      host.append(badge(c.rec, e));
    }
  }

  async function runSearch() {
    let cards = P.extractCards(document);
    if (!cards.length) return;
    cards.forEach((c) => (c.rec.url = absUrl(c.rec.url)));
    state.all = await ST.upsertMany(uniq(cards.map((c) => c.rec)));
    renderBadges(cards);

    const pages = state.settings.extraPages;
    learnFilterParams(document).catch(() => {});
    if (pages > 0) {
      status(`Bazarla: oxşar elanlar oxunur…`, true);
      const { recs: more } = await fetchListPages(location.href, pages + 1);
      if (more.length) {
        state.all = await ST.upsertMany(uniq(more));
        renderBadges(cards);
      }
    }
    const keys = new Set(cards.map((c) => c.rec.key));
    const n = records().filter((r) => keys.has(r.key)).length;
    status(`Bazarla: ${n.toLocaleString('ru-RU')} elan əsasında`, false);

    // Turbo.az yeni kartları sonradan əlavə edərsə (filtr, "daha çox"), onları da işarələ.
    let timer;
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const fresh = P.extractCards(document).filter((c) => !c.el.querySelector('.bz-badge'));
        if (!fresh.length) return;
        fresh.forEach((c) => (c.rec.url = absUrl(c.rec.url)));
        state.all = await ST.upsertMany(uniq(fresh.map((c) => c.rec)));
        renderBadges(fresh);
      }, 400);
    }).observe(document.body, { childList: true, subtree: true });
  }

  function uniq(recs) {
    const m = new Map();
    for (const r of recs) m.set(r.id, r);
    return [...m.values()];
  }

  // ---------- elan səhifəsi ----------

  function gauge(e) {
    const lo = Math.min(e.low, e.own) * 0.88;
    const hi = Math.max(e.high, e.own) * 1.12;
    const pos = (x) => (((x - lo) / (hi - lo)) * 100).toFixed(2) + '%';
    const v = VERDICT[e.verdict](e);
    return h(
      'div',
      { class: 'bz-gauge' },
      h('div', { class: 'bz-gauge__track' },
        h('div', { class: 'bz-gauge__band', style: `left:${pos(e.low)};right:calc(100% - ${pos(e.high)})` }),
        h('div', { class: 'bz-gauge__fair', style: `left:${pos(e.fair)}` }),
        h('div', { class: `bz-gauge__own bz-gauge__own--${v.cls}`, style: `left:${pos(e.own)}` })
      ),
      h('div', { class: 'bz-gauge__labels' },
        h('span', { style: `left:${pos(e.low)}` }, money(e.low)),
        h('span', { style: `left:${pos(e.high)}` }, money(e.high))
      )
    );
  }

  function historyBlock(rec) {
    const hist = (rec.history || []).filter((x) => x.cur === rec.cur);
    if (hist.length < 2) return null;
    const fmt = (t) => {
      const d = new Date(t);
      return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    };
    const cur = rec.cur === 'AZN' ? ' ₼' : ' ' + rec.cur;
    return h(
      'div',
      { class: 'bz-block' },
      h('div', { class: 'bz-label' }, 'Qiymət tarixçəsi'),
      h('ol', { class: 'bz-history' },
        hist.map((x, i) =>
          h('li', { class: i === hist.length - 1 ? 'is-now' : '' },
            h('span', { class: 'bz-history__date' }, fmt(x.t)),
            h('b', null, Math.round(x.price).toLocaleString('ru-RU') + cur)
          )
        )
      )
    );
  }

  function altsBlock(e) {
    if (!e.ok || !e.alternatives.length) return null;
    return h(
      'div',
      { class: 'bz-block' },
      h('div', { class: 'bz-label' }, 'Daha sərfəli oxşar elanlar'),
      h('ul', { class: 'bz-alts' },
        e.alternatives.map((a) =>
          h('li', null,
            h('a', { href: a.rec.url || `/autos/${a.rec.id}`, target: '_blank', rel: 'noopener' },
              h('span', { class: 'bz-alts__name' }, `${a.rec.title}, ${a.rec.year}`),
              h('span', { class: 'bz-alts__meta' }, a.rec.km != null ? `${a.rec.km.toLocaleString('ru-RU')} km` : '')
            ),
            h('span', { class: 'bz-alts__price' }, money(a.priceAZN)),
            h('span', { class: 'bz-alts__diff' }, a.diff < 0 ? `−${pct(a.diff)}` : 'bazar')
          )
        )
      )
    );
  }

  function panel(rec, e, loading) {
    const full = state.all[rec.id] || rec;
    const fl = S.flags(full, records(), e);
    const head = h('header', { class: 'bz-panel__head' },
      h('img', { class: 'bz-logo', src: chrome.runtime.getURL('icons/icon32.png'), alt: '' }),
      h('span', { class: 'bz-panel__brand' }, 'Bazarla'),
      h('span', { class: 'bz-panel__meta' }, loading ? h('span', { class: 'bz-spin' }) : null,
        typeof loading === 'string' ? loading : e.ok ? `${e.n} oxşar elan əsasında` : loading ? 'oxşar elanlar oxunur…' : '')
    );

    let body;
    if (e.ok) {
      const v = VERDICT[e.verdict](e);
      body = [
        h('div', { class: `bz-verdict bz-verdict--${v.cls}` }, v.long),
        h('div', { class: 'bz-range' },
          h('div', null, h('div', { class: 'bz-label' }, 'Bazar qiyməti'), h('div', { class: 'bz-range__val' }, `${money(e.low)} – ${money(e.high)}`)),
          h('div', { class: 'bz-range__side' }, h('div', { class: 'bz-label' }, 'Orta'), h('div', { class: 'bz-range__fair' }, money(e.fair)))
        ),
        gauge(e),
        h('p', { class: 'bz-muted bz-pct' }, percentileText(e)),
      ];
    } else {
      body = [
        h('div', { class: 'bz-verdict bz-verdict--few' }, loading ? 'Hesablanır…' : 'Hökm üçün məlumat azdır'),
        !loading ? h('p', { class: 'bz-muted' }, `Bu model üçün ${e.n || 0} oxşar elan tapıldı, ən azı ${S.DEFAULTS.minForVerdict} lazımdır. Bu modelin axtarış səhifəsinə baxsanız, Bazarla daha çox elan yığacaq.`) : null,
      ];
    }

    return h('section', { class: 'bz-panel', id: 'bazarla-panel' },
      head,
      body,
      fl.length
        ? h('ul', { class: 'bz-flags' }, fl.map((f) => h('li', { class: `bz-flag bz-flag--${f.level}` }, f.text)))
        : null,
      historyBlock(full),
      altsBlock(e),
      h('footer', { class: 'bz-panel__foot' },
        e.ok
          ? `Təxmini hesablamadır: il ±${e.yearSpan}, mühərrik ±${S.DEFAULTS.engineTol} L; il, yürüş, mühərrik və elanın xüsusiyyətlərinə görə düzəliş edilib, təkrar elanlar bir dəfə sayılıb.` +
              (e.stale ? ' Təzə elan az olduğu üçün 4 aydan köhnə elanlar da nəzərə alınıb.' : '')
          : 'Təxmini hesablamadır.')
    );
  }

  function mountPanel(node, anchor) {
    const old = document.getElementById('bazarla-panel');
    if (old) {
      old.replaceWith(node);
      return;
    }
    const host =
      (anchor && (anchor.closest('.product-price') || anchor.closest('.product-sidebar__box') || anchor.parentElement)) || null;
    if (host && host.parentElement) host.after(node);
    else {
      node.classList.add('bz-panel--floating');
      document.body.append(node);
    }
  }

  async function runDetail() {
    const d = P.extractDetail(document, location.href);
    if (!d) return;
    d.rec.url = location.href.split('#')[0];
    state.all = await ST.upsertMany([d.rec]);

    const pages = d.searchUrl ? state.settings.extraPages + 1 : 0;
    mountPanel(panel(d.rec, estimateFor(d.rec), pages > 0), d.priceEl);
    if (pages > 0) {
      await fetchComparables(d.rec, absUrl(d.searchUrl), pages);
      mountPanel(panel(d.rec, estimateFor(d.rec), false), d.priceEl);
    }
    if (state.settings.readDetails) {
      const n = await readComparableDetails(d.rec, (i, total) =>
        mountPanel(panel(d.rec, estimateFor(d.rec), `oxşar elanların səhifələri oxunur… ${i}/${total}`), d.priceEl)
      );
      if (n > 0) mountPanel(panel(d.rec, estimateFor(d.rec), false), d.priceEl);
    }
  }

  // Ən yaxın oxşar elanların səhifələrini ardıcıl oxuyur: vəziyyəti, bazarı, yanacağı və s. öyrənmək üçün.
  async function readComparableDetails(rec, progress) {
    const full = state.all[rec.id] || rec;
    const now = Date.now();
    const todo = S.nearest(full, records(), state.rates, { threshold: state.settings.threshold / 100 })
      .filter((r) => !r.detailAt || now - r.detailAt > DETAIL_CACHE_MS)
      .slice(0, MAX_DETAIL_FETCHES);
    let i = 0;
    for (const r of todo) {
      progress(++i, todo.length);
      const url = absUrl(r.url || `/autos/${r.id}`);
      let got = null;
      try {
        const res = await fetch(url, { credentials: 'include' });
        if (res.ok) {
          const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
          const d = P.extractDetail(doc, url);
          if (d && d.rec.id === r.id) got = d.rec;
        }
      } catch (e) {
        // şəbəkə xətası
      }
      // Oxunmasa da, bu elan 7 gün ərzində yenidən yoxlanılmır.
      if (got) state.all = await ST.upsertMany([Object.assign(got, { url, detailAt: Date.now() })]);
      else state.all = await ST.patchMany([{ id: r.id, detailAt: Date.now() }]);
      if (i < todo.length) await sleep(FETCH_GAP_MS);
    }
    return todo.length;
  }

  // Əvvəlcə hədəfli axtarış (il ±2, mühərrik ±0.2 L). Nəticə 5 elandan azdırsa və ya filtr
  // işləməyibsə, bütün modelin səhifələri oxunur (köhnə üsul).
  async function fetchComparables(rec, modelUrl, pages) {
    const { params, broken } = await getFilterParams();
    const targeted = U.targetedSearchUrl(modelUrl, rec, params, broken);
    let needFallback = !targeted;
    if (targeted) {
      const got = await fetchListPages(targeted, pages);
      if (got.recs.length) state.all = await ST.upsertMany(uniq(got.recs));
      const check = U.filterCheck(got.recs, rec);
      if (check.year === false || check.engine === false) await markBroken(params, check);
      // Filtr nəzərə alınmayıbsa, gələn səhifələr onsuz da bütün modelin siyahısıdır: təkrar oxumağa ehtiyac yoxdur.
      // Hamısı keşdədirsə, nəticələr artıq yaddaşdadır.
      needFallback = got.fetched > 0 ? check.year !== false && check.relevant < S.DEFAULTS.minForVerdict : !estimateFor(rec).ok;
    }
    if (needFallback) {
      const { recs } = await fetchListPages(modelUrl, pages);
      if (recs.length) state.all = await ST.upsertMany(uniq(recs));
    }
  }

  // ---------- başlanğıc ----------

  async function main() {
    state.settings = await getSettings();
    if (!state.settings.enabled) return;
    state.rates = await getRates();
    state.all = await ST.loadAll();
    if (P.isDetailPage(location)) await runDetail();
    else await runSearch();
  }

  main().catch((e) => console.warn('[Bazarla]', e));
})();
