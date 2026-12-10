// The clock and rules of a training session: prepare -> work -> rest, with no DOM in it so it can be tested.
// Every method takes the current time in milliseconds and returns the sounds to play as events:
//   { beep: 'tick' | 'go' | 'rest' | 'half' | 'done' }  or  { say: ['key', ...] }  or  { vibrate: ms }
import { topOf, bottomOf, isHold } from './levels.js';

export const PREP_FIRST = 10;      // seconds to get ready before the first exercise, and when the part of the session changes
export const PREP_NEXT = 10;       // before an exercise that does not follow a rest (the second exercise of a pair)
export const PREP_TIMED = 5;       // between timed warm-up or cool-down movements
export const REST_STEP = 15;       // "+15 giây" during a rest
export const SAY_NEXT_AT = 10;     // seconds left in a rest when the next exercise is announced

const exKey = ex => 'ex_' + ex;

function workSeconds(step) {
  const sides = step.perSide ? 2 : 1;
  if (step.type === 'timed') return step.sec * sides;
  if (step.type === 'hold') return topOf(step.reps) * sides;
  return null;                                             // reps: open-ended, the trainee taps "Xong"
}

function prepSeconds(steps, i) {
  const prev = steps[i - 1], step = steps[i];
  if (!prev) return PREP_FIRST;
  if (prev.type === 'rest') return 0;                     // the rest already was the preparation
  if (prev.phase !== step.phase) return PREP_FIRST;
  if (step.type === 'timed' && prev.type === 'timed') return PREP_TIMED;
  return PREP_NEXT;
}

// Phases in order. Each phase points at a step of the session.
export function buildPlan(steps) {
  const plan = [];
  steps.forEach((step, i) => {
    if (step.type === 'rest') { plan.push({ kind: 'rest', i, sec: step.sec }); return; }
    const prep = prepSeconds(steps, i);
    if (prep) plan.push({ kind: 'prep', i, sec: prep });
    plan.push({ kind: 'work', i, sec: workSeconds(step) });
  });
  return plan;
}

// What the voice says about a step's target, as one clip so it is read as one phrase:
// lan_12 "Mười hai lần.", giay_45 "Bốn mươi lăm giây.", giay_90 "Một phút ba mươi giây."
export function targetKeys(step) {
  if (step.type === 'reps') return ['lan_' + topOf(step.reps)];
  if (step.type === 'hold') return ['giay_' + topOf(step.reps)];
  if (step.type === 'timed') return ['giay_' + step.sec];
  return [];
}

// Every voice clip a session may need, for preloading and for making the clips.
export function voiceKeys(session, restKey = sec => 'nghi_' + sec) {
  const keys = new Set(['tiep_theo', 'bat_dau', 'doi_ben', 'hoan_thanh']);
  for (const s of session.steps) {
    if (s.type === 'rest') keys.add(restKey(s.sec));
    else { keys.add(exKey(s.ex)); targetKeys(s).forEach(k => keys.add(k)); }
  }
  return [...keys];
}

export function createRun(session, opts = {}) {
  const steps = session.steps;
  const plan = buildPlan(steps);
  const restKey = opts.restKey || (sec => 'nghi_' + sec);
  const lastResults = opts.lastResults || {};             // key -> value from the previous session, used as a starting guess
  const results = steps.map(() => null);                  // per step: { value } for reps and holds, { done: true } for timed
  let idx = -1, phaseStart = 0, extra = 0, fired = new Set();
  let pausedAt = null, pausedTotal = 0, startedAt = null, endedAt = null;
  let lastLogged = -1;                                     // step index of the reps/hold result shown for adjusting

  const phase = () => plan[idx] || null;
  const length = p => (p.sec == null ? null : p.sec + (p.kind === 'rest' ? extra : 0));
  const elapsedMs = t => (pausedAt != null ? pausedAt : t) - phaseStart;

  function enter(i, t) {
    idx = i; phaseStart = t; extra = 0; fired = new Set();
    const ev = [];
    const p = phase();
    if (!p) {
      endedAt = t;
      ev.push({ beep: 'done' }, { say: ['hoan_thanh'] });
      return ev;
    }
    const step = steps[p.i];
    if (p.kind === 'prep') ev.push({ say: ['tiep_theo', exKey(step.ex), ...targetKeys(step)] });
    else if (p.kind === 'work') {
      ev.push({ beep: 'go' }, { vibrate: 200 });
      if (!plan[i - 1] || plan[i - 1].kind !== 'prep') ev.push({ say: [exKey(step.ex)] });   // after a rest: name it as it starts
      else ev.push({ say: ['bat_dau'] });
    } else if (p.kind === 'rest') ev.push({ beep: 'rest' }, { say: [restKey(p.sec)] });
    return ev;
  }

  function guess(i) {
    const step = steps[i];
    for (let j = i - 1; j >= 0; j--) if (steps[j].key === step.key && steps[j].ex === step.ex && results[j]) return results[j].value;
    if (lastResults[step.key] != null) return lastResults[step.key];
    return topOf(step.reps);
  }

  // Finish the current phase and move on.
  function advance(t, how) {
    const p = phase();
    if (p && p.kind === 'work') {
      const step = steps[p.i];
      if (step.type === 'reps') {
        if (how === 'skip') results[p.i] = { value: null, skipped: true };
        else { results[p.i] = { value: guess(p.i) }; lastLogged = p.i; }
      } else if (step.type === 'hold') {
        const sec = Math.round(Math.min(elapsedMs(t) / 1000, p.sec) / (step.perSide ? 2 : 1));
        if (how === 'skip' && sec < 1) results[p.i] = { value: null, skipped: true };
        else { results[p.i] = { value: sec }; lastLogged = p.i; }
      } else results[p.i] = how === 'skip' ? { skipped: true } : { done: true };
    }
    return enter(idx + 1, t);
  }

  const run = {
    plan, steps, results,
    get finished() { return endedAt != null; },
    get started() { return startedAt != null; },
    get paused() { return pausedAt != null; },

    start(t) { startedAt = t; return enter(0, t); },

    // Called a few times a second. Plays countdown beeps and ends timed phases.
    tick(t) {
      const p = phase();
      if (!p || pausedAt != null) return [];
      const len = length(p);
      const ev = [];
      if (len == null) return ev;
      const left = len - elapsedMs(t) / 1000;
      const step = steps[p.i];
      if (p.kind === 'rest' && len > SAY_NEXT_AT + 3 && left <= SAY_NEXT_AT && !fired.has('next')) {
        fired.add('next');
        const nxt = plan[idx + 1] && steps[plan[idx + 1].i];
        if (nxt) ev.push({ say: ['tiep_theo', exKey(nxt.ex), ...targetKeys(nxt)] });
      }
      if (p.kind === 'work' && step.perSide && left <= len / 2 && !fired.has('side')) {
        fired.add('side');
        ev.push({ beep: 'half' }, { say: ['doi_ben'] });
      }
      for (const n of [3, 2, 1]) {
        if (left <= n && left > n - 1 && !fired.has(n) && len > n + 1) { fired.add(n); ev.push({ beep: 'tick' }); }
      }
      if (left <= 0) ev.push(...advance(t, 'time'));
      return ev;
    },

    // "Xong" on a work phase, "Bắt đầu ngay" on a prep, "Bỏ nghỉ" on a rest.
    done(t) { if (!phase() || pausedAt != null) return []; return advance(t, 'done'); },
    skip(t) { if (!phase() || pausedAt != null) return []; return advance(t, 'skip'); },

    addRest(t, sec = REST_STEP) { const p = phase(); if (p && p.kind === 'rest') { extra += sec; fired.delete(3); fired.delete(2); fired.delete(1); fired.delete('next'); } return []; },

    pause(t) { if (pausedAt == null && phase()) pausedAt = t; return []; },
    resume(t) {
      if (pausedAt == null) return [];
      const d = t - pausedAt; phaseStart += d; pausedTotal += d; pausedAt = null;
      return [];
    },

    // Go back to the start of the previous exercise (or restart the current one if it is the first).
    back(t) {
      const p = phase();
      if (!p || pausedAt != null) return [];
      let j = idx - 1;
      while (j >= 0 && (plan[j].kind !== 'work' || (p.kind !== 'rest' && plan[j].i === p.i))) j--;
      if (j < 0) return enter(0, t);
      const target = j > 0 && plan[j - 1].kind === 'prep' && plan[j - 1].i === plan[j].i ? j - 1 : j;
      for (let k = plan[j].i; k < results.length; k++) results[k] = null;
      if (lastLogged >= plan[j].i) lastLogged = -1;
      return enter(target, t);
    },

    // The reps or hold result just logged, for the "−  12  +" adjuster shown during the following rest or prep.
    lastLog() {
      if (lastLogged < 0 || !results[lastLogged] || results[lastLogged].value == null) return null;
      const step = steps[lastLogged];
      return { i: lastLogged, step, value: results[lastLogged].value, unit: unitOf(step) };
    },
    adjust(delta) {
      const l = run.lastLog();
      if (!l) return null;
      results[l.i].value = Math.max(0, l.value + delta);
      return results[l.i].value;
    },
    setResult(i, value) { if (steps[i] && steps[i].type !== 'rest') results[i] = { value: Math.max(0, Number(value) || 0) }; },

    // Everything the screen needs to draw itself at time t.
    view(t) {
      const p = phase();
      const works = plan.filter(x => x.kind === 'work').length;
      const doneWorks = plan.slice(0, Math.max(0, idx)).filter(x => x.kind === 'work').length;
      if (!p) return { kind: 'end', progress: 1 };
      const len = length(p), el = elapsedMs(t) / 1000;
      const step = steps[p.i];
      const nextPhase = plan.slice(idx + 1).find(x => x.kind === 'work' && x.i !== p.i);
      const v = {
        kind: p.kind, step, stepIndex: p.i,
        length: len, elapsed: el, left: len == null ? null : Math.max(0, len - el),
        side: step.perSide && p.kind === 'work' && len != null ? (el < len / 2 ? 1 : 2) : 0,
        progress: works ? doneWorks / works : 0,
        next: p.kind === 'rest' ? steps[(plan[idx + 1] || {}).i] || null : nextPhase ? steps[nextPhase.i] : null,
        paused: pausedAt != null,
        log: p.kind === 'rest' || p.kind === 'prep' ? run.lastLog() : null,
      };
      if (p.kind === 'rest') v.step = v.next || step;
      return v;
    },

    summary() {
      const sets = [];
      const byKey = {};
      steps.forEach((s, i) => {
        if (s.phase !== 'main' || s.type === 'rest') return;
        const r = results[i];
        sets.push({ key: s.key, ex: s.ex, level: s.level, set: s.set, sets: s.sets, reps: s.reps, value: r ? r.value : null, skipped: !r || !!r.skipped });
        if (!s.key) return;
        const k = byKey[s.key] || (byKey[s.key] = { key: s.key, ex: s.ex, level: s.level, reps: s.reps, unit: unitOf(s), results: [], skipped: 0 });
        if (r && r.value != null) k.results.push(r.value); else k.skipped++;
      });
      const end = endedAt != null ? endedAt : pausedAt != null ? pausedAt : null;
      return {
        startedAt, endedAt,
        activeSec: startedAt != null && end != null ? Math.round((end - startedAt - pausedTotal) / 1000) : null,
        sets, byKey: Object.values(byKey),
        completed: endedAt != null && sets.every(s => !s.skipped),
      };
    },
  };
  return run;
}

// The unit of a logged result: seconds for holds and timed work, otherwise reps.
export const unitOf = step => (step.type === 'hold' || step.type === 'timed' ? 'giây' : 'lần');

// "8-12" -> "8–12 lần", "20-30s/bên" -> "20–30 giây mỗi bên"
export function repsLabel(step) {
  if (step.type === 'timed') return `${step.sec} giây${step.perSide ? ' mỗi bên' : ''}`;
  const r = String(step.reps || '');
  const lo = bottomOf(r), hi = topOf(r);
  const range = lo && lo !== hi ? `${lo}–${hi}` : `${hi}`;
  return `${range} ${isHold(r) ? 'giây' : 'lần'}${step.perSide ? ' mỗi bên' : ''}`;
}
