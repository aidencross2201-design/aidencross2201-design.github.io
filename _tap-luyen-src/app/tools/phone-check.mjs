// Phone check of the built app: node tools/build.mjs && node tools/phone-check.mjs [out-dir]
// Serves dist/ under /tap-luyen/ (the same path as on GitHub Pages) and, on several phone screens in Chromium, goes
// through onboarding, the entry test, the technique lesson, a full training day, and every tab. It reports pages
// wider than the screen, text that does not fit its button, inputs that make iPhone zoom, small buttons, script
// errors, missing files and how many voice clips played. On the first phone it then reloads with no network.
// Screenshots and report.json go to out-dir (default /tmp/phone-check). Exit code 1 if anything failed.
import { chromium, devices } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { listFiles } from './sw.mjs';

const here = new URL('..', import.meta.url).pathname;
const dist = path.join(here, 'dist') + path.sep;
const outDir = path.resolve(process.argv[2] || '/tmp/phone-check');
const BASE = '/tap-luyen/';
// PHONES="Galaxy S8,iPhone SE" checks only those (the first one listed also gets the no-network check)
const PHONES = process.env.PHONES ? process.env.PHONES.split(',') : ['Pixel 7', 'iPhone 13', 'iPhone SE (3rd gen)', 'Galaxy S8', 'iPhone SE'];
const DAY1 = '2026-12-14', DAY2 = '2026-12-15';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };

function serve() {
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    let rel = p.startsWith(BASE) ? decodeURIComponent(p.slice(BASE.length)) : null;
    if (rel === '' || (rel && rel.endsWith('/'))) rel += 'index.html';
    const file = rel == null ? null : path.join(dist, rel);
    if (!file || !file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

// Runs inside the page.
function layoutProblems() {
  const W = document.documentElement.clientWidth;
  const problems = [], small = [];
  const shown = e => {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false; }
    return true;
  };
  const desc = e => (e.className && typeof e.className === 'string' ? e.tagName.toLowerCase() + '.' + e.className.trim().split(/\s+/).join('.') : e.tagName.toLowerCase())
    + ' "' + (e.textContent || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '"';
  if (document.documentElement.scrollWidth > W + 1) problems.push(`trang rộng ${document.documentElement.scrollWidth}px, màn hình ${W}px`);
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('.chips') || !shown(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) problems.push(`tràn ra ngoài màn hình: ${desc(e)} (${Math.round(r.left)}…${Math.round(r.right)}px)`);
    const ox = getComputedStyle(e).overflowX;
    if ((ox === 'auto' || ox === 'scroll') && e.scrollWidth > e.clientWidth + 1) problems.push(`cuộn ngang được: ${desc(e)}`);
  }
  for (const e of document.querySelectorAll('button, .btn, .chip, .tabbar a, .seg span, h1, h2, .stat b, .pl-big')) {
    if (shown(e) && e.scrollWidth > e.clientWidth + 1) problems.push(`chữ không vừa: ${desc(e)} (${e.scrollWidth}px trong ${e.clientWidth}px)`);
  }
  for (const e of document.querySelectorAll('input, select, textarea')) {
    if (shown(e) && !/checkbox|radio|file/.test(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16) problems.push(`ô nhập chữ nhỏ hơn 16px, iPhone sẽ phóng to: ${desc(e)}`);
  }
  for (const e of document.querySelectorAll('button, a[href], .seg label, label.check, select, input:not([type=checkbox]):not([type=radio]):not([type=file])')) {
    if (!shown(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.height < 40 || r.width < 40) small.push(`${desc(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  return { problems, small };
}

async function checkPhone(browser, port, phone, offline) {
  const ctx = await browser.newContext({ ...devices[phone], acceptDownloads: true });
  await ctx.addInitScript(() => {           // count voice clips (beeps are oscillators; the unlock sound is 1 sample)
    window.__voice = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer && this.buffer.duration > 0.2) window.__voice++; return start.apply(this, a); };
  });
  const page = await ctx.newPage();
  const rep = { phone, viewport: devices[phone].viewport, problems: [], errors: [], failed: [], checks: [], voice: 0, small: [], shots: [] };
  page.on('pageerror', e => rep.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') rep.errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) rep.failed.push(`${r.status()} ${r.url()}`); });
  page.on('requestfailed', r => rep.failed.push(`${(r.failure() || {}).errorText} ${r.url()}`));
  const dir = path.join(outDir, phone.replace(/[^A-Za-z0-9]+/g, '-'));
  fs.mkdirSync(dir, { recursive: true });
  let n = 0;
  const small = new Set();
  const look = async label => {
    await page.waitForTimeout(300);
    const p = await page.evaluate(layoutProblems);
    for (const x of p.problems) rep.problems.push(`${label}: ${x}`);
    for (const x of p.small) small.add(x);
    const file = path.join(dir, String(++n).padStart(2, '0') + '-' + label + '.png');
    await page.screenshot({ path: file });
    rep.shots.push(file);
  };
  const check = (ok, what) => { rep.checks.push((ok ? 'đạt: ' : 'LỖI: ') + what); if (!ok) rep.problems.push('kiểm tra không đạt: ' + what); };
  const tap = async (text, scope = page) => scope.getByRole('button', { name: text, exact: true }).first().click();
  const url = d => `http://127.0.0.1:${port}${BASE}?today=${d}`;
  const voiceSoFar = async () => { rep.voice += await page.evaluate(() => window.__voice); await page.evaluate(() => { window.__voice = 0; }); };

  // A whole session on the training screen: tap the main button until the session ends.
  async function runSession(tag) {
    await page.locator('.pl-start').waitFor();
    await page.waitForTimeout(800);                          // the 3D figure appears
    await look(tag + '-bat-dau');
    await page.locator('.pl-start .btn.primary').click();
    const seen = new Set();
    let paused = false, adjusted = false, taps = 0;
    for (; taps < 500 && await page.locator('.player').count(); taps++) {
      const key = await page.locator('.pl-actions').getAttribute('data-key').catch(() => null);
      if (key && !seen.has(key)) { seen.add(key); await look(`${tag}-${key}`); }
      if (!paused && key === 'reps') {
        await page.locator('.pl-pause').click();
        check(await page.locator('.player.is-paused').count() === 1, 'nút Tạm dừng dừng đồng hồ');
        await look(tag + '-tam-dung');
        await page.locator('.pl-paused .btn').click();
        check(await page.locator('.player.is-paused').count() === 0, 'nút Tập tiếp chạy lại');
        paused = true;
      }
      if (!adjusted && key === 'rest' && await page.locator('.pl-log').isVisible()) {
        const before = await page.locator('.pl-log-value').textContent();
        await page.locator('.pl-log .pl-step').last().click();
        const after = await page.locator('.pl-log-value').textContent();
        check(parseFloat(after) === parseFloat(before) + 1, `nút + sửa số lần vừa tập (${before} → ${after})`);
        await page.locator('.pl-log .pl-step').first().click();
        adjusted = true;
      }
      await page.locator('.pl-actions .btn.primary').click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(50);
    }
    check(taps < 500, `${tag}: buổi tập chạy hết (${taps} lần bấm, các màn: ${[...seen].join(', ')})`);
    await page.getByRole('heading', { name: 'Xong buổi tập' }).waitFor();
    await look(tag + '-ket-qua');
    await voiceSoFar();
    await tap('Xong');
  }

  // Onboarding
  await page.goto(url(DAY1));
  await look('gioi-thieu');
  await tap('Bắt đầu');
  for (const [label, v] of [['Tuổi', '30'], ['Chiều cao (cm)', '170'], ['Cân nặng (kg)', '68']]) await page.locator('label.field', { hasText: label }).locator('input').fill(v);
  await look('thong-tin');
  await tap('Tiếp');
  await look('dung-cu');
  await tap('Bắt đầu Series 1');
  await page.locator('.tabbar').waitFor();
  await look('hom-nay');
  check(await page.getByText('Kiểm tra đầu vào và học kỹ thuật').count() === 1, 'ngày 1 là kiểm tra đầu vào');

  // Entry test, levels, technique lesson
  await tap('Bắt đầu kiểm tra');
  await look('kiem-tra');
  const inputs = page.locator('.overlay .card input[type=number]');
  check(await inputs.count() === 4, '4 ô nhập kết quả kiểm tra');
  for (const [i, v] of ['12', '6', '35', '45'].entries()) await inputs.nth(i).fill(v);
  await tap('Lưu kết quả');
  await page.getByRole('heading', { name: 'Mức bắt đầu' }).waitFor();
  await look('muc-bat-dau');
  await tap('Vào buổi học kỹ thuật');
  await runSession('hoc');

  // Day 2: a full training day
  await page.goto(url(DAY2));
  await look('hom-nay-2');
  check(await page.getByText('Ngày 2', { exact: false }).count() > 0, 'ngày 2 hiện bài tập');
  await tap('Bắt đầu buổi tập');
  await runSession('ngay-2');
  check(await page.locator('.card', { hasText: 'Gần đây' }).locator('li').count() === 2, 'mục Gần đây có 2 buổi');
  await look('sau-ngay-2');

  // Tabs
  await page.locator('.tabbar a[data-tab=plan]').click();
  await look('lo-trinh');
  await page.locator('.days .day').nth(2).click();
  await look('ngay-3');
  await page.locator('.overlay .list li').first().click();
  await page.locator('.stage canvas').waitFor({ timeout: 15000 }).catch(() => {});
  check(await page.locator('.stage canvas').count() === 1, 'hình 3D hiện trong trang bài tập');
  await look('bai-tap-3d');
  await tap('‹ Quay lại');
  await tap('‹ Quay lại');

  await page.locator('.tabbar a[data-tab=library]').click();
  await look('thu-vien');
  await page.locator('input[type=search]').fill('chong day');
  check(await page.locator('.list.lib li').count() > 1, 'tìm "chong day" không dấu ra bài chống đẩy');
  await page.locator('input[type=search]').fill('');
  await page.locator('.chips .chip').nth(2).click();
  await page.locator('.list.lib li').first().click();
  await page.locator('.stage canvas').waitFor({ timeout: 15000 }).catch(() => {});
  await look('thu-vien-bai');
  await tap('‹ Quay lại');

  await page.locator('.tabbar a[data-tab=food]').click();
  await look('dinh-duong');
  await page.locator('.card', { hasText: 'Lưu hôm nay' }).locator('label.field', { hasText: 'Cân nặng' }).locator('input').fill('67.5');
  await tap('Lưu hôm nay');
  check(await page.getByText('Đã lưu.').count() > 0, 'lưu cân nặng');
  await look('dinh-duong-luu');

  await page.locator('.tabbar a[data-tab=settings]').click();
  await look('cai-dat');
  const [dl] = await Promise.all([page.waitForEvent('download'), tap('Xuất tệp')]);
  check(/^tap-luyen-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()), `xuất tệp sao lưu (${dl.suggestedFilename()})`);

  if (offline) {
    await page.evaluate(() => navigator.serviceWorker.ready);
    const cached = await page.evaluate(async () => { const k = (await caches.keys()).find(x => x.startsWith('tap-luyen-')); return k ? (await (await caches.open(k)).keys()).length : 0; });
    const all = listFiles(dist).length + 1;                  // every file plus './'
    check(cached === all, `đã lưu sẵn ${cached}/${all} tệp trên máy`);
    await ctx.setOffline(true);
    await page.goto(url(DAY2));
    check(await page.getByText('Series 1').count() > 0, 'không có mạng: app vẫn mở');
    await page.locator('.tabbar a[data-tab=library]').click();
    await page.locator('.list.lib li').first().click();
    await page.locator('.stage canvas').waitFor({ timeout: 15000 }).catch(() => {});
    check(await page.locator('.stage canvas').count() === 1, 'không có mạng: hình 3D vẫn hiện');
    const audioOk = await page.evaluate(async () => {
      const m = await (await fetch('audio/voice.json')).json();
      const r = await fetch('audio/' + m.bat_dau);
      const ctx = new AudioContext();
      const b = await ctx.decodeAudioData(await r.arrayBuffer());
      return b.duration > 0.3;
    }).catch(() => false);
    check(audioOk, 'không có mạng: giọng đọc vẫn phát được');
    await look('khong-mang');
    await ctx.setOffline(false);
  }
  await voiceSoFar();
  check(rep.voice >= 10, `giọng đọc đã phát ${rep.voice} câu`);
  rep.small = [...small];
  await ctx.close();
  return rep;
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const server = await serve();
// CHROME=/path/to/chrome when Playwright's own browser is not installed
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const reports = [];
let bad = 0;
for (const [i, phone] of PHONES.entries()) {
  let rep;
  try { rep = await checkPhone(browser, server.address().port, phone, i === 0); }
  catch (e) { rep = { phone, problems: ['dừng giữa chừng: ' + e.message.split('\n')[0]], errors: [], failed: [], checks: [], small: [], shots: [] }; }
  reports.push(rep);
  const fails = rep.problems.length + rep.errors.length + rep.failed.length;
  bad += fails;
  console.log(`\n== ${phone} ${rep.viewport ? rep.viewport.width + '×' + rep.viewport.height : ''}: ${fails ? fails + ' vấn đề' : 'ổn'} · ${rep.shots.length} ảnh`);
  for (const x of [...rep.checks.filter(c => c.startsWith('LỖI')), ...rep.problems, ...rep.errors, ...rep.failed]) console.log('  - ' + x);
  if (rep.small.length) console.log(`  nút nhỏ hơn 40px: ${rep.small.length} (${rep.small.slice(0, 4).join('; ')}${rep.small.length > 4 ? '; …' : ''})`);
}
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(reports, null, 1));
await browser.close();
server.close();
console.log(`\n${bad ? bad + ' vấn đề' : 'Không có vấn đề'}; ảnh và report.json trong ${outDir}`);
process.exit(bad ? 1 : 0);
