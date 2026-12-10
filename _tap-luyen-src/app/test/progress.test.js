import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { defaultState } from '../src/app/store.js';
import * as prog from '../src/app/progress.js';
import { todayStatus } from '../src/app/schedule.js';
import { buildSession } from '../src/app/session.js';
import { createRun } from '../src/app/run.js';
import { addDays } from '../src/app/dates.js';
import { targets, trendAdvice, bmr } from '../src/app/nutrition.js';

const P = JSON.parse(fs.readFileSync(new URL('../src/program.json', import.meta.url)));
const D0 = '2026-12-14';

function fresh() {
  const st = defaultState();
  st.profile = { sex: 'nam', age: 30, height: 170, weight: 80, goal: 'giam_mo', backSafe: false };
  prog.startFirstSeries(st, D0);
  prog.finishAssessment(P, st, { t_push: 12, t_pull: 9, t_squat: 30, t_core: 40 }, D0);
  return st;
}

// Run a whole session, logging every reps set at `value(step)`.
function train(st, day, date, value) {
  const s = buildSession(P, st, st.series.id, day);
  const run = createRun(s);
  let t = 0; run.start(t);
  while (!run.finished) {
    const v = run.view(t);
    if (v.kind === 'work' && v.step.type === 'reps') { run.done(t); run.adjust(value(v.step) - run.lastLog().value); }
    else { t += 500; run.tick(t); }
  }
  return prog.recordSession(P, st, s, run.summary(), date);
}

test('entry test sets levels and the session is recorded with history and logs', () => {
  const st = fresh();
  assert.equal(st.levels.hpush, 2);
  prog.recordSession(P, st, { kind: 'assessment', title: 'Học kỹ thuật', seriesId: 1, dayNum: 1 }, null, D0);
  assert.equal(st.series.cursor, 2);
  const r = train(st, 2, addDays(D0, 1), () => 1);
  assert.equal(r.levelUps.length, 0);
  assert.equal(st.history.length, 2);
  assert.ok(Object.keys(st.slotLog).length > 2);
  assert.equal(todayStatus(P, st.series, addDays(D0, 1)).state, 'done-today');
});

test('hitting the top of the range twice moves the exercise up a level', () => {
  const st = fresh();
  prog.recordSession(P, st, { kind: 'assessment', title: '', seriesId: 1, dayNum: 1 }, null, D0);
  const top = s => Number(String(s.reps).replace('/bên', '').split('-').pop());
  train(st, 2, addDays(D0, 1), top);                // day 2: pull day
  const before = st.levels.vpull;
  for (let d = 3; d <= 8; d++) { const date = addDays(D0, d - 1); if (todayStatus(P, st.series, date).state === 'ready') train(st, st.series.cursor, date, top); }
  train(st, st.series.cursor, addDays(D0, 8), top); // day 9: pull day again
  assert.equal(st.levels.vpull, before + 1);
  assert.ok(st.notices.some(n => n.kind === 'levelup' && n.key === 'vpull'));
  assert.equal(prog.lastResults(st).vpull > 0, true);
});

test('low-back care puts hinge and core back to level 1', () => {
  const st = fresh();
  st.levels.absA = 3; st.levels.hingeA = 2; st.levels.hpush = 3;
  const ch = prog.setBackSafe(P, st, true);
  assert.ok(ch.includes('absA') && ch.includes('hingeA'));
  assert.equal(st.levels.absA, 1); assert.equal(st.levels.hpush, 3);
});

test('measurements and nutrition targets', () => {
  const st = fresh();
  prog.addMeasurement(st, D0, { weight: 80 });
  prog.addMeasurement(st, D0, { weight: 79.5, waist: 90 });
  assert.equal(st.measurements.length, 1);
  assert.equal(prog.currentWeight(st), 79.5);
  assert.equal(Math.round(bmr({ sex: 'nam', age: 30, height: 170, weight: 80 })), 1718);
  const t = targets(st.profile, 80);
  assert.equal(t.tdee, 2580); assert.equal(t.kcal, 2060); assert.equal(t.protein, 160);
  assert.ok(t.carbs > 0 && t.fat >= 64);
  assert.equal(targets({ ...st.profile, age: null }, 80), null);
  const flat = [{ date: D0, weight: 80 }, { date: addDays(D0, 14), weight: 80 }];
  assert.match(trendAdvice(flat, 'giam_mo').text, /Bớt/);
  const fast = [{ date: D0, weight: 80 }, { date: addDays(D0, 14), weight: 77 }];
  assert.match(trendAdvice(fast, 'giam_mo').text, /Thêm/);
});

test('finishing a series and starting the next', () => {
  const st = fresh();
  let d = D0;
  for (let i = 0; i < 40 && !st.series.finished; i++, d = addDays(d, 1)) {
    prog.catchUp(P, st, d);
    if (todayStatus(P, st.series, d).state === 'ready') prog.recordSession(P, st, { kind: 'x', title: '' }, null, d);
  }
  assert.ok(st.series.finished);
  assert.equal(st.seriesDone.length, 1);
  prog.startNext(st, d);
  assert.equal(st.series.id, 2); assert.equal(st.series.cursor, 1);
});
