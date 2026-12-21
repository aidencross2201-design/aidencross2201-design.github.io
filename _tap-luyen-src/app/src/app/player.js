// The training screen: draws a run (run.js) and plays its sounds.
// mountPlayer(root, { program, session, viewer, lastResults, onFinish, onQuit }) -> { destroy }
//   viewer       optional, from three/viewer.js createViewer(); without it the muscles are listed instead.
//   lastResults  optional { key: value } from the previous session, used as the first guess for each exercise.
//   onFinish(summary)  called once the session is over; onQuit(summary) when the trainee leaves early.
import { createRun, repsLabel, voiceKeys, REST_STEP } from './run.js';
import * as audio from './audio.js';

const PHASE_NAMES = { warmup: 'Khởi động', main: 'Bài chính', finisher: 'Bài kết', cooldown: 'Giãn cơ', lesson: 'Học kỹ thuật', light: 'Bài nhẹ' };

const mmss = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function button(cls, text, onClick) {
  const b = el('button', 'btn ' + cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

// Keeps the screen on while training. Browsers drop the lock when the page is hidden, so it is asked for again on return.
export function keepAwake() {
  let lock = null, on = true;
  const req = async () => {
    if (!on || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
    try { lock = await navigator.wakeLock.request('screen'); } catch (e) { lock = null; }
  };
  const vis = () => { if (document.visibilityState === 'visible') req(); };
  document.addEventListener('visibilitychange', vis);
  req();
  return () => { on = false; document.removeEventListener('visibilitychange', vis); if (lock) lock.release().catch(() => {}); lock = null; };
}

export function mountPlayer(root, opts) {
  const { program, session, viewer } = opts;
  const run = createRun(session, { lastResults: opts.lastResults, restKey: audio.restKey });
  const now = () => performance.now();
  let timer = 0, release = null, shownEx = null, quitArmed = 0, closed = false;

  // ---- layout ----
  const box = el('div', 'player');
  const top = el('div', 'pl-top');
  const quitBtn = button('pl-quit ghost', 'Thoát', onQuit);
  const phaseLbl = el('div', 'pl-phase');
  const pauseBtn = button('pl-pause ghost', 'Tạm dừng', togglePause);
  top.append(quitBtn, phaseLbl, pauseBtn);
  const bar = el('div', 'pl-progress'); const barFill = el('i'); bar.append(barFill);
  const stage = el('div', 'pl-stage');
  const muscles = el('div', 'pl-muscles');
  const info = el('div', 'pl-info');
  const kicker = el('div', 'pl-kicker');
  const name = el('h2', 'pl-name');
  const cue = el('p', 'pl-cue');
  const tip = el('p', 'pl-tip');
  info.append(kicker, name, cue, tip);
  const big = el('div', 'pl-big');
  const sub = el('div', 'pl-sub');
  const log = el('div', 'pl-log');
  const logLbl = el('span', 'pl-log-label');
  const logVal = el('strong', 'pl-log-value');
  log.append(logLbl, button('pl-step', '−', () => { run.adjust(-1); draw(); }), logVal, button('pl-step', '+', () => { run.adjust(1); draw(); }));
  const actions = el('div', 'pl-actions');
  const paused = el('div', 'pl-paused');
  paused.append(el('div', 'pl-paused-title', 'Đang tạm dừng. Xem lại động tác, kéo hình để xoay.'), button('primary big', 'Tập tiếp', togglePause));
  box.append(top, bar, stage, info, big, sub, log, actions, paused);
  root.append(box);
  if (viewer) { viewer.mount(stage); } else stage.append(muscles);

  // ---- start screen: the tap unlocks sound on iPhone ----
  const startBox = el('div', 'pl-start');
  startBox.append(
    el('h2', 'pl-start-title', session.title),
    el('p', 'pl-start-meta', `Khoảng ${session.estMin} phút · ${session.steps.filter(s => s.type !== 'rest').length} lượt`),
    button('primary big', 'Bắt đầu', begin),
  );
  box.append(startBox);
  box.classList.add('is-start');
  showExercise(session.steps.find(s => s.type !== 'rest'));
  if (viewer) viewer.start();

  async function begin() {
    await audio.unlock();
    audio.preload(voiceKeys(session, audio.restKey));
    release = keepAwake();
    box.classList.remove('is-start');
    startBox.remove();
    play(run.start(now()));
    timer = setInterval(loop, 200);
    document.addEventListener('visibilitychange', loop);
    draw();
  }

  function play(events) {
    for (const e of events) {
      if (e.beep) audio.beep(e.beep);
      else if (e.say) audio.say(...e.say);
      else if (e.vibrate && navigator.vibrate) { try { navigator.vibrate(e.vibrate); } catch (x) { /* not allowed */ } }
    }
    if (run.finished) finish();
  }

  function loop() { if (!closed) { play(run.tick(now())); draw(); } }

  function act(fn) { return () => { play(fn(now())); draw(); }; }

  function togglePause() {
    if (run.paused) run.resume(now());
    else run.pause(now());       // the 3D coach keeps moving so the movement can be watched while paused
    draw();
  }

  function onQuit() {
    if (!run.started) { close(); if (opts.onQuit) opts.onQuit(null); return; }
    if (Date.now() - quitArmed > 3000) {          // ask once on the button itself instead of a pop-up
      quitArmed = Date.now();
      quitBtn.textContent = 'Bấm lần nữa để thoát';
      setTimeout(() => { if (!closed) quitBtn.textContent = 'Thoát'; }, 3000);
      return;
    }
    run.pause(now());
    const sum = run.summary();
    close();
    if (opts.onQuit) opts.onQuit(sum);
  }

  function finish() {
    if (closed) return;
    const sum = run.summary();
    close();
    if (opts.onFinish) opts.onFinish(sum);
  }

  function close() {
    closed = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', loop);
    if (release) release();
    if (viewer) viewer.stop();
    box.remove();
  }

  function showExercise(step) {
    if (!step || step.ex === shownEx) return;
    shownEx = step.ex;
    const ex = program.exercises[step.ex] || {};
    if (viewer) viewer.setExercise(step.ex, { primary: ex.primary || [], secondary: ex.secondary || [] });
    else {
      muscles.textContent = '';
      muscles.append(el('div', 'pl-muscles-main', (ex.primary || []).join(', ')));
      if ((ex.secondary || []).length) muscles.append(el('div', 'pl-muscles-sub', 'Phụ: ' + ex.secondary.join(', ')));
    }
  }

  function setActions(key, list) {
    if (actions.dataset.key === key) return;    // keep the same buttons so a tap is never lost to a redraw
    actions.dataset.key = key;
    actions.textContent = '';
    actions.append(...list);
  }

  // ---- draw ----
  function draw() {
    if (closed) return;
    const t = now();
    const v = run.view(t);
    if (v.kind === 'end') return;
    const step = v.step;
    const ex = program.exercises[step.ex] || {};
    box.dataset.kind = v.kind;
    box.classList.toggle('is-paused', v.paused);
    pauseBtn.textContent = v.paused ? 'Tập tiếp' : 'Tạm dừng';
    barFill.style.width = (v.progress * 100).toFixed(1) + '%';
    phaseLbl.textContent = PHASE_NAMES[step.phase] || '';
    showExercise(step);

    const bits = [];
    if (v.kind === 'prep') bits.push('Chuẩn bị');
    if (v.kind === 'rest') bits.push('Nghỉ · tiếp theo');
    if (step.sets > 1) bits.push(`Hiệp ${step.set}/${step.sets}`);
    if (step.level) bits.push(`Mức ${step.level}`);
    if (step.substituted) bits.push('Bài thay thế');
    kicker.textContent = bits.join(' · ');
    name.textContent = ex.name || step.ex;
    cue.textContent = [step.note, ex.oneLine, step.tempo && step.type === 'reps' ? `Nhịp ${step.tempo.replace(/-/g, '\u2011')}` : ''].filter(Boolean).join(' ');
    tip.textContent = v.paused && ex.lowBackNote ? 'Lưu ý: ' + ex.lowBackNote : '';
    tip.hidden = !tip.textContent;

    if (v.kind === 'work' && step.type === 'reps') {
      big.textContent = repsLabel(step);
      sub.textContent = mmss(v.elapsed);
      setActions('reps', [button('ghost', 'Bỏ qua', act(run.skip)), button('primary big', 'Xong hiệp', act(run.done))]);
    } else if (v.kind === 'work') {
      big.textContent = mmss(v.left);
      sub.textContent = v.side ? (v.side === 1 ? 'Bên thứ nhất' : 'Đổi bên') : repsLabel(step);
      setActions('timed', [button('ghost', 'Quay lại', act(run.back)), button('primary big', 'Xong', act(run.done))]);
    } else if (v.kind === 'prep') {
      big.textContent = mmss(v.left);
      sub.textContent = repsLabel(step);
      setActions('prep', [button('ghost', 'Quay lại', act(run.back)), button('primary big', 'Bắt đầu ngay', act(run.done))]);
    } else {
      big.textContent = mmss(v.left);
      sub.textContent = repsLabel(step);
      setActions('rest', [button('ghost', `+${REST_STEP} giây`, act(t => run.addRest(t))), button('primary big', 'Bỏ nghỉ', act(run.done))]);
    }

    const l = v.log;
    log.hidden = !l;
    if (l) {
      const lex = program.exercises[l.step.ex] || {};
      const setTxt = l.step.sets > 1 ? `hiệp ${l.step.set}` : '';
      logLbl.textContent = l.step.ex === step.ex ? (setTxt ? `Hiệp ${l.step.set} vừa tập:` : 'Vừa tập:') : `${lex.name || l.step.ex}${setTxt ? ', ' + setTxt : ''}:`;
      logVal.textContent = `${l.value} ${l.unit}`;
    }
  }

  return { destroy: close, run };
}
