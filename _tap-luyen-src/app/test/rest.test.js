// The free day counts as taken when the trainee already rested in the last 3 days.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { newSeries, reconcile, todayStatus, completeDay, restTodayInstead } from '../src/app/schedule.js';
import { addDays } from '../src/app/dates.js';

const P = JSON.parse(fs.readFileSync(new URL('../src/program.json', import.meta.url)));
const MON = '2026-12-14';                     // a Monday: day 1 Monday ... day 6 Saturday, day 7 Sunday (free)
const day = n => addDays(MON, n);             // day(0) = Monday 14, day(5) = Saturday 19, day(6) = Sunday 20
function open(s, d) { reconcile(P, s, d); return todayStatus(P, s, d); }
function trainDays1to5() { const s = newSeries(2, MON); for (let i = 0; i < 5; i++) { assert.equal(open(s, day(i)).state, 'ready'); completeDay(s, day(i)); } return s; }

test('the example: Saturday skipped, Sunday rested, Monday does day 6, Tuesday goes straight to day 8', () => {
  const s = trainDays1to5();
  // Saturday and Sunday: nothing done
  assert.equal(open(s, day(7)).day, 6);       // Monday: day 6 is waiting
  completeDay(s, day(7));
  const tue = open(s, day(8));
  assert.equal(tue.state, 'ready');
  assert.equal(tue.day, 8);                   // the free day 7 is counted as taken on Sunday
  assert.equal(tue.earlyFree.day, 7);
  assert.equal(tue.earlyFree.rested, day(6));
  assert.equal(s.done[7].date, day(6));
  completeDay(s, day(8));
  assert.equal(open(s, day(9)).day, 9);
});

test('no rest in the last 3 days: the free day stays a free day, also when the app is opened again', () => {
  const s = trainDays1to5();
  open(s, day(5)); completeDay(s, day(5));     // Saturday: day 6
  assert.equal(open(s, day(6)).state, 'free-today');
  assert.equal(open(s, day(6)).state, 'free-today');
  assert.equal(open(s, day(7)).day, 8);
});

test('a rest 4 or more days before the free day does not count', () => {
  const s = newSeries(2, MON);
  open(s, day(0)); completeDay(s, day(0));    // Monday day 1, Tuesday missed
  for (let i = 2; i <= 6; i++) { assert.equal(open(s, day(i)).state, 'ready'); completeDay(s, day(i)); }   // days 2-6, Wednesday to Sunday
  assert.equal(open(s, day(7)).state, 'free-today');   // Monday: the free day
});

test('the trainee can still rest today', () => {
  const s = trainDays1to5();
  open(s, day(7)); completeDay(s, day(7));
  assert.equal(open(s, day(8)).day, 8);
  assert.ok(restTodayInstead(s, day(8)));
  assert.equal(s.done[7].date, day(8));
  assert.equal(open(s, day(8)).state, 'free-today');
  assert.equal(open(s, day(9)).day, 8);       // Wednesday: day 8
});

test('missing days still counts towards the reset after a counted free day', () => {
  const s = trainDays1to5();
  open(s, day(7)); completeDay(s, day(7));
  open(s, day(8));                             // Tuesday: day 8 offered, not done
  const r = reconcile(P, s, day(13));          // Tuesday to Saturday missed: 5 days
  assert.equal(r.reset, true);
});

test('right after training day 6 on Monday, the Today card already shows day 8 for tomorrow', () => {
  const s = trainDays1to5();
  open(s, day(7)); completeDay(s, day(7));
  const st = todayStatus(P, s, day(7));
  assert.equal(st.state, 'done-today');
  assert.equal(st.next, 8);
  assert.deepEqual(st.creditFree, { day: 7, rested: day(6) });
});

test('when no rest is recent, tomorrow stays the free day', () => {
  const s = trainDays1to5();
  open(s, day(5)); completeDay(s, day(5));     // Saturday: day 6
  const st = todayStatus(P, s, day(5));
  assert.equal(st.next, 7);
  assert.equal(st.creditFree, undefined);
});
