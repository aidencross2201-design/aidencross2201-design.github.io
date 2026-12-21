// Series calendar rules.
// - A series has 30 days done in order, at most one day per calendar day.
// - Days 7, 14, 21 and 28 are free days; they complete themselves.
// - Missing more than 3 training days in a row (free days and paused days not counted) sends the series back to day 1.
// - Once per series the trainee may pause for up to 5 days.
// - A free day that comes up when the trainee already had a day without training in the last 3 days counts as
//   taken on that day, so the next session can be done today (they can still choose to rest today instead).
import { addDays, diffDays } from './dates.js';

export const SERIES_LEN = 30, MAX_MISSED = 3, PAUSE_DAYS = 5, REST_CREDIT_DAYS = 3;

export const templateDay = n => ((n - 1) % 7) + 1;
export const weekOf = n => Math.min(4, Math.ceil(n / 7));

export function dayKind(program, seriesId, n) {
  if (n === 29) return 'test';
  if (n === 30) return 'recovery';
  if (seriesId === 1 && n === 1) return 'assessment';
  return program.series[seriesId - 1].days[templateDay(n) - 1].kind;
}

export function newSeries(id, start) {
  return { id, start, cursor: 1, lastDone: addDays(start, -1), done: {}, pause: null, pauseUsed: false, resets: 0, finished: false };
}

function inPause(s, d) { return s.pause && d >= s.pause.start && d <= s.pause.end; }

// Bring the series up to date with the calendar. Mutates s and returns what happened.
export function reconcile(program, s, today) {
  const out = { missed: 0, reset: false, autoFree: [] };
  if (!s || s.finished) return out;
  let missed = 0;
  for (let d = addDays(s.lastDone, 1); diffDays(d, today) > 0; d = addDays(d, 1)) {
    if (inPause(s, d)) continue;
    if (dayKind(program, s.id, s.cursor) === 'free') {
      s.done[s.cursor] = { date: d, auto: true };
      out.autoFree.push(s.cursor);
      s.cursor++;
      s.lastDone = d;
    } else missed++;
  }
  if (s.pause && today > s.pause.end) s.pause = null;
  if (missed > MAX_MISSED) {
    const resets = s.resets + 1;
    Object.assign(s, newSeries(s.id, today), { resets });
    out.reset = true;
  } else out.missed = missed;
  return out;
}

// The latest of the last REST_CREDIT_DAYS days (within the series) on which no session was done, or null.
export function recentRestDay(s, today) {
  for (let k = 1; k <= REST_CREDIT_DAYS; k++) {
    const d = addDays(today, -k);
    if (d < s.start) break;
    if (!Object.values(s.done).some(x => x.date === d && !x.auto)) return d;
  }
  return null;
}

// What can be done today. A free day completes itself: today, or on a recent day already rested.
export function todayStatus(program, s, today) {
  if (!s) return { state: 'none' };
  if (s.finished) return { state: 'finished' };
  if (s.lastDone === today) {
    const free = Object.values(s.done).some(x => x.date === today && x.auto);
    const out = { state: free ? 'free-today' : 'done-today', next: s.cursor, nextKind: dayKind(program, s.id, s.cursor) };
    if (out.nextKind === 'free' && s.cursor < SERIES_LEN) {          // tomorrow's free day will already count as rested
      const rested = recentRestDay(s, addDays(today, 1));
      if (rested) Object.assign(out, { next: s.cursor + 1, nextKind: dayKind(program, s.id, s.cursor + 1), creditFree: { day: s.cursor, rested } });
    }
    return out;
  }
  if (dayKind(program, s.id, s.cursor) === 'free') {
    const rested = recentRestDay(s, today);
    if (!rested) {
      s.done[s.cursor] = { date: today, auto: true };
      s.cursor++;
      s.lastDone = today;
      return { state: 'free-today', next: s.cursor, nextKind: dayKind(program, s.id, s.cursor) };
    }
    s.done[s.cursor] = { date: rested, auto: true, early: true };
    s.earlyFree = { day: s.cursor, rested, on: today };
    s.cursor++;
  }
  const out = { state: 'ready', day: s.cursor, kind: dayKind(program, s.id, s.cursor) };
  if (s.earlyFree && s.earlyFree.on === today) out.earlyFree = s.earlyFree;
  return out;
}

// After a free day was counted early, the trainee may still rest today: today becomes that free day.
export function restTodayInstead(s, today) {
  const e = s.earlyFree;
  if (!e || e.on !== today || s.lastDone === today) return false;
  s.done[e.day] = { date: today, auto: true };
  s.lastDone = today;
  s.earlyFree = null;
  return true;
}

export function completeDay(s, today, info = {}) {
  s.done[s.cursor] = { date: today, ...info };
  s.lastDone = today;
  if (s.pause) s.pause = null;
  if (s.cursor >= SERIES_LEN) { s.finished = true; s.finishedOn = today; }
  else s.cursor++;
}

export const canPause = s => !!s && !s.finished && !s.pauseUsed && !s.pause;

export function startPause(s, today) {
  s.pause = { start: today, end: addDays(today, PAUSE_DAYS - 1) };
  s.pauseUsed = true;
  if (s.lastDone < addDays(today, -1)) s.lastDone = addDays(today, -1);   // earlier missed days are forgiven
}

export function nextSeriesId(s) { return s && s.finished && s.id < 3 ? s.id + 1 : null; }
