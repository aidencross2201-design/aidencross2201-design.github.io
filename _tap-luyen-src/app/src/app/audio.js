// Coaching sounds: synthesized beeps plus pre-recorded Vietnamese voice clips, through one compressor so they stay loud.
let ctx = null, master = null, voiceGain = null, manifest = null;
const buffers = new Map();
let queue = Promise.resolve();
export const prefs = { voice: true, beeps: true };

export async function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
    master = ctx.createGain(); master.gain.value = 1.0;
    voiceGain = ctx.createGain(); voiceGain.gain.value = 1.0;
    voiceGain.connect(master); master.connect(comp); comp.connect(ctx.destination);
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* not supported */ }
  }
  if (ctx.state !== 'running') { try { await ctx.resume(); } catch (e) { /* ignore */ } }
  const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();   // a silent sound unlocks iOS
  s.buffer = b; s.connect(ctx.destination); s.start(0);
  if (!manifest) {
    try { manifest = await (await fetch('audio/voice.json')).json(); } catch (e) { manifest = {}; }
  }
}

const TONES = {
  tick: [[1000, 0.12]],
  go: [[1480, 0.42]],
  rest: [[740, 0.45]],
  half: [[1200, 0.1], [1200, 0.1]],
  done: [[880, 0.16], [1175, 0.16], [1480, 0.36]],
};
export function beep(kind) {
  if (!ctx || !prefs.beeps) return;
  let t = ctx.currentTime + 0.01;
  for (const [f, d] of TONES[kind] || TONES.tick) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55, t + 0.008);
    g.gain.setValueAtTime(0.55, t + d - 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + d + 0.02);
    t += d + 0.06;
  }
}

async function buffer(key) {
  if (buffers.has(key)) return buffers.get(key);
  const file = manifest && manifest[key];
  if (!file) return null;
  const p = fetch('audio/' + file).then(r => r.arrayBuffer()).then(a => new Promise((res, rej) => ctx.decodeAudioData(a, res, rej))).catch(() => null);
  buffers.set(key, p);
  return p;
}
export function preload(keys) { if (ctx) keys.forEach(k => buffer(k)); }

function playNow(buf) {
  return new Promise(res => {
    const s = ctx.createBufferSource();
    s.buffer = buf; s.connect(voiceGain); s.onended = res; s.start();
  });
}

// Speak clips in order; later calls wait for earlier ones.
export function say(...keys) {
  if (!ctx || !prefs.voice) return queue;
  queue = queue.then(async () => {
    for (const k of keys) { const b = await buffer(k); if (b) await playNow(b); }
  }).catch(() => {});
  return queue;
}
export function sayNow(...keys) { queue = Promise.resolve(); return say(...keys); }

export const NUMBER_KEYS = n => 'n' + n;
export function restKey(sec) { return manifest && manifest['nghi_' + sec] ? 'nghi_' + sec : 'nghi'; }
