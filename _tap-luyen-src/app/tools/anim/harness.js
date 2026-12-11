// Page script for tools/anim/render.mjs: one viewer drawing into a fixed-size canvas, driven from Playwright.
import { createViewer } from '../../src/three/viewer.js';
import { MOVES } from '../../src/three/moves.js';
import program from '../../src/program.json';

const canvas = document.getElementById('c');
const sheet = document.getElementById('s');
let viewer = null;
const CAP = 112;   // height of the caption strip under video frames
window.api = {
  async init(w, h) {
    canvas.width = w; canvas.height = h; canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    viewer = await createViewer({ canvas, url: 'coach.glb', keepBuffer: true, pixelRatio: 1, fixedSize: true });
    viewer.resize();
    return Object.keys(MOVES);
  },
  show(id) {
    const e = program.exercises[id] || {};
    const animated = viewer.setExercise(id, { primary: e.primary || [], secondary: e.secondary || [] });
    viewer.setYaw(0);
    return { animated, dur: viewer.duration(), name: e.name || id, oneLine: e.oneLine || '' };
  },
  frame(t) { viewer.renderAt(t); },
  // run a measuring function (source text) with the viewer; returns its result
  run(src, arg) { return new Function('viewer', 'arg', src)(viewer, arg); },
  // a row of frames at the given times, drawn into the sheet canvas at row r
  row(id, times, r, cols, tw, th) {
    const info = this.show(id);
    const g = sheet.getContext('2d');
    if (r === 0) { sheet.width = cols * tw; sheet.height = th; }
    times.forEach((t, i) => {
      viewer.renderAt(t);
      g.drawImage(canvas, i * tw, 0, tw, th);
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(i * tw, 0, tw, 22);
      g.fillStyle = '#fff'; g.font = '600 14px Inter, sans-serif';
      g.fillText(`${id}  t=${t.toFixed(2)}`, i * tw + 6, 16);
    });
    return sheet.toDataURL('image/png');
  },
  // one captioned video frame: the 3D view with a caption strip below it (so nothing in the view is covered)
  caption(id, t, tag) {
    const info = this.show(id);
    viewer.renderAt(t);
    const W = canvas.width, H = canvas.height + CAP;
    sheet.width = W; sheet.height = H;
    const g = sheet.getContext('2d');
    g.drawImage(canvas, 0, 0);
    g.fillStyle = '#FFFAF3'; g.fillRect(0, H - CAP, W, CAP);
    g.fillStyle = '#1C1917'; g.font = '700 28px Inter, sans-serif'; g.fillText(info.name, 24, H - CAP + 42);
    g.fillStyle = '#463E37'; g.font = '400 19px Inter, sans-serif';
    wrap(g, info.oneLine, 24, H - CAP + 72, W - 48, 24);
    if (tag) { g.font = '600 17px Inter, sans-serif'; const w = g.measureText(tag).width + 28; g.fillStyle = 'rgba(193,139,32,.92)'; roundRect(g, 16, 14, w, 32, 16); g.fillStyle = '#fff'; g.fillText(tag, 30, 36); }
    return sheet.toDataURL('image/jpeg', 0.93);
  },
};
function wrap(g, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y, n = 0;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lh; if (++n >= 2) break; } else line = test;
  }
  if (n < 2 && line) g.fillText(line, x, yy);
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); }
window.MOVES = MOVES;      // eval scripts may read the moves (and their cached measurements)
window.ready = true;
