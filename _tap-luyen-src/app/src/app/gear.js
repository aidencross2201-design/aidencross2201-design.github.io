// Equipment for each series: what to buy and from which level it is needed. Worked out from the exercises a series
// can give (warm-ups, cool-downs, light days, finishers and every level of every main slot), so the list follows
// the programme when it changes. No DOM here.
// Prices are rough ranges seen on Vietnamese shops (Lazada, Chiaki, META, Supersports) in December 2026.

// Rows and curls lying under a bar at hip height; every other pull-up bar exercise hangs from a high bar.
export const LOW_BAR = new Set(['inverted_row_bent', 'inverted_row', 'inverted_row_elevated', 'underhand_row', 'wide_row', 'archer_row',
  'one_arm_assisted_row', 'bw_curl_bent', 'bw_curl', 'bw_curl_elevated']);

const tagged = tag => ex => ex.equipment.includes(tag);

// flag: the switch in Cài đặt › Dụng cụ (store.js equipment) that tells the app the item is at home.
// use: what it is for, when listing its exercises would be too long. notes: an extra line for one series.
export const GEAR = [
  { id: 'mat', name: 'Thảm tập', price: [130000, 320000], use: 'Bài nằm, quỳ và giãn cơ.', tip: 'Dày 6–8 mm, mặt chống trượt.', match: tagged('mat') },
  { id: 'bar', name: 'Xà đơn treo cao', flag: 'bar', price: [190000, 380000], use: 'Treo xà, kéo xà, kéo dọc.',
    tip: 'Xà gắn cửa loại bắt vít hai đầu hoặc treo tường gạch đặc. Đu thử sát đất trước mỗi buổi.',
    match: (ex, id) => ex.equipment.includes('pullup_bar') && !LOW_BAR.has(id) },
  { id: 'band', name: 'Dây kháng lực vòng dài', flag: 'band', price: [130000, 400000], use: 'Khởi động ngày kéo, vai sau, chống xoay, trợ lực kéo xà.',
    tip: 'Loại vòng dài khoảng 2 m để móc lên xà, mua 2–3 mức lực.', match: tagged('band') },
  { id: 'lowbar', name: 'Xà thấp ngang hông', price: [0, 380000], use: 'Kéo ngang và cuốn tay dưới xà.',
    notes: { 1: 'Bài kiểm tra Ngày 1 dùng mép bàn chắc là đủ.' },
    tip: 'Lắp thêm một xà gắn cửa cao khoảng 90 cm, hoặc dùng mép bàn thật chắc.', match: (ex, id) => LOW_BAR.has(id) },
  { id: 'weight', name: 'Tạ khoảng 10 kg và balo', flag: 'weight', price: [0, 490000],
    tip: 'Tạ đơn hoặc tạ đĩa 10 kg; balo chất chai nước cũng được. Chưa có thì app hạ xuống bài không tạ cùng nhóm.',
    match: ex => ex.equipment.includes('weight') || ex.equipment.includes('backpack') },
  { id: 'parallettes', name: 'Parallettes hoặc tay cầm chống đẩy', optional: true, price: [100000, 600000],
    notes: { 3: 'Chống xà kép dùng hai ghế chắc cũng được.' },
    tip: 'Thay được bằng hai chồng sách chắc.', match: tagged('parallettes') },
  { id: 'rings', name: 'Vòng treo thể dục', flag: 'rings', price: [300000, 600000],
    tip: 'Loại có dây chỉnh độ dài, treo lên xà cao. Chưa có thì app hạ xuống bài thấp hơn cùng nhóm.', match: tagged('rings') },
  { id: 'abwheel', name: 'Con lăn tập bụng', flag: 'abWheel', price: [140000, 300000],
    tip: 'Chưa có thì app hạ xuống bài thấp hơn cùng nhóm.', match: tagged('ab_wheel') },
  { id: 'moreweight', name: 'Thêm tạ cho balo', optional: true, priceText: 'tùy loại',
    use: 'Khi chống đẩy và kéo xà đeo 10 kg đã vượt số lần mục tiêu.', match: (ex, id) => id === 'weighted_chinup' },
];

// Things most homes already have.
const STEP = new Set(['low_step_up', 'deficit_calf_raise', 'sl_deficit_calf_raise', 'weighted_sl_calf_raise']);
export const HOME = [
  { name: 'ghế chắc', match: tagged('chair') },
  { name: '2 khăn và sàn trơn', match: tagged('towel') },
  { name: 'tường trống', match: tagged('wall') },
  { name: 'bậc thang hoặc ghế đẩu thấp', match: (ex, id) => STEP.has(id) },
  { name: 'cánh cửa có tay nắm', match: (ex, id) => id === 'towel_door_row' },
  { name: 'giường chắc', match: (ex, id) => id === 'nordic_negative' || ex.equipment.includes('table') },
];

// Every exercise a series can give, with the lowest main-slot level that uses it
// (warm-ups, cool-downs, light days and finishers count as level 1).
export function seriesExercises(program, sid) {
  const s = program.series[sid - 1], m = new Map();
  const put = (id, level) => { if (!m.has(id) || level < m.get(id)) m.set(id, level); };
  for (const d of s.days) {
    for (const r of [d.warmup, d.cooldown, d.lightRoutine]) if (r && program.routines[r]) for (const it of program.routines[r].items) put(it.ex, 1);
    for (const f of (d.finisher && d.finisher.items) || []) put(f.ex, 1);
    for (const it of d.main) for (const lv of it.levels) put(lv.ex, lv.level);
  }
  return m;
}

// The items a series uses. level: 1 = needed from the start, 2 = from level 2, 3 = only at level 3.
// first: the exercises at that level; more: how many more use it at higher levels.
function gearOf(program, sid) {
  const out = [];
  const exs = [...seriesExercises(program, sid)];
  for (const item of GEAR) {
    const hits = exs.filter(([id]) => item.match(program.exercises[id], id));
    if (!hits.length) continue;
    const level = Math.min(...hits.map(([, l]) => l));
    out.push({ item, level, first: hits.filter(([, l]) => l === level).map(([id]) => id), more: hits.filter(([, l]) => l > level).length });
  }
  return out;
}

// gearOf plus what earlier series say about each item:
// since: the first earlier series that needed it from the start (so it is already at home), else 0;
// isNew: no earlier series uses it (never set for Series 1); sooner: needed at a lower level than in the series before.
export function gearPlan(program, sid) {
  const before = [];
  for (let n = 1; n < sid; n++) before.push(gearOf(program, n));
  return gearOf(program, sid).map(e => {
    const prev = before.map(list => list.find(x => x.item.id === e.item.id));
    const last = prev[prev.length - 1];
    return { ...e, since: prev.findIndex(x => x && x.level === 1) + 1, isNew: sid > 1 && prev.every(x => !x), sooner: !!last && e.level < last.level };
  });
}

export const owned = (item, eq) => !!(item.flag && eq && eq[item.flag]);

// What to buy for a series that may not be at home yet: items new in it or needed sooner than in the series before,
// leaving out optional ones and ones ticked in Cài đặt.
export function toBuy(program, sid, eq) {
  return gearPlan(program, sid).filter(e => !e.item.optional && e.item.price && !owned(e.item, eq) && (sid === 1 || e.isNew || e.sooner));
}

export function homeItems(program, sid) {
  const exs = [...seriesExercises(program, sid).keys()];
  return HOME.filter(x => exs.some(id => x.match(program.exercises[id], id))).map(x => x.name);
}

const vnd = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const range = (lo, hi) => `${vnd(lo)}\u2060–\u2060${vnd(hi)}\u00a0đ`;   // word joiners and a no-break space keep it on one line
export const priceText = item => item.priceText || range(item.price[0], item.price[1]);
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);

// One line under the card title: the cost of Series 1, or what a later series adds.
export function gearSummary(program, sid, eq) {
  if (sid === 1) {
    const must = gearPlan(program, 1).filter(e => e.level === 1 && !e.item.optional && e.item.price);
    const lo = must.reduce((a, e) => a + e.item.price[0], 0), hi = must.reduce((a, e) => a + e.item.price[1], 0);
    return `Cần mua trước Ngày 1: khoảng ${range(lo, hi)}.`;
  }
  const list = toBuy(program, sid, eq);
  if (!list.length) return 'Không cần mua thêm.';
  return 'Mua thêm: ' + list.map(e => `${lower(e.item.name)}${e.isNew ? '' : ' nếu chưa có'} (${priceText(e.item)})`).join('; ') + '.';
}

export const GEAR_LEVELS = [[1, 'Cần ngay từ đầu'], [2, 'Cần khi lên mức 2'], [3, 'Chỉ cần ở mức 3']];
