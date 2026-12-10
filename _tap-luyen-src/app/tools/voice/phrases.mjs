// Writes every voice clip the app can play, as { key: text }, to stdout.
// node tools/voice/phrases.mjs > /tmp/phrases.json
import fs from 'node:fs';
import { buildSession, warmupSession, lessonSession } from '../../src/app/session.js';
import { voiceKeys } from '../../src/app/run.js';

const P = JSON.parse(fs.readFileSync(new URL('../../src/program.json', import.meta.url)));

const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
// Vietnamese number words for 0-999: 21 "hai mươi mốt", 15 "mười lăm", 105 "một trăm linh năm".
export function words(n) {
  if (n < 10) return DIGITS[n];
  if (n < 100) {
    const t = Math.floor(n / 10), u = n % 10;
    const head = t === 1 ? 'mười' : DIGITS[t] + ' mươi';
    if (!u) return head;
    const tail = u === 1 && t > 1 ? 'mốt' : u === 5 ? 'lăm' : u === 4 && t > 1 ? 'tư' : DIGITS[u];
    return head + ' ' + tail;
  }
  const h = Math.floor(n / 100), r = n % 100;
  if (!r) return DIGITS[h] + ' trăm';
  return DIGITS[h] + ' trăm ' + (r < 10 ? 'linh ' + DIGITS[r] : words(r));
}
const cap = s => s[0].toUpperCase() + s.slice(1);
// Words the voice would misread, spelled the way it should say them. VieNeu reads English words (Plank, Squat,
// Dead bug) in English, the way they are said in a gym, but reads "McGill" letter by letter and "balo" in English.
const SAY_AS = [
  [/\bMcGill\b/g, 'Mắc Gill'], [/\bBulgaria\b/g, 'Bun ga ri'], [/\bbalo\b/g, 'ba lô'],
  [/chữ T\b/g, 'chữ tê'], [/chữ W\b/g, 'chữ vê kép'],
];
export const speakable = s => SAY_AS.reduce((t, [re, w]) => t.replace(re, w), s);
// 45 -> "bốn mươi lăm giây", 90 -> "một phút ba mươi giây", 900 -> "mười lăm phút"
function duration(sec) {
  const m = Math.floor(sec / 60), r = sec % 60;
  return [m ? words(m) + ' phút' : '', r ? words(r) + ' giây' : ''].filter(Boolean).join(' ');
}

const keys = new Set();
const eqs = [{ bar: true, band: true, weight: true, rings: true }, { bar: false, band: false }, { bar: false, band: true }, { bar: true, band: false }];
for (const eq of eqs) for (let lv = 1; lv <= 3; lv++) {
  const levels = new Proxy({}, { get: () => lv });
  for (const s of P.series) for (let d = 1; d <= 30; d++) voiceKeys(buildSession(P, { levels, equipment: eq }, s.id, d)).forEach(k => keys.add(k));
  voiceKeys(lessonSession(P, eq)).forEach(k => keys.add(k));
}
voiceKeys(warmupSession(P)).forEach(k => keys.add(k));
for (const id of Object.keys(P.exercises)) keys.add('ex_' + id);   // the library can show any of them
keys.add('nghi');

const out = {};
for (const k of [...keys].sort()) {
  if (k.startsWith('ex_')) out[k] = speakable(P.exercises[k.slice(3)].name) + '.';
  else if (/^lan_\d+$/.test(k)) out[k] = cap(words(Number(k.slice(4)))) + ' lần.';
  else if (/^giay_\d+$/.test(k)) out[k] = cap(duration(Number(k.slice(5)))) + '.';
  else if (/^nghi_\d+$/.test(k)) out[k] = 'Nghỉ ' + duration(Number(k.slice(5))) + '.';
  else out[k] = { tiep_theo: 'Tiếp theo.', bat_dau: 'Bắt đầu!', doi_ben: 'Đổi bên.', hoan_thanh: 'Hoàn thành buổi tập. Làm tốt lắm!', nghi: 'Nghỉ.' }[k];
  if (!out[k]) throw new Error('no text for ' + k);
}
process.stdout.write(JSON.stringify(out, null, 1));
