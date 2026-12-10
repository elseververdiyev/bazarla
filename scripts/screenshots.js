// Genişlənməni real Chromium-a yükləyir, demo səhifələrdə işə salır və ekran görüntüləri çəkir.
// Demo səhifələr turbo.az ünvanında "göstərilir" (Playwright route), real sayta sorğu getmir.
//   node scripts/screenshots.js

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');
const demo = require('./demo');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'images');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bazarla-'));
  const context = await chromium.launchPersistentContext(userDir, {
    headless: true,
    channel: 'chromium',
    args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`],
    viewport: { width: 1280, height: 860 },
    deviceScaleFactor: 2,
    locale: 'az-AZ',
  });

  const errors = [];
  let served = 0;
  await context.route(/https:\/\/(www\.)?turbo\.az\/.*/, async (route) => {
    const url = route.request().url();
    const u = new URL(url);
    const m = u.pathname.match(/^\/autos\/(\d+)/);
    const body = m ? demo.detailPage(m[1]) : demo.searchPageFor(url);
    served++;
    if (!body) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body });
  });
  // Məzənnə mənbələri bu mühitdə əlçatan deyil: sürətli imtina.
  await context.route(/cbar\.az|open\.er-api\.com/, (r) => r.abort());

  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  const extId = sw.url().split('/')[2];

  // Quraşdırma zamanı background.js standart ayarları yazır: onu gözləyib sonra demo məlumatı yazırıq.
  await new Promise((r) => setTimeout(r, 1500));
  // Demo: elanların əvvəlki qiymətləri (tarixçə, trend), izləmə siyahısı və məzənnə.
  const now = Date.now();
  await sw.evaluate(async (data) => {
    await chrome.storage.local.set(data);
  }, {
    settings: { enabled: true, extraPages: 2, threshold: 7, readDetails: false, sortMode: 'site', onlyGood: false },
    rates: { rates: { USD: 1.7, EUR: 1.9 }, source: 'demo', date: '', fetchedAt: now },
    listings: demo.seedListings(now),
    watchlist: demo.seedWatchlist(now),
  });

  const page = await context.newPage();
  page.on('console', (msg) => { if (msg.type() === 'error' || msg.type() === 'warning') errors.push(msg.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  // 1) Axtarış səhifəsi
  await page.goto('https://turbo.az/autos?q%5Bmake%5D%5B%5D=3');
  await page.waitForSelector('.bz-badge');
  await page.waitForFunction(() => /elan əsasında/.test(document.querySelector('.bz-chip')?.textContent || ''), null, { timeout: 30000 });
  await page.screenshot({ path: path.join(OUT, 'listing.png') });

  const badges = await page.$$eval('.bz-badge', (els) => els.map((e) => e.textContent));
  console.log('badges:', badges.slice(0, 12).join(' | '));
  console.log('chip:', await page.textContent('.bz-chip'));

  // 2) Nişanın üstünə gəlmək: izah
  const first = page.locator('.products-i').first().locator('.bz-badge');
  await first.hover();
  await page.waitForSelector('.bz-tip', { state: 'visible' });
  await page.screenshot({ path: path.join(OUT, 'tooltip.png'), clip: { x: 0, y: 150, width: 1280, height: 560 } });

  // 3) Elan səhifələri: əsas nümunə (ucuz), bazarlıq təklifi + trend, xəbərdarlıq
  const openDetail = async (id) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto(`https://turbo.az/autos/${id}-toyota-prius`);
    await page.waitForSelector('#bazarla-panel');
    await page.waitForFunction(() => !document.querySelector('#bazarla-panel .bz-spin'), null, { timeout: 30000 });
    await page.waitForTimeout(300);
    const h = await page.evaluate(() => Math.max(1100, document.documentElement.scrollHeight));
    await page.setViewportSize({ width: 1280, height: h });
    const panel = page.locator('#bazarla-panel');
    console.log(`panel ${id}:`, (await panel.innerText()).replace(/\n+/g, ' | '));
    return panel;
  };
  let panel = await openDetail('7654321');
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.screenshot({ path: path.join(OUT, 'detail.png') });
  await panel.screenshot({ path: path.join(OUT, 'panel.png') });

  panel = await openDetail('7651008');
  await panel.screenshot({ path: path.join(OUT, 'panel-offer.png') });

  panel = await openDetail('7651009');
  await panel.screenshot({ path: path.join(OUT, 'panel-warning.png') });

  // 4) Popup: ümumi, izləmə siyahısı, kalkulyator
  const pop = await context.newPage();
  pop.on('console', (msg) => { if (msg.type() === 'error' || msg.type() === 'warning') errors.push('popup: ' + msg.text()); });
  pop.on('pageerror', (e) => errors.push('popup: ' + String(e)));
  await pop.setViewportSize({ width: 384, height: 600 });
  await pop.goto(`chrome-extension://${extId}/popup.html`);
  await pop.waitForFunction(() => document.getElementById('nListings').textContent !== '0');
  await pop.waitForTimeout(300);
  const fit = async (file) => {
    await pop.setViewportSize({ width: 384, height: 600 });
    const h = await pop.evaluate(() => document.documentElement.scrollHeight);
    await pop.setViewportSize({ width: 384, height: h });
    await pop.screenshot({ path: path.join(OUT, file) });
  };
  await fit('popup.png');

  await pop.click('[data-tab="watch"]');
  await pop.waitForSelector('#watchList li');
  await fit('popup-watch.png');
  console.log('watchlist:', (await pop.innerText('#watchList')).replace(/\n+/g, ' | '));

  await pop.click('[data-tab="calc"]');
  await pop.fill('#cKey', 'toyota prius');
  await pop.dispatchEvent('#cKey', 'change');
  await pop.fill('#cYear', '2016');
  await pop.fill('#cKm', '150000');
  await pop.fill('#cPrice', '22900');
  await pop.click('#calcForm button[type=submit]');
  await pop.waitForSelector('#calcOut .fair');
  await fit('popup-calc.png');
  console.log('calc:', (await pop.innerText('#calcOut')).replace(/\n+/g, ' | '));

  console.log('served pages:', served);
  console.log('console errors:', errors.length ? errors : 'none');
  await context.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
