// 3D skeleton for the exercise animations.
// Units: cm. World axes: x = the direction the body faces in side-view exercises, y = up, z = the character's left.
// A pose gives the torso angles in the sagittal plane, limbs either as forward-kinematics angles or as
// inverse-kinematics targets with a pole vector, and optionally a joint that is pinned to a world point.

export const LEN = { thigh: 42, shin: 42, foot: 15, lower: 22, upper: 26, neck: 5, head: 9.5, arm: 28, fore: 25, hand: 8, hipHalf: 9, shoHalf: 17.5, shoDrop: 3 };

const D2R = Math.PI / 180;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const norm = a => { const l = len(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };
const dir = (deg, dz = 0) => norm([Math.cos(deg * D2R), Math.sin(deg * D2R), dz]);
const Z = [0, 0, 1];

// Two-bone IK: root S, target T, bone lengths a and b, pole = direction the middle joint should point to.
function ik(S, T, a, b, pole) {
  const d = sub(T, S);
  const u = norm(d);
  const dist = Math.min(a + b - 0.05, Math.max(Math.abs(a - b) + 0.05, len(d)));
  const cosA = (a * a + dist * dist - b * b) / (2 * a * dist);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  let v = sub(pole, scale(u, dot(pole, u)));
  if (len(v) < 1e-6) v = Math.abs(u[1]) < 0.9 ? cross(u, [0, 1, 0]) : cross(u, [1, 0, 0]);
  v = norm(v);
  return { mid: add(S, add(scale(u, a * cosA), scale(v, a * sinA))), end: add(S, scale(u, dist)), u, v };
}

// Frame of a segment: Y along the bone, X = "front" side of the segment (quads, biceps, shin, top of foot), Z = X x Y.
function segFrame(A, B, n) {
  const Y = norm(sub(B, A));
  let X = cross(n, Y);
  if (len(X) < 1e-6) X = cross([0, 1, 0], Y);
  X = norm(X);
  return { o: A, X, Y, Z: cross(X, Y), length: len(sub(B, A)) };
}

// Rotate a frame's X and Z axes around its Y axis (forearm pronation / hand roll).
function rollFrame(f, a) {
  if (!a) return f;
  const c = Math.cos(a), sn = Math.sin(a);
  return { ...f, X: add(scale(f.X, c), scale(f.Z, sn)), Z: add(scale(f.X, -sn), scale(f.Z, c)) };
}

// Plane normal of a limb, from the actual bend when it is bent, otherwise from the fallback.
function limbNormal(A, B, C, kind, fallback) {
  const u = norm(sub(C, A));
  const ab = sub(B, A);
  const off = sub(ab, scale(u, dot(ab, u)));
  const o = len(off);
  if (o < 1e-4) return fallback;
  const v = scale(off, 1 / o);
  const nj = norm(kind === 'leg' ? cross(u, v) : cross(v, u));
  const w = Math.min(1, o / 2);
  const n = add(scale(nj, w), scale(fallback, 1 - w));
  return len(n) < 1e-6 ? nj : norm(n);
}

export function solve(p) {
  const J = {}, F = {}, fallback = {};
  const bend = p.bend || 0;
  const lo = p.torso + bend / 2, up = p.torso - bend / 2;
  J.pelvis = p.pelvis ? p.pelvis.slice() : [0, 0, 0];
  J.mid = add(J.pelvis, dir(lo), LEN.lower);
  J.chest = add(J.mid, dir(up), LEN.upper);
  J.neck = add(J.chest, dir(up), LEN.neck);
  J.head = add(J.neck, dir(p.head), LEN.head);
  const shoC = add(J.chest, dir(up), -LEN.shoDrop);
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1;
    J['hip' + s] = add(J.pelvis, Z, k * LEN.hipHalf);
    J['sho' + s] = add(shoC, Z, k * LEN.shoHalf);
  }
  // forward kinematics
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1, L = p['leg' + s], A = p['arm' + s];
    if (L.fk) {
      const dz = L.dz || [0, 0, 0];
      J['knee' + s] = add(J['hip' + s], dir(L.fk[0], k * dz[0]), LEN.thigh);
      J['ankle' + s] = add(J['knee' + s], dir(L.fk[1], k * dz[1]), LEN.shin);
      J['ball' + s] = add(J['ankle' + s], dir(L.fk[2], k * dz[2]), LEN.foot);
      fallback['leg' + s] = Z;
    }
    if (A.fk) {
      const dz = A.dz || [0, 0, 0];
      J['elbow' + s] = add(J['sho' + s], dir(A.fk[0], k * dz[0]), LEN.arm);
      J['wrist' + s] = add(J['elbow' + s], dir(A.fk[1], k * dz[1]), LEN.fore);
      J['hand' + s] = add(J['wrist' + s], dir(A.fk[2], k * dz[2]), LEN.hand);
      fallback['arm' + s] = Z;
    }
  }
  // pin one joint to a world point (x, y and optionally z)
  if (p.root) {
    const [name, x, y, z] = p.root, at = J[name];
    const off = [x - at[0], y - at[1], z === undefined ? 0 : z - at[2]];
    for (const key of Object.keys(J)) J[key] = add(J[key], off);
  }
  // inverse kinematics; targets and poles are given for the left side and mirrored for the right
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1, L = p['leg' + s], A = p['arm' + s];
    if (L.ik) {
      const T = [L.ik[0], L.ik[1], k * L.ik[2]], pole = norm([L.pole[0], L.pole[1], k * L.pole[2]]);
      const r = ik(J['hip' + s], T, LEN.thigh, LEN.shin, pole);
      J['knee' + s] = r.mid; J['ankle' + s] = r.end;
      J['ball' + s] = add(r.end, dir(L.foot, k * (L.footDz || 0)), LEN.foot);
      fallback['leg' + s] = norm(cross(r.u, r.v));
    }
    if (A.ik) {
      const T = [A.ik[0], A.ik[1], k * A.ik[2]], pole = norm([A.pole[0], A.pole[1], k * A.pole[2]]);
      const r = ik(J['sho' + s], T, LEN.arm, LEN.fore, pole);
      J['elbow' + s] = r.mid; J['wrist' + s] = r.end;
      const hd = A.handDir ? norm([A.handDir[0], A.handDir[1], k * A.handDir[2]]) : dir(A.hand || 0, k * (A.handDz || 0));
      J['hand' + s] = add(r.end, hd, LEN.hand);
      fallback['arm' + s] = norm(cross(r.v, r.u));
    }
  }
  // frames
  F.torsoLo = { o: J.pelvis, X: dir(lo - 90), Y: dir(lo), Z };
  F.torsoUp = { o: J.mid, X: dir(up - 90), Y: dir(up), Z };
  F.head = { o: J.head, X: dir(p.head - 90), Y: dir(p.head), Z };
  F.neck = segFrame(J.chest, J.head, Z);
  for (const s of ['L', 'R']) {
    const nl = limbNormal(J['hip' + s], J['knee' + s], J['ankle' + s], 'leg', fallback['leg' + s]);
    F['leg' + s + '1'] = segFrame(J['hip' + s], J['knee' + s], nl);
    F['leg' + s + '2'] = segFrame(J['knee' + s], J['ankle' + s], nl);
    F['leg' + s + '3'] = segFrame(J['ankle' + s], J['ball' + s], nl);
    const na = limbNormal(J['sho' + s], J['elbow' + s], J['wrist' + s], 'arm', fallback['arm' + s]);
    F['arm' + s + '1'] = segFrame(J['sho' + s], J['elbow' + s], na);
    const roll = (p['arm' + s].roll || 0) * (s === 'L' ? 1 : -1) * D2R;
    F['arm' + s + '2'] = rollFrame(segFrame(J['elbow' + s], J['wrist' + s], na), roll * 0.5);
    F['arm' + s + '3'] = rollFrame(segFrame(J['wrist' + s], J['hand' + s], na), roll);
  }
  return { J, F };
}

// ---- keyframe interpolation
const ease = t => 0.5 - 0.5 * Math.cos(Math.PI * t);
function mix(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a)) return a.map((x, i) => mix(x, b[i], t));
  if (a && typeof a === 'object') { const o = {}; for (const k of Object.keys(a)) o[k] = b && k in b ? mix(a[k], b[k], t) : a[k]; return o; }
  return a;
}
export function poseAt(ex, t) {
  t = ((t % 1) + 1) % 1;
  const k = ex.keys;
  let i = 0;
  while (i < k.length - 2 && t > k[i + 1].t) i++;
  const a = k[i], b = k[i + 1];
  const u = Math.min(1, Math.max(0, (t - a.t) / ((b.t - a.t) || 1)));
  return mix(ex.poses[a.pose], ex.poses[b.pose], ease(u));
}
