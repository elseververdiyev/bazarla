// Bazarla — Turbo.az səhifələrindən elan məlumatını oxuyur.
// Əvvəlcə Turbo.az-ın sinif adlarına baxır, tapmasa linklərə və mətnə əsaslanan
// ehtiyat üsula keçir. Bu, sayt dizaynı dəyişəndə tam sınmamaq üçündür.

(function (root) {
  'use strict';

  const SPACES = /[\s   ]+/g;

  function clean(s) {
    return String(s || '').replace(SPACES, ' ').trim();
  }

  function parseNumber(s) {
    const t = String(s || '').replace(SPACES, '').replace(/,(?=\d{3}\b)/g, '');
    const n = parseFloat(t.replace(',', '.'));
    return isFinite(n) ? n : NaN;
  }

  const CUR = { azn: 'AZN', '₼': 'AZN', man: 'AZN', usd: 'USD', $: 'USD', eur: 'EUR', '€': 'EUR' };

  // "21 500 AZN", "12 500 $", "$ 12 500", "≈ 36 550 ₼" → { amount, cur }
  function parsePrice(text) {
    const s = clean(text);
    let m = s.match(/(\d[\d\s.,]*)\s*(AZN|₼|USD|\$|EUR|€)/i);
    if (m) return { amount: parseNumber(m[1]), cur: CUR[m[2].toLowerCase()] || CUR[m[2]] };
    m = s.match(/(\$|€|₼)\s*(\d[\d\s.,]*)/);
    if (m) return { amount: parseNumber(m[2]), cur: CUR[m[1]] };
    return null;
  }

  // "2016, 1.8 L, 145 000 km" → { year, engine, km }
  function parseAttributes(text) {
    const s = clean(text);
    const out = { year: null, engine: null, km: null };
    const y = s.match(/\b(19[5-9]\d|20[0-4]\d)\b/);
    if (y) out.year = +y[1];
    const e = s.match(/(\d{1,2}[.,]\d)\s*L\b/i);
    if (e) out.engine = parseNumber(e[1]) || null;
    const k = s.match(/(\d[\d\s]*)\s*km\b/i);
    if (k) out.km = parseNumber(k[1]);
    return out;
  }

  function modelKey(title) {
    return clean(title).toLowerCase();
  }

  function idFromHref(href) {
    const m = String(href || '').match(/\/autos\/(\d{4,})/);
    return m ? m[1] : null;
  }

  function text(el) {
    return el ? clean(el.textContent) : '';
  }

  function buildRecord(parts) {
    const price = parsePrice(parts.priceText);
    const attrs = parseAttributes(parts.attrText);
    const title = clean(parts.title);
    if (!parts.id || !price || !(price.amount > 0) || !attrs.year || !title) return null;
    return {
      id: parts.id,
      key: modelKey(title),
      title,
      year: attrs.year,
      engine: attrs.engine,
      km: attrs.km,
      price: price.amount,
      cur: price.cur,
      city: parts.city || '',
      url: parts.url || '',
    };
  }

  // ---- Axtarış / siyahı səhifəsi ----

  function cardsByClass(doc) {
    const out = [];
    doc.querySelectorAll('.products-i').forEach((card) => {
      const link = card.querySelector('a.products-i__link, a[href*="/autos/"]');
      const id = idFromHref(link && link.getAttribute('href'));
      const rec = buildRecord({
        id,
        url: link ? link.href || link.getAttribute('href') : '',
        title: text(card.querySelector('.products-i__name')),
        attrText: text(card.querySelector('.products-i__attributes')),
        priceText: text(card.querySelector('.products-i__price, .product-price')),
        city: text(card.querySelector('.products-i__datetime')).split(',')[0],
      });
      if (rec) out.push({ el: card, priceEl: card.querySelector('.products-i__price, .product-price'), rec });
    });
    return out;
  }

  // Ehtiyat: /autos/<id> linki olan və içində qiymət + il olan ən kiçik konteyneri tapır.
  function cardsByHeuristic(doc) {
    const out = [];
    const seen = new Set();
    doc.querySelectorAll('a[href*="/autos/"]').forEach((a) => {
      const id = idFromHref(a.getAttribute('href'));
      if (!id || seen.has(id)) return;
      let box = a;
      for (let i = 0; i < 5 && box; i++) {
        const t = text(box);
        if (parsePrice(t) && /\b(19|20)\d\d\b/.test(t) && /km\b/i.test(t)) break;
        box = box.parentElement;
      }
      if (!box) return;
      const lines = (box.innerText || box.textContent || '').split('\n').map(clean).filter(Boolean);
      const priceLine = lines.find((l) => parsePrice(l));
      const attrLine = lines.find((l) => /\b(19|20)\d\d\b/.test(l) && /km\b/i.test(l));
      const titleLine = lines.find((l) => l !== priceLine && l !== attrLine && /[A-Za-z]/.test(l) && l.length < 60);
      const rec = buildRecord({ id, url: a.href, title: titleLine, attrText: attrLine, priceText: priceLine });
      if (rec) {
        seen.add(id);
        out.push({ el: box, priceEl: null, rec });
      }
    });
    return out;
  }

  // Səhifədəki bütün elan kartlarını qaytarır. VIP bölmədə eyni elan iki dəfə görünə bilər:
  // hər kart saxlanılır (nişan hər ikisinə qoyulur), amma qeyd bir dəfə yazılır.
  function extractCards(doc) {
    const cards = cardsByClass(doc);
    return cards.length ? cards : cardsByHeuristic(doc);
  }

  // ---- Elan səhifəsi ----

  const LABELS = {
    make: /^marka$/i,
    model: /^model$/i,
    year: /^buraxılış ili$/i,
    engine: /^mühərrik$/i,
    km: /^yürüş$/i,
    city: /^şəhər$/i,
  };

  function readProperties(doc) {
    const props = {};
    const links = {};
    const put = (name, valueEl) => {
      for (const [k, re] of Object.entries(LABELS)) {
        if (re.test(clean(name)) && !(k in props)) {
          props[k] = text(valueEl);
          const a = valueEl && valueEl.querySelector && valueEl.querySelector('a[href]');
          if (a) links[k] = a.href || a.getAttribute('href');
        }
      }
    };
    doc.querySelectorAll('.product-properties__i').forEach((row) => {
      put(text(row.querySelector('.product-properties__i-name')), row.querySelector('.product-properties__i-value'));
    });
    if (!props.year) {
      // Ehtiyat: "Etiket" mətni olan elementin qonşusu.
      doc.querySelectorAll('label, dt, th, span, div').forEach((el) => {
        if (el.children.length > 0) return;
        const t = text(el);
        if (t.length > 20) return;
        const sib = el.nextElementSibling;
        if (sib) put(t, sib);
      });
    }
    return { props, links };
  }

  function extractDetail(doc, url) {
    const id = idFromHref(url);
    if (!id) return null;
    const { props, links } = readProperties(doc);
    const priceEl =
      doc.querySelector('.product-price__i--bold') ||
      doc.querySelector('.product-price__i') ||
      doc.querySelector('.product-price');
    const title = clean([props.make, props.model].filter(Boolean).join(' '));
    const rec = buildRecord({
      id,
      url,
      title,
      attrText: [props.year, props.engine, props.km].filter(Boolean).join(', '),
      priceText: text(priceEl),
      city: props.city || '',
    });
    if (!rec) return null;
    return { rec, priceEl, searchUrl: links.model || links.make || null };
  }

  function isDetailPage(loc) {
    return /^\/autos\/\d{4,}/.test(loc.pathname);
  }

  function isSearchPage(loc) {
    return /^\/(autos\/?$|autos\?|$)/.test(loc.pathname + loc.search) || loc.pathname === '/autos' || loc.pathname === '/';
  }

  const api = {
    clean,
    parseNumber,
    parsePrice,
    parseAttributes,
    modelKey,
    idFromHref,
    extractCards,
    extractDetail,
    isDetailPage,
    isSearchPage,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BazarlaParse = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
