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
    return Object.assign(
      {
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
      },
      parts.extra || {}
    );
  }

  // ---- Əlavə xüsusiyyətlər (elan səhifəsindəki xüsusiyyətlər cədvəli) ----

  // Elanın qiymətə təsir edən xüsusiyyətləri. Hamısı istəyə bağlıdır: oxunmayıbsa, sahə olmur.
  const FEATURES = ['market', 'damaged', 'painted', 'fuel', 'gearbox', 'drive', 'body', 'isNew', 'owners', 'hp'];

  function lc(s) {
    return clean(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
  }

  function normMarket(s) {
    const t = lc(s);
    if (!t) return null;
    if (/amerika|abş|usa/.test(t)) return 'us';
    if (/avropa|europe/.test(t)) return 'eu';
    if (/koreya|korea/.test(t)) return 'kr';
    if (/dubay|bəə|emirat|dubai/.test(t)) return 'ae';
    if (/rusiya|russia/.test(t)) return 'ru';
    if (/yaponiya|japan/.test(t)) return 'jp';
    if (/çin|china/.test(t)) return 'cn';
    return 'other';
  }

  function normFuel(s) {
    const t = lc(s);
    if (/plug-?\s?in/.test(t)) return 'plugin';
    if (/hibrid|hybrid/.test(t)) return 'hybrid';
    if (/dizel|diesel/.test(t)) return 'diesel';
    if (/elektr|electric/.test(t)) return 'electric';
    if (/\bqaz\b|\bgas\b|lpg|propan|metan/.test(t)) return 'gas';
    if (/benzin|petrol/.test(t)) return 'petrol';
    return null;
  }

  function normGearbox(s) {
    const t = lc(s);
    if (/variator|cvt/.test(t)) return 'cvt';
    if (/robot/.test(t)) return 'robot';
    if (/mexaniki|manual/.test(t)) return 'manual';
    if (/avtomat|automatic/.test(t)) return 'auto';
    return null;
  }

  function normDrive(s) {
    const t = lc(s);
    if (/^ön|ön ötürücü|front|fwd/.test(t)) return 'fwd';
    if (/^arxa|rear|rwd/.test(t)) return 'rwd';
    if (/^tam|4wd|awd|4x4|full/.test(t)) return 'awd';
    return null;
  }

  function normYesNo(s) {
    const t = lc(s);
    if (/^(bəli|hə|var|yes)\b/.test(t)) return true;
    if (/^(xeyr|yox|no)\b/.test(t)) return false;
    return null;
  }

  // "Vuruğu yoxdur, rənglənməyib" → { damaged: false, painted: false }
  function parseCondition(s) {
    const t = lc(s);
    const out = {};
    if (/vuru[ğq]u var|vuruqlu|qəzalı|qəzaya düşüb/.test(t)) out.damaged = true;
    else if (/vuru[ğq]u yoxdur|vuruqsuz|qəzasız/.test(t)) out.damaged = false;
    if (/rənglənməyib|rənglənmək yoxdur|rəngsiz/.test(t)) out.painted = false;
    else if (/rənglənib|rəng var/.test(t)) out.painted = true;
    return out;
  }

  // "1.8 L / 99 a.g. / Hibrid" → { engine: 1.8, hp: 99, fuel: 'hybrid' }
  function parseEngineLine(s) {
    const t = clean(s);
    const out = {};
    const e = t.match(/(\d{1,2}[.,]\d)\s*L\b/i);
    if (e) out.engine = parseNumber(e[1]);
    const hp = t.match(/(\d{2,4})\s*a\.?\s?g\.?/i);
    if (hp) out.hp = +hp[1];
    const fuel = normFuel(t.split('/').slice(1).join('/') || (e ? '' : t));
    if (fuel) out.fuel = fuel;
    return out;
  }

  // Xüsusiyyətlər cədvəlinin mətn dəyərlərindən normallaşdırılmış sahələr.
  // props: { market, condition, fuel, gearbox, drive, body, isNew, owners, hp, engine, damagedL, paintedL }
  function parseFeatures(props) {
    const out = {};
    const p = props || {};
    if (p.engine) Object.assign(out, parseEngineLine(p.engine));
    delete out.engine;
    if (p.market) out.market = normMarket(p.market);
    if (p.condition) Object.assign(out, parseCondition(p.condition));
    if (p.damagedL) {
      const v = normYesNo(p.damagedL);
      if (v != null) out.damaged = v;
    }
    if (p.paintedL) {
      const v = normYesNo(p.paintedL);
      if (v != null) out.painted = v;
    }
    if (p.fuel) {
      const f = normFuel(p.fuel);
      if (f) out.fuel = f;
    }
    if (p.gearbox) {
      const g = normGearbox(p.gearbox);
      if (g) out.gearbox = g;
    }
    if (p.drive) {
      const d = normDrive(p.drive);
      if (d) out.drive = d;
    }
    if (p.body) out.body = lc(p.body) || undefined;
    if (p.isNew) {
      const v = normYesNo(p.isNew);
      if (v != null) out.isNew = v;
    }
    if (p.owners) {
      const n = parseInt(String(p.owners).replace(/\D+/g, ' ').trim(), 10);
      if (n > 0) out.owners = n;
    }
    if (p.hp) {
      const n = parseInt(String(p.hp).replace(SPACES, ''), 10);
      if (n > 0) out.hp = n;
    }
    for (const k of Object.keys(out)) if (out[k] == null) delete out[k];
    return out;
  }

  // ---- Axtarış / siyahı səhifəsi ----

  // Siyahı kartında "Yeni" nişanı (varsa).
  function cardIsNew(card) {
    const labels = card.querySelectorAll('[class*="label"], [class*="badge"], [class*="sticker"], [class*="tag"]');
    for (const el of labels) if (el.children.length === 0 && /^yeni$/i.test(text(el))) return true;
    return false;
  }

  function cardsByClass(doc) {
    const out = [];
    doc.querySelectorAll('.products-i').forEach((card) => {
      const link = card.querySelector('a.products-i__link, a[href*="/autos/"]');
      const id = idFromHref(link && link.getAttribute('href'));
      const rec = buildRecord({
        extra: cardIsNew(card) ? { isNew: true } : null,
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

  // Etiketlər real Turbo.az səhifəsində yoxlanılmayıb: bir neçə mümkün yazılış qəbul olunur.
  const LABELS = {
    make: /^marka$/i,
    model: /^model$/i,
    year: /^buraxılış ili$/i,
    engine: /^mühərrik(in həcmi)?(, ?l)?$/i,
    km: /^yürüş$/i,
    city: /^şəhər$/i,
    market: /^hansı bazar üçün yığılıb$/i,
    condition: /^vəziyyəti$/i,
    damagedL: /^vuru[ğq]u( var)?$/i,
    paintedL: /^rənglənib$/i,
    fuel: /^yanacaq( növü)?$/i,
    gearbox: /^sürətlər qutusu$/i,
    drive: /^ötürücü$/i,
    body: /^ban( növü)?$/i,
    isNew: /^yeni$/i,
    owners: /^sahiblər(in sayı)?$/i,
    hp: /^mühərrikin gücü(, ?a\.?g\.?)?$/i,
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
      extra: parseFeatures(props),
      attrText: [props.year, props.engine, props.km].filter(Boolean).join(', '),
      priceText: text(priceEl),
      city: props.city || '',
    });
    if (!rec) return null;
    return { rec, priceEl, searchUrl: links.model || links.make || null };
  }

  // ---- DOM-suz yüngül analizator (service worker-də DOMParser yoxdur) ----

  function stripTags(s) {
    return String(s || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;|&#160;/g, ' ')
      .replace(/&amp;/g, '&');
  }

  const GONE_RE = /elan (aktiv deyil|silinib|tapılmadı|bağlanıb)|elanın müddəti bitib|bu elan artıq (aktiv deyil|mövcud deyil)|satılıb/i;

  // Elan səhifəsinin HTML-indən qiyməti və elanın aktiv olub-olmadığını oxuyur.
  // Qaytarır: { price, cur } | { gone: true } | null (oxunmadı)
  function liteDetail(html, status) {
    if (status === 404 || status === 410) return { gone: true };
    const s = String(html || '');
    // 1) Əsas qiymət bloku
    const m =
      s.match(/class="[^"]*product-price__i--bold[^"]*"[^>]*>([\s\S]{0,200}?)<\/div>/i) ||
      s.match(/class="[^"]*product-price__i[^"]*"[^>]*>([\s\S]{0,200}?)<\/div>/i);
    if (m) {
      const p = parsePrice(stripTags(m[1]));
      if (p && p.amount > 0) return { price: p.amount, cur: p.cur };
    }
    // 2) Strukturlaşdırılmış məlumat (JSON-LD / microdata)
    const j = s.match(/"price"\s*:\s*"?([\d.]+)"?[\s\S]{0,120}?"priceCurrency"\s*:\s*"([A-Z]{3})"/) ||
      s.match(/"priceCurrency"\s*:\s*"([A-Z]{3})"[\s\S]{0,120}?"price"\s*:\s*"?([\d.]+)"?/);
    if (j) {
      const [amount, cur] = /^[A-Z]{3}$/.test(j[1]) ? [j[2], j[1]] : [j[1], j[2]];
      if (+amount > 0 && /^(AZN|USD|EUR)$/.test(cur)) return { price: +amount, cur };
    }
    const meta = s.match(/itemprop="price"[^>]*content="([\d.]+)"/i);
    const metaCur = s.match(/itemprop="priceCurrency"[^>]*content="([A-Z]{3})"/i);
    if (meta && +meta[1] > 0) return { price: +meta[1], cur: metaCur ? metaCur[1] : 'AZN' };
    // 3) Qiymət yoxdursa və səhifədə "elan aktiv deyil" kimi mətn varsa
    if (GONE_RE.test(stripTags(s))) return { gone: true };
    return null;
  }

  function isDetailPage(loc) {
    return /^\/autos\/\d{4,}/.test(loc.pathname);
  }

  function isSearchPage(loc) {
    return /^\/(autos\/?$|autos\?|$)/.test(loc.pathname + loc.search) || loc.pathname === '/autos' || loc.pathname === '/';
  }

  const api = {
    FEATURES,
    parseFeatures,
    parseEngineLine,
    parseCondition,
    normMarket,
    normFuel,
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
    liteDetail,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BazarlaParse = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
