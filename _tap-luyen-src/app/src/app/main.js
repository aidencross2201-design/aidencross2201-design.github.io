// The app shell: onboarding, the five tabs, the entry and end-of-series tests, and the hand-off to the training screen.
import program from '../program.json';
import * as store from './store.js';
import * as audio from './audio.js';
import { todayStr, fmtDay, fmtShort, addDays } from './dates.js';
import { todayStatus, dayKind, weekOf, canPause, restTodayInstead, SERIES_LEN, PAUSE_DAYS } from './schedule.js';
import { TESTS, PATTERN_GROUPS, levelFromTest, pickExercise } from './levels.js';
import { buildSession, warmupSession, lessonSession, mainPreview } from './session.js';
import { mountPlayer } from './player.js';
import { repsLabel } from './run.js';
import * as prog from './progress.js';
import { targets, GOALS, trendAdvice, NUTRITION_SOURCES } from './nutrition.js';
import { gearPlan, gearSummary, homeItems, toBuy, priceText, GEAR_LEVELS } from './gear.js';

// ?today=YYYY-MM-DD lets a tester move the calendar.
const today = () => new URLSearchParams(location.search).get('today') || todayStr();
let st = store.load();
const save = () => store.save(st);
const EX = program.exercises;
const exName = id => (EX[id] && EX[id].name) || id;

// ---------- small DOM helpers ----------
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = !!v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c instanceof Node ? c : String(c));
  return e;
}
const btn = (cls, text, onclick, extra = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick, ...extra }, text);
const card = (...kids) => h('section', { class: 'card' }, ...kids);
const field = (label, input, hint) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), input, hint ? h('span', { class: 'field-hint' }, hint) : null);
const num = (value, attrs = {}) => h('input', { type: 'number', inputmode: 'decimal', value: value ?? '', ...attrs });

// A button that asks for a second tap instead of a pop-up.
function confirmBtn(cls, text, again, action) {
  let armed = 0;
  const b = btn(cls, text, () => {
    if (Date.now() - armed < 3000) { action(); return; }
    armed = Date.now(); b.textContent = again;
    setTimeout(() => { b.textContent = text; }, 3000);
  });
  return b;
}

function toast(text) {
  const t = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3000);
}

// ---------- 3D viewer, loaded only when first needed ----------
// The viewer code is its own chunk; it then loads coach.glb (the 3D coach, about 340 KB). If WebGL or the file is not
// available it gives null and the screens list the muscles instead; the next screen tries again.
let viewerP = null;
function getViewer() {
  if (!viewerP) viewerP = import('../three/viewer.js')
    .then(m => m.createViewer())
    .catch(() => { viewerP = null; return null; });
  return viewerP;
}

// ---------- layout ----------
// Tab icons are SVG so they are the same size on every phone (symbol characters differ from font to font).
const TABS = [
  { id: 'today', name: 'Hôm nay', icon: '<circle cx="12" cy="12" r="6.5" fill="currentColor" stroke="none"/>' },
  { id: 'plan', name: 'Lộ trình', icon: '<rect x="4.5" y="4.5" width="15" height="15" rx="2.5"/><path d="M4.5 9.5h15M4.5 14.5h15M9.5 4.5v15M14.5 4.5v15" stroke-width="1.6"/>' },
  { id: 'library', name: 'Thư viện', icon: '<path d="M5 7h14M5 12h14M5 17h14"/>' },
  { id: 'food', name: 'Dinh dưỡng', icon: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5a7.5 7.5 0 0 0 0 15z" fill="currentColor" stroke="none"/>' },
  { id: 'settings', name: 'Cài đặt', icon: '<path d="M10.07 5.69L10.45 3.24L13.55 3.24L13.93 5.69A6.6 6.6 0 0 1 15.1 6.17L17.1 4.71L19.29 6.9L17.83 8.9A6.6 6.6 0 0 1 18.31 10.07L20.76 10.45L20.76 13.55L18.31 13.93A6.6 6.6 0 0 1 17.83 15.1L19.29 17.1L17.1 19.29L15.1 17.83A6.6 6.6 0 0 1 13.93 18.31L13.55 20.76L10.45 20.76L10.07 18.31A6.6 6.6 0 0 1 8.9 17.83L6.9 19.29L4.71 17.1L6.17 15.1A6.6 6.6 0 0 1 5.69 13.93L3.24 13.55L3.24 10.45L5.69 10.07A6.6 6.6 0 0 1 6.17 8.9L4.71 6.9L6.9 4.71L8.9 6.17A6.6 6.6 0 0 1 10.07 5.69Z"/><circle cx="12" cy="12" r="2.6"/>' },
];
function tabIcon(svg) {
  const s = h('span', { class: 'tab-icon', 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`;
  return s;
}
const root = document.getElementById('app');
const view = h('main', { class: 'view' });
const nav = h('nav', { class: 'tabbar' }, TABS.map(t => h('a', { href: '#' + t.id, 'data-tab': t.id }, tabIcon(t.icon), h('span', null, t.name))));
root.append(view, nav);

let overlay = null;            // full-screen screens on top of the tabs (tests, details, results)
function openOverlay(build) {
  closeOverlay();
  overlay = h('div', { class: 'overlay' });
  document.body.append(overlay);
  document.body.classList.add('has-overlay');
  build(overlay);
  showUpdateBar();
  return overlay;
}
function closeOverlay() {
  if (overlay) overlay.remove();
  overlay = null;
  document.body.classList.remove('has-overlay');
  showUpdateBar();
}

// ---------- new version of the app ----------
// sw.js keeps the version it came with until every tab of the app is closed, so a new version never replaces the
// running one in the middle of a workout. Once a new version has been downloaded and is waiting, a bar above the tabs
// offers to switch now; it stays hidden during a workout and on full-screen screens (tests, results).
// swapped: another tab of the app already switched, so this one still runs the old version and only needs a reload.
let waitingSW = null, updating = false, swapped = false;
const updateBar = h('div', { class: 'update-bar', role: 'status', hidden: true },
  h('span', null, 'Đã có bản mới.'),
  btn('primary upd', 'Cập nhật', () => {
    if (swapped) { location.reload(); return; }
    if (!waitingSW) return;
    updating = true;
    waitingSW.postMessage('skip-waiting');
  }));
function showUpdateBar() {
  updateBar.hidden = !(waitingSW || swapped) || !!overlay || nav.hidden || !!document.querySelector('.player');
  document.body.classList.toggle('has-update', !updateBar.hidden);
}
function watchUpdates(reg) {
  const ready = w => { if (w && navigator.serviceWorker.controller) { waitingSW = w; showUpdateBar(); } };   // not on the first install
  if (reg.waiting) ready(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); });
  });
  // a phone keeps the app open for days: look for a new version whenever it comes back to the screen
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
}
const overlayHead = (title, onBack) => h('header', { class: 'ov-head' }, btn('ghost back', '‹ Quay lại', onBack || (() => { closeOverlay(); render(); })), h('h1', null, title));

function tab() { const t = location.hash.slice(1); return TABS.some(x => x.id === t) ? t : 'today'; }
window.addEventListener('hashchange', () => { closeOverlay(); render(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !document.querySelector('.player')) render(); });

function render() {
  audio.prefs.voice = st.settings.voice; audio.prefs.beeps = st.settings.beeps;
  const t = tab();
  for (const a of nav.querySelectorAll('a')) a.classList.toggle('on', a.dataset.tab === t);
  view.textContent = '';
  if (!st.profile || !st.series) { nav.hidden = true; view.append(onboarding()); return; }
  nav.hidden = false;
  if (t === 'today') view.append(...todayView());
  else if (t === 'plan') view.append(...planView());
  else if (t === 'library') view.append(...libraryView());
  else if (t === 'food') view.append(...foodView());
  else view.append(...settingsView());
  window.scrollTo(0, 0);
  showUpdateBar();
}

// ---------- onboarding ----------
let ob = { step: 0, profile: { sex: 'nam', goal: 'giam_mo', backSafe: false }, equipment: { ...store.defaultState().equipment } };
function profileFields(p, onChange) {
  const set = k => e => { p[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? Number(e.target.value) || null : e.target.value; if (onChange) onChange(k); };
  const seg = (k, opts) => h('div', { class: 'seg' }, opts.map(([v, label]) => h('label', null, h('input', { type: 'radio', name: k, value: v, checked: p[k] === v, onchange: set(k) }), h('span', null, label))));
  return [
    field('Giới tính', seg('sex', [['nam', 'Nam'], ['nu', 'Nữ']])),
    h('div', { class: 'row3' },
      field('Tuổi', num(p.age, { min: 14, max: 90, onchange: set('age') })),
      field('Chiều cao (cm)', num(p.height, { min: 120, max: 230, onchange: set('height') })),
      field('Cân nặng (kg)', num(p.weight, { min: 30, max: 250, step: '0.1', onchange: set('weight') }))),
    field('Mục tiêu', h('select', { onchange: set('goal') }, Object.entries(GOALS).map(([k, g]) => h('option', { value: k, selected: p.goal === k }, g.name)))),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: p.backSafe, onchange: set('backSafe') }),
      h('span', null, h('b', null, 'Bảo vệ lưng dưới'), h('small', null, 'Bật nếu lưng dưới hay đau. Bài gập hông và bài bụng sẽ bắt đầu ở mức 1.'))),
  ];
}
const EQUIP = [
  ['bar', 'Xà đơn', 'Xà treo cao, cùng xà thấp hoặc mép bàn chắc để kéo ngang'],
  ['band', 'Dây kháng lực', 'Trợ lực kéo xà, tập vai sau'],
  ['weight', 'Tạ hoặc balo có tải', 'Squat, đẩy hông, xách tạ; Series 3 cần từ mức 1'],
  ['rings', 'Vòng treo', 'Dùng từ Series 2'],
  ['abWheel', 'Con lăn tập bụng', 'Dùng ở mức 3 của Series 3'],
];
function equipmentFields(eq, onChange) {
  return EQUIP.map(([k, name, hint]) => h('label', { class: 'check' },
    h('input', { type: 'checkbox', checked: eq[k], onchange: e => { eq[k] = e.target.checked; if (onChange) onChange(k); } }),
    h('span', null, h('b', null, name), h('small', null, hint))));
}
const profileOk = p => p.age > 0 && p.height > 0 && p.weight > 0;

function onboarding() {
  const wrap = h('div', { class: 'onboard' });
  const steps = [
    () => [h('h1', null, 'Tập Luyện'), h('p', { class: 'lead' }, '3 series, mỗi series 30 ngày, tập tại nhà với xà đơn và dây kháng lực.'),
      h('ul', { class: 'bullets' },
        h('li', null, 'Mỗi ngày một buổi khoảng 35–45 phút, có hướng dẫn bằng giọng nói và nhân vật 3D.'),
        h('li', null, 'Bài tập tự xếp mức theo kết quả kiểm tra và tự lên mức khi bạn làm đủ số lần.'),
        h('li', null, 'Lỡ quá 3 ngày tập liên tiếp thì series quay về Ngày 1. Mỗi series được bảo lưu 5 ngày một lần.'),
        h('li', null, 'Mọi dữ liệu chỉ lưu trên điện thoại này. Có thể xuất tệp sao lưu trong Cài đặt.')),
      btn('primary big', 'Bắt đầu', () => { ob.step = 1; render(); })],
    () => [h('h1', null, 'Thông tin của bạn'), h('p', { class: 'muted' }, 'Dùng để tính mục tiêu ăn uống và để bảo vệ lưng nếu cần.'),
      ...profileFields(ob.profile),
      btn('primary big', 'Tiếp', () => { if (!profileOk(ob.profile)) { toast('Hãy điền tuổi, chiều cao và cân nặng.'); return; } ob.step = 2; render(); })],
    () => [h('h1', null, 'Dụng cụ đang có'), h('p', { class: 'muted' }, 'Thiếu dụng cụ nào thì app tự đổi sang bài thay thế. Thảm, ghế, khăn và tường được coi là luôn có.'),
      ...equipmentFields(ob.equipment),
      btn('primary big', 'Bắt đầu Series 1', () => {
        st.profile = { ...ob.profile }; st.equipment = { ...ob.equipment };
        prog.startFirstSeries(st, today());
        prog.addMeasurement(st, today(), { weight: st.profile.weight });
        save(); store.askPersistent(); location.hash = '#today'; render();
      })],
  ];
  if (ob.step > 0) wrap.append(btn('ghost back', '‹ Quay lại', () => { ob.step--; render(); }));
  wrap.append(...steps[ob.step]());
  return wrap;
}

// ---------- Today ----------
function todayView() {
  const d = today();
  prog.catchUp(program, st, d);
  const s = st.series;
  const status = todayStatus(program, s, d);
  save();
  const series = program.series[s.id - 1];
  const out = [];

  out.push(h('header', { class: 'page-head' }, h('div', { class: 'eyebrow' }, fmtDay(d)), h('h1', null, `Series ${s.id}: ${series.name}`),
    h('div', { class: 'meter' }, h('i', { style: `width:${Math.round(Object.keys(s.done).length / SERIES_LEN * 100)}%` })),
    h('div', { class: 'muted' }, s.finished ? 'Đã hoàn thành' : `Ngày ${s.cursor}/${SERIES_LEN} · Tuần ${weekOf(s.cursor)}`)));

  for (const n of st.notices.filter(x => !x.seen)) {
    const text = n.kind === 'levelup' ? `Lên mức ${n.to}: ${exName(n.ex)} đã đạt đủ số lần 2 buổi liền.` : n.text;
    out.push(h('div', { class: 'notice ' + n.kind }, h('span', null, text), btn('ghost small', 'Đã hiểu', () => { n.seen = true; save(); render(); })));
  }
  if (s.pause && d <= s.pause.end) out.push(h('div', { class: 'notice' }, `Đang bảo lưu đến hết ${fmtShort(s.pause.end)}. Tập buổi tiếp theo bất cứ lúc nào để dừng bảo lưu.`));

  out.push(todayCard(status, s, d));
  const gear = nextGearCard(s);
  if (gear) out.push(gear);

  if (!s.finished) {
    const w = series.weeks[weekOf(s.cursor) - 1];
    out.push(card(h('div', { class: 'eyebrow' }, `Tuần ${w.week} · ${w.theme}`), h('p', null, w.note), h('div', { class: 'muted' }, `Độ gắng sức ${w.rpe}/10`)));
  }
  if (canPause(s)) out.push(h('div', { class: 'center' }, confirmBtn('ghost small', `Bảo lưu ${PAUSE_DAYS} ngày`, `Bấm lần nữa để bảo lưu đến ${fmtShort(addDays(d, PAUSE_DAYS - 1))}`, () => { prog.pause(st, d); save(); render(); })));

  const recent = st.history.slice(-5).reverse();
  if (recent.length) out.push(card(h('h2', null, 'Gần đây'), h('ul', { class: 'list' }, recent.map(x => h('li', null, h('span', null, `${fmtShort(x.date)} · Ngày ${x.day}`), h('span', { class: 'muted' }, x.title))))));
  return out;
}

function todayCard(status, s, d) {
  if (status.state === 'finished') {
    const next = s.id < 3 ? program.series[s.id] : null;
    return card(h('h2', null, `Chúc mừng! Bạn đã xong Series ${s.id}.`),
      next ? h('p', null, `Tiếp theo: Series ${next.id}, ${next.name}. ${next.tagline}.`) : h('p', null, 'Bạn đã hoàn thành cả 3 series.'),
      next ? btn('primary big', `Bắt đầu Series ${next.id}`, () => { prog.startNext(st, d); save(); render(); }) : null);
  }
  if (status.state === 'done-today' || status.state === 'free-today') {
    return card(h('h2', null, status.state === 'free-today' ? 'Hôm nay là ngày tự do' : 'Hôm nay đã tập xong'),
      h('p', null, status.state === 'free-today' ? 'Đi bộ nhẹ, ngủ đủ. Ngày tự do tự được tính.' : 'Nghỉ ngơi và ăn đủ đạm.'),
      h('p', { class: 'muted' }, `Ngày mai: Ngày ${status.next}, ${dayTitle(s.id, status.next)}.`),
      status.creditFree ? h('p', { class: 'muted' }, `Ngày ${status.creditFree.day} (tự do) được tính vào ${fmtDay(status.creditFree.rested).toLowerCase()} bạn đã nghỉ, nên ngày mai tập luôn, không cần nghỉ nữa.`) : null);
  }
  const n = status.day, kind = status.kind;
  const early = status.earlyFree ? h('div', { class: 'notice col' },
    h('span', null, `Bạn đã nghỉ ${fmtDay(status.earlyFree.rested).toLowerCase()} nên ngày tự do (Ngày ${status.earlyFree.day}) được tính rồi. Hôm nay tập luôn Ngày ${n}.`),
    btn('ghost small', 'Hôm nay vẫn muốn nghỉ', () => { restTodayInstead(s, d); save(); render(); })) : null;
  if (kind === 'assessment') {
    const hasEntry = st.tests.some(t => t.kind === 'entry' && t.date >= s.start);
    return card(h('div', { class: 'eyebrow' }, `Ngày ${n}`), h('h2', null, 'Kiểm tra đầu vào và học kỹ thuật'),
      h('p', null, hasEntry ? 'Đã có kết quả kiểm tra. Còn buổi học kỹ thuật khoảng 15 phút.' : '4 bài kiểm tra để xếp mức, sau đó học siết bụng, gập hông, tư thế chống đẩy và treo xà.'),
      hasEntry ? btn('primary big', 'Vào buổi học kỹ thuật', startLesson) : btn('primary big', 'Bắt đầu kiểm tra', () => testScreen('entry')));
  }
  if (kind === 'test') return card(early, h('div', { class: 'eyebrow' }, `Ngày ${n}`), h('h2', null, 'Kiểm tra cuối series'), h('p', null, 'Làm lại 4 bài kiểm tra để xem bạn đã tiến bộ thế nào.'), btn('primary big', 'Bắt đầu kiểm tra', () => testScreen('final')));
  const session = buildSession(program, st, s.id, n);
  const items = kind === 'hard' ? mainPreview(program, st, s.id, n) : [];
  return card(early, h('div', { class: 'eyebrow' }, `Ngày ${n} · khoảng ${session.estMin} phút`), h('h2', null, session.title),
    items.length ? h('ul', { class: 'list ex-list' }, items.map(x => h('li', null, h('span', null, exName(x.ex)), h('span', { class: 'muted' }, `${x.sets} × ${repsLabel({ type: /s(\/bên)?$/.test(x.reps) ? 'hold' : 'reps', reps: x.reps, perSide: /\/bên$/.test(x.reps) })} · M${x.level}`))))
      : h('p', { class: 'muted' }, kind === 'recovery' ? 'Bài nhẹ, đi bộ, rồi ghi cân nặng và vòng eo.' : 'Bài nhẹ: vận động khớp, chăm lưng, đi bộ.'),
    btn('primary big', 'Bắt đầu buổi tập', () => startSession(session)));
}

// From day 22 of Series 1 and 2 (and once it is finished): what the next series needs that may not be at home yet,
// so there is time to order it.
const REMIND_FROM = 22;
const GEAR_WHEN = { 1: 'cần ngay từ đầu', 2: 'cần khi lên mức 2', 3: 'dùng ở mức 3' };
function nextGearCard(s) {
  if (s.id >= 3 || (!s.finished && s.cursor < REMIND_FROM)) return null;
  const next = s.id + 1;
  const list = toBuy(program, next, st.equipment);
  if (!list.length) return null;
  return card(h('h2', null, `Sắp sang Series ${next}`), h('p', { class: 'muted' }, 'Nên đặt mua trước vì giao hàng mất vài ngày:'),
    h('ul', { class: 'list stack' }, list.map(e => h('li', null, h('b', null, e.item.name + (e.isNew ? '' : ' (nếu chưa có)')),
      h('span', { class: 'muted' }, `${priceText(e.item)} · ${GEAR_WHEN[e.level]}`)))),
    btn('secondary', `Xem dụng cụ Series ${next}`, () => { planSeries = next; location.hash = '#plan'; }));
}

function dayTitle(seriesId, n) {
  const k = dayKind(program, seriesId, n);
  if (k === 'test') return 'kiểm tra cuối series';
  if (k === 'recovery') return 'hồi phục và đo chỉ số';
  if (k === 'assessment') return 'kiểm tra đầu vào';
  return program.series[seriesId - 1].days[((n - 1) % 7)].title;
}

// ---------- training ----------
async function play(session, onFinish) {
  const viewer = await getViewer();
  nav.hidden = true;
  showUpdateBar();
  mountPlayer(document.body, {
    program, session, viewer, lastResults: prog.lastResults(st),
    onFinish: sum => { nav.hidden = false; onFinish(sum); },
    onQuit: () => { nav.hidden = false; render(); toast('Buổi tập chưa xong nên chưa tính ngày.'); },
  });
}

function startSession(session) {
  play(session, sum => {
    if (session.kind === 'recovery') { measureScreen(session, sum); return; }
    const r = prog.recordSession(program, st, session, sum, today());
    save();
    resultScreen(session, sum, r);
  });
}

function startLesson() {
  const s = lessonSession(program, st.equipment);
  play(s, sum => {
    const r = prog.recordSession(program, st, { ...s, seriesId: 1, dayNum: 1 }, sum, today());
    save();
    resultScreen({ ...s, title: 'Học kỹ thuật' }, sum, r);
  });
}

function resultScreen(session, sum, r) {
  openOverlay(o => {
    const sets = (sum && sum.sets) || [];
    o.append(overlayHead('Xong buổi tập', () => { closeOverlay(); render(); }),
      h('div', { class: 'ov-body' },
        h('div', { class: 'big-stat' }, sum && sum.activeSec ? `${Math.round(sum.activeSec / 60)} phút` : '✓'),
        h('p', { class: 'center' }, session.title),
        r.levelUps.length ? card(h('h2', null, 'Lên mức'), h('ul', { class: 'list' }, r.levelUps.map(u => h('li', null, h('span', null, exName(u.ex)), h('b', null, `Mức ${u.to}`))))) : null,
        sets.length ? card(h('h2', null, 'Kết quả'), h('ul', { class: 'list' }, (sum.byKey || []).map(k => h('li', null, h('span', null, exName(k.ex)), h('span', { class: 'muted' }, k.results.length ? `${k.results.join(' · ')} ${k.unit}` : 'bỏ qua'))))) : null,
        r.finished ? h('p', { class: 'center' }, 'Bạn đã hoàn thành series này!') : null,
        btn('primary big', 'Xong', () => { closeOverlay(); render(); })));
  });
}

// Day 30: after the light routine, weigh in.
function measureScreen(session, sum) {
  const m = { weight: '', waist: '' };
  openOverlay(o => {
    o.append(overlayHead('Đo chỉ số ngày 30', () => { closeOverlay(); render(); }),
      h('div', { class: 'ov-body' },
        h('p', null, 'Cân buổi sáng sau khi đi vệ sinh, trước khi ăn. Đo vòng eo ngang rốn. Chụp ảnh ba góc (trước, bên, sau) cùng chỗ, cùng ánh sáng; ảnh chỉ lưu trong máy ảnh của bạn.'),
        h('div', { class: 'row2' }, field('Cân nặng (kg)', num('', { step: '0.1', oninput: e => { m.weight = e.target.value; } })), field('Vòng eo (cm)', num('', { step: '0.5', oninput: e => { m.waist = e.target.value; } }))),
        btn('primary big', 'Lưu và hoàn thành ngày 30', () => {
          prog.addMeasurement(st, today(), m);
          const r = prog.recordSession(program, st, session, sum, today());
          save(); resultScreen(session, sum, r);
        })));
  });
}

// ---------- entry test and end-of-series test ----------
function testScreen(kind) {
  const series = program.series[st.series.id - 1];
  const defs = (kind === 'entry' ? series.assessment.tests : series.finalTest.tests);
  const vals = {};
  const prev = [...st.tests].reverse().find(t => t.kind === 'entry' || t.kind === 'final');
  let timer = 0;
  const stopTimer = () => { clearInterval(timer); timer = 0; };
  openOverlay(o => {
    const body = h('div', { class: 'ov-body' });
    o.append(overlayHead(kind === 'entry' ? 'Kiểm tra đầu vào' : 'Kiểm tra cuối series', () => { stopTimer(); closeOverlay(); render(); }), body);
    body.append(h('p', null, 'Khởi động trước, làm từng bài và nghỉ 3–5 phút giữa các bài. Ghi số lần làm đúng kỹ thuật.'),
      btn('secondary', 'Khởi động 5 phút', () => { stopTimer(); play(warmupSession(program), () => testScreen(kind)); }));
    for (const t of TESTS) {
      const def = defs.find(x => x.id === t.id) || {};
      const full = series.assessment.tests.find(x => x.id === t.id) || def;
      const input = num('', { min: 0, oninput: e => { vals[t.id] = e.target.value; } });
      const tools = [];
      if (t.timer) {
        const b = btn('secondary', `Bấm giờ ${t.timer} giây`, async () => {
          if (timer) { stopTimer(); b.textContent = `Bấm giờ ${t.timer} giây`; return; }
          await audio.unlock(); audio.beep('go');
          const end = performance.now() + t.timer * 1000; let lastSec = -1;
          timer = setInterval(() => {
            const left = Math.ceil((end - performance.now()) / 1000);
            if (left !== lastSec) { lastSec = left; if (left <= 3 && left > 0) audio.beep('tick'); }
            b.textContent = left > 0 ? `Còn ${left} giây · bấm để dừng` : 'Hết giờ';
            if (left <= 0) { stopTimer(); audio.beep('done'); input.focus(); }
          }, 100);
        });
        tools.push(b);
      }
      if (t.stopwatch) {
        const b = btn('secondary', 'Bấm giờ', async () => {
          if (timer) { stopTimer(); b.textContent = 'Bấm giờ lại'; audio.beep('done'); return; }
          await audio.unlock(); audio.beep('go');
          const start = performance.now();
          timer = setInterval(() => {
            const s = Math.floor((performance.now() - start) / 1000);
            input.value = s; vals[t.id] = s;
            b.textContent = `${s} giây · bấm khi hông võng`;
          }, 200);
        });
        tools.push(b);
      }
      const prevVal = prev && prev.results[t.id];
      body.append(card(h('h2', null, def.name || full.name), h('p', null, def.how || full.how),
        full.levels ? h('p', { class: 'muted small' }, full.levels.map(l => `Mức ${l.level}: ${l.rule}`).join(' · ')) : null,
        ...tools,
        field(t.unit === 'giây' ? 'Số giây' : 'Số lần', input, prevVal != null ? `Lần trước: ${prevVal} ${t.unit}` : null),
        t.bonus ? h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: e => { vals[t.id + '_bonus'] = e.target.checked; } }), h('span', null, t.bonus)) : null));
    }
    if (kind === 'entry') {
      body.append(h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: st.profile.backSafe, onchange: e => { st.profile.backSafe = e.target.checked; } }),
        h('span', null, h('b', null, 'Bảo vệ lưng dưới'), h('small', null, 'Lưng dưới hay đau thì bật: bài gập hông và bài bụng bắt đầu ở mức 1.'))));
    }
    body.append(btn('primary big', 'Lưu kết quả', () => {
      if (TESTS.some(t => vals[t.id] === undefined || vals[t.id] === '')) { toast('Hãy điền đủ 4 bài.'); return; }
      stopTimer();
      const res = {};
      for (const t of TESTS) { res[t.id] = Number(vals[t.id]) || 0; if (vals[t.id + '_bonus']) res[t.id + '_bonus'] = true; }
      if (kind === 'entry') { prog.finishAssessment(program, st, res, today()); save(); levelsScreen(res); }
      else {
        prog.recordFinalTest(st, res, today());
        const r = prog.recordSession(program, st, { kind: 'test', title: 'Kiểm tra cuối series', seriesId: st.series.id, dayNum: st.series.cursor }, null, today());
        save(); finalScreen(res, prev, r);
      }
    }));
  });
}

function levelsScreen(res) {
  openOverlay(o => {
    o.append(overlayHead('Mức bắt đầu', () => { closeOverlay(); render(); }),
      h('div', { class: 'ov-body' },
        h('p', null, 'Mỗi nhóm động tác bắt đầu ở mức sau. App tự nâng mức khi bạn làm đủ số lần cao nhất ở mọi hiệp trong 2 buổi liền.'),
        card(h('ul', { class: 'list' }, PATTERN_GROUPS.map(g => {
          const t = TESTS.find(x => g.patterns.some(p => x.patterns.includes(p)));
          let l = levelFromTest(t, res[t.id], res[t.id + '_bonus']);
          if (st.profile.backSafe && ['Gập hông', 'Bụng'].includes(g.name)) l = 1;
          return h('li', null, h('span', null, g.name), h('b', null, `Mức ${l}`));
        }))),
        btn('primary big', 'Vào buổi học kỹ thuật', () => { closeOverlay(); startLesson(); }),
        btn('ghost', 'Để sau', () => { closeOverlay(); render(); })));
  });
}

function finalScreen(res, prev, r) {
  openOverlay(o => {
    o.append(overlayHead('Kết quả kiểm tra', () => { closeOverlay(); render(); }),
      h('div', { class: 'ov-body' },
        card(h('ul', { class: 'list' }, TESTS.map(t => {
          const def = program.series[0].assessment.tests.find(x => x.id === t.id);
          const before = prev && prev.results[t.id];
          const diff = before != null ? res[t.id] - before : null;
          return h('li', null, h('span', null, def.name), h('b', null, `${res[t.id]} ${t.unit}`, diff != null ? h('small', { class: diff >= 0 ? 'up' : 'down' }, ` ${diff >= 0 ? '+' : ''}${diff}`) : null));
        }))),
        h('p', { class: 'muted' }, program.series[0].finalTest.passRule),
        btn('primary big', 'Xong', () => { closeOverlay(); render(); })));
  });
}

// ---------- Plan ----------
let planSeries = null;
function planView() {
  const cur = st.series;
  const sid = planSeries || cur.id;
  const series = program.series[sid - 1];
  const out = [h('header', { class: 'page-head' }, h('h1', null, 'Lộ trình'))];
  out.push(h('div', { class: 'seg tabs3' }, program.series.map(s => h('label', null, h('input', { type: 'radio', name: 'ps', checked: s.id === sid, onchange: () => { planSeries = s.id; render(); } }), h('span', null, `Series ${s.id}`)))));
  out.push(card(h('h2', null, series.name), h('p', null, series.goal)));
  out.push(gearCard(sid));
  const grid = h('div', { class: 'days' });
  for (let n = 1; n <= SERIES_LEN; n++) {
    const k = dayKind(program, sid, n);
    const isCur = sid === cur.id;
    const done = isCur && cur.done[n];
    const cls = ['day', k, done ? 'done' : '', isCur && !cur.finished && n === cur.cursor ? 'now' : '', sid < cur.id || (cur.finished && isCur) ? 'done' : ''].join(' ');
    grid.append(h('button', { type: 'button', class: cls, onclick: () => dayScreen(sid, n) }, h('b', null, n), h('small', null, { hard: '', light: 'nhẹ', free: 'tự do', test: 'kiểm tra', recovery: 'hồi phục', assessment: 'kiểm tra' }[k])));
  }
  out.push(card(h('h2', null, '30 ngày'), grid, h('p', { class: 'muted small' }, 'Bấm vào một ngày để xem bài tập.')));
  out.push(card(h('h2', null, '4 tuần'), h('ul', { class: 'list stack' }, series.weeks.map(w => h('li', null, h('b', null, `Tuần ${w.week}: ${w.theme}`), h('span', { class: 'muted' }, w.note))))));
  out.push(card(h('h2', null, 'Mức hiện tại'), h('ul', { class: 'list' }, prog.seriesKeys(program, sid).map(it => {
    const l = (st.levels || {})[it.key] || 1;
    const p = pickExercise(program, it, l, st.equipment, sid);
    return h('li', null, h('span', null, it.slot, h('small', { class: 'muted block' }, exName(p.ex) + (p.substituted ? ' (thay thế)' : ''))), h('b', null, `Mức ${l}`));
  }))));
  out.push(card(h('h2', null, 'Cách lên mức'), h('p', null, series.progressionRule)));
  return out;
}

// What to buy for a series, grouped by the level that first needs it. Items already needed from the start of an
// earlier series (and, for the ones the app tracks, ticked in Cài đặt) shrink to one line.
function gearCard(sid) {
  const eq = st.equipment || {};
  const plan = gearPlan(program, sid);
  const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
  const groups = GEAR_LEVELS.map(([lvl, label]) => {
    const here = plan.filter(e => e.level === lvl);
    const kept = here.filter(e => e.since && (!e.item.flag || eq[e.item.flag]));
    const rows = [...new Set(kept.map(e => e.since))].map(n => h('li', null,
      h('b', null, kept.filter(e => e.since === n).map((e, i) => (i ? lower(e.item.name) : e.item.name)).join(', ')),
      h('span', { class: 'gear-have' }, `Đã có từ Series ${n}`)));
    for (const e of here) if (!kept.includes(e)) rows.push(gearItem(e, sid, eq));
    return rows.length ? [h('div', { class: 'gear-grp' }, label), h('ul', { class: 'list gear' }, rows)] : [];
  });
  return h('section', { class: 'card gear-card' }, h('h2', null, `Dụng cụ cho Series ${sid}`), h('p', { class: 'muted small' }, gearSummary(program, sid, eq)),
    ...groups.flat(),
    h('p', { class: 'small' }, h('b', null, 'Có sẵn trong nhà: '), homeItems(program, sid).join(', ') + '.'),
    h('p', { class: 'muted small' }, 'Mua xong thì đánh dấu trong Cài đặt › Dụng cụ để app dùng đúng bài. Giá tham khảo trên các sàn, tháng 12/2026.'));
}
function gearItem(e, sid, eq) {
  const it = e.item;
  const use = (it.use || `Bài: ${e.first.map(exName).join(' · ')}${e.more ? `, thêm ${e.more} bài ở mức trên` : ''}.`) + (it.notes && it.notes[sid] ? ' ' + it.notes[sid] : '');
  return h('li', null,
    h('div', { class: 'gear-row' }, h('b', null, it.name, e.isNew ? h('i', { class: 'gear-new' }, 'MỚI') : null),
      it.flag && eq[it.flag] ? h('span', { class: 'gear-price have' }, 'đã có')
        : h('span', { class: 'gear-price' }, priceText(it), it.optional ? h('small', { class: 'block' }, 'không bắt buộc') : null)),
    h('span', { class: 'gear-use' }, use),
    it.tip ? h('span', { class: 'gear-tip' }, it.tip) : null);
}

function dayScreen(sid, n) {
  const k = dayKind(program, sid, n);
  openOverlay(o => {
    const body = h('div', { class: 'ov-body' });
    o.append(overlayHead(`Series ${sid} · Ngày ${n}`), body);
    if (k === 'free') { body.append(h('p', null, 'Ngày tự do: đi bộ nhẹ, nghỉ ngơi. Ngày này tự được tính.')); return; }
    if (k === 'assessment' || k === 'test') { body.append(h('p', null, k === 'test' ? 'Kiểm tra cuối series: chống đẩy tối đa, kéo ngang, squat 60 giây, plank.' : 'Kiểm tra đầu vào và buổi học kỹ thuật.')); return; }
    const s = buildSession(program, st, sid, n);
    body.append(h('h2', null, s.title), h('p', { class: 'muted' }, `Khoảng ${s.estMin} phút`));
    const groups = {};
    for (const x of s.steps) if (x.type !== 'rest') (groups[x.phase] = groups[x.phase] || new Map()).set(x.ex + (x.key || ''), x);
    const names = { warmup: 'Khởi động', main: 'Bài chính', finisher: 'Bài kết', cooldown: 'Giãn cơ', light: 'Bài nhẹ' };
    for (const [ph, m] of Object.entries(groups)) {
      body.append(card(h('h2', null, names[ph] || ph), h('ul', { class: 'list' }, [...m.values()].map(x => h('li', { onclick: () => exerciseScreen(x.ex, () => dayScreen(sid, n)) },
        h('span', null, exName(x.ex)), h('span', { class: 'muted' }, x.sets > 1 ? `${x.sets} × ${repsLabel(x)}` : repsLabel(x)))))));
    }
  });
}

// ---------- Library ----------
let libQuery = '', libGroup = 'all';
const LIB_GROUPS = [...PATTERN_GROUPS, { name: 'Khởi động, giãn cơ', patterns: ['mobility', 'stretch'] }, { name: 'Khác', patterns: ['cardio', 'skill'] }];
const EQ_NAMES = { pullup_bar: 'xà đơn', band: 'dây kháng lực', rings: 'vòng treo', weight: 'tạ', backpack: 'balo có tải', parallettes: 'parallettes', chair: 'ghế', table: 'bàn', wall: 'tường', towel: 'khăn', mat: 'thảm', ab_wheel: 'con lăn' };
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

function libraryView() {
  const list = h('ul', { class: 'list lib' });
  const fill = () => {
    list.textContent = '';
    const q = fold(libQuery.trim());
    const g = LIB_GROUPS.find(x => x.name === libGroup);
    const items = Object.entries(EX).filter(([id, e]) => (!g || g.patterns.includes(e.pattern)) && (!q || fold(e.name + ' ' + e.nameEn + ' ' + e.primary.join(' ')).includes(q)));
    items.sort((a, b) => a[1].name.localeCompare(b[1].name, 'vi'));
    for (const [id, e] of items) {
      list.append(h('li', { onclick: () => exerciseScreen(id) },
        h('span', null, e.name, h('small', { class: 'muted block' }, e.primary.join(', '))),
        h('span', { class: 'tags' }, e.equipment.filter(q2 => ['pullup_bar', 'band', 'rings', 'weight', 'ab_wheel'].includes(q2)).map(q2 => h('i', { class: 'tag' }, EQ_NAMES[q2])), e.lowBack === 'caution' ? h('i', { class: 'tag warn' }, 'lưng') : null)));
    }
    if (!items.length) list.append(h('li', { class: 'muted' }, 'Không tìm thấy bài nào.'));
  };
  const search = h('input', { type: 'search', placeholder: 'Tìm bài tập hoặc nhóm cơ', value: libQuery, oninput: e => { libQuery = e.target.value; fill(); } });
  const chips = h('div', { class: 'chips' }, [{ name: 'all', label: 'Tất cả' }, ...LIB_GROUPS.map(g => ({ name: g.name, label: g.name }))].map(g =>
    h('button', { type: 'button', class: 'chip' + (libGroup === g.name ? ' on' : ''), onclick: () => { libGroup = g.name; render(); } }, g.label)));
  fill();
  return [h('header', { class: 'page-head' }, h('h1', null, 'Thư viện'), h('div', { class: 'muted' }, `${Object.keys(EX).length} bài tập`)), search, chips, list];
}

async function exerciseScreen(id, onBack) {
  const e = EX[id];
  const back = () => { if (viewer) viewer.stop(); if (onBack) onBack(); else { closeOverlay(); render(); } };
  let viewer = null;
  const stage = h('div', { class: 'stage' });
  openOverlay(o => {
    o.append(overlayHead(e.name, back), stage,
      h('div', { class: 'ov-body' },
        h('p', null, e.oneLine),
        h('ul', { class: 'list' },
          e.primary.length ? h('li', null, h('span', null, 'Cơ chính'), h('b', null, e.primary.join(', '))) : null,
          e.secondary.length ? h('li', null, h('span', null, 'Cơ phụ'), h('span', null, e.secondary.join(', '))) : null,
          h('li', null, h('span', null, 'Dụng cụ'), h('span', null, e.equipment.filter(q => q !== 'none').map(q => EQ_NAMES[q] || q).join(', ') || 'không cần'))),
        e.lowBack === 'caution' ? h('div', { class: 'notice warn' }, 'Lưng dưới: ' + (e.lowBackNote || 'thận trọng, giữ lưng trung tính.')) : null,
        h('p', { class: 'muted small' }, e.nameEn)));
  });
  viewer = await getViewer();
  if (viewer && stage.isConnected) {
    viewer.mount(stage);
    const animated = viewer.setExercise(id, { primary: e.primary, secondary: e.secondary });
    viewer.start();
    stage.append(h('div', { class: 'stage-note' }, animated ? 'Kéo ngang để xoay' : 'Hoạt hình bài này sẽ có ở bản sau · tô màu nhóm cơ'));
  } else stage.append(h('div', { class: 'stage-note' }, e.primary.join(', ')));
}

// ---------- Nutrition ----------
function foodView() {
  const out = [h('header', { class: 'page-head' }, h('h1', null, 'Dinh dưỡng'), h('div', { class: 'muted' }, 'Mục tiêu mỗi ngày'))];
  const w = prog.currentWeight(st);
  const t = targets(st.profile, w);
  if (!t) { out.push(card(h('p', null, 'Điền tuổi, chiều cao và cân nặng trong Cài đặt để tính mục tiêu.'), btn('primary', 'Mở Cài đặt', () => { location.hash = '#settings'; }))); return out; }
  out.push(h('div', { class: 'seg' }, Object.entries(GOALS).map(([k, g]) => h('label', null, h('input', { type: 'radio', name: 'goal', checked: (st.profile.goal || 'giam_mo') === k, onchange: () => { st.profile.goal = k; save(); render(); } }), h('span', null, g.name)))));
  out.push(h('div', { class: 'stats' },
    stat(`${t.kcal}`, 'kcal mỗi ngày'), stat(`${t.protein} g`, `đạm (${t.proteinRange[0]}–${t.proteinRange[1]} g)`),
    stat(`${t.carbs} g`, 'tinh bột'), stat(`${t.fat} g`, 'chất béo'),
    stat(`${String(t.waterL).replace('.', ',')} L`, 'nước'), stat(`${t.fiber} g`, 'chất xơ')));
  out.push(card(h('ul', { class: 'bullets' },
    h('li', null, `Chia đạm đều 3–4 bữa, khoảng ${t.perMealProtein} g mỗi bữa.`),
    h('li', null, `${t.weeklyChange}. Cân 2–3 lần mỗi tuần vào buổi sáng và xem xu hướng, không xem từng ngày.`),
    h('li', null, `Tính theo cân nặng ${w} kg và mức hoạt động 5 buổi tập cộng 8.000–10.000 bước mỗi ngày. Năng lượng duy trì ước tính ${t.tdee} kcal.`),
    h('li', null, 'Gợi ý món cơm bình dân theo mục tiêu sẽ có ở bản sau.'))));

  const m = { weight: '', waist: '' };
  const advice = trendAdvice(st.measurements, st.profile.goal);
  out.push(card(h('h2', null, 'Cân nặng'),
    advice ? h('div', { class: 'notice' }, `${advice.pct > 0 ? '+' : ''}${advice.pct}% mỗi tuần. ${advice.text}`) : h('p', { class: 'muted small' }, 'Sau khoảng 2 tuần cân đều, app sẽ gợi ý chỉnh lượng ăn.'),
    h('div', { class: 'row2' }, field('Cân nặng (kg)', num('', { step: '0.1', oninput: e => { m.weight = e.target.value; } })), field('Vòng eo (cm)', num('', { step: '0.5', oninput: e => { m.waist = e.target.value; } }))),
    btn('secondary', 'Lưu hôm nay', () => { if (prog.addMeasurement(st, today(), m)) { save(); render(); toast('Đã lưu.'); } else toast('Hãy điền cân nặng hoặc vòng eo.'); }),
    h('ul', { class: 'list' }, (st.measurements || []).slice(-6).reverse().map(x => h('li', null, h('span', null, fmtShort(x.date)), h('span', null, [x.weight ? `${x.weight} kg` : '', x.waist ? `eo ${x.waist} cm` : ''].filter(Boolean).join(' · ')))))));
  out.push(sourcesCard('Nguồn', NUTRITION_SOURCES));
  return out;
}
const stat = (v, l) => h('div', { class: 'stat' }, h('b', null, v), h('span', null, l));
const sourcesCard = (title, list) => h('details', { class: 'card sources' }, h('summary', null, title), h('ul', null, list.map(s => h('li', null, h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.title + (s.year ? ` (${s.year})` : ''))))));

// ---------- Settings ----------
function settingsView() {
  const out = [h('header', { class: 'page-head' }, h('h1', null, 'Cài đặt'))];
  const p = { ...st.profile };
  out.push(card(h('h2', null, 'Thông tin'), ...profileFields(p), btn('primary', 'Lưu thông tin', () => {
    if (!profileOk(p)) { toast('Hãy điền tuổi, chiều cao và cân nặng.'); return; }
    const wasSafe = !!st.profile.backSafe;
    st.profile = { ...st.profile, ...p };
    if (p.backSafe && !wasSafe) { const ch = prog.setBackSafe(program, st, true); if (ch.length) toast(`Đã đưa ${ch.length} nhóm bài gập hông và bụng về mức 1.`); }
    save(); toast('Đã lưu.'); render();
  })));
  const eq = { ...st.equipment };
  out.push(card(h('h2', null, 'Dụng cụ'), ...equipmentFields(eq, () => { st.equipment = { ...eq }; save(); })));
  out.push(card(h('h2', null, 'Âm thanh'),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: st.settings.voice, onchange: e => { st.settings.voice = e.target.checked; save(); } }), h('span', null, h('b', null, 'Giọng đọc'), h('small', null, 'Đọc tên bài, số lần và thời gian nghỉ.'))),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: st.settings.beeps, onchange: e => { st.settings.beeps = e.target.checked; save(); } }), h('span', null, h('b', null, 'Tiếng bíp'), h('small', null, 'Đếm ngược 3 giây và báo bắt đầu, nghỉ.')))));
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    try { st = store.parseBackup(await f.text()); save(); toast('Đã khôi phục dữ liệu.'); render(); } catch (x) { toast(x.message || 'Không đọc được tệp.'); }
  } });
  out.push(card(h('h2', null, 'Sao lưu'), h('p', { class: 'muted' }, 'Dữ liệu chỉ nằm trên máy này. Xuất tệp sao lưu định kỳ để không mất khi đổi máy hoặc xóa trình duyệt.'),
    h('div', { class: 'row2' }, btn('secondary', 'Xuất tệp', () => {
      const a = h('a', { href: URL.createObjectURL(store.backupBlob(st)), download: `tap-luyen-${today()}.json` });
      document.body.append(a); a.click(); a.remove();
    }), btn('secondary', 'Nhập tệp', () => file.click())), file));
  out.push(card(h('h2', null, 'Bắt đầu lại'), h('p', { class: 'muted' }, 'Xóa mọi dữ liệu trên máy này.'), confirmBtn('danger', 'Xóa dữ liệu', 'Bấm lần nữa để xóa hết', () => {
    st = store.defaultState(); save(); ob = { step: 0, profile: { sex: 'nam', goal: 'giam_mo', backSafe: false }, equipment: { ...store.defaultState().equipment } }; location.hash = '#today'; render();
  })));
  out.push(h('details', { class: 'card sources' }, h('summary', null, 'Nguyên tắc của lộ trình'), h('ul', null, program.principles.map(x => h('li', null, h('b', null, x.title + '. '), x.text)))));
  out.push(sourcesCard('Nguồn khoa học', program.sources));
  out.push(h('details', { class: 'card sources' }, h('summary', null, 'Giấy phép'), h('ul', null,
    h('li', null, 'Nhân vật 3D: Microsoft Rocketbox Avatar Library, © 2020 Microsoft, giấy phép MIT. ', h('a', { href: 'licenses/rocketbox.txt', target: '_blank', rel: 'noopener' }, 'Toàn văn giấy phép')),
    h('li', null, 'Hình 3D: three.js, giấy phép MIT.'),
    h('li', null, 'Giọng đọc: VieNeu-TTS, giấy phép Apache 2.0.'))));
  return out;
}

render();

// Keep every file of the app on the phone (dist/sw.js, made by tools/build.mjs), so it opens and speaks with no
// network, and ask the browser not to clear the training log and those files when space runs low.
// A new version is offered by the bar above the tabs (see showUpdateBar); after "Cập nhật" the page reloads into it.
document.body.append(updateBar);
showUpdateBar();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating) location.reload();
    else { swapped = true; showUpdateBar(); }       // switched from another tab: reload here once the user is ready
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(watchUpdates).catch(() => {}));
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
