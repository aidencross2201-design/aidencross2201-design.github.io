// Turns a programme day into the list of steps the coaching player runs.
import { dayKind, templateDay, weekOf } from './schedule.js';
import { pickExercise, isHold, isPerSide } from './levels.js';

// Technique lesson for day 1 of series 1 (after the entry test).
const LESSON = [
  { ex: 'cat_camel', sec: 40 },
  { ex: 'mcgill_curl_up', sec: 60, note: 'Học siết bụng: mỗi lần giữ 8–10 giây.' },
  { ex: 'bird_dog', sec: 30, perSide: true, note: 'Lưng phẳng, hông không xoay.' },
  { ex: 'wall_hip_hinge', sec: 60, note: 'Học gập hông giữ lưng thẳng.' },
  { ex: 'scap_pushup', sec: 40 },
  { ex: 'incline_pushup', sec: 45, note: 'Thân thẳng từ đầu đến gót, siết mông.' },
  { ex: 'dead_hang_assisted', sec: 20, note: 'Làm quen treo xà, chân đỡ một phần.', bar: true },
  { ex: 'scap_pullup', sec: 30, bar: true },
];

const timedSteps = (items, phase) => items.map(it => ({ type: 'timed', ex: it.ex, sec: it.sec, perSide: !!it.perSide, note: it.note || '', phase }));
const sumMin = steps => Math.round(steps.reduce((a, s) => a + (s.sec || 30) * (s.perSide ? 2 : 1), 0) / 60);

export function warmupSession(program) {
  const steps = timedSteps(program.routines.wu_push.items, 'warmup');
  return { kind: 'warmup', title: 'Khởi động trước bài kiểm tra', steps, estMin: sumMin(steps) };
}

export function lessonSession(program, eq) {
  const items = LESSON.filter(it => !it.bar || eq.bar);
  if (!eq.bar) items.push({ ex: eq.band ? 'band_row' : 'towel_door_row', sec: 40, note: 'Làm quen động tác kéo.' });
  const steps = [...timedSteps(items, 'lesson'), ...timedSteps(program.routines.cd_push.items, 'cooldown')];
  return { kind: 'lesson', title: 'Học kỹ thuật', steps, estMin: sumMin(steps) };
}

export function buildSession(program, st, seriesId, dayNum) {
  const series = program.series[seriesId - 1];
  const kind = dayKind(program, seriesId, dayNum);
  const week = weekOf(dayNum);
  const delta = series.weeks[week - 1].setsDelta || 0;
  const tday = series.days[templateDay(dayNum) - 1];
  const eq = st.equipment || {};
  const base = { kind, seriesId, dayNum, week };
  if (kind === 'free') return { ...base, title: 'Ngày tự do', steps: [], estMin: 0 };
  if (kind === 'assessment' || kind === 'test') return { ...base, title: kind === 'test' ? 'Kiểm tra cuối series' : 'Kiểm tra đầu vào và học kỹ thuật', steps: [], estMin: 25 };
  if (kind === 'light' || kind === 'recovery') {
    const r = program.routines[series.days[3].lightRoutine];
    return { ...base, title: kind === 'recovery' ? 'Hồi phục và đo chỉ số' : r.name, steps: timedSteps(r.items, 'light'), estMin: r.totalMin };
  }
  const steps = timedSteps(program.routines[tday.warmup].items, 'warmup');
  const main = tday.main, used = new Set();
  main.forEach((it, idx) => {
    if (used.has(idx)) return;
    const unit = [it];
    if (it.pairWith) {
      const j = main.findIndex(m => m.slot === it.pairWith);
      if (j > idx) { unit.push(main[j]); used.add(j); }
    }
    const sets = Math.max(2, it.sets + (it.wave ? delta : 0));
    const rest = Math.max(...unit.map(u => u.restSec));
    const picks = unit.map(u => ({ item: u, ...pickExercise(program, u, (st.levels || {})[u.key] || 1, eq, seriesId) }));
    for (let i = 1; i <= sets; i++) {
      for (const p of picks) {
        steps.push({ type: isHold(p.reps) ? 'hold' : 'reps', ex: p.ex, reps: p.reps, perSide: isPerSide(p.reps), set: i, sets,
          key: p.item.key, level: p.level, slot: p.item.slot, tempo: p.item.tempo, note: p.item.note || '', substituted: p.substituted, paired: unit.length > 1, phase: 'main' });
      }
      steps.push({ type: 'rest', sec: rest, phase: 'main' });
    }
  });
  if (steps[steps.length - 1].type === 'rest') steps.pop();
  if (tday.finisher && tday.finisher.minutes) {
    for (const f of tday.finisher.items) {
      for (let r = 1; r <= f.rounds; r++) {
        steps.push({ type: 'timed', ex: f.ex, sec: f.sec, set: r, sets: f.rounds, phase: 'finisher' });
        steps.push({ type: 'rest', sec: f.restSec, phase: 'finisher' });
      }
    }
    if (steps[steps.length - 1].type === 'rest') steps.pop();
  }
  steps.push(...timedSteps(program.routines[tday.cooldown].items, 'cooldown'));
  return { ...base, title: tday.title, steps, estMin: delta > 0 ? tday.estMinPeakWeek : tday.estMin };
}

// Main exercises of a day at the trainee's levels, for previews.
export function mainPreview(program, st, seriesId, dayNum) {
  const s = buildSession(program, st, seriesId, dayNum);
  const seen = new Map();
  for (const x of s.steps) if (x.phase === 'main' && x.type !== 'rest' && !seen.has(x.key + x.ex)) seen.set(x.key + x.ex, x);
  return [...seen.values()].map(x => ({ ex: x.ex, sets: x.sets, reps: x.reps, level: x.level, slot: x.slot }));
}
