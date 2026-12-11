#!/usr/bin/env node
// Independent checks on data/program.json: structure, ids, session minutes, 48 h rest rule, weekly volume.
const fs = require('fs');
const path = require('path');
const P = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/program.json'), 'utf8'));
const errors = [];
const err = m => errors.push(m);
const MUSCLES = ['Ngực', 'Vai', 'Tay sau', 'Lưng', 'Tay trước', 'Cẳng tay', 'Đùi trước', 'Mông', 'Đùi sau', 'Bắp chân', 'Bụng', 'Liên sườn', 'Lưng dưới'];
const PATTERNS = ['horizontal_push', 'vertical_push', 'horizontal_pull', 'vertical_pull', 'squat', 'lunge', 'hinge', 'calf', 'core_anti_extension', 'core_anti_rotation', 'core_lateral', 'core_flexion', 'grip', 'mobility', 'stretch', 'cardio', 'skill'];
const EQUIP = ['none', 'mat', 'pullup_bar', 'band', 'rings', 'parallettes', 'chair', 'table', 'backpack', 'wall', 'towel', 'weight', 'ab_wheel'];
const KINDS = ['hard', 'hard', 'hard', 'light', 'hard', 'hard', 'free'];

// --- library
for (const [id, e] of Object.entries(P.exercises)) {
  if (!/^[a-z0-9_]+$/.test(id)) err(`bad id ${id}`);
  for (const k of ['name', 'nameEn', 'pattern', 'lowBack', 'view', 'oneLine']) if (!e[k]) err(`${id}: missing ${k}`);
  if (!PATTERNS.includes(e.pattern)) err(`${id}: pattern ${e.pattern}`);
  [...e.primary, ...e.secondary].forEach(m => { if (!MUSCLES.includes(m)) err(`${id}: muscle ${m}`); });
  e.equipment.forEach(q => { if (!EQUIP.includes(q)) err(`${id}: equipment ${q}`); });
  if (!['safe', 'caution', 'avoid'].includes(e.lowBack)) err(`${id}: lowBack ${e.lowBack}`);
  if (e.lowBack !== 'safe' && !e.lowBackNote) err(`${id}: caution without lowBackNote`);
  if (!['side', 'front'].includes(e.view)) err(`${id}: view`);
}
const ex = id => { if (!P.exercises[id]) { err(`unknown exercise ${id}`); return { primary: [], secondary: [], lowBack: 'safe' }; } return P.exercises[id]; };
for (const [id, r] of Object.entries(P.routines)) {
  const sec = r.items.reduce((a, it) => a + it.sec * (it.perSide ? 2 : 1), 0);
  r.items.forEach(it => ex(it.ex));
  if (Math.round(sec / 60) !== r.totalMin) err(`routine ${id}: totalMin ${r.totalMin} vs ${sec / 60}`);
  if (r.kind === 'warmup' || r.kind === 'cooldown') { if (sec < 270 || sec > 375) err(`routine ${id}: ${sec}s not 4.5-6.25 min`); }
  if (r.kind === 'light' && (r.totalMin < 25 || r.totalMin > 35)) err(`light routine ${id}: ${r.totalMin} min`);
  if (r.kind === 'cooldown') r.items.forEach(it => { if (ex(it.ex).pattern !== 'stretch') err(`cooldown ${id}: ${it.ex} is not a stretch`); if (it.sec < 15 || it.sec > 30) err(`cooldown ${id}: ${it.ex} hold ${it.sec}s`); });
}

// --- timing
const tempoSec = t => Math.max(3.5, String(t || '').split('-').reduce((a, x) => a + (Number(x) || 0), 0));
function workSec(reps, tempo) {
  const perSide = /\/bên/.test(reps); const r = reps.replace('/bên', ''); const hold = /s$/.test(r);
  const top = Number(r.replace('s', '').split('-').pop());
  if (!(top > 0)) err(`bad reps ${reps}`);
  return (hold ? top : top * tempoSec(tempo)) * (perSide ? 2 : 1);
}
function minutes(d, level, delta) {
  if (d.kind === 'free') return 0;
  if (d.kind === 'light') return P.routines[d.lightRoutine].totalMin;
  let sec = 0; const seen = new Set();
  for (const it of d.main) {
    if (seen.has(it.slot)) continue;
    const sets = Math.max(2, it.sets + (it.wave ? delta : 0));
    const w = x => workSec(x.levels.find(l => l.level === level).reps, x.tempo);
    if (it.pairWith) {
      const p = d.main.find(x => x.slot === it.pairWith);
      if (!p || p.pairWith !== it.slot) { err(`pair broken: ${it.slot}`); continue; }
      if (p.sets !== it.sets) err(`pair sets differ: ${it.slot}/${p.slot}`);
      seen.add(p.slot); sec += sets * (w(it) + w(p) + Math.max(it.restSec, p.restSec));
    } else sec += sets * (w(it) + it.restSec);
    seen.add(it.slot);
  }
  return P.routines[d.warmup].totalMin + P.routines[d.cooldown].totalMin + sec / 60 + d.finisher.minutes + 0.5 * d.main.length;
}

if (P.series.length !== 3) err('need 3 series');
if (P.weeklySplit.length !== 7) err('weeklySplit needs 7 days');
console.log('SESSION MINUTES  (level 1 / 2 / 3; each = base | peak week | deload week)');
for (const s of P.series) {
  if (s.days.length !== 7 || s.weeks.length !== 4) err(`series ${s.id}: days/weeks`);
  s.days.forEach((d, i) => {
    if (d.kind !== KINDS[i]) err(`series ${s.id} day ${d.day}: kind ${d.kind}`);
    if (d.kind === 'light') { if (!P.routines[d.lightRoutine]) err(`series ${s.id}: light routine missing`); console.log(`  S${s.id} D${d.day} light: ${P.routines[d.lightRoutine].totalMin} min`); return; }
    if (d.kind !== 'hard') return;
    if (!P.routines[d.warmup] || !P.routines[d.cooldown]) err(`series ${s.id} day ${d.day}: routine missing`);
    const slotNames = new Set();
    d.main.forEach(it => {
      if (slotNames.has(it.slot)) err(`S${s.id} D${d.day}: duplicate slot name ${it.slot}`); slotNames.add(it.slot);
      if (it.levels.length !== 3) err(`S${s.id} D${d.day} ${it.slot}: needs 3 levels`);
      it.levels.forEach(l => { const e = ex(l.ex); if (e.lowBack === 'avoid') err(`avoid exercise used: ${l.ex}`); if (s.id === 1 && l.level === 1 && e.lowBack !== 'safe') err(`S1 level 1 uses caution exercise ${l.ex}`); });
      if (it.restSec < 30 || it.restSec > 120) err(`S${s.id} D${d.day} ${it.slot}: rest ${it.restSec}`);
    });
    (d.finisher.items || []).forEach(it => ex(it.ex));
    const cells = [1, 2, 3].map(lv => { const b = minutes(d, lv, 0), p = minutes(d, lv, 1), dl = minutes(d, lv, -1);
      if (b < 30 || b > 45) err(`S${s.id} D${d.day} L${lv}: base ${b.toFixed(1)} min`);
      if (p > 45.5) err(`S${s.id} D${d.day} L${lv}: peak ${p.toFixed(1)} min`);
      if (dl < 29.5) err(`S${s.id} D${d.day} L${lv}: deload ${dl.toFixed(1)} min`);
      return `${b.toFixed(0)}|${p.toFixed(0)}|${dl.toFixed(0)}`; });
    const stored = Math.round(minutes(d, 2, 0));
    if (Math.abs(stored - d.estMin) > 1) err(`S${s.id} D${d.day}: stored estMin ${d.estMin} vs ${stored}`);
    console.log(`  S${s.id} D${d.day} ${d.title.split(':')[0].padEnd(28)} ${cells.join('   ')}`);
  });
}

// --- rest matrix, every level
console.log('\nREST BETWEEN HARD EXPOSURES (hours, worst case over all series and levels; primary muscles)');
for (const m of MUSCLES) {
  let worst = 999; const dayset = new Set();
  for (const s of P.series) for (const lv of [1, 2, 3]) {
    const ds = s.days.filter(d => d.kind === 'hard' && d.main.some(it => ex(it.levels.find(l => l.level === lv).ex).primary.includes(m))).map(d => d.day);
    ds.forEach(d => dayset.add(d));
    if (!ds.length) { err(`S${s.id} L${lv}: ${m} never trained as primary`); continue; }
    ds.forEach((d, i) => { const next = ds[(i + 1) % ds.length]; const g = ((next - d + 7) % 7 || 7) * 24; worst = Math.min(worst, g); });
  }
  if (worst < 48) err(`${m}: only ${worst} h between hard days`);
  const stored = P.restMatrix.find(r => r.muscle === m);
  if (!stored || stored.minGapHours !== worst) err(`${m}: stored gap ${stored && stored.minGapHours} vs ${worst}`);
  console.log(`  ${m.padEnd(10)} days ${[...dayset].sort().join(',').padEnd(8)} min gap ${worst} h`);
}
// light day must not contain strength patterns at hard effort: only mobility/stretch/skill/cardio or the McGill items
for (const [id, r] of Object.entries(P.routines)) if (r.kind === 'light') r.items.forEach(it => { const p = ex(it.ex).pattern; if (!['mobility', 'stretch', 'skill', 'cardio', 'core_lateral', 'core_anti_rotation', 'hinge', 'grip'].includes(p)) err(`light routine ${id}: ${it.ex} (${p})`); });

// --- weekly volume
console.log('\nWEEKLY HARD SETS PER MUSCLE (primary only, base week): level 1 / 2 / 3');
for (const s of P.series) {
  const rows = MUSCLES.map(m => {
    const v = [1, 2, 3].map(lv => s.days.reduce((a, d) => a + d.main.reduce((b, it) => b + (ex(it.levels.find(l => l.level === lv).ex).primary.includes(m) ? it.sets : 0), 0), 0));
    return `${m} ${v.join('/')}`;
  });
  console.log(`  S${s.id}: ${rows.join(' · ')}`);
  const sum = (pats, re) => s.days.reduce((a, d) => a + d.main.reduce((b, it) => b + (pats.includes(it.pattern) && re.test(it.slot) ? it.sets : 0), 0), 0);
  const pushMain = sum(['horizontal_push', 'vertical_push'], /^Đẩy/), pullMain = sum(['horizontal_pull', 'vertical_pull'], /^Kéo/);
  const pushAll = sum(['horizontal_push', 'vertical_push'], /./), pullAll = sum(['horizontal_pull', 'vertical_pull'], /./);
  console.log(`      main push sets ${pushMain} vs main pull sets ${pullMain} | with accessories: push ${pushAll} vs pull ${pullAll}`);
  if (pullMain < pushMain || pullAll < pushAll) err(`S${s.id}: pull volume below push volume`);
}
console.log(`\nexercises: ${Object.keys(P.exercises).length}, routines: ${Object.keys(P.routines).length}`);
const used = new Set(); P.series.forEach(s => s.days.forEach(d => { d.main.forEach(it => it.levels.forEach(l => used.add(l.ex))); (d.finisher.items || []).forEach(i => used.add(i.ex)); })); Object.values(P.routines).forEach(r => r.items.forEach(i => used.add(i.ex)));
const unused = Object.keys(P.exercises).filter(id => !used.has(id));
console.log(`unused exercises: ${unused.join(', ') || 'none'}`);
if (errors.length) { console.log(`\nFAILED: ${errors.length} problem(s)`); errors.forEach(e => console.log('  - ' + e)); process.exit(1); }
console.log('\nALL CHECKS PASSED');
