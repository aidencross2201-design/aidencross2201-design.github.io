// Build the app into dist/: node tools/build.mjs  (needs esbuild and three in node_modules)
import { build } from 'esbuild';
import fs from 'node:fs';
import { listFiles, versionOf, serviceWorker } from './sw.mjs';
const here = new URL('..', import.meta.url).pathname;
const out = here + 'dist/';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
await build({
  entryPoints: [here + 'src/app/main.js'], bundle: true, splitting: true, format: 'esm', minify: true,
  outdir: out, entryNames: 'app', chunkNames: 'chunks/[name]-[hash]', target: ['safari15', 'chrome100'], logLevel: 'warning',
});
const css = fs.readFileSync(here + 'src/app/app.css', 'utf8') + '\n' + fs.readFileSync(here + 'src/app/player.css', 'utf8');
fs.writeFileSync(out + 'app.css', css);
fs.copyFileSync(here + 'src/index.html', out + 'index.html');
fs.copyFileSync(here + 'src/three/coach.glb', out + 'coach.glb');
fs.mkdirSync(out + 'licenses');
fs.copyFileSync(here + 'src/three/LICENSE-rocketbox.txt', out + 'licenses/rocketbox.txt');
if (fs.existsSync(here + 'src/audio')) fs.cpSync(here + 'src/audio', out + 'audio', { recursive: true });
fs.copyFileSync(here + 'src/manifest.webmanifest', out + 'manifest.webmanifest');
fs.mkdirSync(out + 'icons');
for (const f of fs.readdirSync(here + 'src/icons')) if (f.endsWith('.png') || f.endsWith('.svg')) fs.copyFileSync(here + 'src/icons/' + f, out + 'icons/' + f);
// last: the service worker lists every file written above
const files = listFiles(out);
fs.writeFileSync(out + 'sw.js', serviceWorker(files, versionOf(out, files)));
console.log('built', out);
