// Entry test, starting levels, equipment fallbacks and double progression.

export const TESTS = [
  { id: 't_push', unit: 'lần', cuts: [10, 25], patterns: ['horizontal_push', 'vertical_push'] },
  { id: 't_pull', unit: 'lần', cuts: [8, 16], patterns: ['horizontal_pull', 'vertical_pull', 'grip'], bonus: 'Kéo được 3 cái xà đơn liên tiếp' },
  { id: 't_squat', unit: 'lần', cuts: [25, 40], patterns: ['squat', 'lunge', 'hinge', 'calf'], timer: 60 },
  { id: 't_core', unit: 'giây', cuts: [30, 76], patterns: ['core_anti_extension', 'core_anti_rotation', 'core_lateral', 'core_flexion'], stopwatch: true },
];
const BACK_SENSITIVE = ['hinge', 'core_anti_extension', 'core_anti_rotation', 'core_lateral', 'core_flexion'];

export function levelFromTest(test, value, bonus) {
  if (bonus) return 3;
  const v = Number(value) || 0;
  return v < test.cuts[0] ? 1 : v < test.cuts[1] ? 2 : 3;
}

// One level per ladder key, decided by the test that covers the key's movement pattern.
export function assignLevels(program, results, backSafe) {
  const byPattern = {};
  for (const t of TESTS) for (const p of t.patterns) byPattern[p] = levelFromTest(t, results[t.id], results[t.id + '_bonus']);
  const levels = {};
  for (const s of program.series) for (const d of s.days) for (const it of d.main) {
    let l = byPattern[it.pattern] || 1;
    if (backSafe && BACK_SENSITIVE.includes(it.pattern)) l = 1;
    levels[it.key] = Math.min(levels[it.key] || 3, l);
  }
  return levels;
}

export const PATTERN_GROUPS = [
  { name: 'Đẩy', patterns: ['horizontal_push', 'vertical_push'] },
  { name: 'Kéo', patterns: ['horizontal_pull', 'vertical_pull', 'grip'] },
  { name: 'Chân', patterns: ['squat', 'lunge', 'calf'] },
  { name: 'Gập hông', patterns: ['hinge'] },
  { name: 'Bụng', patterns: ['core_anti_extension', 'core_anti_rotation', 'core_lateral', 'core_flexion'] },
];

const ALWAYS = ['none', 'mat', 'chair', 'wall', 'towel', 'table', 'parallettes'];
export function hasEquipment(ex, eq) {
  return ex.equipment.every(q => ALWAYS.includes(q) || (q === 'pullup_bar' && eq.bar) || (q === 'band' && eq.band) ||
    (q === 'rings' && eq.rings) || ((q === 'weight' || q === 'backpack') && eq.weight) || (q === 'ab_wheel' && eq.abWheel));
}

// The series a programme slot belongs to (slots are found by identity).
function seriesOfItem(program, item) {
  for (const s of program.series) for (const d of s.days) if (d.main.includes(item)) return s.id;
  return 1;
}

// The same slot in every series. Each series starts one step further up the same ladder, so level l of series s
// has rank s + l - 1 (level 2 of Series 1 is usually the move at level 1 of Series 2).
function ladderOf(program, key) {
  const out = [];
  for (const s of program.series) {
    const it = s.days.flatMap(d => d.main).find(m => m.key === key);
    if (it) for (const lv of it.levels) out.push({ sid: s.id, level: lv.level, ex: lv.ex, reps: lv.reps, rank: s.id + lv.level - 1 });
  }
  return out;
}

// The exercise to do for a slot at a level. When equipment is missing: the hardest move of the same slot that can be
// done at or below the planned difficulty (this series first, then the same slot in the other series), else the
// easiest one above it. Only pulls and hangs with nothing left fall back to band, towel or carry moves.
export function pickExercise(program, item, level, eq, seriesId) {
  const lv = item.levels.find(x => x.level === level);
  if (hasEquipment(program.exercises[lv.ex], eq)) return { ex: lv.ex, level, reps: lv.reps, substituted: false };
  const sid = seriesId || seriesOfItem(program, item);
  const rank = sid + level - 1;
  const ok = ladderOf(program, item.key).filter(x => hasEquipment(program.exercises[x.ex], eq));
  const own = x => (x.sid === sid ? 1 : 0);
  const below = ok.filter(x => x.rank <= rank).sort((a, b) => b.rank - a.rank || own(b) - own(a))[0];
  const above = ok.filter(x => x.rank > rank).sort((a, b) => a.rank - b.rank || own(b) - own(a))[0];
  const pick = below || above;
  // a lower level of this series is shown as that level; anything else keeps the trainee's own level
  if (pick) return { ex: pick.ex, level: pick.sid === sid && pick.rank <= rank ? pick.level : level, reps: pick.reps, substituted: true };
  let ex = 'towel_door_row';
  if (item.pattern === 'vertical_pull' && eq.band) ex = 'band_pulldown';
  else if (item.pattern === 'horizontal_pull' && eq.band) ex = /Tay trước/.test(item.slot) ? 'band_curl' : /Vai sau/.test(item.slot) ? 'band_pull_apart' : 'band_row';
  else if (item.pattern === 'grip' && eq.weight) ex = 'suitcase_hold';
  return { ex, level, reps: lv.reps, substituted: true };
}

// "8-12" -> 12, "20-30s" -> 30 (seconds), "8-10/bên" -> 10
export function topOf(reps) { return Number(String(reps).replace('/bên', '').replace('s', '').split('-').pop()) || 0; }
export function bottomOf(reps) { return Number(String(reps).replace('/bên', '').replace('s', '').split('-')[0]) || 0; }
export const isHold = reps => /s(\/bên)?$/.test(reps);
export const isPerSide = reps => /\/bên$/.test(reps);

// Double progression: every set at the top of the range in two sessions in a row at the current level.
export function shouldLevelUp(log, level, top) {
  const recent = (log || []).filter(e => e.level === level).slice(-2);
  return recent.length === 2 && recent.every(e => e.results.length && e.results.every(r => r >= top));
}
