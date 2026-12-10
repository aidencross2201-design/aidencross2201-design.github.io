// What happens to the saved state when the trainee tests, trains, pauses or changes settings. No DOM here.
import { newSeries, reconcile, completeDay, nextSeriesId, startPause, canPause } from './schedule.js';
import { assignLevels, shouldLevelUp, topOf } from './levels.js';

const BACK_SENSITIVE = ['hinge', 'core_anti_extension', 'core_anti_rotation', 'core_lateral', 'core_flexion'];

// key -> movement pattern, from the programme days.
export function keyPatterns(program) {
  const m = {};
  for (const s of program.series) for (const d of s.days) for (const it of d.main) m[it.key] = it.pattern;
  return m;
}

// Every key used in a series, with its slot name, for showing levels.
export function seriesKeys(program, seriesId) {
  const seen = new Map();
  for (const d of program.series[seriesId - 1].days) for (const it of d.main) if (!seen.has(it.key)) seen.set(it.key, it);
  return [...seen.values()];
}

export function startFirstSeries(st, today) {
  st.series = newSeries(1, today);
  return st.series;
}

// Bring the calendar up to date and keep a note of what happened for the Today screen.
export function catchUp(program, st, today) {
  if (!st.series) return null;
  const r = reconcile(program, st.series, today);
  if (r.reset) st.notices.push({ date: today, kind: 'reset', text: 'Bạn đã lỡ hơn 3 ngày tập liên tiếp nên series quay lại Ngày 1.' });
  return r;
}

export function finishAssessment(program, st, results, today) {
  st.tests.push({ date: today, series: 1, kind: 'entry', results: { ...results } });
  st.levels = assignLevels(program, results, !!(st.profile && st.profile.backSafe));
}

export function recordFinalTest(st, results, today) {
  st.tests.push({ date: today, series: st.series.id, kind: 'final', results: { ...results } });
}

// Previous session's first-set result for each key, to seed the reps guess.
export function lastResults(st) {
  const out = {};
  for (const [k, log] of Object.entries(st.slotLog || {})) {
    const last = log[log.length - 1];
    if (last && last.results.length) out[k] = last.results[0];
  }
  return out;
}

// After a finished session: mark the day done, keep history and per-exercise logs, move levels up.
export function recordSession(program, st, session, summary, today, extra = {}) {
  const levelUps = [];
  for (const k of (summary && summary.byKey) || []) {
    const level = (st.levels || {})[k.key] || 1;
    const log = st.slotLog[k.key] || (st.slotLog[k.key] = []);
    log.push({ date: today, level, ex: k.ex, reps: k.reps, results: k.results, skipped: k.skipped });
    if (log.length > 30) log.splice(0, log.length - 30);
    if (k.skipped === 0 && level < 3 && shouldLevelUp(log, level, topOf(k.reps))) {
      st.levels[k.key] = level + 1;
      levelUps.push({ key: k.key, ex: k.ex, from: level, to: level + 1 });
    }
  }
  st.history.push({
    date: today, series: session.seriesId || (st.series && st.series.id), day: session.dayNum || (st.series && st.series.cursor),
    kind: session.kind, title: session.title, activeSec: summary ? summary.activeSec : null, completed: summary ? summary.completed : true, ...extra,
  });
  if (st.history.length > 400) st.history.splice(0, st.history.length - 400);
  completeDay(st.series, today, { min: summary && summary.activeSec ? Math.round(summary.activeSec / 60) : null });
  if (st.series.finished) st.seriesDone.push({ id: st.series.id, start: st.series.start, end: today, resets: st.series.resets });
  for (const u of levelUps) st.notices.push({ date: today, kind: 'levelup', key: u.key, ex: u.ex, to: u.to });
  return { levelUps, finished: st.series.finished };
}

export function startNext(st, today) {
  const id = nextSeriesId(st.series);
  if (!id) return null;
  st.series = newSeries(id, today);
  return st.series;
}

export function pause(st, today) {
  if (!canPause(st.series)) return false;
  startPause(st.series, today);
  return true;
}

// Turning on low-back care puts back-sensitive movements back to level 1; turning it off leaves levels alone.
export function setBackSafe(program, st, on) {
  st.profile = { ...(st.profile || {}), backSafe: !!on };
  if (!on) return [];
  const pats = keyPatterns(program), changed = [];
  for (const [k, p] of Object.entries(pats)) if (BACK_SENSITIVE.includes(p) && (st.levels[k] || 1) > 1) { st.levels[k] = 1; changed.push(k); }
  return changed;
}

export function addMeasurement(st, today, m) {
  const entry = { date: today };
  if (Number(m.weight) > 0) entry.weight = Number(m.weight);
  if (Number(m.waist) > 0) entry.waist = Number(m.waist);
  if (entry.weight == null && entry.waist == null) return null;
  st.measurements = (st.measurements || []).filter(x => x.date !== today);
  st.measurements.push(entry);
  st.measurements.sort((a, b) => (a.date < b.date ? -1 : 1));
  return entry;
}

export function currentWeight(st) {
  const ms = (st.measurements || []).filter(m => m.weight);
  if (ms.length) return ms[ms.length - 1].weight;
  return st.profile && st.profile.weight ? Number(st.profile.weight) : null;
}
