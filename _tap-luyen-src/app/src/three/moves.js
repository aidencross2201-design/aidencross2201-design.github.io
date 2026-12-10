// How the coach performs each exercise of the programme. Units cm; the coach stands at the origin facing +z,
// his left is +x (see rig.js for the pose format). Each move: dur (seconds per loop), cam, props, pose(t, rig).
// pose(t) gets t from 0 to 1 over one loop and returns a pose for rig.apply (it may add `props` and `cam`);
// props may also be a function (t, rig) called after the pose, so bands and towels can follow the hands.
import { track, curve, ease } from './rig.js';

const S = ['L', 'R'];
const K = { L: 1, R: -1 };
const OTHER = { L: 'R', R: 'L' };
const sin = Math.sin, cos = Math.cos, PI = Math.PI, D = PI / 180;
const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => ease((x - a) / (b - a));                 // 0 before a, 1 after b, eased between
const pulse = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x));
const breath = (t, n = 3) => 0.5 - 0.5 * cos(2 * PI * n * t);
const lerp = (a, b, w) => a + (b - a) * w;
const lerp3 = (a, b, w) => a.map((x, i) => x + (b[i] - x) * w);
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const MAT = { at: [0, 0, 0] };

// ---------- cameras: target, direction from the target to the camera, area to fit (w, h in cm)
const CAM = {
  front: (y = 100, fit = [150, 205]) => ({ target: [0, y, 4], dir: [0.42, 0.18, 1], fit, fov: 30 }),
  front3q: (y = 100, fit = [160, 205]) => ({ target: [0, y, 4], dir: [0.85, 0.2, 1], fit, fov: 30 }),
  sideL: (y = 60, z = 0, fit = [215, 150]) => ({ target: [0, y, z], dir: [1, 0.22, 0.28], fit, fov: 30 }),
  sideR: (y = 60, z = 0, fit = [215, 150]) => ({ target: [0, y, z], dir: [-1, 0.22, 0.28], fit, fov: 30 }),
};

// ---------- standing
// arm hanging relaxed by the side (as an arm reaching from the shoulder, so it blends with other reaching arms)
const HANG = (s, o = {}) => ({ dir: [K[s] * (o.out ?? 0.13), -1, o.fwd ?? 0.04], elbow: o.elbow ?? 12, pole: [K[s] * 0.3, -0.1, -1], hand: { palm: [-K[s], 0, -0.1] } });
// feet: ball of the foot positions (x, z); hip-width stance by default
function feet(o = {}) {
  const w = o.width ?? 11, z = o.z ?? 12, out = o.out ?? 8;
  const r = {};
  for (const s of S) {
    const k = K[s], st = o.stagger ? o.stagger[s] || 0 : 0;
    r[s] = { leg: { ball: [k * (w + 4) + (o.x || 0), 0, z + st], foot: { out, pitch: 0 }, pole: [k * 0.12, 0, 1] } };
  }
  return r;
}
// pelvis frame: tilt forward (hip hinge), roll towards his left, turn towards his left; all in degrees
function hips(at, tilt = 0, roll = 0, yaw = 0) {
  const y = yaw * D, a = tilt * D, r = roll * D;
  const left0 = [cos(y), 0, -sin(y)], front0 = [sin(y), 0, cos(y)];
  let up = [front0[0] * sin(a), cos(a), front0[2] * sin(a)];
  const front = [front0[0] * cos(a), -sin(a), front0[2] * cos(a)];
  up = up.map((u, i) => u * cos(r) + left0[i] * sin(r));
  return { at, up, front };
}
function stand(o = {}) {
  const f = feet(o);
  const P = {
    pelvis: hips([o.x || 0, o.hip ?? 88.6, o.hipZ ?? -0.5], o.tilt || 0, o.roll || 0, o.yaw || 0),
    spine: [o.flex ?? -2, 0, 0], neck: [6, 0, 0], head: [-5, 0, 0],
  };
  for (const s of S) P[s] = { arm: HANG(s), leg: f[s].leg, fingers: 0.3 };
  return P;
}

// ---------- on the floor
// hands and knees: hands under the shoulders, knees under the hips; c = spine curl (+ rounded, - sagging)
function quadruped(rig, o = {}) {
  const c = o.curl || 0, tilt = o.tilt ?? 17, hipY = o.hipY ?? 46, hipZ = o.hipZ ?? -26;
  const pt = -13 * c;                         // pelvis tucks for the cat, tips for the camel
  const pu = [0, Math.sin((tilt - pt) * D), Math.cos((tilt - pt) * D)], pf = [0, -Math.cos((tilt - pt) * D), Math.sin((tilt - pt) * D)];
  const P = {
    pelvis: { at: [o.shiftX || 0, hipY, hipZ], up: pu, front: pf },
    spine: [(c > 0 ? 30 : 26) * c + (o.flex || 0), o.side || 0, o.twist || 0],
    neck: [14 * c + 2 + (o.neck || 0), 0, o.neckTwist || 0], head: [12 * c - 4 + (o.head || 0), 0, o.headTwist || 0],
  };
  for (const s of S) {
    const k = K[s];
    const kneeZ = hipZ + (o.kneeFwd || 0);
    P[s] = {
      leg: { ik: [k * 10.5, 7.5, kneeZ - 39.8 + 0.5], pole: [0, -1, 0.15], foot: { pitch: -150, out: 0 }, toesFlat: false, toeDir: [0, -0.2, -1], toeUp: [0, -1, 0] },
      arm: { palmAt: [k * 19 + (o.handX || 0) * k, 0, (o.handZ ?? 29)], pole: [k * 0.25, 0.1, -1], hand: { dir: [k * 0.08, 0, 1], palm: [0, -1, 0] } },
      clav: [0, 6 * c + 4], fingers: -0.05, thumb: 0.1,
    };
  }
  return P;
}
// Resolve the ball-of-the-foot shortcut into an ankle target once the rig is known.
function resolve(P, rig) {
  for (const s of S) {
    const X = P[s];
    if (X && X.leg && X.leg.ball && !X.leg.fixed) X.leg.ik = rig.ankleFor(s, X.leg.ball, X.leg.foot);
  }
  return P;
}

// ---------- bands and towels
// the band runs straight between the hands, or around the front of the chest when the hands are behind it
function bandAcross(rig) {
  const a = rig.gripPoint('L'), b = rig.gripPoint('R');
  const c = rig.point({ bone: 'Spine2', frame: 'Spine2', off: [0, 7, 17] });
  const pts = [a.toArray()];
  for (const x of [15, 8, 0, -8, -15]) {
    const w = (x - a.x) / (b.x - a.x);
    const p = a.clone().lerp(b, w);
    const zc = c.z - 0.022 * x * x;
    if (p.z < zc) p.z = zc;
    pts.push(p.toArray());
  }
  pts.push(b.toArray());
  return pts;
}

// ---------- the moves
export const MOVES = {};
const def = (id, m) => { MOVES[id] = m; };

// Standing still, breathing; used for exercises without their own animation yet.
export const IDLE = {
  dur: 4, cam: { target: [0, 92, 0], dir: [0.45, 0.2, 1], fit: [120, 205], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const b = breath(t, 1);
    const P = stand({ flex: -2 - b * 1.2 });
    P.L.clav = [b * 1.5, 0]; P.R.clav = [b * 1.5, 0];
    return P;
  },
};

// ===== standing, arms and shoulders

// Arm circles: arms out to the sides, circles forward then backward, getting bigger.
def('arm_circles', {
  dur: 12, cam: { target: [0, 116, 0], dir: [1, 0.3, 0.85], fit: [205, 165], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const P = stand({ flex: -3 });
    const fwd = t < 0.5, u = fwd ? t / 0.5 : (t - 0.5) / 0.5;
    const turns = 5, phi = (fwd ? 1 : -1) * u * turns * 2 * PI;
    const r = 6 + 26 * ease(Math.min(1, u * 1.25)) - 12 * smooth(0.86, 1, u);
    for (const s of S) {
      // the hand draws a circle around the line straight out to the side: up, forward, down, back
      P[s].arm = { elev: 90 + r * cos(phi), plane: 90 - r * sin(phi) * 1.1, rot: 0, elbow: 4, pron: 0 };
      P[s].clav = [6 + 5 * cos(phi), 4 * sin(phi)];
      P[s].fingers = 0.12;
    }
    return P;
  },
});

// Band pull-apart: arms straight in front at shoulder height, pull the band apart until it touches the chest.
def('band_pull_apart', {
  dur: 4.2, cam: { target: [0, 122, 6], dir: [0.55, 0.32, 1], fit: [175, 125], fov: 30 },
  props: (t, rig) => ({ mat: MAT, band: bandAcross(rig) }),
  pose(t) {
    const u = curve([[0, 0], [0.36, 1], [0.6, 1], [1, 0]], t);
    const P = stand({ flex: -3 - 2 * u });
    for (const s of S) {
      const k = K[s], a = (5 + 97 * u) * D;
      const dir = [k * sin(a), -0.03, cos(a)];
      P[s].arm = { dir, elbow: 5, pole: [0, -1, -0.5 * u], hand: { dir, palm: [0, -1, 0.05] } };
      P[s].clav = [1, 7 - 17 * u];
      P[s].fingers = 0.8; P[s].thumb = 0.65;
    }
    P.neck = [4, 0, 0]; P.head = [-4, 0, 0];
    return P;
  },
});

// Band pass-through: wide grip, straight arms take the band from the front of the hips over the head to behind
// the back and back again, ribs down (no arching).
def('band_pass_through', {
  dur: 7, cam: { target: [0, 128, -4], dir: [1, 0.22, 0.5], fit: [190, 190], fov: 30 },
  props: (t, rig) => ({ mat: MAT, band: [rig.gripPoint('L').toArray(), rig.gripPoint('R').toArray()] }),
  pose(t) {
    const u = curve([[0, 0], [0.42, 1], [0.54, 1], [0.96, 0], [1, 0]], t);
    const phi = (18 + 282 * u) * D, beta = 37 * D;
    const P = stand({ flex: -1 });
    for (const s of S) {
      const k = K[s];
      const dir = [k * sin(beta), -cos(phi) * cos(beta), sin(phi) * cos(beta)];
      const palm = [0, -sin(phi), -cos(phi)];
      P[s].arm = { dir, elbow: 2, pole: [k * 0.5 + palm[0], palm[1], palm[2]], hand: { dir, palm } };
      P[s].clav = [15 * Math.max(0, -cos(phi)), -9 * Math.max(0, -sin(phi))];
      P[s].fingers = 0.8; P[s].thumb = 0.65;
    }
    P.spine = [-1 + 2 * Math.max(0, -cos(phi)), 0, 0];
    return P;
  },
});

// Wall slide: back, head and forearms against the wall, slide the arms up into a Y and down into a W.
def('wall_slide', {
  dur: 6, cam: { target: [0, 148, 0], dir: [0.35, 0.12, 1], fit: [150, 140], fov: 30 },
  props: { mat: MAT, wall: { at: [0, 0, -13] } },
  pose(t) {
    const u = curve([[0, 0], [0.44, 1], [0.56, 1], [1, 0]], t);
    const P = stand({ hipZ: -0.6, z: 17, flex: -1 });
    for (const s of S) {
      const k = K[s];
      P[s].arm = { ik: lerp3([k * 37, 153, -9.6], [k * 44, 190, -9.8], u), pole: lerp3([k * 0.75, -1, -0.45], [k, -0.35, -0.35], u),
        hand: { dir: [k * 0.12, 1, 0], palm: [0, 0, 1] } };
      P[s].clav = [3 + 13 * u, -7];
      P[s].fingers = 0.12; P[s].thumb = 0.1;
    }
    P.neck = [3, 0, 0]; P.head = [-3, 0, 0];
    return P;
  },
});

// Band row: band looped round the door handle, pull the elbows back along the ribs and squeeze the shoulder blades.
const HANDLE = [0, 100, 70.5];
def('band_row', {
  dur: 4, cam: { target: [0, 118, 30], dir: [1, 0.3, -0.12], fit: [190, 150], fov: 30 },
  props: (t, rig) => ({ mat: MAT, door: { at: [29, 0, 72], yaw: 180, leaf: true, side: 30 }, band: [rig.gripPoint('L').toArray(), [2.5, 100.5, 70], HANDLE, [-2.5, 100.5, 70], rig.gripPoint('R').toArray()] }),
  pose(t) {
    const u = curve([[0, 0], [0.38, 1], [0.58, 1], [1, 0]], t);
    const P = stand({ hip: 87.6, flex: -2 - 3 * u, z: 14 });
    for (const s of S) {
      const k = K[s];
      P[s].arm = { gripAt: lerp3([k * 11, 107, 49], [k * 20, 108, 9], u), pole: lerp3([k * 0.3, -1, -0.15], [k * 0.25, -0.35, -1], u),
        hand: { dir: lerp3([0, -0.35, 1], [0, -0.1, 1], u), palm: [-k, 0, 0] } };
      P[s].clav = [0, 6 - 17 * u];
      P[s].fingers = 0.8; P[s].thumb = 0.6;
    }
    return P;
  },
});

// Stretches that switch sides halfway: s is the side being stretched, w how far into the stretch (0 relaxed, 1 held)
function sides(t, fn) {
  const s = t < 0.5 ? 'L' : 'R', u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
  return fn(s, OTHER[s], u);
}

// for moves that switch sides halfway: the camera swings over while the coach is between sides
function swingCam(t, camL, camR) {
  const f = smooth(0.45, 0.55, t) * (1 - smooth(0.95, 1.05, t)) + (1 - smooth(-0.05, 0.05, t));
  return { ...camL, target: lerp3(camL.target, camR.target, f), dir: lerp3(camL.dir, camR.dir, f), fit: lerp3(camL.fit, camR.fit, f) };
}
const mirrorCam = c => ({ ...c, target: [-c.target[0], c.target[1], c.target[2]], dir: [-c.dir[0], c.dir[1], c.dir[2]] });

// Overhead triceps stretch: elbow up behind the head, the other hand pulls it gently towards the middle.
def('triceps_stretch', {
  dur: 16, cam: { target: [0, 142, -2], dir: [1, 0.22, -0.5], fit: [140, 130], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const cam = swingCam(t, this.cam, mirrorCam(this.cam));
    return sides(t, (s, o, u) => {
      const k = K[s];
      const up = smooth(0.02, 0.16, u) * (1 - smooth(0.84, 0.97, u));          // arm folded behind the head
      const mid = pulse(0.0, 0.08, 0.1, 0.16, u) + pulse(0.84, 0.9, 0.92, 0.98, u);   // passing overhead
      const grab = smooth(0.12, 0.22, u) * (1 - smooth(0.8, 0.88, u));
      const pull = grab * (0.5 + 0.5 * breath(u, 3));
      const P = stand({ flex: -2 });
      const behind = { ik: { bone: 'Spine2', frame: 'Spine2', off: [-k * (1 + 3 * pull), 17, -13] }, pole: [k * (0.18 - 0.12 * pull), 1, 0.1],
        hand: { dir: [0, -1, -0.15], palm: [0, 0.1, 1] } };
      const overhead = { dir: [k * 0.3, 1, 0.25], elbow: 20, pole: [k * 0.4, 0, -1], hand: { palm: [-k, 0, 0] } };
      P[s].arm = { ...behind, to: { ...overhead, to: HANG(s), w: 1 - smooth(0, 0.6, up + mid) }, w: 1 - up };
      P[s].clav = [16 * up, 0];
      P[o].arm = { palmAt: { bone: s + '_Forearm', frame: 'Spine2', off: [-k * 2, 4.5, 1] }, pole: [-k * 0.6, 0.3, 1],
        hand: { dir: [k * 0.8, -0.5, -0.1], palm: [0, -1, 0.1] }, to: HANG(o), w: 1 - grab };
      P[o].clav = [8 * grab, 0];
      P[o].fingers = 0.35;
      P.neck = [8 - 4 * up, 0, 0]; P.head = [-6, 0, 0];
      P.cam = cam;
      return P;
    });
  },
});

// Cross-body shoulder stretch: one arm straight across the chest, the other forearm pulls it in.
def('cross_body_stretch', {
  dur: 14, cam: { target: [0, 128, 6], dir: [0.12, 0.42, 1], fit: [140, 120], fov: 30 }, props: { mat: MAT },
  pose(t) {
    return sides(t, (s, o, u) => {
      const k = K[s];
      const w = smooth(0.03, 0.17, u) * (1 - smooth(0.83, 0.97, u));
      const grab = smooth(0.13, 0.22, u) * (1 - smooth(0.8, 0.88, u));
      const pull = grab * (0.6 + 0.4 * breath(u, 3));
      const P = stand({ flex: -2 });
      const dir = [-k * (0.6 + 0.08 * pull), -0.05, 0.78];
      P[s].arm = { dir, elbow: 2, pole: [k * 0.2, -0.2, 1], hand: { dir, palm: [k * 0.2, 0, -1] }, to: HANG(s), w: 1 - w };
      P[s].clav = [2 * w, 13 * w];
      P[s].fingers = 0.2;
      P[o].arm = { palmAt: { bone: s + '_Forearm', frame: 'Spine2', off: [k * 4, 0, 5.5] }, pole: [-k * 0.7, -0.7, 0.1],
        hand: { dir: [k, 0.05, -0.15], palm: [0, 0, -1] }, to: HANG(o), w: 1 - grab };
      P[o].fingers = 0.3;
      P.spine = [-2, 0, -k * 4 * w];
      return P;
    });
  },
});

// Forearm stretch: arm straight in front; palm up with the fingers pulled down and back, then palm down with
// the back of the hand pulled in.
def('forearm_stretch', {
  dur: 16, cam: { target: [0, 128, 18], dir: [-0.75, 0.22, 1], fit: [140, 100], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const cam = swingCam(t, this.cam, mirrorCam(this.cam));
    return sides(t, (s, o, u) => {
      const k = K[s];
      const w = smooth(0.02, 0.12, u) * (1 - smooth(0.88, 0.98, u));
      const b = smooth(0.43, 0.55, u);                                     // 0: palm up (flexors), 1: palm down (extensors)
      const grab = (smooth(0.1, 0.17, u) * (1 - smooth(0.4, 0.45, u))) + (smooth(0.53, 0.6, u) * (1 - smooth(0.84, 0.9, u)));
      const P = stand({ flex: -2 });
      const dir = [k * 0.1, -0.12, 1];
      const handA = { dir: [0, -1, 0.35], palm: [0, 0.3, 1] }, handB = { dir: [0, -1, -0.2], palm: [0, 0.2, -1] };
      const hand = { dir: lerp3(handA.dir, handB.dir, b), palm: lerp3(handA.palm, handB.palm, b) };
      P[s].arm = { dir, elbow: 1, pole: [0, -1, -0.2], hand, to: HANG(s), w: 1 - w };
      P[s].fingers = 0.05 * (1 - b); P[s].thumb = 0.1;
      const gA = { palmAt: { bone: s + '_Finger21', frame: 'Spine2', off: [0, -1, 3] }, pole: [-k * 0.8, -0.7, -0.2], hand: { dir: [k, -0.2, 0.1], palm: [0, 0, -1] } };
      const gB = { palmAt: { bone: s + '_Hand', frame: 'Spine2', off: [0, -4, 4] }, pole: [-k * 0.8, -0.7, -0.2], hand: { dir: [k, -0.25, 0], palm: [0, 0.1, -1] } };
      P[o].arm = { ...gB, to: { ...gA, to: HANG(o), w: 1 - grab }, w: 1 - b * grab };
      P[o].fingers = 0.25;
      P.cam = cam;
      return P;
    });
  },
});

// Neck side stretch: ear towards the shoulder, the hand on that side rests over the head and pulls very lightly.
def('neck_stretch', {
  dur: 14, cam: { target: [0, 148, 4], dir: [0.3, 0.12, 1], fit: [110, 95], fov: 30 }, props: { mat: MAT },
  pose(t) {
    return sides(t, (s, o, u) => {
      // s: the side the head tilts away from (stretched); the hand of the other side pulls
      const k = K[s];
      const w = smooth(0.03, 0.15, u) * (1 - smooth(0.85, 0.97, u));
      const grab = smooth(0.12, 0.22, u) * (1 - smooth(0.8, 0.88, u));
      const P = stand({ flex: -2 });
      const tilt = -k * (12 * w + 5 * grab * breath(u, 3));
      P.neck = [4, tilt, 0]; P.head = [-3, tilt * 0.9, 0];
      P[o].arm = { palmAt: { bone: 'Head', off: [k * 7.5, 10, 0.5] }, pole: [-k, 0.35, 0.35],
        hand: { dir: { frame: 'Head', v: [k * 0.35, -1, 0.15] }, palm: { frame: 'Head', v: [-k, -0.15, 0] } }, to: HANG(o), w: 1 - grab };
      P[o].fingers = 0.15;
      P[s].arm = HANG(s, { out: 0.16 });
      P[s].clav = [-5 * w, 0];
      return P;
    });
  },
});

// Doorway chest stretch: forearm against the wall beside the doorway, elbow at shoulder height, step through.
def('pec_stretch', {
  dur: 16, cam: { target: [6, 112, 4], dir: [0.8, 0.5, -0.75], fit: [200, 190], fov: 30 },
  props: { mat: MAT, door: { at: [0, 0, 2], yaw: 180, side: 26 } },
  pose(t) {
    const cam = swingCam(t, this.cam, mirrorCam(this.cam));
    return sides(t, (s, o, u) => {
      const k = K[s];
      const w = smooth(0.03, 0.14, u) * (1 - smooth(0.86, 0.97, u));
      const step = smooth(0.12, 0.26, u) * (1 - smooth(0.74, 0.88, u));
      const deep = step * (0.75 + 0.25 * breath(u, 3));
      const P = stand({ x: k * 1.5, hipZ: 0.5 + 13 * deep, yaw: -k * 6 * deep, stagger: { [s]: 30 * step } });
      P[s].leg.ball[1] = 3 * pulse(0.12, 0.19, 0.19, 0.26, u) + 3 * pulse(0.74, 0.81, 0.81, 0.88, u);
      P[s].arm = { ik: [k * 50, 167, -1.6], pole: [k, -0.25, -0.35], hand: { dir: [0, 1, 0], palm: [0, 0, 1] }, to: HANG(s), w: 1 - w };
      P[s].fingers = 0.1;
      P.spine = [-3, 0, -k * 5 * deep];
      P.cam = cam;
      return P;
    });
  },
});

// Cat-camel on hands and knees: round the whole back up and tuck the head, then let the back sag gently and look up.
def('cat_camel', {
  dur: 7, cam: CAM.sideL(42, 2, [190, 120]), props: { mat: MAT },
  pose(t, rig) {
    const c = curve([[0, 0], [0.18, 1], [0.32, 1], [0.5, 0], [0.68, -0.85], [0.82, -0.85], [1, 0]], t);
    return quadruped(rig, { curl: c });
  },
});

// Push-up: straight line from head to heels pivoting on the toes, hands a little wider than the shoulders.
function plankLine(rig, theta, o = {}) {
  // body straight at angle theta (deg) above the floor, head towards +z, balls of the feet at z = zToes
  const up = [0, Math.sin(theta * D), Math.cos(theta * D)], front = [0, -Math.cos(theta * D), Math.sin(theta * D)];
  const P = {
    pelvis: { at: [0, 50, 0], up, front }, spine: [o.flex || 0, 0, 0], neck: [o.neck ?? -8, 0, 0], head: [o.head ?? -6, 0, 0],
    pin: { joint: 'toes', at: [0, 2.4, o.zToes ?? -62] },
  };
  for (const s of S) {
    P[s] = {
      leg: { elev: 0, plane: 0, rot: 0, knee: o.knee ?? 0, ankle: o.ankle ?? -50, toe: 55 },
      clav: o.clav || [0, 0],
      fingers: -0.05, thumb: 0.15,
    };
  }
  return P;
}
def('pushup', {
  dur: 3.4, cam: { target: [0, 32, 10], dir: [-1, 0.3, 0.45], fit: [235, 125], fov: 30 }, props: { mat: { at: [0, 0, -8] } },
  pose(t, rig) {
    const u = curve([[0, 0], [0.46, 1], [0.55, 1], [0.92, 0], [1, 0]], t);
    const sh = measure(this, 'sh', rig, plankLine(rig, 21.5, {}), r => r.pos('L_UpperArm'));
    const theta = 21.5 - 15 * u;
    const P = plankLine(rig, theta, { neck: -8 - 4 * u, head: -4, clav: [0, 6 - 10 * u] });
    for (const s of S) {
      const k = K[s];
      P[s].arm = { palmAt: [k * (sh.x + 6), 0, sh.z - 1], hand: { dir: [k * 0.12, 0, 1], palm: [0, -1, 0] }, pole: [k * 0.75, 0.45, -1] };
    }
    return P;
  },
});

// ===== on the floor

// Wrist prep: kneeling tall, circle the wrists both ways; then hands on the floor and rock the shoulders forward
// over the hands and back.
def('wrist_prep', {
  dur: 13, cam: { target: [0, 72, -4], dir: [1, 0.3, 0.5], fit: [185, 165], fov: 30 }, props: { mat: MAT },
  pose(t, rig) {
    const down = smooth(0.4, 0.5, t) * (1 - smooth(0.9, 0.99, t));          // 0 kneeling tall, 1 on hands and knees
    const raise = smooth(0.0, 0.06, t) * (1 - smooth(0.4, 0.46, t));         // forearms up in front for the circles
    const rock = down * (0.5 - 0.5 * cos(2 * PI * clamp01((t - 0.52) / 0.36) * 2)) * smooth(0.5, 0.53, t);
    const shift = 9 * rock;
    const P = quadruped(rig, { hipZ: -26 + shift, kneeFwd: -shift, hipY: 46 - 0.9 * rock });
    // tip the trunk from upright (kneeling) to the hands-and-knees angle
    const a = (90 - 17) * down * D;
    P.pelvis.up = [0, cos(a), sin(a)]; P.pelvis.front = [0, -sin(a), cos(a)];
    P.spine = [-2 * (1 - down), 0, 0]; P.neck = [6 * (1 - down) + 2 * down, 0, 0]; P.head = [-5 * (1 - down) - 4 * down, 0, 0];
    const c = (t - 0.06) / 0.34, phi = (c < 0.5 ? 1 : -1) * 2 * PI * 2 * (c < 0.5 ? c * 2 : (c - 0.5) * 2);
    for (const s of S) {
      const k = K[s];
      const fwd = [0, 0.05, 1], side = [k, 0, 0], upv = [0, 1, 0];
      const hd = norm(fwd.map((f, i) => f + 0.7 * (cos(phi) * upv[i] + sin(phi) * side[i])));
      const circle = { ik: [k * 14, 98, 4], pole: [k * 0.4, -1, -0.3], hand: { dir: hd, palm: [-k, -0.4, 0] } };
      const floor = { ...P[s].arm };
      P[s].arm = { ...floor, to: { ...circle, to: HANG(s), w: 1 - raise }, w: 1 - down };
      P[s].fingers = lerp(0.75 * raise, -0.05, down); P[s].thumb = lerp(0.6 * raise, 0.1, down);
      P[s].clav = [0, 4 * down];
    }
    return P;
  },
});

// Scapular push-up: arms straight in the top of a push-up; let the chest sink between the shoulder blades, then push
// the upper back up towards the ceiling. Only the shoulder blades move.
def('scap_pushup', {
  dur: 3.2, cam: { target: [0, 34, 10], dir: [-1, 0.25, 0.42], fit: [230, 115], fov: 30 }, props: { mat: { at: [0, 0, -8] } },
  pose(t, rig) {
    const u = curve([[0, 0], [0.4, 1], [0.5, 1], [0.9, 0], [1, 0]], t);     // 0 pushed up (protracted), 1 sunk (retracted)
    const sh = measure(this, 'sh', rig, plankLine(rig, 21.5, {}), r => r.pos('L_UpperArm'));
    const reach = measure(this, 'reach', rig, plankLine(rig, 21.5, {}), r => r.pos('L_UpperArm').distanceTo(r.pos('L_Hand')));
    const pose = (theta, v) => {
      const P = plankLine(rig, theta, { neck: -8, head: -5, clav: [0, lerp(11, -9, v)] });
      P.chest = [lerp(7, -3, v), 0, 0];
      for (const s of S) {
        const k = K[s];
        P[s].arm = { palmAt: [k * (sh.x + 6), 0, sh.z - 1], hand: { dir: [k * 0.12, 0, 1], palm: [0, -1, 0] }, pole: [k * 0.75, 0.45, -1] };
      }
      return P;
    };
    // body angle that keeps the arms straight at both ends
    const th = v => measure(this, 'th' + v, rig, null, r => solve(19, 25, x => {
      r.apply(resolve(pose(x, v), r));
      return r.pos('L_UpperArm').distanceTo(r.pos('L_Hand')) - reach * 0.995;
    }));
    return pose(lerp(th(0), th(1), u), u);
  },
});

// Thoracic rotation on hands and knees: one hand behind the head, turn the elbow up to the ceiling and follow it
// with the eyes, then down towards the other wrist.
def('tspine_rotation', {
  dur: 12, cam: { target: [0, 52, -4], dir: [1, 0.55, 0.75], fit: [175, 140], fov: 30 }, props: { mat: MAT },
  pose(t, rig) {
    const cam = swingCam(t, this.cam, mirrorCam(this.cam));
    return sides(t, (s, o, u) => {
      const k = K[s];
      const hand = smooth(0.02, 0.12, u) * (1 - smooth(0.88, 0.98, u));
      const turn = hand * curve([[0, 0], [0.12, 0], [0.26, 1], [0.36, 1], [0.5, -0.45], [0.6, -0.45], [0.74, 1], [0.84, 1], [0.94, 0], [1, 0]], u);
      const P = quadruped(rig, { shiftX: -k * 2 * hand });
      P.chest = [0, 0, k * (turn > 0 ? 54 : 30) * turn];
      P.spine = [P.spine[0], 0, k * (turn > 0 ? 14 : 8) * turn];
      P.neck = [2, 0, k * 14 * Math.max(0, turn)]; P.head = [-4 + 10 * Math.max(0, turn), 0, k * 18 * Math.max(0, turn)];
      const head = { ik: { bone: 'Head', frame: 'Head', off: [k * 6, 3, -9] }, pole: { frame: 'Spine2', v: [k, 0.1, 0.35] },
        hand: { dir: { frame: 'Head', v: [-k, 0.3, -0.3] }, palm: { frame: 'Head', v: [0, 0.2, 1] } } };
      const lift = { ik: [k * 22, 30, 22], pole: [k, 0.2, -0.3], hand: { dir: [0, -0.3, 1], palm: [-k, -0.5, 0] } };
      const floor = P[s].arm;
      P[s].arm = { ...head, to: { ...lift, to: floor, w: 1 - smooth(0, 0.5, hand) }, w: 1 - smooth(0.4, 1, hand) };
      P[s].fingers = 0.2 * hand;
      P[s].clav = [4 * Math.max(0, turn), 4 - 8 * Math.max(0, turn)];
      P.cam = cam;
      return P;
    });
  },
});

// Bird-dog: on hands and knees, reach one arm forward and the opposite leg back into a straight line, hold, switch.
def('bird_dog', {
  dur: 16, cam: { target: [0, 52, -6], dir: [1, 0.35, 0.35], fit: [230, 140], fov: 30 }, props: { mat: MAT },
  pose(t, rig) {
    return sides(t, (s, o, u) => {
      // s: the arm that reaches; o: the leg that reaches
      const k = K[s];
      const w = smooth(0.02, 0.12, u) * (1 - smooth(0.82, 0.94, u));
      const P = quadruped(rig, { shiftX: k * 2.5 * w });
      P.spine = [P.spine[0] - 1.5 * w * breath(u, 3), 0, 0];
      const dir = [k * 0.06, 0.06, 1];
      P[s].arm = { dir, elbow: 2, pole: [k * 0.3, -0.3, -1], hand: { dir, palm: [-k, -0.1, 0] }, to: P[s].arm, w: 1 - w };
      P[s].fingers = 0.12; P[s].thumb = 0.1;
      P[s].clav = [0, 4 - 6 * w];
      const L = P[o].leg, ko = K[o];
      const reach = { ik: [ko * 10, 49, -26 - 77], pole: [0, -1, 0], foot: { pitch: -90, out: 0 }, toesFlat: false, toeDir: [0, -1, -0.1], toeUp: [0, 0, 1] };
      P[o].leg = { ...L, ...mixLeg(L, reach, w) };
      return P;
    });
  },
});
// blend two IK leg specs (positions, pole and foot angles)
function mixLeg(a, b, w) {
  const f = (x, y) => lerp3(x, y, w);
  return { ik: f(a.ik, b.ik), pole: f(a.pole, b.pole), foot: { pitch: lerp(a.foot.pitch, b.foot.pitch, w), out: lerp(a.foot.out || 0, b.foot.out || 0, w) },
    toesFlat: false, toeDir: f(a.toeDir || [0, 0, 1], b.toeDir || [0, 0, 1]), toeUp: f(a.toeUp || [0, 1, 0], b.toeUp || [0, 1, 0]) };
}

// Lying on the back, head towards -z. lift: hips raised by turning the trunk about the shoulders (deg).
function supine(o = {}) {
  const a = (o.lift || 0) * D;
  const P = {
    pelvis: { at: [0, 12, 0], up: [0, -sin(a), -cos(a)], front: [0, cos(a), -sin(a)] },
    spine: [o.flex || 0, 0, 0], chest: o.chest, neck: [0.62 * (o.lift || 0) + (o.neck || 0), 0, 0], head: [0.38 * (o.lift || 0) + (o.head || 0), 0, 0],
    pin: { joint: 'Spine2', at: [0, 0, o.shoulderZ ?? -42.6], axes: 'z' },
    ground: { bones: /^(Pelvis|Spine|Spine1|Spine2|Neck|Head|L_Clavicle|R_Clavicle)$/, step: 2 },
  };
  for (const s of S) {
    const k = K[s];
    P[s] = {
      leg: { ball: [k * 12, 0, o.feetZ ?? 50], foot: { pitch: 0, out: 4 }, pole: [k * 0.15, 1, 0.3] },
      arm: { palmAt: [k * 25, 0.2, -9], pole: [k, 0.15, 0], hand: { dir: [k * 0.05, 0, 1], palm: [0, -1, 0] } },
      fingers: -0.05, thumb: 0.1,
    };
  }
  return P;
}

// Glute bridge: on the back, knees bent, push through the heels and lift the hips until knees, hips and shoulders
// line up; squeeze for a second; lower.
def('glute_bridge', {
  dur: 4.5, cam: { target: [0, 24, 4], dir: [1, 0.3, 0.22], fit: [200, 105], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const u = curve([[0, 0], [0.12, 0], [0.4, 1], [0.62, 1], [0.92, 0], [1, 0]], t);
    const P = supine({ lift: 27 * u, feetZ: 50 });
    for (const s of S) P[s].leg.foot = { pitch: 0, out: 4 };
    return P;
  },
});

// McGill curl-up: on the back, one knee bent, hands under the lower back; lift head and shoulders a few cm as one
// piece (chin does not tuck), hold, lower.
def('mcgill_curl_up', {
  dur: 12, cam: { target: [0, 22, -8], dir: [1, 0.35, 0.3], fit: [205, 100], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const u = curve([[0, 0], [0.06, 0], [0.16, 1], [0.8, 1], [0.92, 0], [1, 0]], t);
    const P = supine({ chest: [12 * u + 0.8 * u * breath(t, 4), 0, 0], neck: -2 * u, feetZ: 50 });
    // right leg straight on the floor, left knee bent
    P.R.leg = { elev: 0, plane: 4, rot: 6, knee: 4, ankle: -20 };
    for (const s of S) {
      const k = K[s];
      P[s].arm = { palmAt: [k * 6.5, 1.6, -22], pole: [k, -0.4, 0.2], hand: { dir: [-k * 0.25, 0, -1], palm: [0, -1, 0] } };
      P[s].fingers = -0.05;
    }
    return P;
  },
});

// Dead bug: on the back, arms up, hips and knees at 90°; slowly reach one arm overhead and the opposite leg long
// towards the floor while the lower back stays down; back; other side.
def('dead_bug', {
  dur: 8, cam: { target: [0, 34, -10], dir: [1, 0.4, 0.25], fit: [215, 120], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const P = supine({ flex: 3 });
    const a = pulse(0.04, 0.24, 0.3, 0.48, t), b = pulse(0.54, 0.74, 0.8, 0.98, t);
    const ext = { L: a, R: b };                       // L arm with R leg, R arm with L leg
    for (const s of S) {
      const k = K[s], e = ext[s], el = ext[OTHER[s]];
      const dir = norm(lerp3([k * 0.08, 1, -0.05], [k * 0.1, 0.22, -1], e));
      P[s].arm = { dir, elbow: 3, pole: lerp3([k, 0, 0], [k, -0.3, 0], e), hand: { dir, palm: [-k, 0, 0] } };
      P[s].fingers = 0.15;
      P[s].leg = { elev: lerp(90, 16, el), plane: 0, rot: 3, knee: lerp(90, 4, el), ankle: lerp(-5, -25, el) };
    }
    return P;
  },
});

// Kneeling lat stretch: elbows on the chair seat, hands together, sink the chest down and push the hips back.
def('lat_stretch', {
  dur: 9, cam: { target: [0, 46, 8], dir: [1, 0.32, 0.3], fit: [200, 125], fov: 30 },
  props: { mat: MAT, chair: { at: [0, 0, 77], yaw: 180 } },
  pose(t, rig) {
    const w = smooth(0.02, 0.2, t) * (1 - smooth(0.85, 0.99, t));
    const deep = w * (0.7 + 0.3 * breath(t, 2));
    const P = quadruped(rig, { hipZ: lerp(-26, -32, deep), kneeFwd: lerp(0, 6, deep), hipY: lerp(46, 49, deep) });
    const a = lerp(73, 96, deep) * D;          // trunk from the hands-and-knees angle to pointing a little downhill
    P.pelvis.up = [0, cos(a), sin(a)]; P.pelvis.front = [0, -sin(a), cos(a)];
    P.spine = [lerp(0, -8, deep), 0, 0]; P.neck = [lerp(2, 8, deep), 0, 0]; P.head = [-4, 0, 0];
    for (const s of S) {
      const k = K[s];
      const elbow = { ik: [k * 4, lerp(62, 73, w), lerp(31, 57, w)], pole: [k * 0.5, -1, 0.1], hand: { dir: [-k * 0.35, 1, 0.25], palm: [-k, 0.2, 0] } };
      P[s].arm = { ...elbow, to: P[s].arm, w: 1 - smooth(0, 0.6, w) };
      P[s].fingers = 0.05; P[s].thumb = 0.05;
      P[s].clav = [10 * deep, 6];
    }
    return P;
  },
});

// ===== standing, legs and hips

// Leg swings: right hand on the wall, swing the left leg forward and back, trunk tall.
def('leg_swings', {
  dur: 6.4, cam: { target: [-6, 92, 10], dir: [1, 0.2, 0.3], fit: [230, 200], fov: 30 },
  props: { mat: MAT, wall: { at: [-62, 0, 0], yaw: 90 } },
  pose(t) {
    const sw = sin(2 * PI * 4 * t);
    const P = stand({ x: -3, hip: 88, tilt: -5 * sw, flex: -2 + 4 * sw });
    P.L.leg = { elev: 16 + 44 * sw, plane: 2, rot: 4, knee: 6 + 14 * Math.max(0, -sw) + 4 * Math.max(0, sw), ankle: -12 - 8 * Math.max(0, -sw) };
    P.R.leg.ball = [-13, 0, 12]; P.R.leg.foot = { out: 8, pitch: 0 };
    P.R.arm = { palmAt: [-61.4, 136, 4], pole: [-0.3, -1, -0.3], hand: { dir: [0, 1, 0.1], palm: [-1, 0, 0] } };
    P.R.fingers = 0.05;
    P.L.arm = HANG('L', { out: 0.25, elbow: 20 });
    return P;
  },
});

// Knee-to-wall: facing the wall in a split stance, front toes a hand's width from the wall; drive the knee forward to
// touch the wall while the heel stays down.
const WALL_Z = 43.4;
def('knee_to_wall', {
  dur: 5, cam: { target: [0, 80, 8], dir: [1, 0.22, -0.2], fit: [200, 190], fov: 30 },
  props: { mat: { at: [0, 0, -45] }, wall: { at: [0, 0, WALL_Z], yaw: 180 } },
  pose(t, rig) {
    const u = curve([[0, 0], [0.4, 1], [0.6, 1], [1, 0]], t);
    // left hip moves on a straight line between the two worked-out positions (see the comments in the plan)
    const H0 = [9, 84, 6], H1 = [9, 73.8, 16];
    const H = lerp3(H0, H1, u);
    const P = stand({ hip: H[1], hipZ: H[2], x: 0, flex: 2 + 4 * u });
    P.L.leg = { ball: [10, 0, WALL_Z - 19], foot: { out: 0, pitch: 0 }, pole: [0.05, 0, 1] };
    P.R.leg = { ball: [-12, 0, -20], foot: { out: 6, pitch: lerp(-22, -40, u) }, pole: [-0.1, -0.2, 1] };
    for (const s of S) {
      const k = K[s];
      P[s].arm = { palmAt: [k * 22, 138, WALL_Z - 1.2], pole: [k * 0.6, -1, -0.2], hand: { dir: [k * 0.1, 1, 0], palm: [0, 0, 1] } };
      P[s].fingers = 0.05;
    }
    P.neck = [8, 0, 0]; P.head = [-6, 0, 0];
    return P;
  },
});

// Wall-tap hip hinge: a foot's length in front of the wall, soft knees; push the hips back to touch the wall with a
// flat back, then stand tall.
def('wall_hip_hinge', {
  dur: 4.5, cam: { target: [0, 92, -8], dir: [1, 0.2, 0.3], fit: [210, 205], fov: 30 },
  props(t, rig) { return { mat: MAT, wall: { at: [0, 0, (this._m && this._m.wall) || -36], yaw: 0 } }; },
  pose(t, rig) {
    const u = curve([[0, 0], [0.42, 1], [0.55, 1], [0.95, 0], [1, 0]], t);
    const pose = v => {
      const P = stand({ hip: lerp(88.6, 82, v), hipZ: lerp(-0.5, -19, v), tilt: 56 * v, flex: lerp(-2, 1, v) });
      P.neck = [lerp(6, -4, v), 0, 0]; P.head = [lerp(-5, -8, v), 0, 0];
      for (const s of S) {
        P[s].arm = { dir: [K[s] * 0.1, -1, lerp(0.04, 0.16, v)], elbow: 8, pole: [K[s] * 0.3, -0.1, -1], hand: { palm: [-K[s], 0, -0.2] } };
        P[s].leg.pole = [K[s] * 0.15, 0, 1];
      }
      return P;
    };
    measure(this, 'wall', rig, pose(1), r => { let z = Infinity; for (const p of r.skin(/^(Pelvis|Spine|L_Thigh|R_Thigh)$/, 1)) z = Math.min(z, p.z); return z - 0.3; });
    return pose(u);
  },
});

// Reverse lunge with reach: step back into a lunge, squeeze the back glute and reach both arms to the ceiling; stand
// back up; other leg.
def('lunge_reach', {
  dur: 9, cam: { target: [0, 98, -18], dir: [1, 0.18, 0.32], fit: [230, 230], fov: 30 }, props: { mat: MAT },
  pose(t) {
    return sides(t, (s, o, u) => {
      const k = K[s];
      const back = smooth(0.02, 0.18, u) * (1 - smooth(0.78, 0.96, u));      // the foot is back
      const lift = Math.sin(PI * clamp01((u - 0.02) / 0.16)) * (u < 0.18 ? 1 : 0) + Math.sin(PI * clamp01((u - 0.78) / 0.18)) * (u > 0.78 ? 1 : 0);
      const down = smooth(0.14, 0.34, u) * (1 - smooth(0.6, 0.8, u));        // lunge depth
      const reach = smooth(0.18, 0.36, u) * (1 - smooth(0.58, 0.76, u));
      const P = stand({ hip: lerp(88.6, 52, down), hipZ: lerp(-0.5, -33, down) - 6 * back * (1 - down), x: K[o] * 2 * back, tilt: -7 * down, flex: -3 - 4 * reach });
      P[s].leg = { ball: [k * 13, 4 * lift, lerp(12, -72, back)], foot: { out: 4, pitch: lerp(0, -52, smooth(0.0, 0.6, back)) }, pole: [k * 0.05, -0.15, 1] };
      P[o].leg.pole = [K[o] * 0.1, 0, 1];
      for (const x of S) {
        const kx = K[x], a = lerp(8, 172, reach) * D;         // arms swing forward and up to the ceiling
        const dir = [kx * 0.16, -cos(a), sin(a)];
        P[x].arm = { dir, elbow: lerp(12, 4, reach), pole: [kx * 0.3, -0.2 * cos(a), -1], hand: { dir, palm: [-kx, 0, 0.1] } };
        P[x].clav = [10 * reach, 0];
        P[x].fingers = 0.2;
      }
      return P;
    });
  },
});

// Squats. d: 0 standing, 1 at the bottom. Feet a little wider than the hips, toes slightly out, knees over the toes.
function squat(d, o = {}) {
  const P = stand({ width: 13, out: 14, hip: lerp(88.6, o.y ?? 50, d), hipZ: lerp(-0.5, o.z ?? -27, d), tilt: (o.tilt ?? 40) * d, flex: lerp(-2, o.flex ?? 4, d) });
  P.neck = [lerp(6, -14, d), 0, 0]; P.head = [lerp(-5, -10, d), 0, 0];
  const arms = o.arms ?? d;
  for (const s of S) {
    const k = K[s], dir = [k * 0.12, 0.04, 1];
    P[s].leg.pole = [k * 0.32, 0, 1];
    P[s].arm = { dir, elbow: 6, pole: [k * 0.3, -1, -0.2], hand: { dir, palm: [-k * 0.3, -1, 0] }, to: HANG(s), w: 1 - arms };
    P[s].fingers = 0.15;
  }
  return P;
}
// Tempo squat: 3 seconds down, 1 second still at the bottom with the thighs level, 1 second up.
def('tempo_squat', {
  dur: 5.6, cam: { target: [0, 88, 0], dir: [1, 0.18, 0.4], fit: [190, 200], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const d = track([[0, { v: 0 }], [0.08, { v: 0 }], [0.62, { v: 1 }], [0.8, { v: 1 }], [0.98, { v: 0 }], [1, { v: 0 }]], t).v;
    const lin = t < 0.08 ? 0 : t < 0.62 ? (t - 0.08) / 0.54 : t < 0.8 ? 1 : t < 0.98 ? 1 - (t - 0.8) / 0.18 : 0;
    return squat(0.5 * d + 0.5 * lin, { y: 49, z: -28, tilt: 42, arms: smooth(0.04, 0.3, t) * (1 - smooth(0.86, 1, t)) });
  },
});
// Box squat: sit back until the seat is touched lightly, stand up.
const SEAT = 46;
function buttocks(r) {       // lowest point of the seat of the shorts, behind the hip joints
  const hz = r.pos('Pelvis').z + 2;
  let lo = null;
  for (const p of r.skin(/^(Pelvis|L_Thigh|R_Thigh)$/, 1)) if (p.z < hz && Math.abs(p.x) < 15 && (!lo || p.y < lo.y)) lo = p;
  return lo;
}
def('box_squat', {
  dur: 4.2, cam: { target: [0, 84, -12], dir: [1, 0.18, 0.4], fit: [200, 200], fov: 30 },
  props(t) { return { mat: MAT, chair: { at: [0, 0, (this._m && this._m.seat && this._m.seat.z) || -38], yaw: 0 } }; },
  pose(t, rig) {
    const d = curve([[0, 0], [0.08, 0], [0.48, 1], [0.56, 1], [0.92, 0], [1, 0]], t);
    const o = { z: -24, tilt: 36 };
    // hip height at which the shorts just touch the seat, and where the seat goes
    const seat = measure(this, 'seat', rig, null, r => {
      const y = solve(50, 66, yy => { r.apply(resolve(squat(1, { ...o, y: yy }), r)); return buttocks(r).y - (SEAT + 0.6); });
      r.apply(resolve(squat(1, { ...o, y }), r));
      return { y, z: buttocks(r).z - 7 };
    });
    return squat(d, { ...o, y: seat.y });
  },
});

// ===== push-ups with the hands on a chair (chair against the wall so it cannot slide)
const CHAIR_Z = 60;
const chairProps = { mat: { at: [0, 0, -30] }, chair: { at: [0, 0, CHAIR_Z], yaw: 180 }, wall: { at: [0, 0, CHAIR_Z + 21], yaw: 180 } };
const chairHands = k => [k * 15.5, SEAT + 0.4, CHAIR_Z - 15];

// Incline push-up: hands on the front corners of the seat, body straight, lower the chest to the edge, push up.
def('incline_pushup', {
  dur: 3.4, cam: { target: [0, 58, 0], dir: [-1, 0.26, 0.06], fit: [250, 165], fov: 30 }, props: chairProps,
  pose(t, rig) {
    const u = curve([[0, 0], [0.46, 1], [0.55, 1], [0.92, 0], [1, 0]], t);
    const body = (theta, zToes) => {
      const P = plankLine(rig, theta, { zToes, neck: -6, head: -4, clav: [0, 5 - 9 * u] });
      for (const s of S) {
        const k = K[s];
        P[s].arm = { palmAt: chairHands(k), hand: { dir: [k * 0.1, 0, 1], palm: [0, -1, 0] }, pole: [k * 0.75, 0.3, -1] };
        P[s].fingers = -0.1;
      }
      return P;
    };
    // top: arms straight up from the hands; bottom: chest just above the seat edge
    const m = measure(this, 'fit', rig, null, r => {
      const top = 40;
      // toes placed so that the shoulders sit right above the hands with the arms straight
      const zToes = solve(-140, -40, z => { r.apply(resolve(body(top, z), r)); return r.pos('L_Hand').z - r.pos('L_UpperArm').z - 2; });
      const reach = (r.apply(resolve(body(top, zToes), r)), r.pos('L_UpperArm').distanceTo(r.pos('L_Hand')));
      const thTop = solve(30, 55, th => { r.apply(resolve(body(th, zToes), r)); return r.pos('L_UpperArm').distanceTo(r.pos('L_Hand')) - Math.min(reach, r.lens.L_UpperArm + r.lens.L_Forearm - 0.8); });
      const thLow = solve(15, thTop, th => {
        r.apply(resolve(body(th, zToes), r));
        let lo = Infinity; for (const p of r.skin(/^(Spine2|Spine1)$/, 1)) if (Math.abs(p.z - (CHAIR_Z - 20)) < 8) lo = Math.min(lo, p.y);
        return lo - (SEAT + 3);
      });
      return { zToes, thTop, thLow };
    });
    return body(lerp(m.thTop, m.thLow, u), m.zToes);
  },
});

// Incline pike push-up: hands on the seat edge, hips high in an upside-down V; bend the elbows to bring the top of
// the head towards the seat, push back up.
def('incline_pike_pushup', {
  dur: 3.6, cam: { target: [0, 70, -6], dir: [-1, 0.2, 0.3], fit: [230, 165], fov: 30 }, props: chairProps,
  pose(t, rig) {
    const u = curve([[0, 0], [0.46, 1], [0.55, 1], [0.92, 0], [1, 0]], t);
    const a = lerp(24, 42, u) * D;                        // trunk pointing down towards the chair
    const P = {
      pelvis: { at: [0, lerp(84, 80, u), lerp(-46, -40, u)], up: [0, -sin(a), cos(a)], front: [0, -cos(a), -sin(a)] },
      spine: [-2, 0, 0], neck: [lerp(-14, -22, u), 0, 0], head: [lerp(-8, -14, u), 0, 0],
    };
    for (const s of S) {
      const k = K[s];
      P[s] = {
        leg: { ball: [k * 12, 0, -64], foot: { out: 6, pitch: 0 }, pole: [k * 0.1, 0, 1] },
        arm: { palmAt: chairHands(k), hand: { dir: [k * 0.1, 0, 1], palm: [0, -1, 0] }, pole: [k * 0.8, -0.2, -1] },
        clav: [lerp(12, 4, u), 2], fingers: -0.1, thumb: 0.15,
      };
    }
    return P;
  },
});

// ===== pull-up bar in the doorway (the bar sits on the door frame, 20 cm out from the wall), the coach faces the wall
const BAR_Y = 222;
const barProps = (extra = {}) => ({ mat: { at: [0, 0, -10] }, door: { at: [0, 0, 20], yaw: 180, bar: BAR_Y, barZ: 20, side: 110 }, ...extra });
// a hanging body: hands on the bar, legs as given; o.lift raises the body (scapular pull, pull-up)
function hang(o = {}) {
  const lean = (o.lean || 0) * D;
  const P = {
    pelvis: { at: [0, o.y ?? 104, o.z ?? 2.5], up: [0, cos(lean), -sin(lean)], front: [0, sin(lean), cos(lean)] },
    spine: [o.flex ?? -2, 0, 0], chest: [o.chest || 0, 0, 0], neck: [o.neck ?? 2, 0, 0], head: [o.head ?? -4, 0, 0],
  };
  for (const s of S) {
    const k = K[s];
    P[s] = {
      arm: { gripAt: [k * (o.grip ?? 27), BAR_Y, 0], hand: { dir: [k * 0.06, 1, 0], palm: [0, 0, 1] }, pole: o.pole ? o.pole(k) : [k * 0.6, -1, 0.3] },
      clav: [o.elev ?? 18, o.prot ?? 0], fingers: 0.78, thumb: 0.8,
      leg: o.leg ? o.leg(s, k) : { elev: 14, plane: 3, rot: 4, knee: 62, ankle: -28 },
    };
  }
  return P;
}
// height of the hips at which the arms are just straight, for a hang with shoulder blades at elev
function hangY(move, rig, o, key) {
  return measure(move, key, rig, null, r => solve(80, 140, y => {
    r.apply(resolve(hang({ ...o, y }), r));
    return (r.lens.L_UpperArm + r.lens.L_Forearm) * 0.995 - r.pos('L_UpperArm').distanceTo(r.pos('L_Hand'));
  }));
}

// Feet-assisted dead hang: straight arms, toes resting lightly on a chair behind to take some of the weight.
def('dead_hang_assisted', {
  dur: 6, cam: { target: [0, 150, -14], dir: [0.75, 0.15, -1], fit: [190, 250], fov: 30 },
  props: barProps({ chair: { at: [0, 0, -42], yaw: 0 } }),
  pose(t, rig) {
    const b = breath(t, 2);
    const o = { elev: 16 - 3 * b, z: 1.5, leg: (s, k) => ({ ball: [k * 10, SEAT + 0.4, -33], foot: { pitch: -28, out: 5 }, pole: [k * 0.1, -0.2, 1], toesFlat: true }) };
    const y = hangY(this, rig, o, 'y');
    return hang({ ...o, y: y - 0.5 * b });
  },
});

// Scapular pull-up: hang with straight arms, pull the shoulder blades down so the body rises a few cm, relax.
def('scap_pullup', {
  dur: 3.2, cam: { target: [0, 160, -12], dir: [0.75, 0.15, -1], fit: [190, 235], fov: 30 }, props: barProps(),
  pose(t, rig) {
    const u = curve([[0, 0], [0.4, 1], [0.58, 1], [0.95, 0], [1, 0]], t);
    const o0 = { elev: 18, prot: 0 }, o1 = { elev: -8, prot: -6, chest: -6 };
    const y0 = hangY(this, rig, o0, 'y0'), y1 = hangY(this, rig, o1, 'y1');
    return hang({ elev: lerp(18, -8, u), prot: lerp(0, -6, u), chest: -6 * u, y: lerp(y0, y1, u) });
  },
});

// Pull-up: from a full hang pull the chin over the bar, lower all the way, no swinging.
def('pullup', {
  dur: 4, cam: { target: [0, 170, -16], dir: [0.8, 0.1, -1], fit: [200, 250], fov: 30 }, props: barProps(),
  pose(t, rig) {
    const u = curve([[0, 0], [0.08, 0], [0.42, 1], [0.52, 1], [0.92, 0], [1, 0]], t);
    const y0 = hangY(this, rig, { elev: 18, z: -6 }, 'y0');
    return hang({
      y: lerp(y0, 166, u), z: lerp(-6, -15, u), lean: 9 * u, elev: lerp(18, -10, smooth(0, 0.5, u)), prot: -8 * u, chest: -5 * u,
      neck: lerp(2, -6, u), head: lerp(-4, -8, u), grip: 29,
      pole: k => [k * 0.75, -1, 0.35],
    });
  },
});

// Towel door row: towel looped behind both handles of the door, lean back on straight arms, pull the chest to the door.
const EDGE_Z = 60;
def('towel_door_row', {
  dur: 4, cam: { target: [0, 98, 6], dir: [1, 0.24, 0.12], fit: [225, 205], fov: 30 },
  props(t, rig) {
    const gl = rig.gripPoint('L').toArray(), gr = rig.gripPoint('R').toArray();
    return { mat: { at: [0, 0, -14] }, doorEdge: { at: [0, 0, EDGE_Z] },
      towel: [gl, [8, 100, EDGE_Z + 9], [2.8, 100, EDGE_Z + 2], [0, 100, EDGE_Z - 2.2], [-2.8, 100, EDGE_Z + 2], [-8, 100, EDGE_Z + 9], gr] };
  },
  pose(t, rig) {
    const u = curve([[0, 0], [0.4, 1], [0.55, 1], [0.95, 0], [1, 0]], t);
    const body = (beta, v) => {
      // straight body turning back about the ankles (feet stay planted)
      const b = beta * D, ankle = [0, 10.2, EDGE_Z - 36];
      const P = stand({ tilt: -beta, flex: -2 });
      P.pelvis.at = [0, ankle[1] + 78.5 * cos(b), ankle[2] - 78.5 * sin(b) + 1];
      for (const s of S) {
        const k = K[s];
        P[s].leg = { ball: [k * 11, 0, EDGE_Z - 22], foot: { out: 4, pitch: 0 }, pole: [k * 0.12, 0, 1] };
        P[s].arm = { gripAt: [k * 9.5, lerp(101, 106, v), EDGE_Z - lerp(44, 40, v)], pole: [k * 0.3, -0.5, -1], hand: { dir: [0, 1, 0.25], palm: [-k, 0, 0] } };
        P[s].clav = [0, lerp(8, -12, v)];
        P[s].fingers = 0.8; P[s].thumb = 0.6;
      }
      return P;
    };
    const m = measure(this, 'beta', rig, null, r => solve(10, 45, x => {
      r.apply(resolve(body(x, 0), r));
      return (r.lens.L_UpperArm + r.lens.L_Forearm) * 0.99 - r.pos('L_UpperArm').distanceTo(r.pos('L_Hand'));
    }));
    return body(lerp(m, 9, u), u);
  },
});

export function poseOf(move, t, rig) {
  const P = move.pose ? move.pose(((t % 1) + 1) % 1, rig) : track(move.keys, t);
  return resolve(P, rig);
}
// find x in [lo, hi] where f(x) = 0 (f changes sign once)
function solve(lo, hi, f, n = 18) {
  let flo = f(lo);
  for (let i = 0; i < n; i++) {
    const m = (lo + hi) / 2, fm = f(m);
    if ((fm < 0) === (flo < 0)) { lo = m; flo = fm; } else hi = m;
  }
  return (lo + hi) / 2;
}
// measure something on a pose once (for example where the shoulders are at the top of a push-up), cached per move
function measure(move, key, rig, pose, fn) {
  move._m = move._m || {};
  if (!(key in move._m)) { if (pose) rig.apply(resolve(pose, rig)); move._m[key] = fn(rig); }
  return move._m[key];
}
