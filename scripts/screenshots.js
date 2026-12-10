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
const DAY = 864e5;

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

  // Demo: elanın əvvəlki qiymətləri (tarixçə) və məzənnə.
  const now = Date.now();
  await sw.evaluate(async ({ now, DAY }) => {
    await chrome.storage.local.set({
      settings: { enabled: true, extraPages: 2, threshold: 7 },
      rates: { rates: { USD: 1.7, EUR: 1.9 }, source: 'demo', date: '', fetchedAt: now },
      listings: {
        7654321: {
          id: '7654321', key: 'toyota prius', title: 'Toyota Prius', year: 2016, engine: 1.8, km: 145000,
          price: 22500, cur: 'AZN', city: 'Bakı', url: 'https://turbo.az/autos/7654321-toyota-prius',
          firstSeen: now - 26 * DAY, lastSeen: now - 2 * DAY,
          history: [
            { t: now - 26 * DAY, price: 24800, cur: 'AZN' },
            { t: now - 11 * DAY, price: 23500, cur: 'AZN' },
            { t: now - 4 * DAY, price: 22500, cur: 'AZN' },
          ],
        },
      },
    });
  }, { now, DAY });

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

  // 3) Elan səhifəsi
  await page.goto('https://turbo.az/autos/7654321-toyota-prius');
  await page.waitForSelector('#bazarla-panel');
  await page.waitForFunction(() => !document.querySelector('#bazarla-panel .bz-spin'), null, { timeout: 30000 });
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.screenshot({ path: path.join(OUT, 'detail.png') });
  const panel = page.locator('#bazarla-panel');
  await panel.screenshot({ path: path.join(OUT, 'panel.png') });
  console.log('panel:', (await panel.innerText()).replace(/\n+/g, ' | '));

  // 4) Popup
  const pop = await context.newPage();
  await pop.setViewportSize({ width: 384, height: 600 });
  await pop.goto(`chrome-extension://${extId}/popup.html`);
  await pop.waitForFunction(() => document.getElementById('nListings').textContent !== '0');
  await pop.waitForTimeout(300);
  const h = await pop.evaluate(() => document.documentElement.scrollHeight);
  await pop.setViewportSize({ width: 384, height: h });
  await pop.screenshot({ path: path.join(OUT, 'popup.png') });

  console.log('served pages:', served);
  console.log('console errors:', errors.length ? errors : 'none');
  await context.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
