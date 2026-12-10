import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const app = new URL('..', import.meta.url).pathname;
const phrases = JSON.parse(execFileSync(process.execPath, [app + 'tools/voice/phrases.mjs'], { encoding: 'utf8' }));

test('number words and targets read as one phrase', () => {
  assert.equal(phrases.lan_12, 'Mười hai lần.');
  assert.equal(phrases.giay_45, 'Bốn mươi lăm giây.');
  assert.equal(phrases.giay_60, 'Một phút.');
  assert.equal(phrases.nghi_90, 'Nghỉ một phút ba mươi giây.');
  assert.equal(phrases.ex_mcgill_curl_up, 'Gập bụng Mắc Gill.');
});

test('every clip the app can ask for is recorded', { skip: !fs.existsSync(app + 'src/audio/voice.json') }, () => {
  const manifest = JSON.parse(fs.readFileSync(app + 'src/audio/voice.json', 'utf8'));
  assert.deepEqual(Object.keys(manifest).sort(), Object.keys(phrases).sort());
  for (const file of Object.values(manifest)) assert.ok(fs.existsSync(app + 'src/audio/' + file), file);
});
