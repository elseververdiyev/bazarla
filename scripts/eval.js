// Bazarla — modelin dəqiqliyini ölçür (leave-one-out).
//
//   node scripts/eval.js <export.json> [--variant=current] [--usd=1.7 --eur=1.9] [--json]
//   node scripts/eval.js --synthetic [--seeds=10] [--n=420] [--featureShare=0.35] [--variant=v1,current]
//   Variantın parametrlərini dəyişmək: --variant=current,current+unknownWeight=0.5
//
// Hər qeyd üçün qalan qeydlərlə bazar qiyməti hesablanır və elanın öz qiyməti ilə müqayisə olunur.
// Qeyd yalnız o vaxt məlum olan elanlarla qiymətləndirilir: "indi" = qeydin son görülmə vaxtı,
// müqayisəyə yalnız bu vaxtdan əvvəl görülmüş elanlar düşür.
//
// Metriklər:
//   MdAPE  — median mütləq faiz xətası, |bazar − qiymət| / qiymət
//   MAPE   — orta mütləq faiz xətası
//   əhatə  — hökm verilə bilən elanların payı (ok: true)
//   MdAPE* — yalnız sintetik məlumatda: həqiqi (səs-küysüz) dəyərə görə xəta

'use strict';

const fs = require('fs');
const path = require('path');
const S = require('../lib/stats.js');

// Müqayisə üçün variantlar: stats.js-ə ötürülən opts.
// "current" — kodun hazırkı standart ayarları; "v1" — ilk versiyanın üsulu.
// Mərhələ 5-in bütün dəyişiklikləri sönülü (əvvəlki variantlar dəyişməsin deyə).
const M5_OFF = { robust: 'none', shrinkK: 0, hierarchical: false, engineTerm: false, engineTol: 0.25, kmMode: 'linear', percentileBand: false, saleWeight: 1 };
const V1 = Object.assign({}, M5_OFF, { maxAgeDays: Infinity, ageTau: Infinity, staleFallback: false, dedupe: false, features: false });
const VARIANTS = {
  current: {},
  v1: V1,
  // Mərhələ 2: köhnə qeydlər və dublikatlar ayrı-ayrılıqda
  'm2-age': Object.assign({}, V1, { maxAgeDays: 120 }),
  'm2-age-fallback': Object.assign({}, V1, { maxAgeDays: 120, staleFallback: true }),
  'm2-age60': Object.assign({}, V1, { maxAgeDays: 120, ageTau: 60 }),
  'm2-dedupe': Object.assign({}, V1, { dedupe: true }),
  // Mərhələ 4: xüsusiyyətlər olmadan (Mərhələ 2-nin yekunu)
  m2: Object.assign({}, M5_OFF, { features: false }),
  // Mərhələ 5: Mərhələ 4-ün yekunu (reqressiya dəyişiklikləri olmadan)
  m4: M5_OFF,
  'm5-band': { percentileBand: [0.3, 0.7] },
};
VARIANTS.baseline = VARIANTS.v1;

const VERDICTS = ['cheap', 'normal', 'expensive', 'suspicious'];
const VERDICT_AZ = { cheap: 'ucuz', normal: 'normal', expensive: 'baha', suspicious: 'şübhəli' };

function median(xs) {
  if (!xs.length) return NaN;
  const s = xs.slice().sort((a, b) => a - b);
  const m = (s.length - 1) / 2;
  return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2;
}

function mean(xs) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
}

// Bir məlumat dəsti üçün leave-one-out. Hər qeyd üçün nəticə qaytarır.
function evaluate(records, rates, opts) {
  const out = [];
  for (const t of records) {
    const now = t.lastSeen || Date.now();
    const pool = records.filter((r) => r.id !== t.id && (!r.firstSeen || r.firstSeen <= now));
    const e = S.estimate(t, pool, rates, Object.assign({}, opts, { now }));
    const own = S.priceOf(t, rates);
    const row = { id: t.id, key: t.key, ok: !!e.ok };
    if (e.ok) {
      row.ape = Math.abs(e.fair - own) / own;
      row.verdict = e.verdict;
      if (t.trueFair > 0) {
        row.apeTrue = Math.abs(e.fair - t.trueFair) / t.trueFair;
        row.trueDiff = own / t.trueFair - 1;
      }
    }
    out.push(row);
  }
  return out;
}

function summarize(rows) {
  const ok = rows.filter((r) => r.ok);
  const apes = ok.map((r) => r.ape);
  const trues = ok.filter((r) => r.apeTrue != null).map((r) => r.apeTrue);
  const dist = {};
  for (const v of VERDICTS) dist[v] = ok.length ? ok.filter((r) => r.verdict === v).length / ok.length : 0;
  // Hökmün düzgünlüyü (yalnız sintetik): "ucuz" deyilən elan həqiqətən ucuzdurmu, "baha" deyilən bahadırmı.
  const called = ok.filter((r) => r.trueDiff != null && (r.verdict === 'cheap' || r.verdict === 'expensive' || r.verdict === 'suspicious'));
  const right = called.filter((r) => (r.verdict === 'expensive' ? r.trueDiff > 0 : r.trueDiff < 0));
  const wrongSide = called.filter((r) => (r.verdict === 'expensive' ? r.trueDiff < -0.05 : r.trueDiff > 0.05));
  return {
    n: rows.length,
    verdictPrecision: called.length ? right.length / called.length : null,
    verdictWrong: called.length ? wrongSide.length / called.length : null,
    coverage: rows.length ? ok.length / rows.length : 0,
    mdape: median(apes),
    mape: mean(apes),
    mdapeTrue: trues.length ? median(trues) : null,
    dist,
  };
}

function report(rows, topN) {
  const byKey = new Map();
  for (const r of rows) {
    if (!byKey.has(r.key)) byKey.set(r.key, []);
    byKey.get(r.key).push(r);
  }
  const models = [...byKey.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, topN || 10)
    .map(([key, rs]) => Object.assign({ key }, summarize(rs)));
  return { overall: summarize(rows), models };
}

// İxrac faylını oxuyur. Həm { listings: [...] }, həm də köhnə { id: qeyd } formatını qəbul edir.
function loadExport(file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  let listings = data.listings || data;
  if (!Array.isArray(listings)) listings = Object.values(listings);
  listings = listings.filter((r) => r && r.id && r.key);
  const rates = data.rates && data.rates.USD ? { USD: data.rates.USD, EUR: data.rates.EUR } : null;
  return { listings, rates, feedback: data.feedback || [] };
}

function parseArgs(argv) {
  const args = { files: [], variants: ['current'], seeds: 10, json: false };
  for (const a of argv) {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    if (!m) args.files.push(a);
    else if (m[1] === 'variant') args.variants = m[2].split(',').filter(Boolean);
    else if (m[1] === 'seeds') args.seeds = Math.max(1, +m[2] || 1);
    else if (m[1] === 'usd') args.usd = +m[2];
    else if (m[1] === 'eur') args.eur = +m[2];
    else if (m[1] === 'synthetic') args.synthetic = true;
    else if (m[1] === 'json') args.json = true;
    else if (m[1] === 'top') args.top = +m[2];
    else if (m[1] === 'featureShare') args.featureShare = +m[2];
    else if (m[1] === 'n') args.n = +m[2];
    else throw new Error(`Naməlum parametr: ${a}`);
  }
  return args;
}

const pc = (x, d = 1) => (x == null || !isFinite(x) ? '—' : (x * 100).toFixed(d) + '%');
const pad = (s, n, right) => (right ? String(s).padEnd(n) : String(s).padStart(n));

function printReport(name, rep) {
  const hasTrue = rep.overall.mdapeTrue != null;
  const head = [pad('', 22, true), pad('n', 6), pad('əhatə', 7), pad('MdAPE', 7), pad('MAPE', 7), hasTrue ? pad('MdAPE*', 7) : '', '  ' + VERDICTS.map((v) => pad(VERDICT_AZ[v], 8)).join('')];
  console.log(`\n=== Variant: ${name} ===`);
  console.log(head.join(' '));
  const line = (label, s) =>
    console.log(
      [pad(label.slice(0, 22), 22, true), pad(s.n, 6), pad(pc(s.coverage), 7), pad(pc(s.mdape), 7), pad(pc(s.mape), 7), hasTrue ? pad(pc(s.mdapeTrue), 7) : '',
        '  ' + VERDICTS.map((v) => pad(pc(s.dist[v], 0), 8)).join('')].join(' ')
    );
  line('Ümumi', rep.overall);
  for (const m of rep.models) line(m.key, m);
}

function datasets(args) {
  if (args.synthetic) {
    const syn = require('../test/fixtures/synthetic.js');
    const out = [];
    const gen = {};
    if (args.featureShare != null) gen.featureShare = args.featureShare;
    if (args.n) gen.n = args.n;
    for (let s = 1; s <= args.seeds; s++) out.push({ name: `sintetik #${s}`, listings: syn.generate(Object.assign({ seed: s }, gen)), rates: syn.RATES });
    return out;
  }
  if (!args.files.length) throw new Error('İxrac faylını göstərin və ya --synthetic yazın.');
  return args.files.map((f) => {
    const d = loadExport(f);
    const rates = Object.assign({ USD: 1.7, EUR: 1.9 }, d.rates || {}, args.usd ? { USD: args.usd } : {}, args.eur ? { EUR: args.eur } : {});
    return { name: path.basename(f), listings: d.listings, rates, feedback: d.feedback };
  });
}

// Variant adı və istəyə görə əlavə parametrlər: "current+ageTau=120+maxAgeDays=180".
function resolveVariant(spec) {
  const [name, ...extra] = spec.split('+');
  if (!VARIANTS[name]) throw new Error(`Naməlum variant: ${name}. Mövcud: ${Object.keys(VARIANTS).join(', ')}`);
  const opts = Object.assign({}, VARIANTS[name]);
  for (const kv of extra) {
    const [k, v] = kv.split('=');
    opts[k] = v === 'true' ? true : v === 'false' ? false : v === 'Infinity' ? Infinity : isFinite(+v) && v !== '' ? +v : v;
  }
  return opts;
}

function run(args) {
  const sets = datasets(args);
  const results = {};
  const rowsBy = {};
  for (const v of args.variants) {
    const opts = resolveVariant(v);
    let rows = [];
    // Hər dəst ayrıca qiymətləndirilir: fərqli dəstlərin qeydləri bir-birinə qarışmır.
    sets.forEach((d, i) => {
      rows = rows.concat(evaluate(d.listings, d.rates, opts).map((r) => Object.assign(r, { uid: i + ':' + r.id })));
    });
    rowsBy[v] = rows;
    results[v] = report(rows, args.top);
  }
  // Ortaq hissə: bütün variantların hökm verə bildiyi elanlar. Əhatə fərqli olanda
  // MdAPE yalnız bu hissədə ədalətli müqayisə olunur.
  let common = null;
  if (args.variants.length > 1) {
    const okSets = args.variants.map((v) => new Set(rowsBy[v].filter((r) => r.ok).map((r) => r.uid)));
    const shared = new Set([...okSets[0]].filter((u) => okSets.every((s) => s.has(u))));
    common = { n: shared.size, byVariant: {} };
    for (const v of args.variants) common.byVariant[v] = summarize(rowsBy[v].filter((r) => shared.has(r.uid)));
  }
  return { sets: sets.map((d) => ({ name: d.name, n: d.listings.length })), results, common };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const out = run(args);
  if (args.json) {
    console.log(JSON.stringify(out, null, 2));
    return;
  }
  console.log(`Məlumat: ${out.sets.map((s) => `${s.name} (${s.n})`).join(', ')}`);
  for (const [v, rep] of Object.entries(out.results)) printReport(v, rep);
  if (args.variants.length > 1) {
    console.log('\n=== Müqayisə (ümumi) ===');
    for (const [v, rep] of Object.entries(out.results)) {
      const o = rep.overall;
      const c = out.common.byVariant[v];
      console.log(
        `${pad(v, 24, true)} MdAPE ${pc(o.mdape, 2)}  MAPE ${pc(o.mape, 2)}  əhatə ${pc(o.coverage)}${o.mdapeTrue != null ? `  MdAPE* ${pc(o.mdapeTrue, 2)}` : ''}` +
          `  │ ortaq: MdAPE ${pc(c.mdape, 2)}${c.mdapeTrue != null ? `  MdAPE* ${pc(c.mdapeTrue, 2)}` : ''}` +
          (o.verdictPrecision != null ? `  │ hökm düz: ${pc(o.verdictPrecision)}, tərs: ${pc(o.verdictWrong)}` : '')
      );
    }
    console.log(`(ortaq: bütün variantların hökm verdiyi ${out.common.n} elan)`);
  }
  if (out.sets.some((s) => s.name.startsWith('sintetik'))) {
    console.log('\n* MdAPE*: həqiqi (səs-küysüz) bazar dəyərinə görə xəta, yalnız sintetik məlumatda.');
    console.log('  hökm düz: "ucuz/baha" deyilən elanların neçə faizi həqiqətən ucuz/bahadır; tərs: əksinə, 5%-dən çox.');
  }
}

if (require.main === module) {
  try {
    main();
  } catch (e) {
    console.error(e.message || e);
    process.exit(1);
  }
}

module.exports = { VARIANTS, resolveVariant, evaluate, summarize, report, loadExport, parseArgs, run, median };
