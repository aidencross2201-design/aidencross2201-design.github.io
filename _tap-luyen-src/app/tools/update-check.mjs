// Update check of the built app: node tools/build.mjs && node tools/update-check.mjs [out-dir]
// Installs the build on a phone screen in Chromium, then serves a second build (the same files with one line added to
// app.js, so it has its own sw.js and cache) and checks what the trainee sees: the "Cập nhật" bar appears once the new
// version has been downloaded, stays hidden on full-screen screens and during a workout, one tap switches to the new
// version and keeps the training log, and a second tab of the app that was open at the time offers a reload.
// Screenshots go to out-dir (default /tmp/update-check). PHONES="iPhone SE" checks only that phone. Exit code 1 if
// anything failed. CHROME=/path/to/chrome when Playwright's own browser is not installed.
import { chromium, devices } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { listFiles, versionOf, serviceWorker } from './sw.mjs';

const here = new URL('..', import.meta.url).pathname;
const dist = path.join(here, 'dist');
const outDir = path.resolve(process.argv[2] || '/tmp/update-check');
const BASE = '/tap-luyen/';
const PHONES = process.env.PHONES ? process.env.PHONES.split(',') : ['Pixel 7', 'iPhone 13', 'iPhone SE (3rd gen)', 'Galaxy S8', 'iPhone SE'];
const DAY1 = '2026-12-14';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };

// Build A is dist as it is; build B is the same with one line added to app.js, which also changes sw.js and its cache.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'update-check-'));
const A = path.join(tmp, 'A') + path.sep, B = path.join(tmp, 'B') + path.sep;
fs.cpSync(dist, A, { recursive: true });
fs.cpSync(dist, B, { recursive: true });
fs.appendFileSync(B + 'app.js', '\nwindow.__build = "B";\n');
const filesB = listFiles(B);
fs.writeFileSync(B + 'sw.js', serviceWorker(filesB, versionOf(B, filesB)));
const cacheOf = dir => fs.readFileSync(dir + 'sw.js', 'utf8').match(/const CACHE = "([^"]+)"/)[1];

let root = A;                                  // what the server publishes right now
function serve() {
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    let rel = p.startsWith(BASE) ? decodeURIComponent(p.slice(BASE.length)) : null;
    if (rel === '' || (rel && rel.endsWith('/'))) rel += 'index.html';
    const file = rel == null ? null : path.join(root, rel);
    if (!file || !file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

// Runs inside the page: where the bar is and whether it fits the screen and leaves the content readable.
function barLayout() {
  const bar = document.querySelector('.update-bar');
  if (!bar || bar.hidden || !bar.getBoundingClientRect().height) return { shown: false };
  const r = bar.getBoundingClientRect(), W = document.documentElement.clientWidth;
  const button = bar.querySelector('.btn'), text = bar.querySelector('span');
  const tabs = document.querySelector('.tabbar').getBoundingClientRect();
  scrollTo(0, document.documentElement.scrollHeight);
  const blocks = [...document.querySelectorAll('.view > *')];
  const last = blocks.length ? blocks[blocks.length - 1].getBoundingClientRect() : null;
  const out = {
    shown: true, height: Math.round(r.height), buttonHeight: Math.round(button.getBoundingClientRect().height),
    problems: [],
  };
  if (r.left < 0 || r.right > W) out.problems.push(`dòng báo tràn màn hình (${Math.round(r.left)}…${Math.round(r.right)}px, màn ${W}px)`);
  if (r.bottom > tabs.top + 1) out.problems.push('dòng báo đè lên thanh thẻ');
  if (button.scrollWidth > button.clientWidth + 1) out.problems.push('chữ không vừa nút Cập nhật');
  if (text.getClientRects().length > 1) out.problems.push(`chữ dòng báo xuống ${text.getClientRects().length} dòng`);
  if (out.buttonHeight < 40) out.problems.push(`nút Cập nhật thấp ${out.buttonHeight}px`);
  if (last && last.bottom > r.top + 1) out.problems.push('cuộn hết trang mà phần cuối vẫn bị dòng báo che');
  return out;
}

async function checkPhone(browser, port, phone) {
  root = A;
  const ctx = await browser.newContext({ ...devices[phone] });
  const rep = { phone, viewport: devices[phone].viewport, problems: [], errors: [], checks: [], shots: [] };
  const watch = (page, tag) => {
    page.on('pageerror', e => rep.errors.push(`${tag}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') rep.errors.push(`${tag}: ${m.text()}`); });
  };
  const dir = path.join(outDir, phone.replace(/[^A-Za-z0-9]+/g, '-'));
  fs.mkdirSync(dir, { recursive: true });
  let n = 0;
  const look = async (page, label) => {
    await page.waitForTimeout(400);
    const file = path.join(dir, String(++n).padStart(2, '0') + '-' + label + '.png');
    await page.screenshot({ path: file });
    rep.shots.push(file);
  };
  const check = (ok, what) => { rep.checks.push((ok ? 'đạt: ' : 'LỖI: ') + what); if (!ok) rep.problems.push('kiểm tra không đạt: ' + what); };
  const tap = (page, text) => page.getByRole('button', { name: text, exact: true }).first().click();
  const shown = page => page.locator('.update-bar').isVisible();
  const build = page => page.evaluate(() => window.__build || 'A');
  const url = `http://127.0.0.1:${port}${BASE}?today=${DAY1}`;

  // Version A installed: onboarding, then a reload so the service worker runs the page
  const page = await ctx.newPage();
  watch(page, 'tab 1');
  await page.goto(url);
  await tap(page, 'Bắt đầu');
  for (const [label, v] of [['Tuổi', '30'], ['Chiều cao (cm)', '170'], ['Cân nặng (kg)', '68']]) await page.locator('label.field', { hasText: label }).locator('input').fill(v);
  await tap(page, 'Tiếp');
  await tap(page, 'Bắt đầu Series 1');
  await page.locator('.tabbar').waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.locator('.tabbar').waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  check(await build(page) === 'A', 'bản cũ đã cài và đang chạy');
  check(!(await shown(page)), 'chưa có bản mới: không có dòng báo');

  // A second tab of the app, open the whole time
  const page2 = await ctx.newPage();
  watch(page2, 'tab 2');
  await page2.goto(url);
  await page2.locator('.tabbar').waitFor();
  await page2.waitForFunction(() => !!navigator.serviceWorker.controller);

  // Publish B. The app looks for a new version whenever it comes back to the screen.
  root = B;
  const visible = await page.evaluate(() => document.visibilityState);
  if (visible === 'visible') await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  else await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
  const t0 = Date.now();
  const appeared = await page.locator('.update-bar').waitFor({ state: 'visible', timeout: 90000 }).then(() => true, () => false);
  check(appeared, `mở lại app thì tìm bản mới, tải xong thì hiện dòng báo (${((Date.now() - t0) / 1000).toFixed(1)} giây${visible === 'visible' ? '' : ', trang không ở trạng thái visible nên gọi update trực tiếp'})`);
  if (!appeared) { await look(page, 'khong-hien'); await ctx.close(); return rep; }
  check(await build(page) === 'A', 'dòng báo hiện nhưng app chưa tự đổi bản');
  await page.evaluate(() => scrollTo(0, 0));
  await look(page, 'co-ban-moi');
  const lay = await page.evaluate(barLayout);
  for (const p of lay.problems) rep.problems.push(p);
  check(lay.problems.length === 0, `dòng báo cao ${lay.height}px, nút ${lay.buttonHeight}px, vừa màn hình và không che nội dung`);
  await look(page, 'co-ban-moi-cuoi-trang');
  const cachesNow = await page.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('tap-luyen-')).sort());
  check(cachesNow.length === 2 && cachesNow.includes(cacheOf_A) && cachesNow.includes(cacheOf_B),
    `bản mới đã lưu sẵn đủ trước khi hỏi (${cachesNow.join(', ')})`);

  // Hidden on full-screen screens and during a workout
  await page.evaluate(() => scrollTo(0, 0));
  await tap(page, 'Bắt đầu kiểm tra');
  await page.locator('.overlay').waitFor();
  check(!(await shown(page)), 'màn kiểm tra đầu vào: dòng báo ẩn');
  await tap(page, 'Khởi động 5 phút');
  await page.locator('.player').waitFor();
  check(!(await shown(page)), 'màn tập: dòng báo ẩn');
  await page.locator('.pl-start .btn.primary').click();
  await page.waitForTimeout(1500);
  check(!(await shown(page)), 'đang tập: dòng báo ẩn');
  await look(page, 'dang-tap');
  const quit = page.locator('.pl-quit');
  await quit.click();
  await quit.click();                                       // the second tap within 3 s leaves
  await page.locator('.player').waitFor({ state: 'detached' });
  check(!(await shown(page)), 'thoát buổi tập, còn ở màn kiểm tra: dòng báo vẫn ẩn');
  await tap(page, '‹ Quay lại');
  await page.locator('.overlay').waitFor({ state: 'detached' });
  check(await shown(page), 'về màn chính: dòng báo hiện lại');
  check(await shown(page2), 'tab thứ hai cũng hiện dòng báo');

  // One tap: the page reloads into B, the old cache is gone, the training log is kept
  await page.locator('.update-bar .btn').click();
  const switched = await page.waitForFunction(() => window.__build === 'B', null, { timeout: 20000 }).then(() => true, () => false);
  check(switched, 'bấm Cập nhật: app tải lại và chạy bản mới');
  await page.locator('.tabbar').waitFor();
  check(!(await shown(page)), 'sau khi cập nhật: dòng báo biến mất');
  const after = await page.evaluate(async () => ({
    caches: (await caches.keys()).filter(k => k.startsWith('tap-luyen-')),
    profile: !!(JSON.parse(localStorage.getItem('tapluyen.v1') || '{}').profile),
    controller: !!navigator.serviceWorker.controller,
  }));
  check(after.caches.length === 1 && after.caches[0] === cacheOf_B, `chỉ còn bộ nhớ của bản mới (${after.caches.join(', ')})`);
  check(after.profile && await page.getByText('Kiểm tra đầu vào và học kỹ thuật').count() === 1, 'thông tin và lịch tập vẫn còn nguyên');
  await look(page, 'sau-cap-nhat');

  // The second tab still runs A on B's files: it offers a reload
  const offered = await page2.locator('.update-bar').waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false);
  check(offered && await build(page2) === 'A', 'tab thứ hai vẫn chạy bản cũ và hiện dòng báo để tải lại');
  await page2.locator('.update-bar .btn').click();
  const switched2 = await page2.waitForFunction(() => window.__build === 'B', null, { timeout: 20000 }).then(() => true, () => false);
  check(switched2, 'tab thứ hai: bấm Cập nhật thì chạy bản mới');
  await page2.locator('.tabbar').waitFor();
  check(!(await shown(page2)), 'tab thứ hai: dòng báo biến mất');

  // With no network the new version still opens
  await ctx.setOffline(true);
  await page.reload();
  await page.locator('.tabbar').waitFor();
  check(await build(page) === 'B', 'không có mạng: vẫn mở bản mới');
  await ctx.setOffline(false);
  await ctx.close();
  return rep;
}

const cacheOf_A = cacheOf(A), cacheOf_B = cacheOf(B);
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const server = await serve();
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const reports = [];
let bad = 0;
for (const phone of PHONES) {
  let rep;
  try { rep = await checkPhone(browser, server.address().port, phone); }
  catch (e) { rep = { phone, problems: ['dừng giữa chừng: ' + e.message.split('\n')[0]], errors: [], checks: [], shots: [] }; }
  reports.push(rep);
  const fails = rep.problems.length + rep.errors.length;
  bad += fails;
  console.log(`\n== ${phone} ${rep.viewport ? rep.viewport.width + '×' + rep.viewport.height : ''}: ${fails ? fails + ' vấn đề' : 'ổn'} · ${rep.shots.length} ảnh`);
  for (const x of rep.checks) console.log('  ' + x);
  for (const x of [...rep.problems.filter(p => !p.startsWith('kiểm tra không đạt')), ...rep.errors]) console.log('  - ' + x);
}
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(reports, null, 1));
await browser.close();
server.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${bad ? bad + ' vấn đề' : 'Không có vấn đề'}; ảnh và report.json trong ${outDir}`);
process.exit(bad ? 1 : 0);
