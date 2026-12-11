// Pose system for the coach (src/three/coach.glb, a Microsoft Rocketbox avatar with a 3ds Max "Bip01" skeleton).
// Units: cm. World: y is up; in the rest pose the coach faces +z and his left side is +x.
//
// rig.apply(pose) poses the skeleton from a plain object (all angles in degrees):
//   pelvis: { at: [x, y, z], up: [..], front: [..] }   hip centre, direction to the spine, direction of the belly
//   spine:  [flex, side, twist]    whole spine above the pelvis; flex > 0 rounds forward, side > 0 bends to his left,
//                                  twist > 0 turns the chest to his left
//   neck, head: [flex, side, twist]
//   L / R: {
//     clav: [elev, prot]           shoulder blade: shrug up, push forward
//     arm:  { elev, plane, rot, elbow, pron, wrist: [flex, dev] }      angles (see armFK), or
//           { ik: [x, y, z], pole: [..], hand: { dir: [..], palm: [..] } }   wrist target, elbow direction,
//                                  finger direction and the way the palm faces (both optional)
//     fingers: curl (0 straight, 1 fist; -0.2 pressed flat), thumb: curl
//     leg:  { elev, plane, rot, knee, ankle, toe }   angles, or
//           { ik: [x, y, z], pole: [..], foot: { pitch, out, roll }, toe }   ankle target, knee direction,
//                                  foot turned from its flat standing position (pitch > 0 lifts the toes)
//   }
//   chest:  [flex, side, twist]    extra bend of the upper back only (on top of spine)
//   pin: { joint, at: [x, y, z] }  after the angles, move the whole body so that a joint lands on a point
//                                  (joint: a bone name, 'toes', 'hands' or 'heels')
//   ground: { bones: /regex/, y }  after the angles, lower or raise the body until the lowest point of those
//                                  bones' skin touches height y (default 0): for lying, sitting and kneeling
// Points and directions may also be given relative to a bone: { bone, off: [left, up, front] } is a point
// measured from that bone in its own axes (or in the axes of `frame`), { frame, v: [left, up, front] } a direction.
// An arm may also be given as { dir: [..], elbow, pole, hand } (shoulder-to-wrist direction and elbow bend), and
// any arm or leg reaching for a target may blend towards a second spec: { ..., to: { ... }, w: 0..1 }.
import { Vector3, Quaternion, Matrix4 } from 'three';

const D2R = Math.PI / 180;
export const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
export const vec = a => (a && a.isVector3 ? a.clone() : new Vector3(a[0], a[1], a[2]));
export const rot = (v, axis, deg) => (deg ? v.clone().applyAxisAngle(axis.clone().normalize(), deg * D2R) : v.clone());
const perp = (v, d) => v.clone().sub(d.clone().multiplyScalar(v.dot(d)));
const m4 = new Matrix4();

function basisQ(d, f) {
  const y = d.clone().normalize();
  let x = perp(f, y);
  if (x.lengthSq() < 1e-10) x = perp(Math.abs(y.z) < 0.9 ? Z : X, y);
  x.normalize();
  const z = new Vector3().crossVectors(x, y);
  return new Quaternion().setFromRotationMatrix(m4.makeBasis(x, y, z));
}
// apply the rotation that takes frame (d0, f0) to frame (d1, f1) to the vector v
function carry(v, d0, f0, d1, f1) {
  return v.clone().applyQuaternion(basisQ(d1, f1).multiply(basisQ(d0, f0).invert()));
}
// turn a frame (up, front) by [flex, side, twist]
function turn(up, front, a) {
  if (!a) return [up, front];
  const [fl = 0, sd = 0, tw = 0] = a;
  const left = new Vector3().crossVectors(up, front);
  let u = rot(up, left, fl), f = rot(front, left, fl);
  u = rot(u, f, -sd); const l2 = new Vector3().crossVectors(u, f);
  f = rot(f, u, tw);
  return [u.normalize(), perp(f, u).normalize(), l2];
}

const isIK = A => !!(A.ik || A.dir || A.palmAt || A.gripAt);
// does an arm spec measure from a bone whose name starts with prefix?
const refers = (o, prefix) => !!o && typeof o === 'object' && Object.entries(o).some(([key, v]) =>
  ((key === 'bone' || key === 'frame') && typeof v === 'string' && v.startsWith(prefix)) || (typeof v === 'object' && refers(v, prefix)));
const FINGERS = ['1', '2', '3', '4'];
const SEG = ['', '1', '2'];

export class Rig {
  constructor(scene) {
    this.scene = scene;
    this.b = {};
    scene.traverse(o => { if (o.isBone) this.b[o.name.replace(/^Bip01_?/, '') || 'Root'] = o; });
    scene.updateMatrixWorld(true);
    this.restLocal = {}; this.restPos = {}; this.R = {}; this.Rq = {};
    for (const [n, b] of Object.entries(this.b)) {
      this.restLocal[n] = b.quaternion.clone(); this.restPos[n] = b.position.clone();
      this.R[n] = b.getWorldPosition(new Vector3()); this.Rq[n] = b.getWorldQuaternion(new Quaternion());
    }
    const R = this.R, dirTo = (a, c) => R[c].clone().sub(R[a]).normalize();
    // reference frame of every posed bone in the rest pose: d along the bone, f the side that faces forward
    const ref = {
      Pelvis: [Y, Z], Spine: [Y, Z], Spine1: [dirTo('Spine1', 'Spine2'), Z], Spine2: [dirTo('Spine2', 'Neck'), Z],
      Neck: [dirTo('Neck', 'Head'), Z], Head: [Y, Z],
    };
    for (const s of ['L', 'R']) {
      ref[s + '_Clavicle'] = [dirTo(s + '_Clavicle', s + '_UpperArm'), Z];
      ref[s + '_UpperArm'] = [dirTo(s + '_UpperArm', s + '_Forearm'), Z];
      ref[s + '_Forearm'] = [dirTo(s + '_Forearm', s + '_Hand'), Z];
      ref[s + '_Hand'] = [dirTo(s + '_Hand', s + '_Finger2'), Z];
      ref[s + '_Thigh'] = [dirTo(s + '_Thigh', s + '_Calf'), Z];
      ref[s + '_Calf'] = [dirTo(s + '_Calf', s + '_Foot'), Z];
      ref[s + '_Foot'] = [dirTo(s + '_Foot', s + '_Toe0'), Y];
      ref[s + '_Toe0'] = [Z, Y];
    }
    this.ref = {};
    for (const [n, [d, f]] of Object.entries(ref)) {
      const fd = perp(f, d).normalize();
      this.ref[n] = { d: d.clone(), f: fd, off: basisQ(d, fd).invert().multiply(this.Rq[n]) };
    }
    this.lens = {};
    for (const s of ['L', 'R']) {
      this.lens[s + '_UpperArm'] = R[s + '_Forearm'].distanceTo(R[s + '_UpperArm']);
      this.lens[s + '_Forearm'] = R[s + '_Hand'].distanceTo(R[s + '_Forearm']);
      this.lens[s + '_Thigh'] = R[s + '_Calf'].distanceTo(R[s + '_Thigh']);
      this.lens[s + '_Calf'] = R[s + '_Foot'].distanceTo(R[s + '_Calf']);
    }
    // palms in the rest pose, and how much each finger joint is already bent towards the palm
    this.restPalm = {}; this.restBend = {};
    for (const s of ['L', 'R']) {
      const hd = dirTo(s + '_Hand', s + '_Finger2');
      const across = R[s + '_Finger4'].clone().sub(R[s + '_Finger1']);
      let n = new Vector3().crossVectors(across, hd).normalize();
      const tipward = perp(dirTo(s + '_Finger21', s + '_Finger22'), hd);
      if (n.dot(tipward) < 0) n.negate();
      this.restPalm[s] = n;
      for (const fi of ['0', ...FINGERS]) {
        const j = [`${s}_Finger${fi}`, `${s}_Finger${fi}1`, `${s}_Finger${fi}2`];
        const segs = [dirTo(j[0], j[1]), dirTo(j[1], j[2])];
        const prev = [hd, segs[0]];
        const bend = prev.map((a, i) => {
          const b = segs[i], ax = new Vector3().crossVectors(a, n).normalize();
          return Math.atan2(new Vector3().crossVectors(a, b).dot(ax), a.dot(b)) / D2R;
        });
        this.restBend[s + fi] = [bend[0], bend[1], bend[1] * 0.7];
      }
    }
  }

  reset() {
    for (const [n, b] of Object.entries(this.b)) { b.quaternion.copy(this.restLocal[n]); b.position.copy(this.restPos[n]); }
    this.scene.position.set(0, 0, 0);
    this.scene.updateMatrixWorld(true);
  }
  pos(n) { return this.b[n].getWorldPosition(new Vector3()); }
  // world orientation of bone n: its axis along d, its rest-forward side towards f
  aim(n, d, f) {
    const b = this.b[n], q = basisQ(d, f).multiply(this.ref[n].off);
    b.quaternion.copy(b.parent.getWorldQuaternion(new Quaternion()).invert().multiply(q));
    b.updateMatrixWorld(true);
  }
  // world rotation of bone n relative to the rest pose
  delta(n) { return this.b[n].getWorldQuaternion(new Quaternion()).multiply(this.Rq[n].clone().invert()); }
  setWorldQ(n, q) {
    const b = this.b[n];
    b.quaternion.copy(b.parent.getWorldQuaternion(new Quaternion()).invert().multiply(q));
    b.updateMatrixWorld(true);
  }
  setWorldPos(n, p) {
    const b = this.b[n];
    b.parent.updateMatrixWorld(true);
    b.position.copy(b.parent.worldToLocal(p.clone()));
    b.updateMatrixWorld(true);
  }
  move(offset) { this.scene.position.add(offset); this.scene.updateMatrixWorld(true); }
  frame(n) {           // current (d, f) of a posed bone
    const q = this.b[n].getWorldQuaternion(new Quaternion()).multiply(this.ref[n].off.clone().invert());
    return { d: Y.clone().applyQuaternion(q), f: X.clone().applyQuaternion(q) };
  }

  axes(n) { const { d, f } = this.frame(n); return { u: d, f, l: new Vector3().crossVectors(d, f) }; }
  // a point: [x, y, z] in the world, or { bone, off: [left, up, front], frame } relative to a bone
  point(p) {
    if (!p || Array.isArray(p) || p.isVector3) return vec(p);
    const o = p.bone ? this.pos(p.bone) : new Vector3();
    if (p.off) { const F = this.axes(p.frame || p.bone); o.addScaledVector(F.l, p.off[0]).addScaledVector(F.u, p.off[1]).addScaledVector(F.f, p.off[2]); }
    if (p.at) o.add(vec(p.at));
    return o;
  }
  // a direction: [x, y, z] in the world, or { frame, v: [left, up, front] } in a bone's axes
  dirOf(v) {
    if (!v || Array.isArray(v) || v.isVector3) return vec(v);
    const F = this.axes(v.frame);
    return new Vector3().addScaledVector(F.l, v.v[0]).addScaledVector(F.u, v.v[1]).addScaledVector(F.f, v.v[2]);
  }
  // world positions of the skin (every step-th vertex), only vertices that mostly follow bones matching `bones`
  skin(bones, step = 2) {
    const out = [];
    for (const m of this.meshes || []) {
      const g = m.geometry, n = g.attributes.position.count;
      if (!g.userData.main) {
        const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, names = m.skeleton.bones.map(b => b.name.replace(/^Bip01_?/, ''));
        g.userData.main = new Array(n);
        for (let i = 0; i < n; i++) {
          let best = 0, bw = -1;
          for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
          g.userData.main[i] = names[best];
        }
      }
      m.updateMatrixWorld(true);
      for (let i = 0; i < n; i += step) {
        if (bones && !bones.test(g.userData.main[i])) continue;
        const p = new Vector3(); m.getVertexPosition(i, p); p.applyMatrix4(m.matrixWorld); out.push(p);
      }
    }
    return out;
  }
  lowest(bones, step = 2) { let lo = Infinity; for (const p of this.skin(bones, step)) lo = Math.min(lo, p.y); return lo; }

  // inside the closed hand, where a bar, band or towel runs
  gripPoint(s) {
    const n = this.restPalm[s].clone().applyQuaternion(this.delta(s + '_Hand'));
    return this.pos(s + '_Finger2').add(this.pos(s + '_Finger21')).multiplyScalar(0.5).addScaledVector(n, 1.8);
  }
  palmPoint(s) {           // middle of the palm surface
    const n = this.restPalm[s].clone().applyQuaternion(this.delta(s + '_Hand'));
    return this.pos(s + '_Hand').lerp(this.pos(s + '_Finger2'), 0.55).addScaledVector(n, 1.6);
  }

  // ---- helpers for planting hands and feet
  // ankle position that puts the ball of the foot at `ball` with the foot turned by `foot`
  footQ(s, foot = {}) {
    const k = s === 'L' ? 1 : -1;
    const q = new Quaternion().setFromAxisAngle(Y, (foot.out || 0) * k * D2R);
    q.multiply(new Quaternion().setFromAxisAngle(X, -(foot.pitch || 0) * D2R));
    q.multiply(new Quaternion().setFromAxisAngle(Z, (foot.roll || 0) * k * D2R));
    return q;
  }
  ankleFor(s, ball, foot) {
    const off = this.R[s + '_Foot'].clone().sub(this.R[s + '_Toe0']);
    return vec(ball).add(off.applyQuaternion(this.footQ(s, foot)));
  }
  // rest-pose ball of the foot, for placing feet relative to the standing position
  restBall(s) { return this.R[s + '_Toe0'].clone(); }
  // wrist position that puts the middle of the palm at p (hand pointing along dir, palm facing palm)
  wristFor(p, dir, palm, grip = false) {
    const d = vec(dir).normalize(), n = perp(vec(palm), d).normalize();
    return vec(p).sub(d.multiplyScalar(grip ? 6.5 : 5.5)).sub(n.multiplyScalar(grip ? 3.2 : 3.1));
  }

  // ---- the pose
  apply(P) {
    this.reset();
    const pel = P.pelvis || {};
    const up = vec(pel.up || [0, 1, 0]).normalize(), front = perp(vec(pel.front || [0, 0, 1]), up).normalize();
    this.aim('Pelvis', up, front); this.aim('Spine', up, front);
    if (pel.at) this.move(vec(pel.at).sub(this.pos('Pelvis')));
    // spine: 45 % at Spine1 (waist), 55 % at Spine2 (chest)
    const sp = P.spine || [0, 0, 0];
    let [u1, f1] = turn(up, front, sp.map(a => a * 0.45));
    this.aim('Spine1', u1, f1);
    let [u2, f2] = turn(u1, f1, sp.map(a => a * 0.55));
    if (P.chest) [u2, f2] = turn(u2, f2, P.chest);
    this.aim('Spine2', u2, f2);
    const [un, fn] = turn(u2, f2, P.neck);
    this.aim('Neck', un, fn);
    const [uh, fh] = turn(un, fn, P.head);
    this.aim('Head', uh, fh);
    const chest = { up: u2, front: f2, left: new Vector3().crossVectors(u2, f2) };
    const hips = { up, front, left: new Vector3().crossVectors(up, front) };
    // shoulder blades hang off the neck bone in this skeleton: keep them where the chest puts them
    const qChest = this.delta('Spine2'), c0 = this.R.Spine2, cNow = this.pos('Spine2');
    for (const s of ['L', 'R']) {
      const k = s === 'L' ? 1 : -1, n = s + '_Clavicle', S = P[s] || {};
      this.setWorldPos(n, this.R[n].clone().sub(c0).applyQuaternion(qChest).add(cNow));
      const [e = 0, pr = 0] = S.clav || [];
      let d = this.ref[n].d.clone().applyQuaternion(qChest), f = Z.clone().applyQuaternion(qChest);
      d = rot(d, chest.front, k * e); d = rot(d, chest.up, -k * pr);
      this.aim(n, d, f);
    }
    // limbs given by angles
    for (const s of ['L', 'R']) {
      const S = P[s] || {};
      if (!S.arm || !isIK(S.arm)) this.armFK(s, S.arm || {}, chest, S);
      if (!S.leg || !S.leg.ik) this.legFK(s, S.leg || {}, hips);
    }
    if (P.pin) this.pinTo(P.pin);
    if (P.ground) {
      const g = P.ground === true ? {} : P.ground;
      this.move(new Vector3(0, (g.y || 0) - this.lowest(g.bones || null, g.step || 2), 0));
    }
    // limbs reaching for a target: legs first (hands may hold a leg), and a leg that rests on the other leg (an
    // ankle on the other knee) or an arm that reaches for the other arm (a hand on the other elbow) goes second
    for (const s of P.L && P.L.leg && refers(P.L.leg, 'R_') ? ['R', 'L'] : ['L', 'R']) {
      const S = P[s] || {};
      if (S.leg && S.leg.ik) this.legIK(s, S.leg);
    }
    const order = P.L && P.L.arm && refers(P.L.arm, 'R_') ? ['R', 'L'] : ['L', 'R'];
    for (const s of order) {
      const S = P[s] || {};
      if (S.arm && isIK(S.arm)) this.armIK(s, S.arm, S);
    }
    if (P.after) P.after(this);
    return this;
  }

  pinTo(pin) {
    const at = vec(pin.at);
    let p;
    if (pin.joint === 'toes') p = this.pos('L_Toe0').add(this.pos('R_Toe0')).multiplyScalar(0.5);
    else if (pin.joint === 'hands') p = this.pos('L_Hand').add(this.pos('R_Hand')).multiplyScalar(0.5);
    else if (pin.joint === 'heels') p = this.pos('L_Foot').add(this.pos('R_Foot')).multiplyScalar(0.5);
    else p = this.pos(pin.joint);
    const off = at.sub(p);
    if (pin.axes) { if (!pin.axes.includes('x')) off.x = 0; if (!pin.axes.includes('y')) off.y = 0; if (!pin.axes.includes('z')) off.z = 0; }
    this.move(off);
  }

  // ---- arms
  armFK(s, A, chest, S) {
    const k = s === 'L' ? 1 : -1;
    const elev = A.elev ?? 8, plane = A.plane ?? 70, side = chest.left.clone().multiplyScalar(k);
    const P = chest.front.clone().multiplyScalar(Math.cos(plane * D2R)).add(side.clone().multiplyScalar(Math.sin(plane * D2R)));
    const down = chest.up.clone().negate();
    const d = down.clone().multiplyScalar(Math.cos(elev * D2R)).add(P.clone().multiplyScalar(Math.sin(elev * D2R))).normalize();
    const axis = new Vector3().crossVectors(down, P).normalize();
    let f = rot(chest.front, axis, elev);
    f = rot(f, d, -k * (A.rot || 0));
    this.aim(s + '_UpperArm', d, f);
    const elbow = A.elbow ?? 12;
    const h = new Vector3().crossVectors(d, f).normalize();
    const d2 = rot(d, h, elbow), f2 = rot(f, h, elbow);
    this.forearmHand(s, d2, f2, A, S);
  }
  // where an IK arm reaches: { ik: point } (wrist), { palmAt / gripAt: point } (middle of the palm / inside the fist,
  // needs hand.dir and hand.palm) or { dir, elbow } from the shoulder; blended towards A.to by A.w
  armGoal(s, A) {
    const la = this.lens[s + '_UpperArm'], lb = this.lens[s + '_Forearm'];
    const hand = A.hand ? { dir: A.hand.dir && this.dirOf(A.hand.dir).normalize(), palm: A.hand.palm && this.dirOf(A.hand.palm).normalize() } : null;
    let T;
    if (A.dir) {
      const e = (A.elbow || 0) * D2R;
      T = this.pos(s + '_UpperArm').addScaledVector(this.dirOf(A.dir).normalize(), Math.sqrt(la * la + lb * lb + 2 * la * lb * Math.cos(e)));
    } else if (A.palmAt || A.gripAt) {
      T = this.wristFor(this.point(A.palmAt || A.gripAt), hand.dir, hand.palm, !!A.gripAt);
    } else T = this.point(A.ik);
    let g = { T, pole: this.dirOf(A.pole || [0, -0.3, -1]).normalize(), hand };
    if (A.to && A.w) {
      const h = this.armGoal(s, A.to), w = Math.min(1, Math.max(0, A.w));
      const lerpD = (a, b) => (a && b ? a.clone().lerp(b, w).normalize() : (w < 0.5 ? a : b));
      g = { T: g.T.clone().lerp(h.T, w), pole: lerpD(g.pole, h.pole),
        hand: g.hand || h.hand ? { dir: lerpD(g.hand && g.hand.dir, h.hand && h.hand.dir), palm: lerpD(g.hand && g.hand.palm, h.hand && h.hand.palm) } : null };
    }
    return g;
  }
  armIK(s, A, S) {
    const g = this.armGoal(s, A);
    const { M, E, dA, dB } = this.twoBone(s + '_UpperArm', s + '_Forearm', g.T, g.pole);
    let f = perp(g.pole, dA).negate();
    if (A.poleTwist) f = rot(f, dA, A.poleTwist);
    if (f.lengthSq() < 1e-8) f = perp(Z, dA);
    f.normalize();
    this.aim(s + '_UpperArm', dA, f);
    const h = new Vector3().crossVectors(dA, dB);
    const f2 = h.lengthSq() > 1e-8 ? f.clone().applyQuaternion(new Quaternion().setFromUnitVectors(dA, dB)) : f.clone();
    const A2 = { ...A, hand: g.hand && (g.hand.dir || g.hand.palm) ? { dir: g.hand.dir || undefined, palm: g.hand.palm || undefined } : undefined };
    this.forearmHand(s, dB, perp(f2, dB).normalize(), A2, S);
    return { M, E };
  }
  // forearm twist and hand: either from angles (pron, wrist) or from a hand direction and palm direction
  forearmHand(s, d2, f2, A, S) {
    const k = s === 'L' ? 1 : -1;
    let hd, hf;
    if (A.hand) {
      hd = vec(A.hand.dir || d2).normalize();
      const n = perp(vec(A.hand.palm || this.restPalm[s]), hd).normalize();
      hf = new Vector3().crossVectors(n, hd).multiplyScalar(k).normalize();       // thumb side
      // let the forearm take most of the twist so the wrist does not wrap
      const want = perp(hf, d2);
      const fa = want.lengthSq() > 1e-6 ? f2.clone().multiplyScalar(0.25).add(want.normalize().multiplyScalar(0.75)) : f2;
      this.aim(s + '_Forearm', d2, perp(fa, d2).normalize());
    } else {
      const pron = (A.pron || 0) * k;
      this.aim(s + '_Forearm', d2, rot(f2, d2, pron * 0.7));
      hd = d2.clone(); hf = rot(f2, d2, pron);
      const [wf = 0, wd = 0] = A.wrist || [];
      const n = new Vector3().crossVectors(hd, hf).multiplyScalar(k).normalize();   // palm
      if (wf) { const ax = new Vector3().crossVectors(hd, n).normalize(); hd = rot(hd, ax, wf); hf = rot(hf, ax, wf); }
      if (wd) { const ax = new Vector3().crossVectors(hd, hf).normalize(); hd = rot(hd, ax, wd); hf = rot(hf, ax, wd); }
    }
    this.aim(s + '_Hand', hd, hf);
    this.fingers(s, S.fingers ?? 0.25, S.thumb ?? (S.fingers ?? 0.25) * 0.6);
  }
  // curl: 0 straight fingers, 1 fist (bend at the three finger joints 62°, 88°, 60°); thumb likewise
  fingers(s, curl, thumb) {
    const qh = this.delta(s + '_Hand');
    const n = this.restPalm[s].clone().applyQuaternion(qh);
    const chain = (fi, target) => {
      let acc = new Quaternion();
      const rb = this.restBend[s + fi];
      for (let i = 0; i < 3; i++) {
        const name = `${s}_Finger${fi}${SEG[i]}`;
        const next = i < 2 ? `${s}_Finger${fi}${SEG[i + 1]}` : null;
        const restDir = next ? this.R[next].clone().sub(this.R[name]) : this.R[name].clone().sub(this.R[`${s}_Finger${fi}${SEG[i - 1]}`]);
        const now = restDir.normalize().applyQuaternion(qh).applyQuaternion(acc);
        const ax = new Vector3().crossVectors(now, n).normalize();
        acc = new Quaternion().setFromAxisAngle(ax, (target[i] - rb[i]) * D2R).multiply(acc);
        this.setWorldQ(name, acc.clone().multiply(qh).multiply(this.Rq[name]));
      }
    };
    for (const fi of FINGERS) chain(fi, [62 * curl, 88 * curl, 60 * curl]);
    const rb0 = this.restBend[s + '0'];
    chain('0', [rb0[0] + 14 * thumb, 30 * thumb, 40 * thumb]);
  }

  // ---- legs
  legFK(s, Lg, hips) {
    const k = s === 'L' ? 1 : -1;
    const elev = Lg.elev ?? 0, plane = Lg.plane ?? 0, side = hips.left.clone().multiplyScalar(k);
    const P = hips.front.clone().multiplyScalar(Math.cos(plane * D2R)).add(side.clone().multiplyScalar(Math.sin(plane * D2R)));
    const down = hips.up.clone().negate();
    const d = down.clone().multiplyScalar(Math.cos(elev * D2R)).add(P.clone().multiplyScalar(Math.sin(elev * D2R))).normalize();
    const axis = new Vector3().crossVectors(down, P);
    let f = axis.lengthSq() > 1e-8 ? rot(hips.front, axis.normalize(), elev) : hips.front.clone();
    f = rot(f, d, -k * (Lg.rot || 0));
    this.aim(s + '_Thigh', d, f);
    const h = new Vector3().crossVectors(d, f).normalize();
    const knee = Lg.knee ?? 2;
    const d2 = rot(d, h, -knee), f2 = rot(f, h, -knee);
    this.aim(s + '_Calf', d2, f2);
    this.footFK(s, d2, f2, Lg.ankle || 0, Lg.toe || 0);
  }
  footFK(s, d2, f2, ankle, toe) {
    // foot keeps its rest angle to the shin, then turns about the ankle
    const rs = this.ref[s + '_Calf'], rf = this.ref[s + '_Foot'], rt = this.ref[s + '_Toe0'];
    let fd = carry(rf.d, rs.d, rs.f, d2, f2), ff = carry(rf.f, rs.d, rs.f, d2, f2);
    const ax = new Vector3().crossVectors(d2, f2).normalize();
    fd = rot(fd, ax, ankle); ff = rot(ff, ax, ankle);
    this.aim(s + '_Foot', fd, ff);
    let td = carry(rt.d, rf.d, rf.f, fd, ff), tf = carry(rt.f, rf.d, rf.f, fd, ff);
    td = rot(td, ax, toe); tf = rot(tf, ax, toe);
    this.aim(s + '_Toe0', td, tf);
  }
  legIK(s, Lg) {
    const goal = L => {
      let T = this.point(L.ik), pole = this.dirOf(L.pole || [0, 0, 1]).normalize();
      if (L.to && L.w) { const h = goal(L.to); T.lerp(h.T, L.w); pole.lerp(h.pole, L.w).normalize(); }
      return { T, pole };
    };
    const { T, pole } = goal(Lg);
    const { dA, dB } = this.twoBone(s + '_Thigh', s + '_Calf', T, pole);
    let f = perp(pole, dA);
    if (f.lengthSq() < 1e-8) f = perp(Z, dA);
    f.normalize();
    this.aim(s + '_Thigh', dA, f);
    const f2 = f.clone().applyQuaternion(new Quaternion().setFromUnitVectors(dA, dB));
    this.aim(s + '_Calf', dB, perp(f2, dB).normalize());
    // foot: turned from its flat standing orientation
    const q = this.footQ(s, Lg.foot || {});
    const rf = this.ref[s + '_Foot'], rt = this.ref[s + '_Toe0'];
    const fd = rf.d.clone().applyQuaternion(q), ff = rf.f.clone().applyQuaternion(q);
    this.aim(s + '_Foot', fd, ff);
    // toes: stay flat on the ground unless told otherwise (toe > 0 bends them up)
    const flat = Lg.toesFlat !== false && (Lg.foot && Lg.foot.pitch < -5);
    let td = rt.d.clone().applyQuaternion(q), tf = rt.f.clone().applyQuaternion(q);
    if (flat) { td = Z.clone().applyAxisAngle(Y, ((Lg.foot && Lg.foot.out) || 0) * (s === 'L' ? 1 : -1) * D2R); tf = Y.clone(); }
    if (Lg.toe) { const ax = new Vector3().crossVectors(td, tf).normalize(); td = rot(td, ax, -Lg.toe); tf = rot(tf, ax, -Lg.toe); }
    if (Lg.toeDir) { td = vec(Lg.toeDir).normalize(); tf = perp(vec(Lg.toeUp || [0, 1, 0]), td).normalize(); }
    this.aim(s + '_Toe0', td, tf);
  }

  // two-bone IK from bone a (root at its origin) through bone b to target T, middle joint towards pole
  twoBone(a, b, T, pole) {
    const S = this.pos(a), la = this.lens[a], lb = this.lens[b];
    const d = T.clone().sub(S);
    const dist = Math.min(la + lb - 0.02, Math.max(Math.abs(la - lb) + 0.02, d.length()));
    const u = d.normalize();
    const cosA = (la * la + dist * dist - lb * lb) / (2 * la * dist), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    let v = perp(pole, u);
    if (v.lengthSq() < 1e-8) v = perp(Z, u);
    v.normalize();
    const M = S.clone().add(u.clone().multiplyScalar(la * cosA)).add(v.clone().multiplyScalar(la * sinA));
    const E = S.clone().add(u.clone().multiplyScalar(dist));
    return { M, E, dA: M.clone().sub(S).normalize(), dB: E.clone().sub(M).normalize() };
  }
}

// ---- keyframes
export const ease = t => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
export function mix(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => mix(x, b[i], t));
  if (a && typeof a === 'object' && !Array.isArray(a) && typeof a !== 'function') {
    const o = {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b || {})])) {
      o[key] = b && key in b ? (key in a ? mix(a[key], b[key], t) : b[key]) : a[key];
    }
    return o;
  }
  return t < 0.5 ? a : b;
}
// keys: [[time 0..1, pose], ...]; eases between neighbours
export function track(keys, t) {
  t = ((t % 1) + 1) % 1;
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1];
  return mix(a, b, ease((t - t0) / ((t1 - t0) || 1)));
}
// one number along keyframes
export function curve(keys, t) { return track(keys.map(([tt, v]) => [tt, { v }]), t).v; }
