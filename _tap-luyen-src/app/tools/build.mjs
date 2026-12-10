// Build the app into dist/: node tools/build.mjs  (needs esbuild and three in node_modules)
import { build } from 'esbuild';
import fs from 'node:fs';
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
fs.copyFileSync(here + 'src/three/character-data.js', out + 'character-data.js');
if (fs.existsSync(here + 'src/audio')) fs.cpSync(here + 'src/audio', out + 'audio', { recursive: true });
console.log('built', out);
