import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { newSeries, reconcile, todayStatus, completeDay, startPause, canPause, dayKind } from '../src/app/schedule.js';
import { addDays } from '../src/app/dates.js';
import { assignLevels, pickExercise, shouldLevelUp, topOf, isHold, isPerSide } from '../src/app/levels.js';
import { buildSession, mainPreview } from '../src/app/session.js';

const P = JSON.parse(fs.readFileSync(new URL('../src/program.json', import.meta.url)));
const D0 = '2026-12-14';

test('day kinds', () => {
  assert.equal(dayKind(P, 1, 1), 'assessment');
  assert.equal(dayKind(P, 2, 1), 'hard');
  assert.equal(dayKind(P, 1, 4), 'light');
  assert.equal(dayKind(P, 1, 7), 'free');
  assert.equal(dayKind(P, 1, 28), 'free');
  assert.equal(dayKind(P, 1, 29), 'test');
  assert.equal(dayKind(P, 1, 30), 'recovery');
});

test('training every day walks through 30 days with free days completing themselves', () => {
  const s = newSeries(1, D0);
  let d = D0, trained = 0;
  for (let i = 0; i < 40 && !s.finished; i++, d = addDays(d, 1)) {
    reconcile(P, s, d);
    const st = todayStatus(P, s, d);
    if (st.state === 'ready') { completeDay(s, d); trained++; }
  }
  assert.ok(s.finished);
  assert.equal(trained, 26);                       // 30 days minus 4 free days
  assert.equal(s.finishedOn, addDays(D0, 29));
});

test('one session per calendar day', () => {
  const s = newSeries(1, D0);
  completeDay(s, D0);
  assert.equal(todayStatus(P, s, D0).state, 'done-today');
});

test('missing up to 3 training days keeps the series, a 4th resets it', () => {
  const s = newSeries(1, D0);
  completeDay(s, D0);                              // day 1 done
  let r = reconcile(P, s, addDays(D0, 4));         // 3 days missed (D0+1..D0+3)
  assert.equal(r.reset, false); assert.equal(r.missed, 3); assert.equal(s.cursor, 2);
  r = reconcile(P, s, addDays(D0, 5));             // 4 days missed
  assert.equal(r.reset, true); assert.equal(s.cursor, 1); assert.equal(s.resets, 1); assert.equal(s.start, addDays(D0, 5));
});

test('a free day in between is not counted as missed', () => {
  const s = newSeries(1, D0);
  let d = D0;
  for (let n = 1; n <= 6; n++, d = addDays(d, 1)) completeDay(s, d);   // days 1-6 done, d is the date of day 7 (free)
  const r = reconcile(P, s, addDays(d, 4));        // free day + 3 missed training days
  assert.equal(r.reset, false); assert.equal(r.missed, 3); assert.equal(s.cursor, 8);
});

test('a 5-day pause is not counted, once per series', () => {
  const s = newSeries(1, D0);
  completeDay(s, D0);
  assert.ok(canPause(s));
  startPause(s, addDays(D0, 1));
  assert.equal(canPause(s), false);
  let r = reconcile(P, s, addDays(D0, 7));         // D0+1..D0+5 paused, D0+6 missed
  assert.equal(r.reset, false); assert.equal(r.missed, 1);
  r = reconcile(P, s, addDays(D0, 10));            // D0+6..D0+9 missed = 4
  assert.equal(r.reset, true);
});

test('starting levels follow the entry test, low-back mode keeps hinge and core at level 1', () => {
  const res = { t_push: 40, t_pull: 5, t_squat: 30, t_core: 90 };
  const lv = assignLevels(P, res, false);
  assert.equal(lv.hpush, 3); assert.equal(lv.vpull, 1); assert.equal(lv.squat, 2); assert.equal(lv.absA, 3);
  const safe = assignLevels(P, res, true);
  assert.equal(safe.absA, 1); assert.equal(safe.hingeA, 1); assert.equal(safe.squat, 2);
});

test('equipment fallbacks', () => {
  const item = P.series[0].days[1].main.find(m => m.key === 'vpull');
  assert.equal(pickExercise(P, item, 2, { bar: false, band: true }).ex, 'band_pulldown');
  assert.equal(pickExercise(P, item, 2, { bar: false, band: false }).ex, 'towel_door_row');
  assert.equal(pickExercise(P, item, 2, { bar: true, band: true }).ex, 'band_pullup');
  const sq = P.series[0].days[2].main.find(m => m.key === 'squat');
  const p = pickExercise(P, sq, 3, { bar: true, band: true, weight: false });
  assert.equal(p.level, 2); assert.equal(p.substituted, true);
});

test('rep helpers and double progression', () => {
  assert.equal(topOf('8-12'), 12); assert.equal(topOf('20-30s/bên'), 30);
  assert.ok(isHold('20-30s')); assert.ok(isPerSide('8-10/bên')); assert.ok(!isHold('8-10/bên'));
  const log = [{ level: 2, results: [12, 12, 12] }, { level: 2, results: [12, 12, 12] }];
  assert.ok(shouldLevelUp(log, 2, 12));
  assert.ok(!shouldLevelUp([{ level: 2, results: [12, 11, 12] }, ...log.slice(1)], 2, 12));
});

test('sessions: every hard day of every series builds with rests and the week-3 extra set', () => {
  const st = { levels: assignLevels(P, { t_push: 40, t_pull: 5, t_squat: 30, t_core: 20 }, true), equipment: { bar: true, band: true } };
  for (const sid of [1, 2, 3]) for (const day of [2, 3, 5, 6]) {
    const s = buildSession(P, st, sid, day);
    assert.equal(s.kind, 'hard');
    assert.ok(s.steps.some(x => x.phase === 'warmup') && s.steps.some(x => x.phase === 'cooldown'));
    assert.ok(s.steps.filter(x => x.type === 'rest').length > 5);
    for (const x of s.steps) if (x.ex) assert.ok(P.exercises[x.ex], x.ex);
  }
  const w1 = buildSession(P, st, 1, 2).steps.filter(x => x.key === 'vpull').length;
  const w3 = buildSession(P, st, 1, 16).steps.filter(x => x.key === 'vpull').length;
  const w4 = buildSession(P, st, 1, 23).steps.filter(x => x.key === 'vpull').length;
  assert.equal(w3, w1 + 1); assert.equal(w4, w1 - 1);
  assert.equal(buildSession(P, st, 1, 4).kind, 'light');
  for (const x of mainPreview(P, st, 1, 2)) assert.ok(x.ex && x.sets > 0, 'preview has no rests');
});
