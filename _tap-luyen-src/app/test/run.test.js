import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRun, buildPlan, voiceKeys, targetKeys, repsLabel, PREP_FIRST, PREP_TIMED } from '../src/app/run.js';
import { buildSession, lessonSession } from '../src/app/session.js';
import { assignLevels } from '../src/app/levels.js';

const P = JSON.parse(fs.readFileSync(new URL('../src/program.json', import.meta.url)));
const ST = { levels: assignLevels(P, { t_push: 20, t_pull: 10, t_squat: 30, t_core: 40 }, false), equipment: { bar: true, band: true } };
const S = buildSession(P, ST, 1, 2);
const has = (ev, k, v) => ev.some(e => (k === 'say' ? e.say && e.say.includes(v) : e[k] === v));

// Drive a run to the end: tap "Xong" on every reps step, let every clock run out.
function walk(run, t = 0, onStep) {
  let ev = run.started ? [] : run.start(t), guard = 0;
  while (!run.finished && guard++ < 100000) {
    const v = run.view(t);
    if (onStep) onStep(v, t);
    if (v.kind === 'work' && v.step.type === 'reps') { t += 30000; ev = ev.concat(run.done(t)); }
    else { t += 250; ev = ev.concat(run.tick(t)); }
  }
  return { ev, t };
}

test('plan: prepare before the first exercise and after non-rest steps, never right after a rest', () => {
  const plan = buildPlan(S.steps);
  assert.equal(plan[0].kind, 'prep'); assert.equal(plan[0].sec, PREP_FIRST);
  plan.forEach((p, k) => { if (p.kind === 'prep') assert.notEqual((plan[k - 1] || {}).kind, 'rest'); });
  const firstWarm = plan.filter(p => p.kind === 'prep' && S.steps[p.i].phase === 'warmup');
  assert.equal(firstWarm[1].sec, PREP_TIMED);
  const firstMain = plan.find(p => S.steps[p.i].phase === 'main');
  assert.equal(firstMain.kind, 'prep'); assert.equal(firstMain.sec, PREP_FIRST);
});

test('a whole session runs to the end with sounds and a result for every main set', () => {
  const run = createRun(S);
  const { ev } = walk(run);
  assert.ok(run.finished);
  assert.ok(has(ev, 'beep', 'go') && has(ev, 'beep', 'rest') && has(ev, 'beep', 'tick') && has(ev, 'beep', 'done'));
  assert.ok(has(ev, 'say', 'hoan_thanh') && has(ev, 'say', 'tiep_theo'));
  const sum = run.summary();
  const mainSets = S.steps.filter(s => s.phase === 'main' && s.type !== 'rest').length;
  assert.equal(sum.sets.length, mainSets);
  assert.ok(sum.completed);
  for (const k of sum.byKey) assert.equal(k.results.length, S.steps.filter(s => s.key === k.key && s.ex === k.ex).length);
  // each exercise carries its unit, so the result screen can say "30 · 30 giây" or "10 · 10 lần"
  for (const k of sum.byKey) assert.equal(k.unit, S.steps.find(s => s.key === k.key).type === 'reps' ? 'lần' : 'giây');
  assert.ok(sum.byKey.some(k => k.unit === 'giây') && sum.byKey.some(k => k.unit === 'lần'));
});

test('reps: the first guess is the top of the range, then the previous set, and can be adjusted during the rest', () => {
  const run = createRun(S);
  let t = 0; run.start(t);
  while (!(run.view(t).kind === 'work' && run.view(t).step.type === 'reps')) { t += 250; run.tick(t); }
  const step = run.view(t).step;
  run.done(t += 20000);
  const v = run.view(t);
  assert.ok(v.log); assert.equal(v.log.value, Number(step.reps.split('-').pop()));
  run.adjust(-2); run.adjust(-1);
  assert.equal(run.view(t).log.value, v.log.value - 3);
  // next set of the same exercise starts from the adjusted value
  while (!(run.view(t).kind === 'work' && run.view(t).step.key === step.key && run.view(t).step.set === 2)) { t += 250; run.tick(t); if (run.view(t).kind === 'work' && run.view(t).step.type === 'reps' && run.view(t).step.key !== step.key) run.done(t); }
  run.done(t += 20000);
  assert.equal(run.lastLog().value, v.log.value - 3);
});

test('last session results seed the guess', () => {
  const first = S.steps.find(s => s.type === 'reps');
  const run = createRun(S, { lastResults: { [first.key]: 7 } });
  let t = 0; run.start(t);
  while (!(run.view(t).kind === 'work' && run.view(t).step.type === 'reps')) { t += 250; run.tick(t); }
  run.done(t);
  assert.equal(run.lastLog().value, 7);
});

test('rest: +15 seconds, skip, and the next exercise is announced 10 seconds before the end', () => {
  const run = createRun(S);
  let t = 0; run.start(t);
  while (run.view(t).kind !== 'rest') { t += 250; run.tick(t); if (run.view(t).kind === 'work' && run.view(t).step.type === 'reps') run.done(t); }
  const len = run.view(t).length;
  run.addRest(t);
  assert.equal(run.view(t).length, len + 15);
  let ev = [];
  const start = t;
  while (t - start < (len + 15 - 9) * 1000) { t += 250; ev = ev.concat(run.tick(t)); }
  assert.ok(has(ev, 'say', 'tiep_theo'));
  assert.equal(run.view(t).kind, 'rest');
  run.done(t);
  assert.equal(run.view(t).kind, 'work');
});

test('pause stops the clock and is not counted as training time', () => {
  const run = createRun(S);
  run.start(0);
  run.tick(3000);
  run.pause(3000);
  assert.deepEqual(run.tick(60000), []);
  assert.equal(run.view(60000).left, PREP_FIRST - 3);
  run.resume(60000);
  assert.equal(run.view(61000).left, PREP_FIRST - 4);
  const { t } = walk(run, 61000);
  assert.equal(run.summary().activeSec, Math.round((t - 57000) / 1000));
});

test('per-side holds and timed moves say "đổi bên" halfway; a hold ended early logs the seconds per side', () => {
  const lesson = lessonSession(P, { bar: true, band: true });
  const run = createRun(lesson);
  let t = 0, said = false;
  run.start(t);
  while (!run.finished) {
    t += 250;
    const ev = run.tick(t);
    if (has(ev, 'say', 'doi_ben')) said = true;
  }
  assert.ok(said);
  const hold = { type: 'hold', ex: 'side_plank', reps: '20-30s/bên', perSide: true, phase: 'main', key: 'absX', set: 1, sets: 1 };
  const r2 = createRun({ steps: [hold] });
  r2.start(0); r2.done(10000);              // prep over
  r2.done(10000 + 40000);                   // 40 s held over two sides
  assert.equal(r2.results[0].value, 20);
});

test('skip and back', () => {
  const run = createRun(S);
  let t = 0; run.start(t);
  run.done(t);                               // skip the prep
  const first = run.view(t).step;
  run.skip(t += 1000);
  run.back(t += 1000);                       // back to the first exercise
  assert.equal(run.view(t).step, first);
  assert.equal(run.results[0], null);
});

test('voice keys and labels', () => {
  const keys = voiceKeys(S);
  for (const k of ['tiep_theo', 'bat_dau', 'hoan_thanh', 'doi_ben']) assert.ok(keys.includes(k));
  for (const s of S.steps) if (s.ex) assert.ok(keys.includes('ex_' + s.ex));
  assert.equal(repsLabel({ type: 'reps', reps: '8-12' }), '8–12 lần');
  assert.equal(repsLabel({ type: 'hold', reps: '20-30s/bên', perSide: true }), '20–30 giây mỗi bên');
  assert.equal(repsLabel({ type: 'timed', sec: 30, perSide: true }), '30 giây mỗi bên');
});

test('a target is one clip, number and unit together', () => {
  assert.deepEqual(targetKeys({ type: 'reps', reps: '8-12' }), ['lan_12']);
  assert.deepEqual(targetKeys({ type: 'hold', reps: '20-30s/bên', perSide: true }), ['giay_30']);
  assert.deepEqual(targetKeys({ type: 'timed', sec: 90 }), ['giay_90']);
});
