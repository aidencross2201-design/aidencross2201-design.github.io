// The service worker that build.mjs writes into dist/: it keeps every file of the build on the phone, so the
// app opens, shows the 3D figure and speaks its voice clips with no network.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const PREFIX = 'tap-luyen-';   // caches are shared by the whole github.io origin, so only ours are touched

// Every file under dir, as sorted relative paths with forward slashes (the service worker itself left out).
export function listFiles(dir, sub = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, sub), { withFileTypes: true })) {
    const rel = sub ? sub + '/' + e.name : e.name;
    if (e.isDirectory()) out.push(...listFiles(dir, rel));
    else if (rel !== 'sw.js') out.push(rel);
  }
  return out.sort();
}

// A short hash of the names and contents, so any change to the build makes a new cache.
export function versionOf(dir, files) {
  const h = crypto.createHash('sha1');
  for (const f of files) h.update(f + '\0').update(fs.readFileSync(path.join(dir, f)));
  return h.digest('hex').slice(0, 10);
}

export function serviceWorker(files, version) {
  return `// Made by tools/build.mjs. Keeps every file of Tập Luyện on the phone so it works with no network.
const CACHE = ${JSON.stringify(PREFIX + version)};
const FILES = ${JSON.stringify(['./', ...files])};
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith(${JSON.stringify(PREFIX)}) && k !== CACHE).map(k => caches.delete(k)))));
});
// a new version waits until every tab of the app is closed, or until the user taps "Cập nhật" (main.js)
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true })).then(hit => hit || fetch(req)));
});
`;
}
