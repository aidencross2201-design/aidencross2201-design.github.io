// Daily targets from the trainee's own numbers. Only targets here; meal ideas come in a later part.
// Energy: Mifflin-St Jeor resting energy x activity. Protein per kg body weight. These are starting points to adjust by the weekly weight trend.

export const GOALS = {
  giam_mo: { name: 'Giảm mỡ, giữ cơ', kcal: -0.2, protein: [1.8, 2.2] },
  giu: { name: 'Giữ cân, săn chắc', kcal: 0, protein: [1.6, 2.0] },
  tang_co: { name: 'Tăng cơ', kcal: 0.1, protein: [1.6, 2.0] },
};
export const ACTIVITY = 1.5;            // 5 training days a week and 8,000-10,000 steps a day

export function bmr({ sex, age, height, weight }) {
  return 10 * weight + 6.25 * height - 5 * age + (sex === 'nu' ? -161 : 5);
}

const r10 = x => Math.round(x / 10) * 10;
const r5 = x => Math.round(x / 5) * 5;

export function targets(profile, weight) {
  const p = { ...profile, weight: Number(weight || profile.weight) };
  if (!(p.age > 0 && p.height > 0 && p.weight > 0)) return null;
  const goal = GOALS[p.goal] || GOALS.giam_mo;
  const tdee = bmr(p) * ACTIVITY;
  const kcal = r10(tdee * (1 + goal.kcal));
  const protein = r5(p.weight * (goal.protein[0] + goal.protein[1]) / 2);
  const fat = r5(Math.max(p.weight * 0.8, kcal * 0.25 / 9));
  const carbs = r5(Math.max(0, (kcal - protein * 4 - fat * 9) / 4));
  return {
    goal: goal.name, tdee: r10(tdee), kcal, protein, fat, carbs,
    proteinRange: goal.protein.map(g => r5(p.weight * g)),
    perMealProtein: r5(protein / 4),
    waterL: Math.round(p.weight * 0.035 * 10) / 10,
    fiber: p.sex === 'nu' ? 25 : 30,
    weeklyChange: goal.kcal < 0 ? 'Giảm khoảng 0,5–1% cân nặng mỗi tuần' : goal.kcal > 0 ? 'Tăng khoảng 0,25–0,5% cân nặng mỗi tuần' : 'Cân nặng giữ trong khoảng ±0,5 kg',
  };
}

// Compare the last two weeks of weigh-ins with the goal and suggest a change of about 150 kcal.
export function trendAdvice(measurements, goalKey) {
  const ws = (measurements || []).filter(m => m.weight);
  if (ws.length < 2) return null;
  const last = ws[ws.length - 1], first = ws.find(m => daysBetween(m.date, last.date) <= 21) || ws[0];
  const days = daysBetween(first.date, last.date);
  if (days < 10) return null;
  const perWeekPct = ((last.weight - first.weight) / first.weight) * 100 * (7 / days);
  const pct = Math.round(perWeekPct * 100) / 100;
  if (goalKey === 'giam_mo' || !goalKey) {
    if (perWeekPct > -0.25) return { pct, text: 'Cân giảm chậm hơn mục tiêu. Bớt khoảng 150 kcal mỗi ngày, ưu tiên bớt tinh bột và dầu mỡ, giữ nguyên đạm.' };
    if (perWeekPct < -1.0) return { pct, text: 'Cân giảm nhanh hơn 1% mỗi tuần, dễ mất cơ. Thêm khoảng 150 kcal mỗi ngày.' };
  } else if (goalKey === 'tang_co') {
    if (perWeekPct < 0.1) return { pct, text: 'Cân chưa tăng. Thêm khoảng 150 kcal mỗi ngày.' };
    if (perWeekPct > 0.6) return { pct, text: 'Cân tăng nhanh, dễ tích mỡ. Bớt khoảng 150 kcal mỗi ngày.' };
  } else if (Math.abs(perWeekPct) > 0.4) return { pct, text: perWeekPct > 0 ? 'Cân đang tăng. Bớt khoảng 150 kcal mỗi ngày.' : 'Cân đang giảm. Thêm khoảng 150 kcal mỗi ngày.' };
  return { pct, text: 'Cân đang đi đúng hướng mục tiêu. Giữ nguyên.' };
}

function daysBetween(a, b) {
  const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((p(b) - p(a)) / 86400000);
}

export const NUTRITION_SOURCES = [
  { title: 'Mifflin MD và cộng sự (1990). A new predictive equation for resting energy expenditure in healthy individuals', url: 'https://pubmed.ncbi.nlm.nih.gov/2305711/' },
  { title: 'Morton RW và cộng sự (2018). Tổng hợp về bổ sung đạm và tăng cơ khi tập kháng lực', url: 'https://pubmed.ncbi.nlm.nih.gov/28698222/' },
  { title: 'Helms ER và cộng sự (2014). Khuyến nghị dinh dưỡng khi giảm mỡ cho người tập kháng lực', url: 'https://pubmed.ncbi.nlm.nih.gov/24864135/' },
];
