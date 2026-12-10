// Render the coach's moves to images, for checking and for review videos.
//   node tools/anim/render.mjs sheet <out.png> <id,id,...> [frames per row=6]
//   node tools/anim/render.mjs video <out.mp4> <id,id,...> [fps=20] [loops per id=1, or auto: 2 for short moves] [tag]
//   node tools/anim/render.mjs eval <script.js> [arg]     run a measuring script in the page (body of function(viewer, arg))
// Needs esbuild, three and playwright in node_modules, Chrome (CHROME=/path, default /usr/bin/google-chrome) and ffmpeg.
import { build } from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const here = path.dirname(new URL(import.meta.url).pathname);
const app = path.resolve(here, '../..');
const www = '/tmp/anim-www-' + process.pid;
const [mode, out, idsArg, a4, a5, a6] = process.argv.slice(2);
fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(www, { recursive: true });
await build({ entryPoints: [path.join(here, 'harness.js')], bundle: true, format: 'esm', outfile: path.join(www, 'harness.js'), logLevel: 'warning', loader: { '.json': 'json' } });
fs.copyFileSync(path.join(app, 'src/three/coach.glb'), path.join(www, 'coach.glb'));
fs.writeFileSync(path.join(www, 'index.html'), '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#222"><canvas id="c"></canvas><canvas id="s" style="display:none"></canvas><script type="module" src="harness.js"></script>');
const server = http.createServer((req, res) => {
  const f = path.join(www, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
page.on('pageerror', e => console.log('[pageerror]', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('[console]', m.text()); });
await page.goto(`http://127.0.0.1:${port}/index.html`);
await page.waitForFunction(() => window.ready);
const save = (dataUrl, file) => fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
const [TW, TH] = (process.env.TILE || '400x300').split('x').map(Number);
const all = await page.evaluate(([w, h]) => window.api.init(w, h), mode === 'video' ? [960, 720] : [TW, TH]);
const ids = mode === 'eval' ? [] : idsArg === 'all' ? all : idsArg.split(',');
if (mode === 'sheet') {
  const cols = +(a4 || 6), tmp = '/tmp/anim-rows-' + process.pid;
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp);
  const rows = [];
  // id, or id@t1;t2;... for chosen moments; every row as wide as the widest
  const specs = ids.map(spec => { const [id, at] = spec.split('@'); return { id, times: at ? at.split(';').map(Number) : Array.from({ length: cols }, (_, i) => i / cols) }; });
  const width = Math.max(...specs.map(x => x.times.length));
  for (const { id, times } of specs) {
    const url = await page.evaluate(([id, times, cols, tw, th]) => window.api.row(id, times, 0, cols, tw, th), [id, times, width, TW, TH]);
    const f = `${tmp}/${rows.length}.png`; save(url, f); rows.push(f);
  }
  if (rows.length > 1) execFileSync('ffmpeg', ['-v', 'error', '-y', ...rows.flatMap(f => ['-i', f]), '-filter_complex', `${rows.map((_, i) => `[${i}:v]`).join('')}vstack=inputs=${rows.length}`, out]);
  else fs.copyFileSync(rows[0], out);
  console.log('sheet', out, ids.length, 'rows');
} else if (mode === 'eval') {
  const src = fs.readFileSync(out, 'utf8');
  const res = await page.evaluate(([src, arg]) => window.api.run(src, arg), [src, idsArg || null]);
  console.log(typeof res === 'string' ? res : JSON.stringify(res, null, 1));
} else if (mode === 'video') {
  const fps = +(a4 || 20), tag = a6 || '';
  const tmp = '/tmp/anim-frames-' + process.pid;
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp);
  let n = 0;
  for (const id of ids) {
    const { dur } = await page.evaluate(id => window.api.show(id), id);
    const frames = Math.round(dur * fps), loops = a5 === 'auto' ? (dur < 6 ? 2 : 1) : +(a5 || 1);
    const urls = [];
    for (let i = 0; i < frames; i++) urls.push(await page.evaluate(([id, t, tag]) => window.api.caption(id, t, tag), [id, i / frames, tag]));
    for (let l = 0; l < loops; l++) for (const u of urls) save(u, `${tmp}/${String(n++).padStart(5, '0')}.jpg`);
    console.log('rendered', id, frames, 'frames x', loops);
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', `${tmp}/%05d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-preset', 'slow', '-movflags', '+faststart', out]);
  console.log('video', out, (n / fps).toFixed(1), 's');
  fs.rmSync(tmp, { recursive: true, force: true });
}
await browser.close(); server.close();
fs.rmSync(www, { recursive: true, force: true });
