// Testlər üçün kiçik DOM: HTML parçasını ağaca çevirir və lib/parse.js-in işlətdiyi
// seçiciləri dəstəkləyir (teq, .sinif, [atribut], [atr*="..."], [atr^="..."], vergül, nəsil).
// Kənar asılılıq yoxdur. Real brauzerin yerini tutmur: yalnız analizatorun testləri üçündür.

'use strict';

const VOID = new Set(['br', 'img', 'input', 'meta', 'link', 'hr', 'source', 'wbr']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' };

function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1));
    return ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : m;
  });
}

class Node {
  constructor(type) {
    this.nodeType = type;
    this.parentElement = null;
    this.childNodes = [];
  }
  get textContent() {
    if (this.nodeType === 3) return this.data;
    return this.childNodes.map((c) => c.textContent).join('');
  }
}

class Element extends Node {
  constructor(tag, attrs) {
    super(1);
    this.tagName = tag.toUpperCase();
    this.attrs = attrs || {};
    this.baseURI = 'https://turbo.az/';
  }
  get children() {
    return this.childNodes.filter((c) => c.nodeType === 1);
  }
  get className() {
    return this.attrs.class || '';
  }
  get classList() {
    const set = this.className.split(/\s+/).filter(Boolean);
    return { contains: (c) => set.includes(c) };
  }
  get innerText() {
    return this.textContent;
  }
  get href() {
    const h = this.attrs.href;
    if (h == null) return '';
    try {
      return new URL(h, this.baseURI).href;
    } catch (e) {
      return h;
    }
  }
  get nextElementSibling() {
    if (!this.parentElement) return null;
    const sibs = this.parentElement.children;
    return sibs[sibs.indexOf(this) + 1] || null;
  }
  get options() {
    return this.children.filter((c) => c.tagName === 'OPTION').map((o) => ({ value: o.attrs.value != null ? o.attrs.value : o.textContent }));
  }
  getAttribute(n) {
    return this.attrs[n] != null ? this.attrs[n] : null;
  }
  descendants() {
    const out = [];
    const walk = (el) => {
      for (const c of el.children) {
        out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  querySelectorAll(sel) {
    const groups = sel.split(',').map((g) => g.trim().split(/\s+/).map(parseCompound));
    return this.descendants().filter((el) => groups.some((chain) => matchChain(el, chain, this)));
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
  closest(sel) {
    const chain = [parseCompound(sel)];
    for (let el = this; el; el = el.parentElement) if (matchChain(el, chain, null)) return el;
    return null;
  }
}

function parseCompound(s) {
  const out = { tag: null, classes: [], attrs: [] };
  const re = /^([a-z][a-z0-9]*)|\.([\w-]+)|\[([\w-]+)(?:([*^$]?=)"?([^"\]]*)"?)?\]/gi;
  let m;
  while ((m = re.exec(s))) {
    if (m[1]) out.tag = m[1].toUpperCase();
    else if (m[2]) out.classes.push(m[2]);
    else out.attrs.push({ name: m[3], op: m[4], value: m[5] });
  }
  return out;
}

function matchOne(el, c) {
  if (c.tag && el.tagName !== c.tag) return false;
  for (const cls of c.classes) if (!el.classList.contains(cls)) return false;
  for (const a of c.attrs) {
    const v = el.getAttribute(a.name);
    if (v == null) return false;
    if (a.op === '=' && v !== a.value) return false;
    if (a.op === '*=' && !v.includes(a.value)) return false;
    if (a.op === '^=' && !v.startsWith(a.value)) return false;
    if (a.op === '$=' && !v.endsWith(a.value)) return false;
  }
  return true;
}

function matchChain(el, chain, root) {
  if (!matchOne(el, chain[chain.length - 1])) return false;
  let i = chain.length - 2;
  for (let p = el.parentElement; i >= 0 && p && p !== root; p = p.parentElement) if (matchOne(p, chain[i])) i--;
  return i < 0;
}

function parseHTML(html) {
  const doc = new Element('#document');
  let cur = doc;
  const re = /<!--[\s\S]*?-->|<(\/)?([a-zA-Z][\w-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/)?>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[5] != null) {
      const t = new Node(3);
      t.data = decode(m[5]);
      t.parentElement = cur;
      cur.childNodes.push(t);
      continue;
    }
    if (!m[2]) continue;
    const tag = m[2].toLowerCase();
    if (m[1]) {
      for (let p = cur; p && p !== doc; p = p.parentElement) {
        if (p.tagName === tag.toUpperCase()) {
          cur = p.parentElement;
          break;
        }
      }
      continue;
    }
    const attrs = {};
    const ar = /([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let a;
    while ((a = ar.exec(m[3] || ''))) attrs[a[1].toLowerCase()] = decode(a[2] != null ? a[2] : a[3] != null ? a[3] : a[4] != null ? a[4] : '');
    const el = new Element(tag, attrs);
    el.parentElement = cur;
    cur.childNodes.push(el);
    if (!VOID.has(tag) && !m[4]) cur = el;
  }
  return doc;
}

module.exports = { parseHTML };
