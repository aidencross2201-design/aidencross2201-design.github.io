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
// o.hands(k): where the palms go; o.pole(k): the elbows; o.dir(k): the fingers
function inclinePush(move, rig, u, o) {
  const body = (theta, zToes) => {
    const P = plankLine(rig, theta, { zToes, neck: -6, head: -4, clav: [0, 5 - 9 * u] });
    for (const s of S) {
      const k = K[s];
      P[s].arm = { palmAt: o.hands(k), hand: { dir: o.dir(k), palm: [0, -1, 0] }, pole: o.pole(k) };
      P[s].fingers = -0.1;
    }
    return P;
  };
  // top: arms straight up from the hands; bottom: chest just above the seat edge
  const m = measure(move, 'fit', rig, null, r => {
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
}
def('incline_pushup', {
  dur: 3.4, cam: { target: [0, 58, 0], dir: [-1, 0.26, 0.06], fit: [250, 165], fov: 30 }, props: chairProps,
  pose(t, rig) {
    const u = curve([[0, 0], [0.46, 1], [0.55, 1], [0.92, 0], [1, 0]], t);
    return inclinePush(this, rig, u, { hands: chairHands, dir: k => [k * 0.1, 0, 1], pole: k => [k * 0.75, 0.3, -1] });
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
      arm: { gripAt: [k * (o.grip ?? 27), BAR_Y - (o.drop || 0), 0], hand: { dir: [k * 0.06, 1, 0], palm: o.palm || [0, 0, 1] }, pole: o.pole ? o.pole(k) : [k * 0.6, -1, 0.3] },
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

// =============================== series 1, day 2 (pull) and day 3 (legs) ===============================

// ----- hanging from the doorway bar
const HANG_LEGS = () => ({ elev: 8, plane: 3, rot: 4, knee: 34, ankle: -32 });
const BAR_CAM = { target: [0, 150, -12], dir: [0.75, 0.15, -1], fit: [190, 255], fov: 30 };

// Dead hang: straight arms, shoulders let up a little, legs quiet, slow breathing.
def('dead_hang', {
  dur: 6, cam: BAR_CAM, props: barProps(),
  pose(t, rig) {
    const b = breath(t, 2);
    const o = { elev: 18, z: 2.5, leg: HANG_LEGS };
    return hang({ ...o, y: hangY(this, rig, o, 'y'), chest: -1.5 * b, neck: 2 + b });
  },
});

// Active hang: from a relaxed hang pull both shoulders down, away from the ears, and hold; let go.
def('active_hang', {
  dur: 7, cam: BAR_CAM, props: barProps(),
  pose(t, rig) {
    const u = curve([[0, 0], [0.1, 0], [0.24, 1], [0.8, 1], [0.94, 0], [1, 0]], t);
    const a = { elev: 18, prot: 0, z: 2.5, leg: HANG_LEGS }, b = { elev: -8, prot: -6, chest: -6, z: 2.5, leg: HANG_LEGS };
    const y0 = hangY(this, rig, a, 'y0'), y1 = hangY(this, rig, b, 'y1');
    return hang({ ...a, elev: lerp(18, -8, u), prot: lerp(0, -6, u), chest: -6 * u - breath(t, 2) * u, y: lerp(y0, y1, u) });
  },
});

// Band-assisted pull-up: band looped over the middle of the bar, the left knee in the loop; chin over the bar, all
// the way down.
const PULL_TOP = { y: 166, z: -15, lean: 9, elev: -10, prot: -8, chest: -5, neck: -6, head: -8 };
// o.grip, o.palm, o.pole: the hands (default an overhand grip a little wider than the shoulders)
function pullAt(u, y0, legs, o = {}) {
  return hang({
    y: lerp(y0, PULL_TOP.y, u), z: lerp(-6, PULL_TOP.z, u), lean: PULL_TOP.lean * u, elev: lerp(18, PULL_TOP.elev, smooth(0, 0.5, u)),
    prot: PULL_TOP.prot * u, chest: PULL_TOP.chest * u, neck: lerp(2, PULL_TOP.neck, u), head: lerp(-4, PULL_TOP.head, u), grip: o.grip ?? 29,
    pole: o.pole || (k => [k * 0.75, -1, 0.35]), palm: o.palm, drop: o.drop, leg: legs,
  });
}
function bandPull(move, rig, t, o = {}) {
  const u = curve([[0, 0], [0.08, 0], [0.42, 1], [0.52, 1], [0.92, 0], [1, 0]], t);
  const legs = () => ({ elev: 26, plane: 2, rot: 4, knee: 96, ankle: -34 });
  return pullAt(u, hangY(move, rig, { elev: 18, z: -6, leg: legs, grip: o.grip, palm: o.palm, pole: o.pole, drop: o.drop }, 'y0'), legs, o);
}
// the band looped over the middle of the bar and round the left knee
function kneeBand(rig) {
  const kn = rig.pos('L_Calf'), at = (dx, dy, dz) => [kn.x + dx, kn.y + dy, kn.z + dz];
  return [[-2.4, BAR_Y + 1.8, 0.3], at(-4.2, 1, 2.5), at(0, -4.8, 3.2), at(4.6, 1, 2.5), [2.4, BAR_Y + 1.8, 0.3]];
}
def('band_pullup', {
  dur: 4.4, cam: { target: [0, 150, -4], dir: [1, 0.14, -0.55], fit: [205, 262], fov: 30 },
  props(t, rig) { return barProps({ band: kneeBand(rig) }); },
  pose(t, rig) { return bandPull(this, rig, t); },
});

// Negative pull-up: standing on a chair just behind the bar, jump to chin over the bar, lift the feet and lower for
// 5 seconds to a straight-arm hang; step back onto the chair.
const NEG_Z = -38;           // chair behind the coach, its back away from the bar
function negPull(move, rig, t, o = {}) {
  const legsHang = () => ({ elev: 10, plane: 2, rot: 4, knee: 16, ankle: -30 });
  const y0 = hangY(move, rig, { elev: 18, z: -6, leg: legsHang, grip: o.grip, palm: o.palm, pole: o.pole, drop: o.drop }, 'y0');
  // pull-up position: 1 chin over the bar, 0 straight-arm hang; the lowering runs at an even speed
  const u = t < 0.22 ? 1 : t < 0.75 ? 1 - (t - 0.22) / 0.53 : 0;
  const P = pullAt(u, y0, legsHang, o);
  // standing on the chair, hands on the bar in front: w = 1 on the chair
  const w = clamp01(1 - smooth(0.085, 0.16, t) + smooth(0.86, 0.97, t));
  const CH = { y: SEAT + 88.6 - 0.5 - 5 * pulse(0.03, 0.075, 0.08, 0.11, t), z: NEG_Z + 2 };
  P.pelvis.at = [0, lerp(P.pelvis.at[1], CH.y, w), lerp(P.pelvis.at[2], CH.z, w)];
  const lean = lerp(PULL_TOP.lean * u, -10, w) * D;
  P.pelvis.up = [0, cos(lean), -sin(lean)]; P.pelvis.front = [0, sin(lean), cos(lean)];
  P.chest = [lerp(P.chest[0], 0, w), 0, 0];
  // feet: on the seat, tucked (jumping off, stepping back), or hanging
  const wt = smooth(0.085, 0.16, t) * (1 - smooth(0.87, 0.95, t));
  const wh = smooth(0.16, 0.3, t) * (1 - smooth(0.8, 0.87, t));
  for (const s of S) {
    const k = K[s];
    P[s].clav = [lerp(P[s].clav[0], 12, w), lerp(P[s].clav[1], 4, w)];
    const foot = { out: 6, pitch: 0 };
    const seat = { ik: rig.ankleFor(s, [k * 12, SEAT + 0.4, NEG_Z + 14], foot), pole: [k * 0.1, 0, 1] };
    const tuck = { ik: { bone: 'Pelvis', frame: 'Pelvis', off: [k * 10, -50, -14] }, pole: { frame: 'Pelvis', v: [0, 0.2, 1] } };
    const air = { ik: { bone: 'Pelvis', frame: 'Pelvis', off: [k * 10, -76, 5] }, pole: { frame: 'Pelvis', v: [0, 0, 1] } };
    P[s].leg = { ...seat, to: { ...tuck, to: air, w: wh }, w: wt, foot: { out: 6, pitch: -40 * wt }, toesFlat: wt < 0.5 };
  }
  return P;
}
def('negative_pullup', {
  dur: 10, cam: { target: [0, 150, -16], dir: [1, 0.12, -0.42], fit: [230, 262], fov: 30 },
  props: barProps({ chair: { at: [0, 0, NEG_Z], yaw: 0 } }),
  pose(t, rig) { return negPull(this, rig, t); },
});

// ----- low bar at hip height (a bar on two sturdy supports): rows and curls lying under it, head towards -z
const LOW_H = 90;
const LOW_PROPS = { mat: { at: [0, 0, 45] }, lowbar: { at: [0, 0, 0], h: LOW_H } };
const LOW_CAM = { target: [0, 48, 32], dir: [1, 0.34, 0.5], fit: [255, 150], fov: 30 };
// body straight at theta degrees above the floor, face up, head towards -z
function supineLine(theta, o = {}) {
  const a = theta * D;
  const P = {
    pelvis: { at: [0, 40, 0], up: [0, sin(a), -cos(a)], front: [0, cos(a), sin(a)] },
    spine: [o.flex || 0, 0, 0], chest: [o.chest || 0, 0, 0], neck: [o.neck || 0, 0, 0], head: [o.head || 0, 0, 0], pin: o.pin,
  };
  for (const s of S) P[s] = { leg: o.leg ? o.leg(s, K[s]) : { elev: 0, plane: 0, rot: 3, knee: 2, ankle: -14 }, fingers: 0.8, thumb: 0.7 };
  return P;
}
// Lying under the low bar, u: 0 arms straight, 1 at the top. o.bent: feet flat with the knees bent (the body turns
// about the knees), otherwise straight from head to heels (turns about the heels). o.arm(k, u): the arm;
// o.touch: the point that comes to the bar at the top (chest for rows, forehead for curls), o.gap below the bar.
function underBar(move, rig, u, o) {
  const body = (th, z, v) => {
    const P = supineLine(th, {
      pin: o.bent ? { joint: 'L_Calf', at: [0, 49.8, z], axes: 'yz' } : { joint: 'heels', at: [0, 7.6, z], axes: 'yz' },
      leg: o.bent ? () => ({ elev: 0, plane: 0, rot: 2, knee: 90 - th, ankle: 0 }) : null,
      neck: lerp(2, o.neck ?? 8, v), chest: (o.chest || 0) * v,
    });
    for (const s of S) { const k = K[s]; P[s].arm = o.arm(k, v); P[s].clav = o.clav ? o.clav(v) : [0, 0]; }
    return P;
  };
  const m = measure(move, 'bar', rig, null, r => {
    const touch = () => r.point(o.touch);
    const topFor = z => solve(5, 65, th => { r.apply(resolve(body(th, z, 1), r)); return touch().y - (LOW_H - o.gap); }, 12);
    const z = solve(o.zRange[0], o.zRange[1], zz => { const th = topFor(zz); r.apply(resolve(body(th, zz, 1), r)); return touch().z - (o.touchZ || 0); }, 12);
    const thTop = topFor(z);
    const reach = r.lens.L_UpperArm + r.lens.L_Forearm;
    const thLow = solve(-40, thTop, th => { r.apply(resolve(body(th, z, 0), r)); return reach * 0.99 - r.pos('L_UpperArm').distanceTo(r.pos('L_Hand')); });
    return { z, thTop, thLow };
  });
  return body(lerp(m.thLow, m.thTop, u), m.z, u);
}
// overhand grip a little wider than the shoulders, pull the chest to the bar, elbows back along the body
const ROW = {
  arm: (k, u) => ({ gripAt: [k * 26, LOW_H, 0], hand: { dir: [0, 1, 0.08], palm: [0, -0.08, 1] }, pole: [k * 0.55, -1, 0.3] }),
  clav: u => [0, lerp(6, -12, u)], touch: { bone: 'Spine2', frame: 'Spine2', off: [0, -3, 15] }, gap: 2.5, zRange: [30, 200], neck: 18,
};
// underhand grip at shoulder width, elbows stay up and forward, the forehead comes to the bar
const CURL = {
  arm: (k, u) => ({ gripAt: [k * 18, LOW_H, 0], hand: { dir: [0, 1, -0.05], palm: [0, 0.05, -1] }, pole: [k * 0.15, 0.3, 1] }),
  clav: u => [0, lerp(4, 2, u)], touch: { bone: 'Head', frame: 'Head', off: [0, 7, 9] }, gap: 8, zRange: [30, 200], neck: 4, chest: 4,
};
const rowCurve = t => curve([[0, 0], [0.08, 0], [0.42, 1], [0.55, 1], [0.92, 0], [1, 0]], t);

// Inverted row: body straight from head to heels, pull the chest to the bar, lower under control.
def('inverted_row', { dur: 4, cam: LOW_CAM, props: LOW_PROPS, pose(t, rig) { return underBar(this, rig, rowCurve(t), ROW); } });
// Inverted row with the knees bent and the feet flat: the body straight from the shoulders to the knees.
def('inverted_row_bent', { dur: 4, cam: LOW_CAM, props: LOW_PROPS, pose(t, rig) { return underBar(this, rig, rowCurve(t), { ...ROW, bent: true, zRange: [0, 160] }); } });
// Bodyweight curl under the low bar: underhand grip, bend only the elbows to bring the forehead to the bar.
def('bw_curl', { dur: 4, cam: LOW_CAM, props: LOW_PROPS, pose(t, rig) { return underBar(this, rig, rowCurve(t), CURL); } });
def('bw_curl_bent', { dur: 4, cam: LOW_CAM, props: LOW_PROPS, pose(t, rig) { return underBar(this, rig, rowCurve(t), { ...CURL, bent: true, zRange: [0, 160] }); } });

// Band curl: standing on the middle of the band, elbows at the sides; curl both hands to the shoulders, lower slowly.
def('band_curl', {
  dur: 4, cam: { target: [0, 100, 6], dir: [0.75, 0.16, 1], fit: [150, 210], fov: 30 },
  props: (t, rig) => ({ mat: MAT, band: [rig.gripPoint('L').toArray(), [17, 4, 3], [13, 0.7, 2], [-13, 0.7, 2], [-17, 4, 3], rig.gripPoint('R').toArray()] }),
  pose(t) {
    const u = curve([[0, 0], [0.06, 0], [0.36, 1], [0.48, 1], [0.94, 0], [1, 0]], t);
    const P = stand({ flex: -2 });
    const la = 28.6, lb = 27.1, a = lerp(10, 138, u) * D;
    for (const s of S) {
      const k = K[s];
      const fore = [0, -cos(a), sin(a)];
      const up = norm([k * 0.1, -1, 0.06]);
      const dir = norm(up.map((x, i) => la * x + lb * fore[i]));
      P[s].arm = { dir, elbow: a / D, pole: [k * 0.15, 0, -1], hand: { dir: fore, palm: [0, sin(a), cos(a)] } };
      P[s].fingers = 0.8; P[s].thumb = 0.6;
      P[s].clav = [0, 2];
    }
    return P;
  },
});

// ----- side planks: lying on his left side, propped on the left forearm with the elbow under the shoulder, belly
// towards +x, head towards -z. b: angle of the hips' line above the floor; side: waist bent up towards the ceiling
// (the hips sagging to the floor, negative); lat: both legs turned towards the ceiling; raise: top leg lifted.
const SP_SH = [0, 34.4, -58];                         // left shoulder joint
function sideLine(b, o = {}) {
  const a = b * D, knee = o.knee ?? 3, stack = o.stack ?? 2.5, lat = o.lat || 0;
  const P = {
    pelvis: { at: [0, 40, 0], up: [0, sin(a), -cos(a)], front: [1, 0, 0] },
    spine: [0, o.side || 0, 0], chest: [o.chest || 0, 0, 0], neck: [2, 0, 0], head: [-2, 0, 0],
    pin: { joint: 'L_UpperArm', at: SP_SH },
  };
  P.L = { leg: { elev: lat + stack, plane: -90, rot: 2 + (o.lift || 0), knee, ankle: o.ankle ?? -8 }, clav: [2, 3], fingers: -0.05, thumb: 0.1 };
  P.R = { leg: { elev: lat - stack + (o.raise || 0), plane: 90, rot: 2, knee, ankle: o.ankle ?? -8 }, fingers: 0.1, thumb: 0.2 };
  // forearm flat on the floor pointing forward, palm down; elbow straight under the shoulder
  const E = [SP_SH[0], SP_SH[1] - 28.6, SP_SH[2]], dy = E[1] - 4.1, dx = Math.sqrt(27.1 * 27.1 - dy * dy);
  P.L.arm = { ik: [E[0] + dx, 4.1, E[2] + 0.5], pole: [-0.15, -1, 0], hand: { dir: [1, 0, 0.04], palm: [0, -1, 0] } };
  // top hand on the hip
  P.R.arm = { palmAt: { bone: 'Pelvis', frame: 'Pelvis', off: [-16.5, 7, 2] }, pole: { frame: 'Pelvis', v: [-0.4, 0.3, -1] },
    hand: { dir: { frame: 'Pelvis', v: [0, -0.45, 1] }, palm: { frame: 'Pelvis', v: [1, 0, 0] } } };
  return P;
}
// the hips' lowest and highest positions for a side plank on the feet (knee 3) or on the knees (knee 90): up, the
// body straight with the support on the floor; down, the waist bent and the side of the hip resting on the floor
function sideEnds(move, rig, o) {
  return measure(move, 'side', rig, null, r => {
    const at = (b, x) => { r.apply(resolve(sideLine(b, { ...o, ...x }), r)); return r; };
    const support = o.knee > 45 ? /^(L_Calf|L_Thigh)$/ : /^(L_Foot|L_Toe0|L_Calf)$/;
    const hip = () => { const c = r.pos('L_Thigh'); let lo = r.lowest(/^Pelvis$/, 1); for (const p of r.skin(/^L_Thigh$/, 1)) if (p.distanceTo(c) < 20) lo = Math.min(lo, p.y); return lo; };
    const bUp = solve(2, 40, b => at(b, {}).lowest(support, 1) - 0.3);
    const side = -18, lat0 = o.knee > 45 ? -10 : -6;
    const bDown = solve(0, 45, b => { at(b, { side, lat: lat0 }); return hip() - 0.3; });
    const lat = solve(-30, 45, l => at(bDown, { side, lat: l }).lowest(support, 1) - 0.3);
    return { bUp, bDown, side, lat };
  });
}
function sidePlank(move, rig, u, o = {}) {
  const m = sideEnds(move, rig, o);
  return sideLine(lerp(m.bDown, m.bUp, u), { ...o, side: lerp(m.side, 0, u), lat: lerp(m.lat, 0, u) });
}
const SIDE_CAM = { target: [6, 30, -2], dir: [1, 0.34, 0.16], fit: [232, 120], fov: 30 };
const holdCurve = t => curve([[0, 0], [0.07, 0], [0.2, 1], [0.84, 1], [0.96, 0], [1, 0]], t);

// Side plank on the knees: forearm and the side of the knee on the floor, knees bent behind; lift the hips until
// shoulder, hip and knee line up, hold, lower.
def('side_plank_knee', {
  dur: 9, cam: SIDE_CAM, props: { mat: MAT },
  pose(t, rig) {
    const P = sidePlank(this, rig, holdCurve(t), { knee: 88, ankle: -72, lift: 5 });
    P.chest = [-0.8 * breath(t, 3), 0, 0];
    return P;
  },
});
// Side plank: forearm and the outside edge of the bottom foot, feet stacked, body straight from head to heels.
def('side_plank', {
  dur: 9, cam: SIDE_CAM, props: { mat: MAT },
  pose(t, rig) {
    const P = sidePlank(this, rig, holdCurve(t), {});
    P.chest = [-0.8 * breath(t, 3), 0, 0];
    return P;
  },
});
// Side plank with leg raise: hold the side plank and lift the top leg to about hip height, three times.
def('side_plank_leg_raise', {
  dur: 11, cam: SIDE_CAM, props: { mat: MAT },
  pose(t, rig) {
    const u = curve([[0, 0], [0.05, 0], [0.16, 1], [0.88, 1], [0.97, 0], [1, 0]], t);
    let raise = 0;
    for (let i = 0; i < 3; i++) { const a = 0.22 + i * 0.21; raise += pulse(a, a + 0.07, a + 0.11, a + 0.19, t); }
    const P = sidePlank(this, rig, u, { raise: 34 * raise });
    P.chest = [-0.6 * breath(t, 3), 0, 0];
    return P;
  },
});

// ----- on the back
// Dead bug, legs only: arms pointing at the ceiling, hips and knees at 90°; keeping the knee bent, lower one leg
// until the heel taps the floor, bring it back; other leg.
def('dead_bug_legs', {
  dur: 7, cam: { target: [0, 34, -6], dir: [1, 0.4, 0.25], fit: [215, 120], fov: 30 }, props: { mat: MAT },
  pose(t, rig) {
    const at = e => { const P = supine({ flex: 3 }); for (const s of S) P[s].leg = { elev: s === 'L' ? e : 90, plane: 0, rot: 3, knee: 90, ankle: -8 }; return P; };
    // how far the thigh lowers (from vertical) for the heel to reach the floor
    const eTap = measure(this, 'tap', rig, null, r => solve(10, 90, e => { r.apply(resolve(at(e), r)); return r.lowest(/^(L_Foot|L_Toe0|L_Calf)$/, 1) - 0.4; }));
    const P = supine({ flex: 3 });
    const tap = { L: pulse(0.04, 0.26, 0.3, 0.46, t), R: pulse(0.54, 0.76, 0.8, 0.96, t) };
    for (const s of S) {
      const k = K[s], dir = [k * 0.08, 1, -0.05];
      P[s].arm = { dir, elbow: 3, pole: [k, 0, 0], hand: { dir, palm: [-k, 0, 0] } };
      P[s].fingers = 0.15;
      P[s].leg = { elev: lerp(90, eTap, tap[s]), plane: 0, rot: 3, knee: 90, ankle: -8 };
    }
    return P;
  },
});
// Tuck hollow hold: on the back, press the lower back down, lift the shoulders and draw both knees up, arms long by
// the sides reaching towards the feet; hold and breathe; lower.
def('hollow_tuck_hold', {
  dur: 10, cam: { target: [0, 30, -4], dir: [1, 0.38, 0.3], fit: [205, 115], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const u = curve([[0, 0], [0.08, 0], [0.22, 1], [0.84, 1], [0.97, 0], [1, 0]], t);
    const b = breath(t, 3) * u;
    const P = supine({ flex: 8 * u, chest: [34 * u - 1.2 * b, 0, 0], neck: 10 * u, feetZ: 50 });
    for (const s of S) {
      const k = K[s];
      const tuck = { ik: { bone: s + '_Thigh', frame: 'Pelvis', off: [k * 1, -24, 31] }, pole: { frame: 'Pelvis', v: [k * 0.1, 0.5, 1] } };
      P[s].leg = { ...P[s].leg, to: tuck, w: u, foot: { pitch: 62 * u, out: 4 }, toesFlat: false };
      const reach = norm([k * 0.15, -0.1, 1]);
      P[s].arm = { ...P[s].arm, to: { dir: reach, elbow: 4, pole: [k, 0.3, 0], hand: { dir: reach, palm: [0, -1, 0.1] } }, w: u };
      P[s].fingers = lerp(-0.05, 0.1, u);
    }
    return P;
  },
});

// ----- biceps stretch at the wall: arm straight out to the side at shoulder height, palm flat on the wall with the
// fingers pointing back; turn the body away from the wall by stepping the feet round; both sides.
const BIC_W = 80;
def('biceps_stretch', {
  dur: 16, cam: { target: [14, 112, 4], dir: [0.1, 0.5, 1], fit: [215, 215], fov: 30 },
  props(t) { const k = t < 0.5 ? 1 : -1; return { mat: MAT, wall: { at: [k * BIC_W, 0, 0], yaw: -k * 90 } }; },
  pose(t, rig) {
    const cam = swingCam(t, this.cam, mirrorCam(this.cam));
    const P = sides(t, (s, o, u) => {
      const k = K[s];
      const place = smooth(0.02, 0.16, u) * (1 - smooth(0.86, 0.98, u));     // the hand goes to the wall and back
      const turn = smooth(0.18, 0.42, u) * (1 - smooth(0.72, 0.86, u));       // the body turns away
      const yaw = -k * 45 * turn, ps = yaw * D;
      const shift = k * 3 * turn;                                              // a little closer to the wall
      const P = stand({ yaw, x: shift, flex: -2 });
      // the feet step round with the body
      for (const x of S) {
        const L = P[x].leg, [bx, , bz] = L.ball;
        L.ball = [shift + (bx - shift) * cos(ps) + bz * sin(ps), 0, -(bx - shift) * sin(ps) + bz * cos(ps)];
        L.foot = { ...L.foot, out: L.foot.out + K[x] * yaw };
      }
      const palm = [k * (BIC_W - 1.4), 141, -1];
      P[s].arm = { palmAt: palm, pole: [0, -0.3, -1], hand: { dir: [0, 0.12, -1], palm: [k, 0, 0] }, to: HANG(s), w: 1 - place };
      P[s].fingers = lerp(0.3, -0.05, place); P[s].thumb = lerp(0.2, 0.05, place);
      P[o].arm = HANG(o);
      P.neck = [6, 0, 0]; P.head = [-5, 0, -k * 10 * turn];
      return P;
    });
    P.cam = cam;
    return P;
  },
});

// =============================== series 1, day 3 (legs) ===============================
// hands resting on the hips, thumbs back
const HIP_HANDS = s => ({ palmAt: { bone: 'Pelvis', frame: 'Pelvis', off: [K[s] * 16.5, 8, 1] }, pole: { frame: 'Pelvis', v: [K[s] * 0.6, 0.1, -1] },
  hand: { dir: { frame: 'Pelvis', v: [0, -0.45, 1] }, palm: { frame: 'Pelvis', v: [-K[s], 0, 0] } } });

// Goblet squat: a dumbbell held upright against the chest, hands cupping the top end; squat until the thighs are
// level, hold 2 seconds, stand up.
def('goblet_squat', {
  dur: 6.5, cam: { target: [0, 92, 0], dir: [1, 0.2, 0.45], fit: [190, 205], fov: 30 },
  props(t, rig) {
    const a = rig.axes('Spine2'), c = rig.point({ bone: 'Spine2', frame: 'Spine2', off: [0, 8, 19.5] });
    return { mat: MAT, dumbbell: { at: c.toArray(), rot: [Math.atan2(a.u.z, a.u.y) / D, 0, 90] } };
  },
  pose(t, rig) {
    const d = curve([[0, 0], [0.05, 0], [0.38, 1], [0.7, 1], [0.95, 0], [1, 0]], t);
    const o = { z: -22, tilt: 27, flex: 3, arms: 1 };
    // depth: hip joints level with the knees
    const y = measure(this, 'y', rig, null, r => solve(38, 62, yy => { r.apply(resolve(squat(1, { ...o, y: yy }), r)); return r.pos('L_Thigh').y - r.pos('L_Calf').y; }));
    const P = squat(d, { ...o, y });
    for (const s of S) {
      const k = K[s];
      P[s].arm = { palmAt: { bone: 'Spine2', frame: 'Spine2', off: [k * 4.2, 14.4, 19.5] }, pole: [k * 0.3, -1, -0.1],
        hand: { dir: { frame: 'Spine2', v: [-k * 0.45, 0.05, 1] }, palm: { frame: 'Spine2', v: [0, 1, 0] } } };
      P[s].fingers = 0.45; P[s].thumb = 0.35;
      P[s].clav = [2, 5];
    }
    P.neck = [lerp(6, -8, d), 0, 0]; P.head = [lerp(-5, -8, d), 0, 0];
    return P;
  },
});

// Split squat holding a chair: feet a long step apart, back heel up; lower the back knee to just above the floor and
// stand back up, the trunk tall. The right hand rests on the chair back.
const SPLIT = { front: 30, back: -54 };          // balls of the feet (z)
function splitStance(d, o = {}) {
  const fz = o.front ?? SPLIT.front, bz = o.back ?? SPLIT.back;
  const P = stand({ hip: lerp(o.top ?? 83, o.bottom ?? 50, d), hipZ: lerp(o.zTop ?? -12, o.zBottom ?? -15, d), x: 0, tilt: (o.lean ?? 4) * d, flex: -2 });
  P.L.leg = { ball: [12, 0, fz], foot: { out: 4, pitch: 0 }, pole: [0.08, 0, 1] };
  P.R.leg = { ball: [-12, 0, bz], foot: { out: 3, pitch: lerp(-48, -62, d) }, pole: [-0.05, -0.2, 1] };
  P.neck = [6, 0, 0]; P.head = [-5, 0, 0];
  return P;
}
const SPLIT_CAM = { target: [-14, 88, -8], dir: [1, 0.2, 0.62], fit: [215, 205], fov: 30 };
def('split_squat_assisted', {
  dur: 5, cam: SPLIT_CAM, props: { mat: MAT, chair: { at: [-74, 0, -12], yaw: -90 } },
  pose(t, rig) {
    const d = curve([[0, 0], [0.06, 0], [0.45, 1], [0.55, 1], [0.94, 0], [1, 0]], t);
    // the lowest hip height that keeps the back knee 4 cm off the floor
    const bottom = measure(this, 'bottom', rig, null, r => solve(40, 70, y => { r.apply(resolve(splitStance(1, { bottom: y }), r)); return r.lowest(/^R_Calf$/, 1) - 4; }));
    const P = splitStance(d, { bottom });
    P.R.arm = { palmAt: [-55.5, 87.6, -12], pole: [-0.4, 0.25, -1], hand: { dir: [-0.3, 0, 1], palm: [0, -1, 0] } };
    P.R.fingers = 0.35; P.R.thumb = 0.3;
    P.L.arm = HIP_HANDS('L'); P.L.fingers = 0.1;
    return P;
  },
});

// Reverse lunge: step one foot back, lower the back knee to just above the floor with the trunk tall, push through
// the front foot to stand; other leg. Hands on the hips.
def('reverse_lunge', {
  dur: 8, cam: { target: [0, 92, -18], dir: [1, 0.18, 0.32], fit: [225, 215], fov: 30 }, props: { mat: MAT },
  pose(t) {
    return sides(t, (s, o, u) => {
      const k = K[s];
      const back = smooth(0.04, 0.22, u) * (1 - smooth(0.74, 0.94, u));
      const lift = Math.sin(PI * clamp01((u - 0.04) / 0.18)) * (u < 0.22 ? 1 : 0) + Math.sin(PI * clamp01((u - 0.74) / 0.2)) * (u > 0.74 ? 1 : 0);
      const down = smooth(0.18, 0.42, u) * (1 - smooth(0.56, 0.8, u));
      const P = stand({ hip: lerp(88.6, 51, down), hipZ: lerp(-0.5, -33, down) - 6 * back * (1 - down), x: K[o] * 2 * back, tilt: 3 * down, flex: -2 });
      P[s].leg = { ball: [k * 13, 4 * lift, lerp(12, -72, back)], foot: { out: 4, pitch: lerp(0, -54, smooth(0.0, 0.6, back)) }, pole: [k * 0.05, -0.15, 1] };
      P[o].leg.pole = [K[o] * 0.1, 0, 1];
      for (const x of S) { P[x].arm = HIP_HANDS(x); P[x].fingers = 0.1; }
      return P;
    });
  },
});

// Bulgarian split squat: the top of the back foot on the chair seat; sink straight down until the front thigh is
// level, stand back up.
const BSS = { chair: -84, ankleZ: 30 };
function bulgarian(d, o) {
  const P = stand({ hip: lerp(o.top, o.bottom, d), hipZ: o.hipZ, tilt: lerp(3, 14, d), flex: lerp(-2, 2, d) });
  P.L.leg = { ball: [12, 0, BSS.ankleZ + 13.4], foot: { out: 4, pitch: 0 }, pole: [0.08, 0, 1] };
  P.R.leg = { ik: [-11, SEAT + 6.2, BSS.chair + 20 - 1], fixed: true, pole: [-0.08, -1, 0.25], foot: { pitch: -162, out: 0 }, toesFlat: false };
  P.neck = [lerp(6, -2, d), 0, 0]; P.head = [-5, 0, 0];
  for (const x of S) { P[x].arm = HIP_HANDS(x); P[x].fingers = 0.1; }
  return P;
}
def('bulgarian_split_squat', {
  dur: 5, cam: { target: [0, 84, -18], dir: [1, 0.18, 0.22], fit: [235, 200], fov: 30 },
  props: { mat: { at: [0, 0, -6] }, chair: { at: [0, 0, BSS.chair], yaw: 0 } },
  pose(t, rig) {
    const d = curve([[0, 0], [0.06, 0], [0.45, 1], [0.55, 1], [0.94, 0], [1, 0]], t);
    const m = measure(this, 'hips', rig, null, r => {
      // front shin leaning a little forward at the bottom; thigh level there; front knee almost straight at the top
      const knee = [12, 10.2 + 39.6 * cos(12 * D), BSS.ankleZ + 39.6 * sin(12 * D)];
      const hipZ = knee[2] - 39.9;
      const top = 10.2 + Math.sqrt(Math.pow(79.5 * cos(4 * D), 2) - Math.pow(BSS.ankleZ - hipZ, 2));
      return { hipZ, bottom: knee[1], top };
    });
    return bulgarian(d, m);
  },
});

// ----- on the back: bridges and hamstrings
// The planted leg's thigh angle from the pelvis (deg), measured, for a free leg kept in line with it.
function thighAngle(r, s) {
  const a = r.axes('Pelvis'), d = r.pos(s + '_Calf').sub(r.pos(s + '_Thigh')).normalize();
  return Math.atan2(d.dot(a.f), -d.dot(a.u)) / D;
}
// Single-leg glute bridge: left foot planted, right leg straight in line with the left thigh; lift the hips level
// (no tilting or turning), hold, lower.
def('single_leg_glute_bridge', {
  dur: 5, cam: { target: [0, 32, 6], dir: [1, 0.3, 0.22], fit: [205, 120], fov: 30 }, props: { mat: MAT },
  pose(t, rig) {
    const u = curve([[0, 0], [0.1, 0], [0.42, 1], [0.6, 1], [0.94, 0], [1, 0]], t);
    const LIFT = 25;
    const at = v => { const P = supine({ lift: LIFT * v, feetZ: 48 }); P.L.leg.ball = [9, 0, 48]; return P; };
    const a0 = measure(this, 'a0', rig, at(0), r => thighAngle(r, 'L'));
    const a1 = measure(this, 'a1', rig, at(1), r => thighAngle(r, 'L'));
    const P = at(u);
    P.R.leg = { elev: lerp(a0, a1, u), plane: 0, rot: 2, knee: 2, ankle: -6 };
    return P;
  },
});

// Hip thrust: shoulder blades on the edge of the chair seat (chair against the wall), feet flat, a dumbbell on the
// hips; drive the hips up until the trunk is level with the knees, chin a little tucked; lower.
const HT = { edge: -52 };
function thrustBody(alpha) {
  const a = alpha * D, d = 10.3;
  const F = [0, cos(a), sin(a)];
  const P = {
    pelvis: { at: [0, 40, 0], up: [0, sin(a), -cos(a)], front: F }, spine: [0, 0, 0], neck: [16, 0, 0], head: [6, 0, 0],
    pin: { joint: 'Spine2', at: [0, SEAT + 0.3 + d * F[1], HT.edge + d * F[2]] },
  };
  for (const s of S) {
    const k = K[s];
    P[s] = {
      leg: { ball: [k * 14, 0, 42], foot: { pitch: 0, out: 7 }, pole: [k * 0.25, 1, 0.35] },
      arm: { palmAt: { bone: 'Pelvis', frame: 'Pelvis', off: [k * 11.6, -5, 20] }, pole: [k, -0.2, 0.1],
        hand: { dir: { frame: 'Pelvis', v: [0, -0.35, 1] }, palm: { frame: 'Pelvis', v: [-k, 0, 0] } } },
      fingers: 0.55, thumb: 0.4, clav: [4, 2],
    };
  }
  return P;
}
def('hip_thrust', {
  dur: 4.5, cam: { target: [0, 42, -10], dir: [1, 0.26, 0.3], fit: [205, 125], fov: 30 },
  props(t, rig) {
    const c = rig.point({ bone: 'Pelvis', frame: 'Pelvis', off: [0, -5, 20] });
    return { mat: { at: [0, 0, 20] }, chair: { at: [0, 0, HT.edge - 20], yaw: 0 }, wall: { at: [0, 0, HT.edge - 42], yaw: 0 }, dumbbell: { at: c.toArray() } };
  },
  pose(t, rig) {
    const u = curve([[0, 0], [0.08, 0], [0.42, 1], [0.58, 1], [0.94, 0], [1, 0]], t);
    // bottom: the seat of the shorts 15 cm off the floor
    const low = measure(this, 'low', rig, null, r => solve(20, 75, al => { r.apply(resolve(thrustBody(al), r)); return 15 - buttocks(r).y; }));
    return thrustBody(lerp(low, 0, u));
  },
});

// heel on the floor at h = [x, z] with the foot pitched up by p degrees: where the ball of the foot is
const heelBall = (x, z, p) => [x, -0.8 * cos(p * D) + 18.5 * sin(p * D), z + 0.8 * sin(p * D) + 18.5 * cos(p * D)];

// Hamstring walkout: from the top of a glute bridge, walk the heels out a little at a time until the legs are almost
// straight, keeping the hips up; walk back in.
def('hamstring_walkout', {
  dur: 12, cam: { target: [0, 30, 12], dir: [1, 0.3, 0.2], fit: [225, 115], fov: 30 }, props: { mat: { at: [0, 0, 10] } },
  pose(t) {
    const up = smooth(0.0, 0.07, t) * (1 - smooth(0.9, 0.98, t));
    const STEP = 0.055, n = {}, lift = {};
    for (const s of S) {
      const first = s === 'L' ? 0 : 1;
      let v = 0, l = 0;
      for (let i = 0; i < 3; i++) {
        const a = 0.09 + (2 * i + first) * STEP, b = 0.52 + (2 * i + first) * STEP;
        v += smooth(a, a + STEP * 0.9, t) - smooth(b, b + STEP * 0.9, t);
        l += Math.sin(PI * clamp01((t - a) / (STEP * 0.9))) + Math.sin(PI * clamp01((t - b) / (STEP * 0.9)));
      }
      n[s] = v; lift[s] = l;
    }
    const ext = (n.L + n.R) / 6;
    const P = supine({ lift: up * lerp(26, 13, ext), feetZ: 50 });
    for (const s of S) {
      const k = K[s], p = 9 * n[s];
      const ball = heelBall(k * 12, 31.5 + 12.5 * n[s], p);
      ball[1] += 3 * lift[s];
      P[s].leg = { ball, foot: { pitch: p, out: 4 }, pole: [k * 0.15, 1, 0.3] };
    }
    return P;
  },
});

// Sliding leg curl: on the back with the heels on towels on a smooth floor; lift the hips, pull both heels in towards
// the seat, then slide them out slowly.
function slidePads(P, heels) { P.pads = heels.map(([x, z]) => [x, 0, z]); return P; }
def('sliding_leg_curl', {
  dur: 6, cam: { target: [0, 28, 14], dir: [1, 0.32, 0.2], fit: [225, 112], fov: 30 },
  props: (t, rig, pose) => ({ mat: { at: [0, 0, 10] }, pads: pose && pose.pads }),
  pose(t) {
    const up = smooth(0.02, 0.12, t) * (1 - smooth(0.88, 0.98, t));
    const c = curve([[0, 0], [0.14, 0], [0.36, 1], [0.44, 1], [0.84, 0], [1, 0]], t);
    const P = supine({ lift: up * lerp(13, 26, c), feetZ: 50 });
    const hz = lerp(72, 33, c), p = lerp(30, 8, c);
    for (const s of S) { const k = K[s]; P[s].leg = { ball: heelBall(k * 11, hz, p), foot: { pitch: p, out: 4 }, pole: [k * 0.15, 1, 0.3] }; }
    return slidePads(P, S.map(s => [K[s] * 11.5, hz + 2]));
  },
});
// Single-leg sliding curl, slow lowering: heels in with both legs, lift the right foot, slide the left heel out over
// 4 seconds; put the right foot down and slide it out too.
def('sl_sliding_curl_ecc', {
  dur: 11, cam: { target: [0, 32, 14], dir: [1, 0.32, 0.2], fit: [225, 120], fov: 30 },
  props: (t, rig, pose) => ({ mat: { at: [0, 0, 10] }, pads: pose && pose.pads }),
  pose(t) {
    const up = smooth(0.02, 0.08, t) * (1 - smooth(0.7, 0.78, t));
    const curl = smooth(0.08, 0.2, t);                                   // both heels in
    const lift = smooth(0.22, 0.3, t) * (1 - smooth(0.74, 0.8, t));      // right foot up
    const outL = smooth(0.32, 0.7, t), outR = smooth(0.82, 0.96, t);     // slow slide out, then the other heel
    const cl = curl * (1 - outL), cr = curl * (1 - outR);
    const P = supine({ lift: up * lerp(13, 25, cl), feetZ: 50 });
    const heel = { L: lerp(72, 33, cl), R: lerp(72, 33, cr) }, pitch = { L: lerp(30, 8, cl), R: lerp(30, 8, cr) };
    for (const s of S) {
      const k = K[s];
      P[s].leg = { ball: heelBall(k * 11, heel[s], pitch[s]), foot: { pitch: pitch[s], out: 4 }, pole: [k * 0.15, 1, 0.3] };
    }
    // right foot up: thigh pointing at the ceiling, shin level
    const air = { ik: { bone: 'R_Thigh', at: [-1, 37, 39] }, pole: [-0.05, 1, -0.6] };
    P.R.leg = { ...P.R.leg, to: air, w: lift, foot: { pitch: lerp(pitch.R, 70, lift), out: 4 } };
    return slidePads(P, [[11.5, heel.L + 2], [-11.5, heel.R + 2 + 0 * lift]]);
  },
});

// ----- calf raises, hands resting on the wall in front at shoulder height
// rise: heel angle in degrees (+ heels up, - heels down below a step); o.y: the ball of the foot on a step that high,
// o.z: balls of the feet (z); o.one: standing on the left foot only, right foot hooked up behind
function calfRaise(rig, rise, o = {}) {
  const yb = o.y || 0, z = o.z ?? 12, x = o.one ? 9 : 0;
  const foot = { out: 6, pitch: -rise };
  const lift = rig.ankleFor('L', [0, 0, 0], foot).y - rig.ankleFor('L', [0, 0, 0], { out: 6, pitch: 0 }).y;
  const P = stand({ hip: 88.6 + yb + lift, hipZ: z - 12.5, x, flex: -2 });
  for (const s of S) {
    const k = K[s];
    P[s].leg = { ball: [o.one ? 11 : k * 14, yb, z], foot, pole: [k * 0.1, 0, 1] };
    if (rise < 0) { P[s].leg.toeDir = [k * 0.1, 0, 1]; P[s].leg.toeUp = [0, 1, 0]; P[s].leg.toesFlat = false; }
    P[s].arm = { palmAt: [k * 21 + x * 0.5, o.handY ?? 136 + yb, o.wall - 1.2], pole: [k * 0.6, -1, -0.3], hand: { dir: [k * 0.1, 1, 0], palm: [0, 0, 1] } };
    P[s].fingers = 0.05;
  }
  if (o.one) P.R.leg = { elev: -4, plane: 4, rot: 2, knee: 82, ankle: -18 };
  P.neck = [6, 0, 0]; P.head = [-5, 0, 0];
  return P;
}
const calfCurve = t => curve([[0, 0], [0.06, 0], [0.28, 1], [0.48, 1], [0.94, 0], [1, 0]], t);
const CALF_CAM = { target: [0, 92, 12], dir: [0.85, 0.2, -0.62], fit: [175, 218], fov: 30 };
// Calf raise: up onto the balls of the feet as high as possible, hold a second, lower slowly.
def('calf_raise', {
  dur: 4.5, cam: CALF_CAM, props: { mat: MAT, wall: { at: [0, 0, 46], yaw: 180 } },
  pose(t, rig) { return calfRaise(rig, 44 * calfCurve(t), { wall: 46 }); },
});
// Deficit calf raise: the balls of the feet on the edge of a step, heels lower than the step, then up as high as
// possible and hold 2 seconds.
def('deficit_calf_raise', {
  dur: 6, cam: { ...CALF_CAM, target: [0, 100, 14], fit: [180, 228] }, props: { mat: { at: [0, 0, -30] }, step: { at: [0, 0, 26] }, wall: { at: [0, 0, 42], yaw: 180 } },
  pose(t, rig) {
    const v = curve([[0, 0], [0.06, 0], [0.24, -1], [0.34, -1], [0.5, 1], [0.76, 1], [0.94, 0], [1, 0]], t);
    return calfRaise(rig, v < 0 ? 20 * v : 44 * v, { y: 18, z: 13, wall: 42 });
  },
});
// Single-leg calf raise: on the left foot, right foot hooked up behind, fingers on the wall; up high, lower slowly.
def('single_leg_calf_raise', {
  dur: 4.5, cam: { ...CALF_CAM, target: [4, 92, 12] }, props: { mat: MAT, wall: { at: [0, 0, 46], yaw: 180 } },
  pose(t, rig) { return calfRaise(rig, 42 * calfCurve(t), { wall: 46, one: true }); },
});

// ----- on hands and knees
// Quadruped leg extension: back flat, slide one leg back and lift it straight to hip height, hold 5 seconds; other leg.
def('quadruped_leg_ext', {
  dur: 16, cam: { target: [0, 52, -14], dir: [1, 0.35, 0.35], fit: [235, 140], fov: 30 }, props: { mat: MAT },
  pose(t, rig) {
    return sides(t, (s, o, u) => {
      const k = K[s];
      const w = smooth(0.04, 0.16, u) * (1 - smooth(0.82, 0.94, u));
      const P = quadruped(rig, { shiftX: -k * 2.5 * w });
      P.spine = [P.spine[0] - 1.2 * w * breath(u, 3), 0, 0];
      const L = P[s].leg;
      const reach = { ik: [k * 10, 49, -26 - 77], pole: [0, -1, 0], foot: { pitch: -90, out: 0 }, toesFlat: false, toeDir: [0, -1, -0.1], toeUp: [0, 0, 1] };
      P[s].leg = { ...L, ...mixLeg(L, reach, w) };
      return P;
    });
  },
});
// Bird dog, elbow to knee: from the bird dog, draw the reaching elbow and the opposite knee together under the belly,
// back rounding a little, then reach long again; twice, then the other side.
def('bird_dog_elbow_knee', {
  dur: 16, cam: { target: [0, 52, -6], dir: [1, 0.3, 0.42], fit: [235, 140], fov: 30 }, props: { mat: MAT },
  pose(t, rig) {
    return sides(t, (s, o, u) => {
      const k = K[s], ko = K[o];
      const w = smooth(0.02, 0.12, u) * (1 - smooth(0.86, 0.96, u));                 // out of the box position
      const c = pulse(0.2, 0.32, 0.36, 0.48, u) + pulse(0.54, 0.66, 0.7, 0.82, u);   // elbow and knee together
      const shiftX = k * 2.5 * w;
      const P = quadruped(rig, { shiftX, curl: 0.45 * c });
      // arm: long reach forward <-> elbow under the chest, fist forward (targets measured from the shoulder)
      const reach = { dir: [k * 0.06, 0.06, 1], elbow: 2, pole: [k * 0.3, -0.3, -1], hand: { dir: [k * 0.06, 0.06, 1], palm: [-k, -0.1, 0] } };
      const tuck = { ik: { bone: s + '_UpperArm', at: [k * 1.9, -21.9, 10.7] }, pole: [-k * 0.65, -0.36, -0.63], hand: { dir: [k * 0.07, -0.1, 1], palm: [-k, 0, 0] } };
      P[s].arm = { ...P[s].arm, to: { ...reach, to: tuck, w: c }, w };
      P[s].fingers = 0.12 + 0.6 * c; P[s].thumb = 0.1 + 0.4 * c;
      P[s].clav = [0, 4 - 6 * w + 6 * c];
      // leg: long reach back <-> knee drawn in under the belly to meet the elbow, heel towards the seat
      const L = P[o].leg, hipX = shiftX + ko * 8.8;
      const back = { ik: [ko * 10, 49, -26 - 77], pole: [0, -1, 0], foot: { pitch: -90, out: 0 }, toesFlat: false, toeDir: [0, -1, -0.1], toeUp: [0, 0, 1] };
      const tuckL = { ik: [hipX - ko * 12.9, 20.7, -25.5], pole: [-ko * 0.17, 0.1, 1], foot: { pitch: -125, out: 0 }, toesFlat: false, toeDir: [0, -0.5, -1], toeUp: [0, 1, -0.5] };
      P[o].leg = { ...L, ...mixLeg(L, mixLeg(back, tuckL, c), w) };
      return P;
    });
  },
});

// ----- stretches after the leg day
// knee down with the shin flat behind it (instep on the floor), knee joint at height 7.2 above (x, z)
const KNEEL = (s, kz) => ({ ik: [K[s] * 10.5, 7.5, kz - 39.3], pole: [0, -1, 0.15], foot: { pitch: -150, out: 0 }, toesFlat: false, toeDir: [0, -0.2, -1], toeUp: [0, -1, 0] });
// Half-kneeling hip flexor stretch: from tall kneeling step one foot forward; squeeze the back glute, tuck the pelvis
// a little and move the hips forward; hold; step back to kneeling; other side.
const HK_Z = -16;
def('hip_flexor_stretch', {
  dur: 20, cam: { target: [0, 68, 10], dir: [-1, 0.2, 0.3], fit: [205, 165], fov: 30 }, props: { mat: MAT },
  pose(t, rig) {
    const cam = swingCam(t, this.cam, mirrorCam(this.cam));
    const P = sides(t, (s, o, u) => {
      const k = K[s];
      const step = smooth(0.04, 0.18, u) * (1 - smooth(0.88, 0.98, u));
      const w = smooth(0.22, 0.36, u) * (1 - smooth(0.78, 0.88, u));
      const f = 14 * w * (0.9 + 0.1 * breath(u, 2)), th = Math.asin(f / 39.9);
      const hip = [0, 7.2 + 39.9 * cos(th), HK_Z + f];
      const P = stand({ hip: hip[1], hipZ: hip[2], tilt: -9 * w, flex: 7 * w });
      P.neck = [4, 0, 0]; P.head = [-4, 0, 0];
      P[o].leg = KNEEL(o, HK_Z);
      const ball = [k * 12, 0, HK_Z + 52], plant = { ik: rig.ankleFor(s, ball, { out: 4, pitch: 0 }).toArray(), pole: [k * 0.1, 0, 1], foot: { pitch: 0, out: 4 } };
      const L = mixLeg(KNEEL(s, HK_Z), plant, step);
      L.ik[1] += 20 * Math.sin(PI * step);
      P[s].leg = L;
      for (const x of S) { P[x].arm = HIP_HANDS(x); P[x].fingers = 0.1; }
      return P;
    });
    P.cam = cam;
    return P;
  },
});

// Side-lying quad stretch: lying on the left side, head on the left arm; the right hand takes the right ankle and draws
// the heel to the seat, the hip a little back, trunk straight.
def('quad_stretch', {
  dur: 10, cam: { target: [4, 26, 4], dir: [1, 0.55, 0.12], fit: [210, 125], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const g = smooth(0.04, 0.2, t) * (1 - smooth(0.86, 0.98, t));
    const p = smooth(0.18, 0.32, t) * (1 - smooth(0.78, 0.88, t)) * (0.85 + 0.15 * breath(t, 2));
    const P = {
      pelvis: { at: [0, 18, 0], up: [0, 0.02, -1], front: [1, 0, 0] },
      spine: [2, 0, 0], neck: [4, -10, 0], head: [0, -8, 0],
      ground: { bones: /^(Pelvis|Spine|Spine1|Spine2|L_Thigh|L_Clavicle|L_UpperArm)$/, step: 2 },
    };
    P.L = { leg: { elev: 14, plane: 0, rot: 3, knee: 28, ankle: -16 }, arm: { elev: 172, plane: 24, rot: 30, elbow: 70, pron: 20 }, fingers: 0.35, thumb: 0.3 };
    P.R = { leg: { elev: lerp(10, -10, p), plane: -3, rot: 4, knee: lerp(24, 138, g), ankle: lerp(-16, -40, g) }, fingers: lerp(0.3, 0.75, g), thumb: lerp(0.2, 0.6, g) };
    const rest = { dir: [0.12, -0.12, 1], elbow: 8, pole: [-0.2, 1, -0.5], hand: { dir: [0.12, -0.12, 1], palm: [0, -1, 0] } };
    const hold = { gripAt: { bone: 'R_Foot', frame: 'R_Calf', off: [0, 3, 3] }, pole: [-0.2, 1, -0.4], hand: { dir: { frame: 'R_Calf', v: [-1, 0, 0.3] }, palm: { frame: 'R_Calf', v: [0, 0, -1] } } };
    P.R.arm = { ...rest, to: hold, w: g };
    return P;
  },
});

// Lying hamstring stretch with a towel: towel round the sole of one foot, other leg long on the floor; draw the knee
// in, straighten the leg up towards the ceiling, ease it closer with the towel; lower; other leg.
def('hamstring_stretch', {
  dur: 18, cam: { target: [0, 40, 4], dir: [1, 0.3, 0.1], fit: [215, 145], fov: 30 },
  props(t, rig, pose) {
    const tw = pose && pose.towel; if (!tw) return { mat: MAT };
    const a = rig.gripPoint('L'), b = rig.gripPoint('R'), F = rig.axes(tw.s + '_Foot');
    const sole = (side, along) => rig.point({ bone: tw.s + '_Foot', frame: tw.s + '_Foot', off: [side, -5.5, along] });
    const mid = a.clone().lerp(b, 0.5);
    const loop = [sole(5.5, 9), sole(0, 9.5), sole(-5.5, 9)];
    const flat = [a.clone().lerp(b, 0.25), mid, a.clone().lerp(b, 0.75)];
    const pts = [a, ...loop.map((p, i) => flat[i].clone().lerp(p, tw.loop)), b].map(p => p.toArray());
    return { mat: MAT, towel: { pts, ref: F.u.toArray() } };
  },
  pose(t) {
    const cam = swingCam(t, this.cam, mirrorCam(this.cam));
    let side = 'L', loop = 0;
    const P = sides(t, (s, o, u) => {
      const k = K[s];
      const bend = smooth(0.04, 0.18, u) * (1 - smooth(0.9, 0.99, u));
      const up = smooth(0.2, 0.38, u) * (1 - smooth(0.8, 0.92, u));
      const pull = up * (0.75 + 0.25 * breath(u, 2));
      side = s; loop = smooth(0.08, 0.2, u) * (1 - smooth(0.9, 0.99, u));
      const P = supine({ feetZ: 50 });
      P[o].leg = { elev: 0, plane: 2, rot: 4, knee: 3, ankle: -14 };
      const flat = { elev: 0, knee: 3, ankle: -14 }, tuck = { elev: 92, knee: 100, ankle: 0 }, high = { elev: 66 + 10 * pull, knee: 4, ankle: 8 };
      const A = up > 0 ? tuck : flat, B = up > 0 ? high : tuck, w = up > 0 ? up : bend;
      P[s].leg = { elev: lerp(A.elev, B.elev, w), plane: 2, rot: 4, knee: lerp(A.knee, B.knee, w), ankle: lerp(A.ankle, B.ankle, w) };
      for (const x of S) {
        const kx = K[x];
        P[x].arm = { gripAt: [kx * 7, lerp(20, 30, up), lerp(-14, -18, up)], pole: [kx, -0.6, 0.2], hand: { dir: [-kx * 0.3, 0.5, 1], palm: [-kx, 0, 0] } };
        P[x].fingers = 0.75; P[x].thumb = 0.5;
      }
      P.neck = [4, 0, 0];
      return P;
    });
    P.towel = { s: side, loop };
    P.cam = cam;
    return P;
  },
});

// Figure-4 stretch: on the back, knees bent; rest one ankle across the other knee, then lift that foot and hug the
// thigh towards the chest; hold; release; other side.
def('figure4_stretch', {
  dur: 18, cam: { target: [0, 30, 6], dir: [0.55, 0.65, 1], fit: [175, 140], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const cam = swingCam(t, this.cam, mirrorCam(this.cam));
    const P = sides(t, (s, o, u) => {
      const k = K[s], ko = K[o];
      const cross = smooth(0.04, 0.18, u) * (1 - smooth(0.88, 0.98, u));
      const lift = smooth(0.22, 0.36, u) * (1 - smooth(0.76, 0.88, u));
      const hug = lift * (0.85 + 0.15 * breath(u, 2));
      const P = supine({ feetZ: 46 });
      // supporting leg off the floor: thigh drawn towards the chest, knee bent
      const air = { ik: { bone: o + '_Thigh', at: [ko * 1, lerp(40, 44, hug), lerp(30, 20, hug)] }, pole: [ko * 0.05, 1, -0.55] };
      P[o].leg = { ...P[o].leg, to: air, w: lift, foot: { pitch: 55 * lift, out: 4 } };
      // the other ankle across the supporting thigh just above the knee, knee turned out
      const rest = { ik: { bone: o + '_Calf', frame: o + '_Thigh', off: [ko * 2, -9, 10.5] }, pole: [k, 0.35, 0.1] };
      P[s].leg = { ...P[s].leg, to: rest, w: cross, foot: { pitch: lerp(0, 30, cross), out: lerp(4, -55, cross) } };
      for (const x of S) {
        const kx = K[x];
        const hold = { gripAt: { bone: o + '_Thigh', frame: o + '_Thigh', off: [ko * kx * 4.5, 30, -8] }, pole: [kx, 0.2, 0.2], hand: { dir: { frame: o + '_Thigh', v: [-kx * ko, 0, 0.4] }, palm: { frame: o + '_Thigh', v: [0, 0, 1] } } };
        P[x].arm = { ...P[x].arm, to: hold, w: lift };
        P[x].fingers = lerp(-0.05, 0.6, lift);
      }
      P.neck = [3 * lift, 0, 0];
      return P;
    });
    P.cam = cam;
    return P;
  },
});

// Calf stretch at the wall: hands on the wall, step one foot back with the leg straight and the heel down, move the
// hips towards the wall; then bend the back knee with the heel still down; other side.
const CS_WALL = 52;
def('calf_stretch', {
  dur: 18, cam: { target: [0, 86, 10], dir: [1, 0.18, -0.2], fit: [210, 205], fov: 30 },
  props: { mat: MAT, wall: { at: [0, 0, CS_WALL], yaw: 180 } },
  pose(t) {
    const cam = swingCam(t, this.cam, mirrorCam(this.cam));
    const P = sides(t, (s, o, u) => {
      const k = K[s];
      const hands = smooth(0.02, 0.12, u) * (1 - smooth(0.88, 0.98, u));
      const step = smooth(0.1, 0.22, u) * (1 - smooth(0.82, 0.92, u));
      const lift = Math.sin(PI * clamp01((u - 0.1) / 0.12)) * (u < 0.22 ? 1 : 0) + Math.sin(PI * clamp01((u - 0.82) / 0.1)) * (u > 0.82 ? 1 : 0);
      const lean = smooth(0.22, 0.32, u) * (1 - smooth(0.74, 0.84, u));
      const bend = smooth(0.52, 0.6, u) * (1 - smooth(0.7, 0.76, u));
      const P = stand({ hip: 88.6 - 8.6 * lean - 5 * bend, hipZ: lerp(-0.5, 4, lean), tilt: 12 * lean, flex: -2 });
      P[s].leg = { ball: [k * 12, 3 * lift, lerp(12, -22, step)], foot: { out: 4, pitch: 0 }, pole: [k * 0.08, 0, 1] };
      P[o].leg.pole = [K[o] * 0.12, 0, 1];
      for (const x of S) {
        const kx = K[x];
        P[x].arm = { palmAt: [kx * 24, 134, CS_WALL - 1.2], pole: [kx * 0.6, -1, -0.3], hand: { dir: [kx * 0.1, 1, 0], palm: [0, 0, 1] }, to: HANG(x), w: 1 - hands };
        P[x].fingers = lerp(0.3, 0.05, hands);
      }
      return P;
    });
    P.cam = cam;
    return P;
  },
});

// =============================== series 1, day 1 (push) and day 5 (upper body) ===============================

// ----- push-up variants: the body straight from head to heels with the toes pinned at o.toe = [height, z]; the hands
// placed by o.arm(k, sh, u) from where the shoulder (sh, [x, y, z]) is at the body angle o.ref; the arms just straight
// at the top, the chest o.chest cm above the floor at the bottom. u: 0 top, 1 bottom.
const PUSH_CAM = { target: [0, 32, 20], dir: [-1, 0.34, 0.5], fit: [245, 130], fov: 30 };
const pushCurve = t => curve([[0, 0], [0.46, 1], [0.55, 1], [0.92, 0], [1, 0]], t);
function pushVariant(move, rig, u, o) {
  const toe = o.toe || [2.4, -62], ref = o.ref ?? 21.5;
  const body = (th, v, sh) => {
    const P = plankLine(rig, th, { zToes: toe[1], neck: lerp(-8, o.neck ?? -12, v), head: -5, clav: [0, lerp(6, -4, v)] });
    P.pin.at[1] = toe[0];
    for (const s of S) {
      const k = K[s];
      if (sh) P[s].arm = o.arm(k, sh, v);
      if (o.grip) { P[s].fingers = 0.8; P[s].thumb = 0.7; }
      if (o.legs) Object.assign(P[s].leg, o.legs(k));
    }
    return P;
  };
  const m = measure(move, 'push', rig, null, r => {
    r.apply(resolve(body(ref, 0, null), r));
    const sh = r.pos('L_UpperArm').toArray(), reach = r.lens.L_UpperArm + r.lens.L_Forearm;
    const thTop = solve(ref - 15, ref + 25, th => { r.apply(resolve(body(th, 0, sh), r)); return reach * 0.995 - r.pos('L_UpperArm').distanceTo(r.pos('L_Hand')); });
    const thLow = solve(ref - 45, thTop, th => { r.apply(resolve(body(th, 1, sh), r)); return r.lowest(/^(Spine1|Spine2)$/, 1) - o.chest; });
    return { sh, thTop, thLow };
  });
  return body(lerp(m.thTop, m.thLow, u), u, m.sh);
}
const flatHand = (k, x, z, dir, pole) => ({ palmAt: [k * x, 0, z], hand: { dir, palm: [0, -1, 0] }, pole });

// Close-grip push-up: hands under the shoulders, elbows brushing the ribs on the way down.
def('close_pushup', {
  dur: 3.4, cam: PUSH_CAM, props: { mat: { at: [0, 0, -8] } },
  pose(t, rig) {
    return pushVariant(this, rig, pushCurve(t), { chest: 4.5, arm: (k, sh) => flatHand(k, sh[0] - 4, sh[2] - 2, [0, 0, 1], [k * 0.28, 0.45, -1]) });
  },
});
// Diamond push-up: thumbs and index fingers touching under the middle of the chest; lower the chest to the hands.
def('diamond_pushup', {
  dur: 3.4, cam: { ...PUSH_CAM, dir: [-1, 0.42, 0.62] }, props: { mat: { at: [0, 0, -8] } },
  pose(t, rig) {
    return pushVariant(this, rig, pushCurve(t), { chest: 4.6, arm: (k, sh) => flatHand(k, 6.5, sh[2] - 9, norm([-k * 0.64, 0, 0.77]), [k * 0.85, 0.45, -0.55]) });
  },
});
// Wide push-up: hands one and a half shoulder widths apart, elbows about 60° out from the body.
def('wide_pushup', {
  dur: 3.4, cam: { target: [0, 34, 28], dir: [-0.62, 0.5, 1], fit: [205, 158], fov: 30 }, props: { mat: { at: [0, 0, -8] } },
  pose(t, rig) {
    return pushVariant(this, rig, pushCurve(t), { chest: 4.5, arm: (k, sh) => flatHand(k, sh[0] + 15, sh[2] - 3, norm([k * 0.35, 0, 1]), [k * 0.87, 0.4, -0.5]) });
  },
});
// Decline push-up: balls of the feet on the chair seat, hands on the floor, body straight; chest near the floor.
def('decline_pushup', {
  dur: 3.4, cam: { target: [0, 40, 6], dir: [-1, 0.3, 0.42], fit: [268, 140], fov: 30 },
  props: { mat: { at: [0, 0, 20] }, chair: { at: [0, 0, -79], yaw: 0 } },
  pose(t, rig) {
    return pushVariant(this, rig, pushCurve(t), { toe: [SEAT + 2.4, -62], ref: 3, chest: 5, neck: -14, arm: (k, sh) => flatHand(k, sh[0] + 6, sh[2] - 1, [k * 0.12, 0, 1], [k * 0.75, 0.45, -1]) });
  },
});
// Deficit push-up: hands on parallettes (or two stacks of books), so the chest sinks below the hands.
const PAR_H = 13;
def('deficit_pushup', {
  dur: 3.6, cam: { target: [0, 34, 20], dir: [-1, 0.3, 0.5], fit: [245, 132], fov: 30 },
  props(t, rig) { return { mat: { at: [0, 0, -8] }, parallettes: { at: [0, 0, (this._m && this._m.push && this._m.push.sh[2] - 1) || 76], w: 2 * ((this._m && this._m.push && this._m.push.sh[0] + 6) || 24) } }; },
  pose(t, rig) {
    return pushVariant(this, rig, pushCurve(t), { chest: 8, grip: true, arm: (k, sh) => ({ gripAt: [k * (sh[0] + 6), PAR_H, sh[2] - 1], hand: { dir: [0, -1, 0.04], palm: [-k, 0, 0] }, pole: [k * 0.6, 0.4, -1] }) });
  },
});

// Incline close-grip push-up: hands side by side on the front edge of the seat, elbows close to the ribs.
def('incline_close_pushup', {
  dur: 3.4, cam: { target: [0, 58, 0], dir: [-1, 0.26, 0.06], fit: [250, 165], fov: 30 }, props: chairProps,
  pose(t, rig) {
    const u = curve([[0, 0], [0.46, 1], [0.55, 1], [0.92, 0], [1, 0]], t);
    return inclinePush(this, rig, u, { hands: k => [k * 6.5, SEAT + 0.4, CHAIR_Z - 15], dir: k => [-k * 0.12, 0, 1], pole: k => [k * 0.3, 0.3, -1] });
  },
});

// ----- pike push-ups: hands on the floor, hips high, legs straight, toes pinned at o.toe = [height, z]. a: the trunk
// pointing down towards the hands, deg below the horizontal; beta: the legs, deg below the horizontal (hip to foot).
// At the top the arms are just straight; going down the whole body turns forward about the toes (the hip angle stays)
// until the top of the head nearly touches the floor in front of the hands.
function pikeBody(a, beta, o, zToes, arms) {
  const A = a * D, h = a + beta;
  const P = {
    pelvis: { at: [0, 80, 0], up: [0, -sin(A), cos(A)], front: [0, -cos(A), -sin(A)] },
    spine: [-3, 0, 0], neck: [o.neck ?? -6, 0, 0], head: [-4, 0, 0],
    pin: { joint: 'toes', at: [0, o.toe[0], zToes] },
  };
  const heel = o.heel ?? 28;
  for (const s of S) {
    const k = K[s];
    P[s] = { leg: { elev: h, plane: 3, rot: 2, knee: 3, ankle: 90 - beta - heel, toe: heel }, clav: [10, 2], fingers: -0.1, thumb: 0.15 };
    if (arms) P[s].arm = { palmAt: [k * (o.handX ?? 22), 0, 0], hand: { dir: [k * 0.12, 0, 1], palm: [0, -1, 0] }, pole: [k * 0.8, 0.8, -0.6] };
  }
  return P;
}
const CROWN = { bone: 'Head', frame: 'Head', off: [0, 21, 1.2] };     // top of the head
function pike(move, rig, u, o) {
  const m = measure(move, 'pike', rig, null, r => {
    const reach = r.lens.L_UpperArm + r.lens.L_Forearm;
    const at = (a, b, z) => { r.apply(resolve(pikeBody(a, b, o, z, true), r)); return r; };
    // toes where the shoulders are right above the hands, then back until the arms are just straight
    const zAbove = solve(-220, 40, z => at(o.a, o.beta, z).pos('L_UpperArm').z, 14);
    const zToes = solve(zAbove - 90, zAbove, z => { at(o.a, o.beta, z); return reach * 0.995 - r.pos('L_UpperArm').distanceTo(r.pos('L_Hand')); }, 14);
    // bottom: the trunk steeper by da and the legs flatter by db, so that the top of the head comes down to the floor
    // just in front of the hands (head and hands make a triangle), the elbows pointing back
    const down = db => solve(-40, 60, da => at(o.a + da, o.beta - db, zToes).point(CROWN).y - 2, 12);
    const db = solve(0, o.beta - 8, x => { const da = down(x); return o.crownZ - at(o.a + da, o.beta - x, zToes).point(CROWN).z; }, 12);
    return { zToes, da: down(db), db };
  });
  const P = pikeBody(o.a + m.da * u, o.beta - m.db * u, o, m.zToes, true);
  for (const s of S) P[s].clav = [lerp(10, 4, u), lerp(2, -2, u)];
  return P;
}
// Pike push-up: hands on the floor, hips pushed high into an upside-down V; lower the top of the head to the floor
// between and just in front of the hands, push back up.
def('pike_pushup', {
  dur: 3.6, cam: { target: [0, 52, -28], dir: [-1, 0.22, 0.3], fit: [215, 150], fov: 30 }, props: { mat: { at: [0, 0, -30] } },
  pose(t, rig) { return pike(this, rig, pushCurve(t), { toe: [2.4], a: 52, beta: 66, crownZ: 4 }); },
});
// Feet-elevated pike push-up: balls of the feet on the chair seat, hips bent to about a right angle, trunk steep;
// lower the top of the head to the floor, push back up to straight arms.
def('elevated_pike_pushup', {
  dur: 3.6, cam: { target: [0, 66, -30], dir: [-1, 0.2, 0.32], fit: [220, 175], fov: 30 },
  props(t, rig) { const z = (this._m && this._m.pike && this._m.pike.zToes) || -70; return { mat: { at: [0, 0, 10] }, chair: { at: [0, 0, z - 17], yaw: 0 } }; },
  pose(t, rig) { return pike(this, rig, pushCurve(t), { toe: [SEAT + 2.4], a: 62, beta: 34, heel: 18, crownZ: 4 }); },
});

// ----- band pulls to the face: the band anchored at face height in the hinge side of a door straight in front
const FACE_Z = 96;
function faceProps(rig, y) {
  return { mat: MAT, door: { at: [-40, 0, FACE_Z], yaw: 180, leaf: true, side: 30 },
    band: [rig.gripPoint('L').toArray(), [1.8, y, FACE_Z + 1.5], [0.4, y, FACE_Z + 3], [-1.8, y, FACE_Z + 1.5], rig.gripPoint('R').toArray()] };
}
// a: hands reaching to the anchor; b: in front of the face, elbows high and wide; c: the W (elbows down by the ribs,
// forearms turned back, hands level with the ears)
const FP = {
  a: k => ({ gripAt: [k * 11, 144, 50], pole: [k * 0.35, -1, -0.1], hand: { dir: [0, 0.04, 1], palm: [-k, -0.25, 0] } }),
  b: k => ({ gripAt: [k * 27, 162, -1], pole: [k * 0.75, 0.05, -0.65], hand: { dir: [0, 1, 0.08], palm: [-k * 0.25, 0, 1] } }),
  w0: k => ({ gripAt: [k * 21, 152, 18], pole: [k * 0.85, -0.55, -0.35], hand: { dir: [0, 0.6, 1], palm: [-k * 0.7, 0, 0.4] } }),
  w: k => ({ gripAt: [k * 46, 148, -12], pole: [k * 0.5, -1, -0.25], hand: { dir: [k * 0.25, 1, -0.15], palm: [-k * 0.2, 0, 1] } }),
};
function pullArms(P, specs, ws, clav) {
  for (const s of S) {
    const k = K[s];
    let A = specs[specs.length - 1](k);
    for (let i = specs.length - 2; i >= 0; i--) A = { ...specs[i](k), to: A, w: ws[i] };
    P[s].arm = A; P[s].clav = clav; P[s].fingers = 0.8; P[s].thumb = 0.6;
  }
  return P;
}
// Band face pull: pull both hands back beside the ears, elbows high and level with the shoulders, squeeze the shoulder
// blades; reach back out slowly.
def('band_face_pull', {
  dur: 4, cam: { target: [0, 112, 34], dir: [1, 0.22, 0.12], fit: [255, 225], fov: 30 },
  props(t, rig) { return faceProps(rig, 160); },
  pose(t) {
    const u = curve([[0, 0], [0.08, 0], [0.42, 1], [0.56, 1], [0.95, 0], [1, 0]], t);
    return pullArms(stand({ flex: -2 - 2 * u, z: 14 }), [FP.a, FP.b], [u], [lerp(2, 8, u), lerp(7, -14, u)]);
  },
});
// Band W pull: pull the band to the face, then turn the forearms back so the arms make a W, squeeze and hold 2 s.
def('band_w_pull', {
  dur: 6, cam: { target: [0, 114, 26], dir: [1, 0.26, 0.8], fit: [225, 225], fov: 30 },
  props(t, rig) { return faceProps(rig, 150); },
  pose(t) {
    const a = smooth(0.08, 0.3, t) * (1 - smooth(0.8, 0.96, t));         // pulled in to the face
    const b = smooth(0.29, 0.42, t) * (1 - smooth(0.72, 0.84, t));       // turned out into the W
    return pullArms(stand({ flex: -2 - 2 * b, z: 14 }), [FP.a, FP.w0, FP.w], [a, b], [lerp(2, 3, a) - 2 * b, lerp(7, -6, a) - 10 * b]);
  },
});

// ----- under the low bar
// Underhand row: knees bent, palms facing the head, elbows close to the ribs; pull the lower chest to the bar.
const UROW = {
  arm: (k, u) => ({ gripAt: [k * 20, LOW_H, 0], hand: { dir: [0, 1, -0.05], palm: [0, 0.05, -1] }, pole: [k * 0.22, -1, 0.35] }),
  clav: u => [0, lerp(6, -12, u)], touch: { bone: 'Spine2', frame: 'Spine2', off: [0, -9, 14] }, gap: 2.5, zRange: [0, 160], neck: 16, bent: true,
};
def('underhand_row', { dur: 4, cam: LOW_CAM, props: LOW_PROPS, pose(t, rig) { return underBar(this, rig, rowCurve(t), UROW); } });
// Wide-grip row: hands wide on the bar, elbows out level with the shoulders, the upper chest to the bar.
const WROW = {
  arm: (k, u) => ({ gripAt: [k * 41, LOW_H, 0], hand: { dir: [0, 1, 0.08], palm: [0, -0.08, 1] }, pole: [k, -0.3, 0.1] }),
  clav: u => [0, lerp(6, -12, u)], touch: { bone: 'Spine2', frame: 'Spine2', off: [0, 4, 13] }, gap: 2.5, zRange: [30, 200], neck: 18,
};
def('wide_row', { dur: 4, cam: { ...LOW_CAM, dir: [1, 0.45, 0.62] }, props: LOW_PROPS, pose(t, rig) { return underBar(this, rig, rowCurve(t), WROW); } });

// ----- chin-ups: palms facing the coach, hands shoulder-width apart, elbows in front of the body
const CHIN = { grip: 20, palm: [0, 0, -1], pole: k => [k * 0.3, -1, 0.6], drop: 4 };       // drop: the fist closes round the bar
// Band-assisted chin-up: the left knee in the band; chin over the bar, all the way down.
def('band_chinup', {
  dur: 4.4, cam: { target: [0, 150, -4], dir: [1, 0.14, -0.55], fit: [205, 262], fov: 30 },
  props(t, rig) { return barProps({ band: kneeBand(rig) }); },
  pose(t, rig) { return bandPull(this, rig, t, CHIN); },
});
// Negative chin-up: from the chair, jump to chin over the bar, lower for 5 seconds, step back onto the chair.
def('negative_chinup', {
  dur: 10, cam: { target: [0, 150, -16], dir: [1, 0.12, -0.42], fit: [230, 262], fov: 30 },
  props: barProps({ chair: { at: [0, 0, NEG_Z], yaw: 0 } }),
  pose(t, rig) { return negPull(this, rig, t, CHIN); },
});
// Band-assisted flexed-arm hang: standing on the chair with the left knee in the band, hands on the bar palms facing
// in; step up until the chin is over the bar and hold; step back down onto the chair.
def('band_chin_hold', {
  dur: 9, cam: { target: [0, 150, -14], dir: [1, 0.12, -0.42], fit: [230, 262], fov: 30 },
  props(t, rig) { return barProps({ chair: { at: [0, 0, NEG_Z], yaw: 0 }, band: kneeBand(rig) }); },
  pose(t, rig) {
    const legs = () => ({ elev: 26, plane: 2, rot: 4, knee: 96, ankle: -34 });
    const y0 = hangY(this, rig, { elev: 18, z: -6, leg: legs, ...CHIN }, 'y0');
    const P = pullAt(1, y0, legs, CHIN);
    P.chest = [P.chest[0] - 1.2 * breath(t, 3), 0, 0];
    // on the chair (w = 1): standing on the right foot, the left knee resting in the band
    const w = clamp01(1 - smooth(0.1, 0.22, t) + smooth(0.82, 0.95, t));
    const CH = { y: SEAT + 88.6 - 0.5, z: NEG_Z + 2 };
    P.pelvis.at = [0, lerp(P.pelvis.at[1], CH.y, w), lerp(P.pelvis.at[2], CH.z, w)];
    const lean = lerp(PULL_TOP.lean, -6, w) * D;
    P.pelvis.up = [0, cos(lean), -sin(lean)]; P.pelvis.front = [0, sin(lean), cos(lean)];
    for (const s of S) P[s].clav = [lerp(P[s].clav[0], 12, w), lerp(P[s].clav[1], 4, w)];
    const foot = { out: 6, pitch: 0 };
    const seat = { ik: rig.ankleFor('R', [-12, SEAT + 0.4, NEG_Z + 14], foot), pole: [-0.1, 0, 1] };
    const air = { ik: { bone: 'Pelvis', frame: 'Pelvis', off: [-10, -76, 6] }, pole: { frame: 'Pelvis', v: [0, 0, 1] } };
    const wa = 1 - w;
    P.R.leg = { ...seat, to: air, w: wa, foot: { out: 6, pitch: -30 * smooth(0, 0.5, wa) }, toesFlat: wa < 0.3 };
    return P;
  },
});

// =============================== series 1, day 6 (lower body, core and finisher) ===============================

// ----- step-ups: s leads onto a surface h cm high whose near edge is at zEdge; the other foot follows so both stand
// on it; the other foot steps back down slowly, then the leading foot. u: one rep (0..1).
function stepUp(s, u, o) {
  const o2 = OTHER[s], k = K[s], k2 = K[o2], h = o.h, zb = o.zEdge + 22;       // balls of the feet up there
  const yTop = 88.6 + h, zTop = zb - 12.5;
  const P = stand({
    x: curve([[0, 0], [0.04, -k * 2], [0.2, -k], [0.3, k * 3], [0.44, 0], [0.54, 0], [0.62, k * 3], [0.74, k], [0.8, -k * 2], [0.94, 0], [1, 0]], u),
    hip: curve([[0, 88.6], [0.2, 88.4], [0.44, yTop], [0.54, yTop], [0.66, yTop - 0.5 * h - 8], [0.74, 86 + 0.1 * h], [0.94, 88.6], [1, 88.6]], u),
    hipZ: curve([[0, -0.5], [0.2, 1], [0.36, zTop - 5], [0.44, zTop], [0.54, zTop], [0.74, 3], [0.94, -0.5], [1, -0.5]], u),
    tilt: curve([[0, 0], [0.2, 2], [0.32, 14], [0.44, 0], [0.54, 0], [0.64, 9], [0.74, 4], [0.94, 0], [1, 0]], u), flex: -2,
  });
  const arc = (a, b, w, lift) => { const p = lerp3(a, b, w); p[1] += lift * Math.sin(PI * w); return p; };
  const floorL = [k * 13, 0, 12], topL = [k * 13, h, zb], floorO = [k2 * 13, 0, 12], topO = [k2 * 13, h, zb];
  const place = smooth(0.04, 0.2, u), follow = smooth(0.3, 0.44, u), back = smooth(0.54, 0.74, u), lead = smooth(0.76, 0.94, u);
  const peel = smooth(0.22, 0.3, u) * (1 - follow);
  // leading foot: up over the edge onto the top, back down at the end
  const lb = u < 0.5 ? arc(floorL, topL, place, 0.4 * h + 8) : arc(topL, floorL, lead, 0.25 * h + 6);
  // other foot: the heel peels off as the hips rise, then it comes up beside the leading foot; first to step back down
  const ob = u < 0.5 ? arc(floorO, topO, follow, 0.35 * h + 10) : arc(topO, floorO, back, 0.25 * h + 6);
  P[s].leg = { ball: lb, foot: { out: 4, pitch: -14 * Math.sin(PI * place) - 12 * Math.sin(PI * lead) }, pole: [k * 0.08, 0, 1] };
  P[o2].leg = { ball: ob, foot: { out: 4, pitch: -36 * peel - 16 * Math.sin(PI * follow) - 20 * Math.sin(PI * back) }, pole: [k2 * 0.08, 0, 1] };
  for (const x of S) { P[x].arm = HIP_HANDS(x); P[x].fingers = 0.1; }
  P.neck = [8, 0, 0]; P.head = [-4, 0, 0];
  return P;
}
const STEP_EDGE = 26;
// Low step-up: the whole foot on a step 25 cm high, push through the top foot to stand up, step down slowly; then
// lead with the other leg.
def('low_step_up', {
  dur: 9, cam: { target: [0, 104, 18], dir: [1, 0.2, 0.4], fit: [215, 230], fov: 30 },
  props: { mat: { at: [0, 0, -40] }, step: { at: [0, 0, STEP_EDGE + 16], h: 25 } },
  pose(t) { return sides(t, (s, o, u) => stepUp(s, u, { h: 25, zEdge: STEP_EDGE })); },
});
// High step-up: one foot on a chair seat about knee height; stand up on that leg without pushing off the bottom foot.
def('high_step_up', {
  dur: 10, cam: { target: [0, 114, 22], dir: [1, 0.18, 0.4], fit: [225, 250], fov: 30 },
  props: { mat: { at: [0, 0, -40] }, chair: { at: [0, 0, STEP_EDGE + 20], yaw: 180 } },
  pose(t) { return sides(t, (s, o, u) => stepUp(s, u, { h: SEAT, zEdge: STEP_EDGE })); },
});

// Eccentric step-down: standing on the left foot near the front edge of the chair seat, the right leg long in front;
// sit back on the left leg for 4 seconds until the right heel just touches the floor, then stand back up.
const ESD = { ball: [9, SEAT, 12], heel: [-10, 30] };
function stepDownPose(v, y, o = {}) {
  const P = stand({ x: 5, hip: lerp(SEAT + 88.1, y, v), hipZ: lerp(-0.5, -12, v), tilt: 24 * v, flex: lerp(-2, 4, v) });
  P.L.leg = { ball: ESD.ball, foot: { out: 5, pitch: 0 }, pole: [0.12, 0, 1] };
  const p = lerp(5, 14, v);                                   // toes up a little, heel first
  const tap = { ik: o.tapAnkle, pole: [-0.1, 0.2, 1], foot: { pitch: p, out: 2 }, toesFlat: false };
  const hover = { ik: { bone: 'Pelvis', frame: 'Pelvis', off: [-9.5, -70, 26] }, pole: { frame: 'Pelvis', v: [0, 0.1, 1] }, foot: { pitch: 8, out: 2 }, toesFlat: false };
  P.R.leg = o.tapAnkle ? { ...hover, to: tap, w: v } : hover;
  for (const s of S) {
    const k = K[s], a = lerp(10, 82, v) * D, dir = [k * 0.14, -cos(a), sin(a)];
    P[s].arm = { dir, elbow: lerp(10, 6, v), pole: [k * 0.3, -1, -0.2], hand: { dir, palm: [-k * 0.4, -1, 0] } };
    P[s].fingers = 0.2;
  }
  P.neck = [lerp(6, 2, v), 0, 0]; P.head = [-5, 0, 0];
  return P;
}
def('eccentric_step_down', {
  dur: 8, cam: { target: [0, 124, 14], dir: [-1, 0.16, 0.38], fit: [225, 266], fov: 30 },
  props: { mat: { at: [0, 0, 30] }, chair: { at: [0, 0, 0], yaw: 0 } },
  pose(t, rig) {
    const v = curve([[0, 0], [0.08, 0], [0.58, 1], [0.64, 1], [0.86, 0], [1, 0]], t);
    const m = measure(this, 'esd', rig, null, r => {
      const foot = { pitch: 14, out: 2 }, ball = heelBall(ESD.heel[0], ESD.heel[1], 14);
      const ank = r.ankleFor('R', ball, foot).toArray();
      // the hip height at which the right leg just reaches the floor
      const y = solve(60, SEAT + 88, yy => {
        r.apply(resolve(stepDownPose(1, yy, { tapAnkle: ank }), r));
        return r.pos('R_Thigh').distanceTo(r.point(ank)) - (r.lens.R_Thigh + r.lens.R_Calf) * 0.995;
      }, 14);
      return { y, ank };
    });
    const P = stepDownPose(v, m.y, { tapAnkle: m.ank });
    P.R.leg.w = smooth(0.25, 0.58, t) * (1 - smooth(0.64, 0.8, t));
    return P;
  },
});

// Bodyweight good morning: hands behind the head, knees soft; push the hips back and tip the trunk forward with a flat
// back until it is nearly level, stand back up.
def('good_morning', {
  dur: 4.5, cam: { target: [0, 96, -8], dir: [1, 0.2, 0.32], fit: [215, 210], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const v = curve([[0, 0], [0.06, 0], [0.46, 1], [0.56, 1], [0.94, 0], [1, 0]], t);
    const P = stand({ hip: lerp(88.6, 83.5, v), hipZ: lerp(-0.5, -22, v), tilt: 70 * v, flex: lerp(-2, 0, v) });
    P.neck = [lerp(4, -2, v), 0, 0]; P.head = [lerp(-4, -2, v), 0, 0];
    for (const s of S) {
      const k = K[s];
      P[s].leg.pole = [k * 0.15, 0, 1];
      P[s].arm = { palmAt: { bone: 'Head', frame: 'Head', off: [k * 5.5, 8, -10.5] }, pole: { frame: 'Head', v: [k, 0.15, -0.25] },
        hand: { dir: { frame: 'Head', v: [-k, 0.45, -0.1] }, palm: { frame: 'Head', v: [0, -0.1, 1] } } };
      P[s].clav = [4, -6]; P[s].fingers = 0.15; P[s].thumb = 0.2;
    }
    return P;
  },
});

// Kickstand Romanian deadlift: weight on the front (left) foot, the right toes resting just behind beside the left heel;
// hinge at the hips with a flat back, hands hanging down along the front leg, stand back up; twice.
def('kickstand_rdl', {
  dur: 9, cam: { target: [0, 88, -6], dir: [1, 0.2, 0.34], fit: [215, 210], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const v = curve([[0, 0], [0.04, 0], [0.24, 1], [0.3, 1], [0.48, 0], [0.54, 0], [0.74, 1], [0.8, 1], [0.98, 0], [1, 0]], t);
    const P = stand({ x: 4, hip: lerp(88.2, 82.5, v), hipZ: lerp(-1.5, -23, v), tilt: 66 * v, flex: lerp(-2, 0, v) });
    P.L.leg = { ball: [9, 0, 12], foot: { out: 5, pitch: 0 }, pole: [0.1, 0, 1] };
    P.R.leg = { ball: [-9, 0, -10], foot: { out: 8, pitch: -58 }, pole: [-0.12, -0.1, 1] };
    P.neck = [lerp(5, -3, v), 0, 0]; P.head = [lerp(-4, -2, v), 0, 0];
    for (const s of S) {
      const k = K[s], dir = norm([k * 0.05 - 0.04, -1, lerp(0.05, 0.2, v)]);
      P[s].arm = { dir, elbow: 6, pole: [k * 0.3, -0.1, -1], hand: { dir, palm: [-k * 0.6, 0, -0.6] } };
      P[s].clav = [2, lerp(0, 6, v)]; P[s].fingers = 0.25;
    }
    return P;
  },
});

// Side-lunge adductor stretch: feet wide, toes a little out; shift the hips over one foot and bend that knee, the other
// leg straight, back flat, hands on the thighs; hold; other side.
const ADD_W = 40;
def('adductor_stretch', {
  dur: 16, cam: { target: [0, 90, 0], dir: [0.25, 0.22, 1], fit: [215, 205], fov: 30 }, props: { mat: { at: [0, 0, 0], yaw: 90 } },
  pose(t, rig) {
    return sides(t, (s, o, u) => {
      const k = K[s], ko = K[o];
      const w = smooth(0.06, 0.24, u) * (1 - smooth(0.8, 0.96, u)) * (0.94 + 0.06 * breath(u, 2));
      const P = stand({ x: k * 19 * w, hip: lerp(86, 68, w), hipZ: lerp(-0.5, -7, w), tilt: 16 * w, flex: -2 });
      P[s].leg = { ball: [k * ADD_W, 0, 10], foot: { out: 16, pitch: 0 }, pole: [k * 0.45, 0, 1] };
      P[o].leg = { ball: [ko * ADD_W, 0, 10], foot: { out: 16, pitch: 0 }, pole: [ko * 0.3, 0, 1] };
      for (const x of S) {
        const kx = K[x], along = x === s ? 31 : 24;
        P[x].arm = { palmAt: { bone: x + '_Thigh', frame: x + '_Thigh', off: [0, along, 7.5] }, pole: [kx, 0.2, -0.3],
          hand: { dir: { frame: x + '_Thigh', v: [-kx * 0.35, 1, 0] }, palm: { frame: x + '_Thigh', v: [0, 0, -1] } } };
        P[x].fingers = 0.1;
      }
      P.neck = [2, 0, 0]; P.head = [-3, 0, 0];
      return P;
    });
  },
});

// ----- Pallof press: a band from the door handle on the left, both hands on its end in front of the chest; press the
// hands straight out and hold 2 seconds without letting the trunk turn towards the door, bring them back.
const PALLOF_DOOR = 76;
function pallofProps(rig) {
  const a = rig.gripPoint('L'), b = rig.gripPoint('R'), m = a.clone().add(b).multiplyScalar(0.5);
  return { mat: MAT, doorEdge: { at: [PALLOF_DOOR, 0, 0], yaw: 90 }, band: [m.toArray(), [PALLOF_DOOR + 8, 100.6, 7.5], [PALLOF_DOOR + 10.5, 101.4, 6.2]] };
}
const pallofCurve = t => curve([[0, 0], [0.1, 0], [0.3, 1], [0.7, 1], [0.9, 0], [1, 0]], t);
function pallofArms(P, y, z0, z1, u) {
  for (const s of S) {
    const k = K[s];
    P[s].arm = { gripAt: [k * 4.2, y, lerp(z0, z1, u)], pole: lerp3([k * 0.6, -1, -0.3], [k * 0.4, -1, 0], u), hand: { dir: lerp3([0, 0.25, 1], [0, 0.1, 1], u), palm: [-k, 0, 0] } };
    P[s].fingers = 0.8; P[s].thumb = 0.65; P[s].clav = [2, lerp(-2, 6, u)];
  }
  return P;
}
// Half-kneeling Pallof press: the knee nearer the door down, the other foot forward.
def('pallof_kneel', {
  dur: 6, cam: { target: [18, 62, 10], dir: [-0.55, 0.24, 0.85], fit: [225, 150], fov: 30 },
  props(t, rig) { return pallofProps(rig); },
  pose(t, rig) {
    const u = pallofCurve(t);
    const P = stand({ hip: 7.2 + 39.9, hipZ: HK_Z, flex: -2 });
    P.L.leg = KNEEL('L', HK_Z);
    P.R.leg = { ik: rig.ankleFor('R', [-12, 0, HK_Z + 50], { out: 4, pitch: 0 }).toArray(), pole: [-0.1, 0, 1], foot: { pitch: 0, out: 4 } };
    P.neck = [4, 0, 0]; P.head = [-4, 0, 0];
    return pallofArms(P, 90, HK_Z + 30, HK_Z + 66, u);
  },
});
// Standing Pallof press: feet a little wider than the hips, knees soft, side-on to the door.
def('pallof_stand', {
  dur: 6, cam: { target: [18, 98, 10], dir: [-0.55, 0.2, 0.85], fit: [225, 215], fov: 30 },
  props(t, rig) { return pallofProps(rig); },
  pose(t) {
    const P = stand({ width: 14, hip: 87.4, flex: -2 });
    for (const s of S) P[s].leg.pole = [K[s] * 0.15, 0, 1];
    return pallofArms(P, 127, 16, 52, pallofCurve(t));
  },
});

// ----- Suitcase hold: a dumbbell in one hand at the side, standing tall with the shoulders level and the trunk not
// leaning; halfway the dumbbell goes across to the other hand in front of the hips.
const SUIT_SIDE = s => ({ gripAt: [K[s] * 25, 80, 1], pole: [K[s] * 0.15, 0.1, -1], hand: { dir: [0, -1, 0], palm: [-K[s], 0, 0] } });
const SUIT_FRONT = s => ({ gripAt: [K[s] * 4.6, 89, 21], pole: [K[s] * 0.5, -0.2, -1], hand: { dir: [0, -1, 0.05], palm: [0, 0, -1] } });
const SUIT_FREE = s => ({ ...HANG(s), hand: { dir: norm([K[s] * 0.13, -1, 0.04]), palm: [-K[s], 0, -0.1] } });
const SUIT_PASS = [[0.36, 0.5, 'R', 'L'], [0.86, 1, 'L', 'R']];     // [start, end, from, to]
def('suitcase_hold', {
  dur: 12, cam: { target: [0, 96, 6], dir: [0.4, 0.16, 1], fit: [165, 212], fov: 30 },
  props(t, rig, pose) {
    const c = pose && pose.dumbbell; if (!c) return { mat: MAT };
    const s = c.s, n = rig.restPalm[s].clone().applyQuaternion(rig.delta(s + '_Hand')), u = rig.axes(s + '_Hand').u;
    const ax = u.clone().cross(n).normalize();                       // the handle runs across the fist
    const at = rig.gripPoint(s).addScaledVector(ax, c.off * (ax.x * -K[s] >= 0 ? 1 : -1));
    return { mat: MAT, dumbbell: { at: at.toArray(), rot: [0, Math.atan2(-ax.z, ax.x) / D, Math.asin(Math.max(-1, Math.min(1, ax.y))) / D] } };
  },
  pose(t) {
    const P = stand({ flex: -2 - 0.6 * breath(t, 3) });
    for (const x of S) { P[x].arm = SUIT_FREE(x); P[x].fingers = 0.25; P[x].thumb = 0.2; }
    const pass = SUIT_PASS.find(([a, b]) => t >= a && t < b);
    let s, off = 0;
    if (!pass) {
      s = t >= 0.5 && t < 0.86 ? 'L' : 'R';
      P[s].arm = SUIT_SIDE(s); P[s].fingers = 0.85; P[s].thumb = 0.7;
    } else {
      const [a, b, g, r] = pass, p = (t - a) / (b - a);
      // the giver brings it to the front of the hips, the taker's hand joins on the handle, the giver lets go and
      // its arm hangs again while the taker carries it out to its side
      const fg = smooth(0, 0.42, p), fr = 1 - smooth(0.55, 1, p);
      P[g].arm = p < 0.5 ? { ...SUIT_SIDE(g), to: SUIT_FRONT(g), w: fg } : { ...SUIT_FREE(g), to: SUIT_FRONT(g), w: 1 - smooth(0.55, 0.95, p) };
      P[r].arm = p < 0.5 ? { ...SUIT_FREE(r), to: SUIT_FRONT(r), w: smooth(0.15, 0.45, p) } : { ...SUIT_SIDE(r), to: SUIT_FRONT(r), w: fr };
      P[g].fingers = lerp(0.85, 0.25, smooth(0.5, 0.62, p)); P[g].thumb = lerp(0.7, 0.2, smooth(0.5, 0.62, p));
      P[r].fingers = lerp(0.25, 0.85, smooth(0.36, 0.48, p)); P[r].thumb = lerp(0.2, 0.7, smooth(0.36, 0.48, p));
      s = p < 0.5 ? g : r;
      off = 4.6 * (p < 0.5 ? fg : fr);
    }
    P.dumbbell = { s, off };
    return P;
  },
});

// ----- planks on the forearms: elbows right under the shoulders, forearms parallel and flat on the surface, palms
// down; one straight line from head to heels on the balls of the feet. o.base: height of the surface under the
// forearms; o.zEl: where the elbows rest; o.hip: hips bent (piked); o.knee: knees bent.
const FA_SH = 5.8 + 28.6;                  // shoulder joint above the surface with the upper arm upright
function faPlank(rig, theta, o) {
  const P = plankLine(rig, theta, { zToes: o.zToes ?? -60, neck: o.neck ?? -3, head: o.head ?? -5, knee: o.knee || 0, ankle: o.ankle ?? -50, clav: [0, 3] });
  for (const s of S) {
    const k = K[s];
    if (o.hip) P[s].leg.elev = o.hip;
    P[s].arm = { ik: [k * 15.5, o.base + 4.1, o.zEl + 27], pole: [k * 0.15, -1, -0.3], hand: { dir: [-k * 0.15, -0.03, 1], palm: [0, -1, 0] } };
    P[s].fingers = 0.2; P[s].thumb = 0.25;
  }
  return P;
}
// the body angle that puts the shoulders FA_SH above the surface, and the toes that put them right above the elbows
function faFit(r, o) {
  const sh = th => { r.apply(resolve(faPlank(r, th, { ...o, zToes: -60 }), r)); return r.pos('L_UpperArm'); };
  const th = solve(-20, 60, x => sh(x).y - (o.base + FA_SH), 12);
  return { th, zToes: o.zEl - (sh(th).z + 60) };
}
function kneeLow(r) {
  const c = r.pos('L_Calf');
  let lo = Infinity; for (const p of r.skin(/^(L_Calf|L_Thigh)$/, 1)) if (p.distanceTo(c) < 9) lo = Math.min(lo, p.y);
  return lo;
}
// Forearm plank: from the knees, lift into the plank, hold while breathing, lower to the knees. The feet keep their
// place on the floor: as the knees bend the ankles turn so that the feet do not roll.
const FA_KNEE = 18;
def('plank', {
  dur: 10, cam: { target: [0, 22, 6], dir: [-1, 0.22, 0.22], fit: [254, 100], fov: 30 }, props: { mat: { at: [0, 0, -8] } },
  pose(t, rig) {
    const o = { base: 0, zEl: 72 };
    const at = (th, kn, f) => faPlank(rig, th, { ...o, zToes: f.zToes, knee: kn, ankle: -50 + f.th - th + kn });
    const m = measure(this, 'fa', rig, null, r => {
      const f = faFit(r, o);
      // knees bent FA_KNEE (found once so that the shoulders stay about as high as in the plank); body angle for the
      // knees to rest on the floor
      return { ...f, kn: FA_KNEE, thRest: solve(f.th - 10, f.th + 40, x => { r.apply(resolve(at(x, FA_KNEE, f), r)); return kneeLow(r) - 0.3; }, 12) };
    });
    const u = holdCurve(t);
    const P = at(lerp(m.thRest, m.th, u), m.kn * (1 - u), m);
    P.chest = [-0.8 * breath(t, 3), 0, 0];
    return P;
  },
});
// Incline plank: forearms on the chair seat; hips up to start, lower them into one straight line, hold, hips up again.
const FA_PIKE = 45;
def('incline_plank', {
  dur: 10, cam: { target: [0, 58, 0], dir: [-1, 0.26, 0.06], fit: [250, 165], fov: 30 }, props: chairProps,
  pose(t, rig) {
    const o = { base: SEAT, zEl: CHAIR_Z - 17 };
    const m = measure(this, 'fa', rig, null, r => {
      const f = faFit(r, o);
      const thRest = solve(f.th - 45, f.th + 10, x => { r.apply(resolve(faPlank(r, x, { ...o, zToes: f.zToes, hip: FA_PIKE }), r)); return r.pos('L_UpperArm').y - (o.base + FA_SH); }, 12);
      return { ...f, thRest };
    });
    const u = holdCurve(t);
    const P = faPlank(rig, lerp(m.thRest, m.th, u), { ...o, zToes: m.zToes, hip: FA_PIKE * (1 - u) });
    P.chest = [-0.8 * breath(t, 3), 0, 0];
    return P;
  },
});
// Plank shoulder tap: push-up position on straight arms, feet wide; lift one hand to tap the opposite shoulder and put
// it back down without the hips turning; then the other hand.
def('plank_shoulder_tap', {
  dur: 6, cam: { target: [0, 36, 30], dir: [-0.55, 0.5, 1], fit: [200, 150], fov: 30 }, props: { mat: { at: [0, 0, -8] } },
  pose(t, rig) {
    const P = pushVariant(this, rig, 0, { chest: 6, arm: (k, sh) => flatHand(k, sh[0] + 4, sh[2] - 1, [k * 0.12, 0, 1], [k * 0.75, 0.45, -1]), legs: () => ({ plane: 90, elev: 9 }) });
    for (const [s, a] of [['R', 0.08], ['L', 0.56]]) {
      const o = OTHER[s], k = K[s];
      const w = pulse(a, a + 0.12, a + 0.2, a + 0.32, t);
      if (w > 0) P[s].arm = { ...P[s].arm, w, to: { palmAt: { bone: o + '_UpperArm', frame: 'Spine2', off: [0, 2, 8] }, pole: [k * 0.4, -1, 0],
        hand: { dir: [-k * 0.85, 0.1, -0.4], palm: [0, 1, -0.2] } } };
      if (w > 0) { P[s].fingers = lerp(-0.05, 0.15, w); }
    }
    return P;
  },
});

// ===== series 1: finishers and the light day
// an arm swinging forward and back: upper arm a degrees forward of vertical, elbow bent e degrees
function swingArm(s, a, e) {
  const k = K[s], la = 28.6, lb = 27.1, y = -(la * cos(a * D) + lb * cos((a + e) * D)), z = la * sin(a * D) + lb * sin((a + e) * D);
  return { dir: norm([k * 0.1 * Math.hypot(y, z) / 55, y, z]), elbow: e, pole: [k * 0.15, -0.3, -1], hand: { palm: [-k, 0, 0] } };
}
// High-knee march: march on the spot briskly, each knee up to hip height, arms swinging, without jumping.
const MARCH_TOP = s => [K[s] * 10.5, 47, 33];          // ankle with the thigh level and the shin hanging
def('march_high_knees', {
  dur: 2.6, cam: { target: [0, 98, 8], dir: [1, 0.15, 0.4], fit: [200, 235], fov: 30 }, props: { mat: MAT },
  pose(t) {
    const lift = { L: 0, R: 0 };
    for (let i = 0; i < 4; i++) { const a = i * 0.25; lift[i % 2 ? 'R' : 'L'] += pulse(a, a + 0.1, a + 0.12, a + 0.23, t); }
    const P = stand({ hip: 88.2, flex: -1 });
    for (const s of S) {
      const k = K[s], w = lift[s];
      P[s].leg = { ball: [k * 13, 0, 12], foot: { out: 6, pitch: -12 * w }, pole: [k * 0.1, 0, 1], toesFlat: w < 0.05,
        to: { ik: MARCH_TOP(s), pole: [k * 0.1, 0, 1] }, w };
      // the arms swing like pendulums: this one is forward when the other knee is up
      const f = 0.5 + 0.5 * K[s] * -cos(4 * PI * (t - 0.115));
      P[s].arm = swingArm(s, lerp(-30, 50, f), lerp(75, 95, f));
      P[s].fingers = 0.45; P[s].thumb = 0.3;
    }
    P.pelvis.at[0] = 1.2 * (lift.R - lift.L);            // weight over the standing foot
    return P;
  },
});
// Step jack: step one foot out to the side while both arms swing up over the head; step back in as the arms come
// down; then the other foot.
def('step_jack', {
  dur: 3, cam: { target: [0, 112, 0], dir: [0.3, 0.12, 1], fit: [210, 262], fov: 30 }, props: { mat: { at: [0, 0, 0], yaw: 90 } },
  pose(t) {
    return sides(t, (s, o, u) => {
      const k = K[s], w = pulse(0.04, 0.4, 0.56, 0.94, u);
      const lift = Math.sin(PI * clamp01((u - 0.04) / 0.36)) * (u < 0.4 ? 1 : 0) + Math.sin(PI * clamp01((u - 0.56) / 0.38)) * (u > 0.56 ? 1 : 0);
      const P = stand({ hip: 88.6 - 2.5 * w, flex: -2 });
      P.pelvis.at[0] = k * 15 * w;
      P[s].leg = { ball: [k * (15 + 30 * w), 4 * lift, 12], foot: { out: 8 + 8 * w, pitch: 0 }, pole: [k * 0.3, 0, 1] };
      for (const x of S) {
        P[x].arm = { elev: lerp(8, 168, w), plane: lerp(80, 92, w), rot: lerp(0, 80, w), elbow: lerp(12, 8, w) };
        P[x].fingers = 0.15; P[x].thumb = 0.2;
      }
      return P;
    });
  },
});
// Single-leg balance: weight over one foot with the knee soft, lift the other foot, hips level; hold still with only
// tiny corrections at the ankle; put the foot down; other leg.
def('single_leg_balance', {
  dur: 14, cam: { target: [0, 95, 0], dir: [0.3, 0.14, 1], fit: [175, 222], fov: 30 }, props: { mat: MAT },
  pose(t) {
    return sides(t, (s, o, u) => {
      const k = K[s], ko = K[o];                     // s: the standing leg
      const shift = smooth(0.02, 0.12, u) * (1 - smooth(0.88, 0.98, u)), up = smooth(0.1, 0.2, u) * (1 - smooth(0.8, 0.9, u));
      const sway = up * (0.6 * sin(2 * PI * 3 * u) + 0.35 * sin(2 * PI * 7 * u + 1));
      const P = stand({ hip: 88.6 - 1.6 * up, flex: -2 });
      P.pelvis.at[0] = k * 10 * shift + 0.5 * sway;
      P.pelvis.at[2] += 0.4 * up * sin(2 * PI * 4 * u + 2);
      P[s].leg.pole = [k * 0.1, 0, 1];
      P[o].leg = { ...P[o].leg, foot: { out: 8, pitch: -14 * up }, toesFlat: up < 0.05, to: { ik: [ko * 11, 30, 5], pole: [ko * 0.12, 0, 1] }, w: up };
      for (const x of S) { P[x].arm = HANG(x, { out: lerp(0.13, 0.32, up) + (x === s ? 0.03 : -0.02) * sway, elbow: 16 }); P[x].fingers = 0.25; }
      P.neck = [5, 0, 0]; P.head = [-4, 0, 0];
      return P;
    });
  },
});

// Brisk walk: at a pace where talking in full sentences is still easy; the heel lands first and the foot rolls
// through to the toes, the arms swing naturally against the legs. He walks forward and the camera goes with him.
const WALK = { step: 60, heel: 21, y: 84.6, bob: 1.2 };
// the ball of the foot for a heel on the floor at z with the toes up p degrees (heelBall leaves the heel a little low)
const walkHeel = (x, z, p) => { const b = heelBall(x, z, p); b[1] += p / 18; return b; };
function walkFoot(s, t, rig, Z) {
  const k = K[s], ph = (2 * t + (s === 'L' ? 0 : 0.5)) % 1, x = k * 10.5;
  const ths = t - ph / 2, H = Z(ths) + WALK.heel;            // where this foot's heel came down
  const out = 6, pole = [k * 0.08, 0, 1];
  if (ph < 0.12) {                                             // heel strike: toes up, lowering onto the whole foot
    const p = 18 * (1 - smooth(0, 0.12, ph));
    return { ik: rig.ankleFor(s, walkHeel(x, H, p), { pitch: p, out }).toArray(), foot: { pitch: p, out }, pole, toesFlat: false };
  }
  if (ph < 0.62) {                                             // flat, then the heel rises over the ball of the foot
    const p = -36 * smooth(0.42, 0.62, ph);
    return { ball: [x, 0, H + 18.5], foot: { pitch: p, out }, pole };
  }
  // swing: from toe-off to the next heel strike one stride further on
  const u = (ph - 0.62) / 0.38;
  const a = rig.ankleFor(s, [x, 0, H + 18.5], { pitch: -36, out }), b = rig.ankleFor(s, walkHeel(x, H + 2 * WALK.step, 18), { pitch: 18, out });
  const p = lerp(-36, 18, smooth(0, 0.85, u));
  const at = a.lerp(b, smooth(0, 1, u)).toArray();
  at[1] += 2.5 * Math.sin(PI * Math.min(1, u / 0.7));            // knee bends early in the swing to clear the toes
  // the toes leave the floor flat and line up with the foot as it swings through
  const m = smooth(0.05, 0.4, u), toeDir = norm([k * sin(out * D), sin(p * D) * m, cos(p * D) * m + (1 - m)]);
  return { ik: at, foot: { pitch: p, out }, pole, toesFlat: false, toeDir, toeUp: [0, 1, 0] };
}
def('brisk_walk', {
  dur: 2.08, cam: { target: [0, 92, 10], dir: [1, 0.12, 0.5], fit: [210, 230], fov: 30 }, props: {},
  pose(t, rig) {
    const Z = x => (x - 0.5) * 4 * WALK.step;                 // two strides per loop
    const ph = (2 * t) % 1, c = cos(2 * PI * ph);
    const P = stand({ hip: WALK.y - WALK.bob * cos(4 * PI * ph), hipZ: Z(t), tilt: 3, yaw: -4 * c, flex: -1 });
    P.pelvis.at[0] = 1.6 * sin(2 * PI * ph);                  // over the standing foot
    P.spine = [-1, 0, 5 * c];                                 // shoulders turn against the hips
    P.neck = [5, 0, -1 * c]; P.head = [-4, 0, 0];
    for (const s of S) {
      P[s].leg = walkFoot(s, t, rig, Z);
      const f = 0.5 - 0.5 * K[s] * c;                         // left arm forward as the right leg comes through
      P[s].arm = swingArm(s, lerp(-18, 22, f), lerp(14, 32, f));
      P[s].fingers = 0.35; P[s].thumb = 0.25;
    }
    P.cam = { ...this.cam, target: [0, 92, Z(t) + 10] };
    return P;
  },
});
