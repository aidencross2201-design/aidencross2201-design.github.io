#!/usr/bin/env python3
"""Sculpt the exercise character from signed-distance primitives, mesh it with marching cubes,
compute skin weights and muscle regions, and write a compact JS data file for three.js.

Usage: python3 sculpt.py rest.json out.js [preview]
Units: cm. Bone frames come from the rig's rest pose (A-pose)."""
import base64, json, math, sys, time
import numpy as np
from skimage import measure
import fast_simplification

REST = json.load(open(sys.argv[1]))['frames']
OUT = sys.argv[2]
MODE = sys.argv[3] if len(sys.argv) > 3 else 'medium'
FAST = MODE == 'preview'
Q = {'preview': (0.9, 9000, 2000, 0.3, 700, 900, 500, 1200), 'medium': (0.6, 18000, 3500, 0.2, 1100, 1600, 800, 2000), 'full': (0.45, 36000, 7000, 0.14, 1600, 2400, 1200, 3000)}[MODE]

BONES = ['torsoLo', 'torsoUp', 'neck', 'head', 'armL1', 'armL2', 'armL3', 'armR1', 'armR2', 'armR3',
         'legL1', 'legL2', 'legL3', 'legR1', 'legR2', 'legR3']
BI = {b: i for i, b in enumerate(BONES)}
GROUPS = ['none', 'Ngực', 'Vai', 'Tay sau', 'Lưng', 'Tay trước', 'Cẳng tay', 'Đùi trước', 'Mông', 'Đùi sau',
          'Bắp chân', 'Bụng', 'Liên sườn', 'Lưng dưới']
GI = {g: i for i, g in enumerate(GROUPS)}


def frame(b):
    f = REST[b]
    return np.array(f['o'], float), np.stack([f['X'], f['Y'], f['Z']], axis=1)


def rot(rx=0.0, ry=0.0, rz=0.0):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


# ---------------------------------------------------------------- SDF primitives (numpy, rows = points)
def sd_ell(q, r):
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)


def sd_cone(q, a, b, r1, r2):
    ba = b - a
    l2 = ba @ ba
    rr = r1 - r2
    a2 = l2 - rr * rr
    il2 = 1.0 / l2
    pa = q - a
    y = pa @ ba
    z = y - l2
    v = pa * l2 - np.outer(y, ba)
    x2 = np.einsum('ij,ij->i', v, v)
    y2 = y * y * l2
    z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    d3 = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
    d1 = np.sqrt(x2 + z2) * il2 - r2
    d2 = np.sqrt(x2 + y2) * il2 - r1
    return np.where(np.sign(z) * a2 * z2 > k, d1, np.where(np.sign(y) * a2 * y2 < k, d2, d3))


def sd_rbox(q, b, r):
    d = np.abs(q) - (b - r)
    return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(axis=1), 0) - r


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


class Prim:
    def __init__(self, kind, bone, params, k=2.0, group='none', R=None, bones=None, op='add', space='world'):
        self.kind, self.bone, self.p, self.k, self.group, self.op = kind, bone, params, k, group, op
        self.R = R if R is not None else np.eye(3)
        self.bones = bones or {bone: 1.0}
        self.space = space

    def local(self, P):
        if self.space == 'local':
            return P
        o, B = frame(self.bone)
        return (P - o) @ B

    def sdf(self, P):
        L = self.local(P)
        if self.kind == 'ell':
            return sd_ell((L - self.p['c']) @ self.R, np.array(self.p['r'], float))
        if self.kind == 'cone':
            return sd_cone(L, np.array(self.p['a'], float), np.array(self.p['b'], float), self.p['ra'], self.p['rb'])
        if self.kind == 'box':
            return sd_rbox((L - self.p['c']) @ self.R, np.array(self.p['b'], float), self.p['r'])
        raise ValueError(self.kind)

    def bound(self):
        """world-space centre and radius of a sphere containing the primitive"""
        if self.kind == 'cone':
            c = (np.array(self.p['a']) + np.array(self.p['b'])) / 2
            rad = np.linalg.norm(np.array(self.p['a']) - np.array(self.p['b'])) / 2 + max(self.p['ra'], self.p['rb'])
        elif self.kind == 'box':
            c, rad = np.array(self.p['c'], float), np.linalg.norm(self.p['b'])
        else:
            c, rad = np.array(self.p['c'], float), max(self.p['r'])
        if self.space == 'local':
            return c, rad + self.k
        o, B = frame(self.bone)
        return o + B @ c, rad + self.k


def E(bone, c, r, k=2.0, group='none', R=None, bones=None, op='add'):
    return Prim('ell', bone, {'c': np.array(c, float), 'r': r}, k, group, R, bones, op)


def C(bone, a, b, ra, rb, k=2.0, group='none', bones=None):
    return Prim('cone', bone, {'a': a, 'b': b, 'ra': ra, 'rb': rb}, k, group, None, bones)


# ---------------------------------------------------------------- the body
def body_prims():
    P = []
    # lower torso (origin pelvis centre; X front, Y up the spine, Z character's left)
    P += [E('torsoLo', [-1.0, 1.2, 0], [10.2, 9.6, 14.8], 4),
          E('torsoLo', [0.6, 9.5, 0], [8.7, 8.5, 12.6], 5),
          E('torsoLo', [0.4, 18.5, 0], [8.8, 9.0, 12.6], 5),
          E('torsoLo', [7.6, 12.0, 0], [2.4, 11.0, 6.0], 2.2, 'Bụng')]
    for s in (1, -1):
        P += [E('torsoLo', [1.4, 12.5, 11.0 * s], [5.8, 8.8, 3.0], 3.2, 'Liên sườn'),
              E('torsoLo', [-7.2, 13.5, 3.5 * s], [2.9, 10.5, 3.2], 2.6, 'Lưng dưới'),
              E('torsoLo', [-6.4, -1.2, 6.6 * s], [6.6, 8.2, 7.0], 3.0, 'Mông')]
    # upper torso (origin mid-spine)
    P += [E('torsoUp', [-0.3, 11.5, 0], [10.6, 14.5, 15.0], 5),
          E('torsoUp', [-0.9, 20.8, 0], [9.4, 6.6, 17.2], 4),
          E('torsoUp', [-8.4, 16.5, 0], [3.0, 8.5, 10.0], 3, 'Lưng')]
    for s in (1, -1):
        P += [E('torsoUp', [7.3, 16.2, 6.8 * s], [4.0, 6.6, 7.9], 2.6, 'Ngực', rot(0.2 * s)),
              E('torsoUp', [-6.2, 9.8, 11.6 * s], [3.4, 13.2, 6.0], 3.0, 'Lưng', rot(0.34 * s)),
              E('torsoUp', [-2.6, 24.6, 6.2 * s], [4.4, 3.4, 6.2], 3.0, 'Lưng', rot(-0.35 * s))]
    # neck and head
    P += [C('neck', [0, -2, 0], [0, 10, 0], 5.6, 5.0, 3.0),
          E('head', [-0.6, 1.4, 0], [9.5, 10.4, 8.3], 2.0),
          E('head', [3.0, -3.4, 0], [6.7, 7.2, 6.5], 3.0),
          E('head', [6.2, -7.4, 0], [3.0, 2.6, 3.8], 2.5),
          C('head', [8.4, 1.4, 0], [10.2, -1.9, 0], 0.8, 1.3, 0.8),
          E('head', [7.7, 3.4, 0], [1.6, 1.2, 5.4], 1.5)]
    for s in (1, -1):
        P += [E('head', [6.2, -0.8, 4.4 * s], [2.0, 1.6, 2.2], 1.5),
              E('head', [-1.0, -0.4, 8.0 * s], [2.2, 3.2, 1.1], 0.8)]
    # limbs; local Z points to the character's right for every limb, so "inner" is +Z on the left side
    for side, sk in (('L', 1), ('R', -1)):
        a1, a2, l1, l2 = 'arm' + side + '1', 'arm' + side + '2', 'leg' + side + '1', 'leg' + side + '2'
        P += [E(a1, [-0.2, 3.8, 0], [6.6, 9.8, 6.8], 2.5, 'Vai'),
              C(a1, [0, 0, 0], [0, 26, 0], 4.6, 3.8, 3.0),
              E(a1, [2.4, 14.5, 0], [3.4, 8.6, 3.4], 2.5, 'Tay trước'),
              E(a1, [-2.5, 12.0, 0], [3.4, 9.6, 3.6], 2.5, 'Tay sau'),
              E(a2, [0, 0, 0], [3.5, 3.5, 3.5], 2.5, 'none', bones={a1: 0.5, a2: 0.5}),
              C(a2, [0, 0, 0], [0, 24.3, 0], 3.8, 2.4, 2.5, 'Cẳng tay'),
              E(a2, [0.3, 6.5, 0], [4.1, 8.4, 3.7], 2.5, 'Cẳng tay'),
              C(l1, [0, 0, 0], [0, 40, 0], 7.6, 5.4, 4.0),
              E(l1, [2.8, 20.0, 0], [5.0, 15.5, 6.2], 3.0, 'Đùi trước'),
              E(l1, [-3.0, 20.5, 0], [4.8, 14.5, 5.4], 3.0, 'Đùi sau'),
              E(l1, [0.0, 12.0, 4.0 * sk], [4.6, 11.0, 4.0], 3.0),
              E(l2, [0, 0, 0], [4.6, 4.6, 4.6], 3.0, 'none', bones={l1: 0.5, l2: 0.5}),
              E(l2, [3.4, 0.5, 0], [2.0, 2.6, 2.4], 1.5),
              C(l2, [0, 0, 0], [0, 40.5, 0], 4.6, 3.1, 3.0),
              E(l2, [-2.6, 12.5, 0], [4.2, 10.5, 4.4], 3.0, 'Bắp chân')]
    return P


def body_subs():
    """shallow grooves between the abdominal segments"""
    return [E('torsoLo', [10.0, 13.0, 0], [0.75, 11.0, 0.55], 1.2, op='sub'),
            E('torsoLo', [10.1, 9.0, 0], [0.7, 0.45, 6.0], 1.0, op='sub'),
            E('torsoLo', [10.0, 15.2, 0], [0.7, 0.45, 6.0], 1.0, op='sub')]


def field(prims, subs, P):
    d = None
    for pr in prims:
        di = pr.sdf(P)
        d = di if d is None else smin(d, di, pr.k)
    for pr in subs:
        d = smax(d, -pr.sdf(P), pr.k)
    return d


# ---------------------------------------------------------------- meshing
def mesh(fn, lo, hi, h, target_faces):
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    xs, ys, zs = [lo[i] + h * np.arange(n[i]) for i in range(3)]
    vol = np.empty(n, np.float32)
    for i in range(n[0]):
        Y, Z = np.meshgrid(ys, zs, indexing='ij')
        pts = np.stack([np.full(Y.size, xs[i]), Y.ravel(), Z.ravel()], axis=1)
        vol[i] = fn(pts).reshape(n[1], n[2])
    verts, faces, _, _ = measure.marching_cubes(vol, 0.0, spacing=(h, h, h))
    verts += lo
    if target_faces and len(faces) > target_faces:
        verts, faces = fast_simplification.simplify(verts.astype(np.float32), faces.astype(np.int32), 1 - target_faces / len(faces))
    verts, faces = np.asarray(verts, float), np.asarray(faces, np.int64)
    # outward normals from the field gradient; fix winding to match
    e = 0.08
    g = np.stack([fn(verts + np.eye(3)[i] * e) - fn(verts - np.eye(3)[i] * e) for i in range(3)], axis=1)
    nrm = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    fn_ = np.cross(verts[faces[:, 1]] - verts[faces[:, 0]], verts[faces[:, 2]] - verts[faces[:, 0]])
    if np.einsum('ij,ij->i', fn_, nrm[faces].mean(axis=1)).mean() < 0:
        faces = faces[:, [0, 2, 1]]
    return verts, faces, nrm


def bounds(prims, pad=2.0):
    cs, rs = zip(*[p.bound() for p in prims])
    cs, rs = np.array(cs), np.array(rs)
    return (cs - rs[:, None]).min(axis=0) - pad, (cs + rs[:, None]).max(axis=0) + pad


def neighbours(nv, faces):
    import scipy.sparse as sp
    i = np.concatenate([faces[:, 0], faces[:, 1], faces[:, 2], faces[:, 1], faces[:, 2], faces[:, 0]])
    j = np.concatenate([faces[:, 1], faces[:, 2], faces[:, 0], faces[:, 0], faces[:, 1], faces[:, 2]])
    A = sp.coo_matrix((np.ones(len(i)), (i, j)), shape=(nv, nv)).tocsr()
    A.data[:] = 1.0
    deg = np.asarray(A.sum(axis=1)).ravel()
    return A, deg


def weights_and_muscles(verts, faces, prims, offset=0.0):
    D = np.stack([p.sdf(verts) - offset for p in prims], axis=1)          # (nv, nprim)
    Dp = np.maximum(D, 0)
    A, deg = neighbours(len(verts), faces)
    # bone weights
    wb = np.exp(-Dp / 1.7) * (Dp < 7.0)
    W = np.zeros((len(verts), len(BONES)))
    for j, p in enumerate(prims):
        for b, f in p.bones.items():
            W[:, BI[b]] += wb[:, j] * f
    for _ in range(3):
        W = 0.5 * W + 0.5 * (A @ W) / np.maximum(deg[:, None], 1)
    idx = np.argsort(-W, axis=1)[:, :4]
    top = np.take_along_axis(W, idx, axis=1)
    top[top < 0.03 * top[:, :1]] = 0
    top /= np.maximum(top.sum(axis=1, keepdims=True), 1e-9)
    # muscle regions
    wg = np.exp(-Dp / 0.55) * (Dp < 3.0)
    G = np.zeros((len(verts), len(GROUPS)))
    for j, p in enumerate(prims):
        G[:, GI[p.group]] += wg[:, j]
    for _ in range(1):
        G = 0.5 * G + 0.5 * (A @ G) / np.maximum(deg[:, None], 1)
    G /= np.maximum(G.sum(axis=1, keepdims=True), 1e-9)
    Gm = G[:, 1:]
    m_idx = np.argsort(-Gm, axis=1)[:, :2]
    m_w = np.take_along_axis(Gm, m_idx, axis=1)
    sharpen = lambda x: np.clip((x - 0.30) / 0.22, 0, 1)
    mus = np.stack([m_idx[:, 0] + 1, sharpen(m_w[:, 0]) * 255, m_idx[:, 1] + 1, sharpen(m_w[:, 1]) * 255], axis=1)
    return idx.astype(np.uint8), np.round(top * 255).astype(np.uint8), np.round(mus).astype(np.uint8)


# ---------------------------------------------------------------- shorts, hands, shoes, hair
def shorts_field(prims):
    oL, BL = frame('legL1')
    oR, BR = frame('legR1')
    oP, BP = frame('torsoLo')

    def fn(P):
        body = field(prims, [], P)
        yL = (P - oL) @ BL[:, 1]
        yR = (P - oR) @ BR[:, 1]
        yLeg = np.where(P[:, 2] > 0, yL, yR)
        off = 1.0 + 0.9 * np.clip(yLeg / 12.0, 0, 1)
        waist = (P - oP) @ BP[:, 1] - 10.0
        hem = yLeg - 12.0
        return np.maximum(body - off, np.maximum(waist, hem))
    return fn


def local_field(prims, k=1.0):
    def fn(P):
        d = None
        for pr in prims:
            di = pr.sdf(P)
            d = di if d is None else smin(d, di, pr.k)
        return d
    return fn


def L(kind, params, k=1.0, R=None):
    return Prim(kind, None, params, k, R=R, space='local')


def hand_prims(sk):
    # hand frame: Y toward the fingers, X = thumb side, palm faces +Z on the left hand and -Z on the right
    return [L('cone', {'a': [0, -1.2, 0], 'b': [0, 1.6, 0], 'ra': 2.4, 'rb': 2.7}, 1.0),
            L('ell', {'c': np.array([0, 4.4, 0.0]), 'r': [3.7, 4.2, 1.55]}, 1.2),
            L('ell', {'c': np.array([-0.3, 9.6, 0.35 * sk]), 'r': [3.3, 3.7, 1.25]}, 1.0),
            L('cone', {'a': [2.9, 2.0, 0.7 * sk], 'b': [4.5, 6.2, 1.7 * sk], 'ra': 1.2, 'rb': 0.95}, 0.9)]


def shoe_prims():
    # foot frame: Y from the ankle toward the ball of the foot (18 degrees below horizontal), X = top of the foot.
    # Shapes are written in a flat frame (u forward, v up, w sideways) and converted to the foot frame.
    t = math.radians(18)
    c, s = math.cos(t), math.sin(t)
    R = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1.0]])        # ellipsoid axes: v (height), u (length), w (width)
    fl = lambda u, v, w=0.0: np.array([u * s + v * c, u * c - v * s, w])
    upper = [L('ell', {'c': fl(-3.4, -4.6), 'r': [5.0, 5.4, 4.6]}, 2.0, R),
             L('ell', {'c': fl(4.6, -5.0), 'r': [4.4, 8.4, 4.8]}, 2.0, R),
             L('ell', {'c': fl(13.2, -6.7), 'r': [2.9, 6.4, 4.6]}, 2.0, R),
             L('cone', {'a': list(fl(-1.2, -3.0)), 'b': list(fl(-0.6, 2.2)), 'ra': 4.7, 'rb': 4.3}, 2.0)]
    sole = [L('box', {'c': fl(5.6, -8.55), 'b': np.array([1.15, 13.4, 4.9]), 'r': 1.0}, 1.0, R)]
    return upper, sole


def hair_prims():
    return [L('ell', {'c': np.array([-0.9, 2.0, 0]), 'r': [10.1, 10.85, 8.85]}, 1.5),
            L('ell', {'c': np.array([4.2, 9.6, 0]), 'r': [4.6, 2.2, 6.6]}, 1.5)]


def clip_hair(fn):
    def g(P):
        cut = (0.2 + 0.5 * P[:, 0]) - P[:, 1]
        return np.maximum(fn(P), cut)
    return g


# ---------------------------------------------------------------- export
def b64(a):
    return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode('ascii')


def pack(verts, faces, nrm, extra=None):
    out = {'n': int(len(verts)),
           'pos': b64(np.round(verts * 100).astype(np.int16)),
           'nrm': b64(np.round(nrm * 127).astype(np.int8)),
           'idx': b64(faces.astype(np.uint16 if len(verts) < 65536 else np.uint32)),
           'idx32': bool(len(verts) >= 65536)}
    if extra:
        out.update(extra)
    return out


def main():
    t0 = time.time()
    prims, subs = body_prims(), body_subs()
    h = Q[0]
    lo, hi = bounds(prims)
    bf = lambda P: field(prims, subs, P)
    bv, bfaces, bn = mesh(bf, lo, hi, h, Q[1])
    bi, bw, bm = weights_and_muscles(bv, bfaces, prims)
    print(f'body: {len(bv)} verts, {len(bfaces)} tris ({time.time() - t0:.1f}s)')
    sf = shorts_field(prims)
    oP, BP = frame('torsoLo')
    slo, shi = oP - np.array([16, 34, 22]), oP + np.array([16, 14, 22])
    sv, sfaces, sn = mesh(sf, slo, shi, h, Q[2])
    si, sw, sm = weights_and_muscles(sv, sfaces, prims, offset=1.6)
    print(f'shorts: {len(sv)} verts, {len(sfaces)} tris ({time.time() - t0:.1f}s)')
    data = {'bones': BONES, 'groups': GROUPS, 'rest': REST,
            'body': pack(bv, bfaces, bn, {'skinIdx': b64(bi), 'skinW': b64(bw), 'mus': b64(bm)}),
            'shorts': pack(sv, sfaces, sn, {'skinIdx': b64(si), 'skinW': b64(sw), 'mus': b64(sm)}),
            'rigid': []}
    hh = Q[3]
    for side, sk in (('L', 1), ('R', -1)):
        hp = hand_prims(sk)
        v, f, n = mesh(local_field(hp), [-4.5, -3.5, -4], [6.5, 14.5, 4], hh, Q[4])
        data['rigid'].append({'name': 'hand' + side, 'bone': 'arm' + side + '3', 'mat': 'skin', **pack(v, f, n)})
        up, so = shoe_prims()
        v, f, n = mesh(local_field(up), [-13, -11, -6.5], [10, 24, 6.5], hh * 1.6, Q[5])
        data['rigid'].append({'name': 'shoe' + side, 'bone': 'leg' + side + '3', 'mat': 'shoe', **pack(v, f, n)})
        v, f, n = mesh(local_field(so), [-13, -10, -6.5], [1, 24, 6.5], hh * 1.6, Q[6])
        data['rigid'].append({'name': 'sole' + side, 'bone': 'leg' + side + '3', 'mat': 'sole', **pack(v, f, n)})
    v, f, n = mesh(clip_hair(local_field(hair_prims())), [-13, -9, -11], [11, 14.5, 11], hh * 1.6, Q[7])
    data['rigid'].append({'name': 'hair', 'bone': 'head', 'mat': 'hair', **pack(v, f, n)})
    js = 'window.CHAR_DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(OUT, 'w', encoding='utf8').write(js)
    print(f'wrote {OUT}: {len(js) / 1024:.0f} kB in {time.time() - t0:.1f}s')


if __name__ == '__main__':
    main()
