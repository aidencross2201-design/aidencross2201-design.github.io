// Draw the app icons from src/icons/icon.svg: node tools/icons.mjs  (needs Playwright with Chromium)
// icon-192/512: rounded square for browsers. maskable-512 and apple-touch-icon: full square, because Android
// and iOS cut their own shape; the figure stays inside the middle 80% that every shape keeps.
import fs from 'node:fs';
import { chromium } from 'playwright';
const dir = new URL('../src/icons/', import.meta.url).pathname;
const svg = fs.readFileSync(dir + 'icon.svg', 'utf8');
const square = svg.replace(' rx="112"', '');
const out = [['icon-192.png', 192, svg], ['icon-512.png', 512, svg], ['icon-maskable-512.png', 512, square], ['apple-touch-icon.png', 180, square]];
// CHROME=/path/to/chrome when Playwright's own browser is not installed
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const [name, size, src] of out) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style><img width="${size}" height="${size}" src="data:image/svg+xml;base64,${Buffer.from(src).toString('base64')}">`);
  await page.screenshot({ path: dir + name, omitBackground: true });
  await page.close();
}
await browser.close();
console.log('icons in', dir);
