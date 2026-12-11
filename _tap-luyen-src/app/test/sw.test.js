import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { listFiles, versionOf, serviceWorker, PREFIX } from '../tools/sw.mjs';

function tmpBuild() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tl-'));
  fs.mkdirSync(path.join(dir, 'audio'));
  for (const [f, s] of [['index.html', '<html>'], ['app.js', 'x'], ['audio/voice.json', '{}'], ['audio/n-1.mp3', 'mp3'], ['sw.js', 'old']]) fs.writeFileSync(path.join(dir, f), s);
  return dir;
}

// Run the generated worker against stand-ins for the browser's caches and fetch.
function runWorker(src) {
  const handlers = {}, stores = new Map([['tap-luyen-old', new Map()], ['other-site', new Map()]]), log = { added: null, deleted: [] };
  const caches = {
    open: async name => {
      if (!stores.has(name)) stores.set(name, new Map());
      const m = stores.get(name);
      return { addAll: async files => { log.added = files; files.forEach(f => m.set(new URL(f, 'https://a.io/tap-luyen/').href, 'cached ' + f)); },
               match: async (req, opts) => m.get(opts && opts.ignoreSearch ? req.url.split('?')[0] : req.url) };
    },
    keys: async () => [...stores.keys()],
    delete: async k => { log.deleted.push(k); return stores.delete(k); },
  };
  const self = { addEventListener: (t, f) => { handlers[t] = f; }, location: { origin: 'https://a.io' }, skipWaiting: () => { log.skipped = (log.skipped || 0) + 1; } };
  vm.runInNewContext(src, { self, caches, fetch: async req => 'network ' + req.url, URL });
  const fire = async (type, extra = {}) => {
    let waited = null, responded = null;
    handlers[type]({ waitUntil: p => { waited = p; }, respondWith: p => { responded = p; }, ...extra });
    if (waited) await waited;
    return responded ? await responded : undefined;
  };
  return { fire, log, stores };
}

test('the worker lists every built file and its version follows the contents', () => {
  const dir = tmpBuild();
  const files = listFiles(dir);
  assert.deepEqual(files, ['app.js', 'audio/n-1.mp3', 'audio/voice.json', 'index.html']);
  const v1 = versionOf(dir, files);
  fs.writeFileSync(path.join(dir, 'app.js'), 'y');
  assert.notEqual(versionOf(dir, files), v1);
});

test('install keeps every file; activate drops only our old caches; requests are answered from the cache', async () => {
  const files = ['app.js', 'audio/voice.json', 'index.html'];
  const w = runWorker(serviceWorker(files, 'abc'));
  await w.fire('install');
  assert.deepEqual([...w.log.added], ['./', ...files]);          // copied out of the worker's own realm
  await w.fire('activate');
  assert.deepEqual(w.log.deleted, ['tap-luyen-old']);
  assert.ok(w.stores.has(PREFIX + 'abc') && w.stores.has('other-site'));
  const get = url => w.fire('fetch', { request: { method: 'GET', url } });
  assert.equal(await get('https://a.io/tap-luyen/audio/voice.json'), 'cached audio/voice.json');
  assert.equal(await get('https://a.io/tap-luyen/?today=2026-12-10'), 'cached ./');
  assert.equal(await get('https://a.io/tap-luyen/new.js'), 'network https://a.io/tap-luyen/new.js');
  assert.equal(await get('https://cdn.other.io/x.js'), undefined);                 // other sites: left to the browser
  assert.equal(await w.fire('fetch', { request: { method: 'POST', url: 'https://a.io/tap-luyen/app.js' } }), undefined);
});

test('a waiting worker takes over only when the page asks for it', async () => {
  const w = runWorker(serviceWorker(['app.js'], 'abc'));
  await w.fire('install');
  assert.equal(w.log.skipped, undefined);                     // installing alone never replaces the running version
  await w.fire('message', { data: 'something else' });
  assert.equal(w.log.skipped, undefined);
  await w.fire('message', { data: 'skip-waiting' });
  assert.equal(w.log.skipped, 1);
});
