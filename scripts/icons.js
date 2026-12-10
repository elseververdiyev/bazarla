// İkonları SVG-dən PNG-yə çevirir: node scripts/icons.js
const { chromium } = require('playwright');
const path = require('path');

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2d5ff0"/><stop offset="1" stop-color="#1a43bd"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#g)"/>
  <path d="M26 84 A38 38 0 0 1 102 84" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="12" stroke-linecap="round"/>
  <path d="M26 84 A38 38 0 0 1 52 48" fill="none" stroke="#4ade80" stroke-width="12" stroke-linecap="round"/>
  <path d="M64 84 L44 56" stroke="#fff" stroke-width="9" stroke-linecap="round"/>
  <circle cx="64" cy="84" r="10" fill="#fff"/>
</svg>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await page.screenshot({ path: path.join(__dirname, '..', 'icons', `icon${size}.png`), omitBackground: true });
  }
  await browser.close();
  console.log('icons ok');
})();
