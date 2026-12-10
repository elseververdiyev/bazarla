// README üçün qrafik şəkillər (hero, hesablama addımları, hökm şkalası, dəqiqlik):
//   node scripts/readme-art.js
// HTML-dən Chromium ilə çəkilir. Rəqəmlər demo səhifə və docs/EVAL.md ilə uyğundur.

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'images');
const ICON = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons', 'icon128.png')).toString('base64');

const M = '₼';

// Kiçik xətti ikonlar (emoji şriftindən asılı olmamaq üçün).
const ic = {
  chart: '<path d="M4 19h16M7 16v-5M12 16V7M17 16v-8"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const svgIcon = (name, size = 20, color = 'currentColor') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic[name]}</svg>`;

const BASE = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { font-family: 'Inter', 'DejaVu Sans', sans-serif; -webkit-font-smoothing: antialiased; }
  .badge { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; border-radius: 999px; padding: 4px 11px; font-size: 14px; white-space: nowrap; }
  .badge::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
  .cheap { color: #12703c; background: #e7f6ed; border: 1px solid #b8e4c8; }
  .normal { color: #3e4a5c; background: #eef1f5; border: 1px solid #dde1e7; }
  .exp { color: #b42318; background: #fdeceb; border: 1px solid #f6c6c2; }
  .sus { color: #a15c07; background: #fff3e2; border: 1px solid #f2d49b; }
  .eyebrow { font-size: 14px; letter-spacing: .2em; font-weight: 700; color: #1f4fd6; text-transform: uppercase; }
  .h2 { font-size: 44px; font-weight: 800; letter-spacing: -.02em; color: #111827; margin-top: 12px; }
  .h2 em { font-style: normal; color: #1f4fd6; }
  .sub { font-size: 19px; color: #5b6576; margin-top: 10px; }
  .light { background: radial-gradient(900px 500px at 50% 0%, #eef3ff, transparent 70%), #f6f8fb; }
  .center { text-align: center; }
`;

const car = (fill, w = 200) => `
  <svg width="${w}" viewBox="0 0 200 90"><path d="M20 70 V55 Q20 42 40 40 L62 22 Q68 17 78 17 H118 Q128 17 136 23 L158 40 Q180 43 182 58 V70 Z" fill="${fill}"/>
  <path d="M70 38 L84 25 H104 V38 Z M110 25 H124 Q130 25 134 30 L142 38 H110 Z" fill="#fff" opacity=".65"/>
  <circle cx="58" cy="72" r="13" fill="#5b6576"/><circle cx="144" cy="72" r="13" fill="#5b6576"/></svg>`;

// ---------- 1. Hero ----------
const hero = `
<style>
  body { width: 1280px; height: 640px; overflow: hidden; color: #fff;
    background: radial-gradient(700px 500px at 95% 0%, rgba(74,222,128,.16), transparent 60%),
                radial-gradient(900px 700px at 0% 100%, rgba(45,95,240,.55), transparent 60%),
                linear-gradient(135deg, #0a1a4f 0%, #11297a 55%, #1a43bd 100%); position: relative; }
  .left { position: absolute; left: 72px; top: 64px; width: 560px; }
  .logo { display: flex; align-items: center; gap: 16px; }
  .logo img { width: 56px; height: 56px; border-radius: 14px; box-shadow: 0 8px 24px rgba(0,0,0,.25); }
  .logo b { font-size: 30px; font-weight: 800; letter-spacing: -.01em; }
  h1 { font-size: 60px; line-height: 1.04; font-weight: 800; letter-spacing: -.03em; margin-top: 40px; }
  h1 span { color: #6ee7a0; }
  .lead { font-size: 20px; line-height: 1.55; color: rgba(255,255,255,.82); margin-top: 22px; }
  .chips { display: grid; grid-template-columns: auto auto; gap: 12px; margin-top: 30px; justify-content: start; }
  .chip { display: flex; align-items: center; gap: 10px; padding: 11px 18px; border-radius: 999px;
    background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.18); font-size: 16px; font-weight: 600; }
  .chip svg { color: #6ee7a0; }
  .win { position: absolute; left: 676px; top: 76px; width: 540px; height: 470px; background: #f3f5f8; border-radius: 18px;
    box-shadow: 0 30px 80px rgba(0,0,0,.4); overflow: hidden; color: #1d2433; }
  .bar { height: 50px; background: #e6e9ef; display: flex; align-items: center; gap: 8px; padding: 0 16px; }
  .dot { width: 12px; height: 12px; border-radius: 50%; }
  .url { flex: 1; margin-left: 12px; background: #fff; border-radius: 999px; height: 30px; display: flex; align-items: center; gap: 8px; padding: 0 14px; font-size: 13.5px; color: #5b6576; }
  .ext { width: 30px; height: 30px; border-radius: 8px; background: #fff; display: grid; place-items: center; }
  .ext img { width: 20px; height: 20px; border-radius: 5px; }
  .page { padding: 22px; position: relative; }
  .photo { width: 190px; height: 150px; border-radius: 12px; background: linear-gradient(160deg, #dbe3ee, #c3cfdf); display: grid; place-items: center; }
  .info { position: absolute; left: 232px; top: 22px; right: 22px; }
  .crumb { font-size: 12px; color: #8a94a3; font-weight: 600; letter-spacing: .06em; }
  .title { font-size: 19px; font-weight: 700; margin-top: 6px; line-height: 1.3; }
  .price { display: flex; align-items: center; gap: 8px; margin-top: 12px; white-space: nowrap; position: relative; }
  .price .cursor { position: absolute; left: 232px; top: 18px; }
  .price b { font-size: 26px; font-weight: 800; letter-spacing: -.01em; }
  .panel { position: absolute; left: 22px; right: 22px; top: 190px; background: #fff; border-radius: 14px; border: 1px solid #e3e7ee;
    box-shadow: 0 14px 40px rgba(17,41,122,.16); padding: 16px 18px; }
  .ph { display: flex; align-items: center; gap: 9px; font-size: 14px; }
  .ph img { width: 22px; height: 22px; border-radius: 6px; }
  .ph b { font-size: 15px; }
  .ph span { margin-left: auto; color: #6b7484; font-size: 12.5px; }
  .verdict { display: inline-block; margin-top: 12px; padding: 6px 12px; border-radius: 8px; background: #e7f6ed; color: #12703c; font-weight: 700; font-size: 16px; }
  .grid { display: grid; grid-template-columns: 1fr 160px; gap: 18px; margin-top: 12px; }
  .lab { font-size: 10.5px; letter-spacing: .12em; font-weight: 700; color: #6b7484; }
  .rng { font-size: 20px; font-weight: 800; margin-top: 4px; }
  .scale { position: relative; height: 8px; background: #eef1f5; border-radius: 99px; margin-top: 14px; }
  .scale .band { position: absolute; left: 52%; width: 22%; top: 0; bottom: 0; background: #c9d6fb; border-radius: 99px; }
  .scale .mid { position: absolute; left: 68%; top: -4px; width: 2px; height: 16px; background: #1f4fd6; }
  .scale .me { position: absolute; left: 24%; top: -5px; width: 18px; height: 18px; margin-left: -9px; border-radius: 50%; background: #16a34a; border: 3px solid #fff; box-shadow: 0 0 0 1px #b8e4c8; }
  .note { font-size: 13px; color: #3e4a5c; margin-top: 14px; }
  .trend .lab { margin-bottom: 4px; }
  .trend small { display: block; font-size: 12px; color: #6b7484; margin-top: 2px; }
</style>
<div class="left">
  <div class="logo"><img src="${ICON}"><b>Bazarla</b></div>
  <h1>Maşın baxırsan?<br><span>Bazar qiymətini</span><br>dərhal gör.</h1>
  <p class="lead">Turbo.az-da hər elanın yanında hökm çıxır: ucuzdur, normaldır, yoxsa bahadır. Oxşar maşınlarla müqayisə artıq hesablanıb.</p>
  <div class="chips">
    <div class="chip">${svgIcon('chart')}Hər elanda hökm</div>
    <div class="chip">${svgIcon('history')}Qiymət tarixçəsi</div>
    <div class="chip">${svgIcon('star')}Endirim bildirişi</div>
    <div class="chip">${svgIcon('shield')}Data toplamır</div>
  </div>
</div>
<div class="win">
  <div class="bar"><span class="dot" style="background:#ff5f57"></span><span class="dot" style="background:#febc2e"></span><span class="dot" style="background:#28c840"></span>
    <div class="url">${svgIcon('lock', 14, '#8a94a3')}turbo.az/autos/toyota-prius-2016</div><div class="ext"><img src="${ICON}"></div></div>
  <div class="page">
    <div class="photo">${car('#8a9db4', 170)}</div>
    <div class="info">
      <div class="crumb">TOYOTA · PRIUS</div>
      <div class="title">Toyota Prius, 1.8 L, 2016 il,<br>145 000 km</div>
      <div class="price"><b>21 500 AZN</b><span class="badge cheap">15% ucuz</span><svg class="cursor" width="26" height="30" viewBox="0 0 26 30"><path d="M2 2 L2 24 L8 18 L12 28 L16 26 L12 16 L21 16 Z" fill="#111" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg></div>
    </div>
    <div class="panel">
      <div class="ph"><img src="${ICON}"><b>Bazarla</b><span>21 oxşar elan əsasında</span></div>
      <div class="verdict">Bazardan 15% ucuz</div>
      <div class="grid">
        <div>
          <div class="lab">BAZAR QİYMƏTİ · ORTA 25 200 ${M}</div>
          <div class="rng">23 600 ${M} – 25 800 ${M}</div>
          <div class="scale"><div class="band"></div><div class="mid"></div><div class="me"></div></div>
          <div class="note">Bu qiymət oxşar elanların <b>90%-dən</b> ucuzdur.</div>
        </div>
        <div class="trend">
          <div class="lab">QİYMƏT TRENDİ</div>
          <svg width="160" height="58" viewBox="0 0 160 58"><polyline fill="none" stroke="#1f4fd6" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"
            points="4,8 22,20 40,20 58,19 76,21 94,34 112,25 130,31 148,36 156,30"/><circle cx="156" cy="30" r="4" fill="#1f4fd6"/></svg>
          <small>Son 8 həftədə −5%</small>
        </div>
      </div>
    </div>
  </div>
</div>
`;

// ---------- 2. Necə hesablayır ----------
const steps = [
  ['Elanları oxuyur', 'Açdığın axtarış və növbəti 2 səhifə: qiymət, il, mühərrik, yürüş.', '103 elan', 'Toyota · 3 səhifə'],
  ['Təmizləyir', 'Təkrar yerləşdirilən maşın bir dəfə sayılır, 120 gündən köhnə elan çıxır.', '94 unikal', '9 təkrar elan çıxarıldı'],
  ['Oxşarları seçir', 'Eyni model, il ±1, mühərrik ±0.5 L. Amerika və vuruqlu ayrıca.', '21 oxşar', 'Prius · 2015–2017 · 1.3–2.3 L'],
  ['Ədalətli müqayisə', 'İlin, yürüşün, mühərrikin təsiri öyrənilir (Huber reqressiya).', `29 400 → 27 600 ${M}`, '2017, 98 000 km → 2016, 145 000 km'],
  ['Bazar qiymətini tapır', 'Kənar dəyərlər atılır, çəkili median və 25–75% aralığı.', `25 200 ${M}`, `aralıq 23 600 – 25 800 ${M}`],
  ['Hökm verir', '±7% daxilində Normal; 30%-dən çox ucuz isə ⚠ şübhəli.', '<span class="badge cheap" style="font-size:20px;padding:6px 14px">15% ucuz</span>', 'oxşar elanların 90%-dən ucuz'],
];
const card = (s, i) => `
  <div class="card"><div class="num">${i + 1}</div><div class="ct">${s[0]}</div><div class="cd">${s[1]}</div>
  <div class="val"><b>${s[2]}</b><span>${s[3]}</span></div></div>`;
const row = (arr, off) => arr.map((s, i) => card(s, i + off)).join('<div class="arrow">→</div>');
const how = `
<style>
  body { width: 1280px; height: 860px; overflow: hidden; }
  .wrap { padding-top: 56px; }
  .rows { display: grid; gap: 22px; margin: 44px 64px 0; }
  .row { display: grid; grid-template-columns: 1fr 34px 1fr 34px 1fr; align-items: center; }
  .arrow { text-align: center; color: #1f4fd6; font-size: 24px; }
  .card { background: #fff; border-radius: 18px; padding: 20px 22px; box-shadow: 0 10px 30px rgba(17,41,122,.08); border: 1px solid #e6ebf3; height: 232px; position: relative; }
  .num { width: 32px; height: 32px; border-radius: 50%; background: #1f4fd6; color: #fff; display: grid; place-items: center; font-weight: 800; font-size: 15px; }
  .ct { font-size: 20px; font-weight: 800; color: #111827; margin-top: 12px; }
  .cd { font-size: 14px; color: #5b6576; line-height: 1.45; margin-top: 6px; height: 42px; }
  .val { position: absolute; left: 22px; right: 22px; bottom: 18px; background: #f3f6fc; border-radius: 12px; padding: 10px 14px; }
  .val b { display: block; font-size: 21px; font-weight: 800; color: #111827; letter-spacing: -.01em; }
  .val > span { display: block; font-size: 12.5px; color: #6b7484; margin-top: 3px; font-weight: 500; }
  .result { margin: 30px auto 0; width: 900px; background: linear-gradient(135deg, #11297a, #1f4fd6); border-radius: 20px; padding: 22px 36px; display: flex; align-items: center; justify-content: space-between; color: #fff;
    box-shadow: 0 18px 40px rgba(17,41,122,.28); }
  .result .eq { font-size: 21px; color: rgba(255,255,255,.8); }
  .result .big { font-size: 34px; font-weight: 800; color: #6ee7a0; letter-spacing: -.01em; }
  .foot { text-align: center; font-size: 14px; color: #6b7484; margin-top: 18px; }
</style>
<div class="light" style="height:100%"><div class="wrap center">
  <div class="eyebrow">Necə hesablayır</div>
  <div class="h2">Elandan hökmə qədər — <em>6 addımda</em></div>
  <div class="sub">Hamısı sənin brauzerində, heç bir server olmadan baş verir.</div>
</div>
<div class="rows"><div class="row">${row(steps.slice(0, 3), 0)}</div><div class="row">${row(steps.slice(3), 3)}</div></div>
<div class="result"><span class="eq">21 500 ${M} &nbsp;vs&nbsp; bazar ortası 25 200 ${M}</span><span class="big">Bazardan 15% ucuz</span><span class="badge cheap" style="font-size:17px;padding:6px 14px">15% ucuz</span></div>
<div class="foot">Nümunə rəqəmlərdir (demo elanlar). Nəticə təxminidir: real vəziyyəti ekspert baxışı əvəz etmir.</div>
</div>`;

// ---------- 3. Hökm şkalası ----------
const MIN = -48, MAX = 30, W = 1100;
const x = (p) => ((p - MIN) / (MAX - MIN)) * W;
const zones = [
  [MIN, -30, '#f7c873', 'Şübhəli ucuz ⚠'],
  [-30, -7, '#6fcf97', 'Ucuz'],
  [-7, 7, '#c6ccd6', 'Normal'],
  [7, MAX, '#f19a92', 'Baha'],
];
const pins = [
  [-41, 'up', '15 300 AZN', 'sus', '41% ucuz', 'Prius 2016 · 120 000 km'],
  [-15, 'down', '21 500 AZN', 'cheap', '15% ucuz', 'Prius 2016 · 145 000 km'],
  [2, 'down', '30 400 AZN', 'normal', 'Normal', 'Prius 2018 · 76 000 km'],
  [8, 'up', '29 400 AZN', 'exp', '8% baha', 'Prius 2017 · 98 000 km'],
  [20, 'up', '26 400 AZN', 'exp', '20% baha', 'Prius 2015 · 182 000 km'],
];
const ticks = [-40, -30, -20, -7, 0, 7, 20, 30];
const verdict = `
<style>
  body { width: 1280px; height: 750px; overflow: hidden; }
  .wrap { padding-top: 56px; }
  .chart { position: relative; width: ${W}px; height: 360px; margin: 30px auto 0; }
  .track { position: absolute; top: 150px; left: 0; width: ${W}px; height: 34px; display: flex; }
  .zone { height: 100%; display: grid; place-items: center; font-size: 14px; font-weight: 700; color: #1d2433; border-right: 2px solid #f6f8fb; }
  .zone:first-child { border-radius: 10px 0 0 10px; } .zone:last-child { border-radius: 0 10px 10px 0; border-right: 0; }
  .tick { position: absolute; top: 192px; font-size: 13px; color: #6b7484; transform: translateX(-50%); font-variant-numeric: tabular-nums; }
  .pin { position: absolute; transform: translateX(-50%); text-align: center; width: 164px; }
  .pin .box { background: #fff; border: 1px solid #e3e7ee; border-radius: 12px; padding: 9px 8px; box-shadow: 0 8px 22px rgba(17,41,122,.08); }
  .pin b { font-size: 17px; font-weight: 800; color: #111827; display: block; margin-bottom: 5px; }
  .pin small { display: block; font-size: 11.5px; color: #6b7484; margin-top: 6px; }
  .pin .stem { width: 2px; background: #1d2433; margin: 0 auto; opacity: .55; }
  .pin .dot { width: 12px; height: 12px; border-radius: 50%; background: #1d2433; border: 2px solid #fff; margin: 0 auto; }
  .rules { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; width: ${W}px; margin: 26px auto 0; }
  .rule { background: #fff; border: 1px solid #e6ebf3; border-radius: 16px; padding: 16px 18px; font-size: 14px; color: #3e4a5c; line-height: 1.5; }
  .rule b { display: block; font-size: 16px; color: #111827; margin-bottom: 4px; }
</style>
<div class="light" style="height:100%"><div class="wrap center">
  <div class="eyebrow">Hökm necə verilir</div>
  <div class="h2">Ucuz, normal, yoxsa <em>baha</em>?</div>
  <div class="sub">Elanın qiyməti, öz ilinə və yürüşünə gətirilmiş bazar ortasından neçə faiz fərqlənir</div>
</div>
<div class="chart">
  <div class="track">${zones.map(([a, b, c, t]) => `<div class="zone" style="width:${x(b) - x(a)}px;background:${c}">${t}</div>`).join('')}</div>
  ${ticks.map((t) => `<div class="tick" style="left:${x(t)}px">${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(t)}%</div>`).join('')}
  ${pins.map(([p, dir, price, cls, lab, sub]) => dir === 'up'
    ? `<div class="pin" style="left:${x(p)}px;top:0"><div class="box"><b>${price}</b><span class="badge ${cls}">${lab}${cls === 'sus' ? ' ⚠' : ''}</span><small>${sub}</small></div><div class="stem" style="height:${150 - 112}px"></div><div class="dot" style="margin-top:-6px"></div></div>`
    : `<div class="pin" style="left:${x(p)}px;top:178px"><div class="dot"></div><div class="stem" style="height:62px"></div><div class="box"><b>${price}</b><span class="badge ${cls}">${lab}</span><small>${sub}</small></div></div>`).join('')}
</div>
<div class="rules">
  <div class="rule"><b>Normal zolağı</b>±7% daxilində və ya oxşar elanların 30–70%-i arasında (hansı genişdirsə). Həddi popup-da ±3–15% dəyişmək olar.</div>
  <div class="rule"><b>⚠ Şübhəli dərəcədə ucuz</b>Bazardan 30%-dən çox ucuz: vuruq, sənəd problemi və ya fırıldaq ola bilər. Diqqətlə yoxla.</div>
  <div class="rule"><b>Az məlumat</b>Oxşar elan 5-dən azdırsa, Bazarla hökm vermir: səhv hökmdən heç hökm yaxşıdır.</div>
</div>
</div>`;

// ---------- 4. Dəqiqlik ----------
const metrics = [
  ['Median xəta', 'MdAPE: bazar qiyməti elanın qiymətindən nə qədər fərqlənir', 7.56, 6.38, 10, false],
  ['Həqiqi xəta', 'MdAPE*: səs-küysüz həqiqi dəyərə görə', 4.89, 3.73, 10, false],
  ['Əhatə', 'hökm verilə bilən elanların payı', 71.0, 75.7, 100, true],
  ['Düzgün hökm', 'ucuz / normal / baha düz təyin olunub', 80.3, 84.9, 100, true],
];
const mcard = ([t, d, a, b, max, up]) => {
  const delta = Math.abs(b - a).toFixed(1);
  return `<div class="m"><div class="mt">${t}</div><div class="md">${d}</div>
    <div class="mbig">${b.toFixed(b < 10 ? 2 : 1)}%</div>
    <div class="bars">
      <div class="br"><span class="bl">v1</span><div class="bt"><div class="bf v1" style="width:${(a / max) * 100}%"></div></div><span class="bv">${a.toFixed(a < 10 ? 2 : 1)}%</span></div>
      <div class="br"><span class="bl">v2</span><div class="bt"><div class="bf v2" style="width:${(b / max) * 100}%"></div></div><span class="bv"><b>${b.toFixed(b < 10 ? 2 : 1)}%</b></span></div>
    </div>
    <div class="delta">${up ? '▲ +' : '▼ −'}${delta} bənd · ${up ? 'daha çox' : 'daha az'}</div></div>`;
};
const accuracy = `
<style>
  body { width: 1280px; height: 550px; overflow: hidden; }
  .wrap { padding-top: 56px; }
  .ms { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin: 40px 64px 0; }
  .m { background: #fff; border: 1px solid #e6ebf3; border-radius: 18px; padding: 20px 22px; box-shadow: 0 10px 30px rgba(17,41,122,.06); }
  .mt { font-size: 18px; font-weight: 800; color: #111827; }
  .md { font-size: 12.5px; color: #6b7484; line-height: 1.4; margin-top: 4px; height: 36px; }
  .mbig { font-size: 40px; font-weight: 800; color: #1f4fd6; letter-spacing: -.02em; margin-top: 10px; font-variant-numeric: tabular-nums; }
  .bars { margin-top: 12px; display: grid; gap: 8px; }
  .br { display: grid; grid-template-columns: 22px 1fr 54px; align-items: center; gap: 8px; font-size: 12.5px; color: #3e4a5c; }
  .bl { color: #6b7484; font-weight: 600; }
  .bt { height: 12px; background: #eef1f5; border-radius: 4px; overflow: hidden; }
  .bf { height: 100%; border-radius: 0 4px 4px 0; }
  .v1 { background: #a9b2c1; } .v2 { background: #1f4fd6; }
  .bv { text-align: right; font-variant-numeric: tabular-nums; }
  .delta { display: inline-block; margin-top: 14px; font-size: 12.5px; font-weight: 700; color: #12703c; background: #e7f6ed; border-radius: 999px; padding: 4px 10px; }
  .foot { text-align: center; font-size: 14px; color: #6b7484; margin-top: 30px; }
  .foot code { background: #e9edf5; border-radius: 6px; padding: 2px 7px; font-size: 13px; color: #1d2433; }
</style>
<div class="light" style="height:100%"><div class="wrap center">
  <div class="eyebrow">Dəqiqlik</div>
  <div class="h2">v1 → v2.0.0: <em>daha dəqiq</em>, daha çox hökm</div>
  <div class="sub">Hər model dəyişikliyi ölçülür; yaxşılaşdırmayan dəyişiklik geri qaytarılır</div>
</div>
<div class="ms">${metrics.map(mcard).join('')}</div>
<div class="foot">Sintetik bazar: 10 dəst, 4 645 elan, leave-one-out · <code>npm run eval</code> · metodika: docs/EVAL.md</div>
</div>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  const shots = [
    ['hero', hero, 1280, 640],
    ['how', how, 1280, 860],
    ['verdict', verdict, 1280, 750],
    ['accuracy', accuracy, 1280, 550],
  ];
  for (const [name, body, w, h] of shots) {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<!doctype html><html lang="az"><head><meta charset="utf-8"><style>${BASE}</style></head><body>${body}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    console.log(`docs/images/${name}.png`);
  }
  await browser.close();
})();
