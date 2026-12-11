// Equipment shown with the coach: mat, chair, wall, doorway with a pull-up bar, open door seen edge-on, low bar, step,
// towels under the heels, parallettes, resistance band, towel, dumbbell. Each move says which ones it needs and where (see moves.js); bands and towels follow the hands.
import { Group, Mesh, BoxGeometry, CylinderGeometry, MeshStandardMaterial, TubeGeometry, CatmullRomCurve3, Vector3, SphereGeometry, BufferGeometry, Float32BufferAttribute, DoubleSide } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const mat = (color, roughness = 0.8, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
const M = {
  mat: mat('#8D8883', 0.95), wood: mat('#B98D63', 0.7), woodDark: mat('#8A6545', 0.75), steel: mat('#9AA1A9', 0.35, 0.7),
  wall: mat('#EBDDCB', 0.95), trim: mat('#F6F0E8', 0.8), door: mat('#D9C2A4', 0.8), grip: mat('#2B2B2B', 0.6),
  band: mat('#2F9E6E', 0.55), towel: mat('#E8E1D6', 0.95), iron: mat('#3A3D42', 0.45, 0.5),
};
M.towel.side = DoubleSide;
// a flat strip along a curve (a towel held at both ends): width w, the flat side kept as upright as possible
function ribbon(curve, w, n = 48, ref = [0, 1, 0]) {
  const pos = [], idx = [];
  const up = new Vector3(ref[0], ref[1], ref[2]).normalize();
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = curve.getPointAt(t), d = curve.getTangentAt(t);
    const side = new Vector3().crossVectors(d, up);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    const across = new Vector3().crossVectors(side.normalize(), d).normalize();     // across the strip, towards ref
    // bunched up in the fists at both ends
    const half = w / 2 * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * 1.15 - 0.075))));
    const a = p.clone().addScaledVector(across, half), b = p.clone().addScaledVector(across, -half);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    if (i < n) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function box(w, h, d, m, x = 0, y = 0, z = 0, r = 0) {
  const g = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new BoxGeometry(w, h, d);
  const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
function cyl(r, len, m, axis = 'y') {
  const o = new Mesh(new CylinderGeometry(r, r, len, 20), m);
  if (axis === 'x') o.rotation.z = Math.PI / 2; if (axis === 'z') o.rotation.x = Math.PI / 2;
  o.castShadow = true; o.receiveShadow = true; return o;
}

// local frames: x to the right of the object's front, y up, z towards its front; `at` is a point on the floor
function makeMat() { const g = new Group(); g.add(box(61, 0.8, 173, M.mat, 0, -0.4, 0, 0.35)); return g; }
function makeChair() {
  // seat 46 cm high, 42 x 40 cm; backrest on the back edge (-z)
  const g = new Group();
  g.add(box(42, 3, 40, M.wood, 0, 44.5, 0, 0.8));
  for (const x of [-18.5, 18.5]) for (const z of [-17.5, 17.5]) g.add(box(3, 43, 3, M.woodDark, x, 21.5, z));
  for (const x of [-18.5, 18.5]) g.add(box(3, 42, 3, M.woodDark, x, 67, -18.5));
  g.add(box(40, 9, 2.4, M.wood, 0, 82, -18.5, 0.8));
  g.add(box(40, 2, 2, M.woodDark, 0, 12, 17.5)); g.add(box(40, 2, 2, M.woodDark, 0, 12, -17.5));
  return g;
}
function makeWall() {
  // the wall's face is the plane z = 0, facing +z
  const g = new Group();
  g.add(box(300, 250, 10, M.wall, 0, 125, -5));
  g.add(box(300, 8, 1.6, M.trim, 0, 4, 0.8));
  return g;
}
function makeDoor() {
  // doorway 82 cm wide, 210 cm high in a wall whose face is z = 0; pull-up bar inside the top of the frame
  const g = new Group();
  const w = 82, h = 210, side = 110;
  for (const k of [-1, 1]) {
    const wall = box(side, 250, 10, M.wall, k * (w / 2 + side / 2 + 4), 125, -5);
    wall.name = 'side'; wall.userData.k = k; g.add(wall);
  }
  g.add(box(w + 8, 250 - h - 4, 10, M.wall, 0, h + 4 + (250 - h - 4) / 2, -5));
  for (const x of [-(w / 2 + 2), w / 2 + 2]) g.add(box(4, h + 4, 12, M.trim, x, (h + 4) / 2, -5));
  g.add(box(w + 8, 4, 12, M.trim, 0, h + 2, -5));
  const bar = new Group();
  const tube = cyl(1.6, w + 2, M.steel, 'x'); bar.add(tube);
  for (const x of [-w / 2 + 6, w / 2 - 6]) { const gr = cyl(1.9, 12, M.grip, 'x'); gr.position.x = x; bar.add(gr); }
  bar.position.set(0, 0, 0); bar.name = 'bar';
  g.add(bar); g.userData.bar = bar;
  // door leaf (closed), with a handle on the front side; hidden unless asked for
  const leaf = new Group();
  leaf.add(box(w - 2, h - 2, 4, M.door, 0, (h - 2) / 2, -5));
  const handle = cyl(1.1, 12, M.steel, 'x'); handle.position.set(w / 2 - 12, 100, 1.5); leaf.add(handle);
  const knob = new Mesh(new SphereGeometry(2.2, 14, 10), M.steel); knob.position.set(w / 2 - 7, 100, -1); leaf.add(knob);
  g.add(leaf); g.userData.leaf = leaf;
  return g;
}
function makeDoorEdge() {
  // an open door seen edge-on: its free edge at z = 0 (facing -z), the leaf running away along +z,
  // lever handles on both faces near the edge (y = 100), part of the wall at the hinge end
  const g = new Group();
  const w = 82, h = 205;
  g.add(box(4, h, w, M.door, 0, h / 2, w / 2));
  for (const k of [-1, 1]) {
    const neck = cyl(0.9, 5, M.steel, 'x'); neck.position.set(k * 4.5, 100, 6); g.add(neck);
    const lever = cyl(1.1, 12, M.steel, 'z'); lever.position.set(k * 7, 100, 11); g.add(lever);
    const rose = cyl(2.6, 1, M.steel, 'x'); rose.position.set(k * 2.4, 100, 6); g.add(rose);
  }
  g.add(box(10, 250, 120, M.wall, 0, 125, w + 6 + 60));
  return g;
}
function makeLowBar() {
  // a bar between two sturdy supports, height set by the move (default 95 cm)
  const g = new Group();
  const bar = cyl(1.6, 120, M.steel, 'x'); bar.name = 'lowbar'; g.add(bar);
  for (const x of [-62, 62]) {
    const post = box(5, 100, 5, M.iron, x, 50, 0); post.name = 'post'; g.add(post);
    g.add(box(8, 3, 50, M.iron, x, 1.5, 0));
  }
  g.userData.bar = bar;
  return g;
}
function makeStep() {
  // the bottom stair or a sturdy low box, 70 x 18 x 32 cm, centred on `at`
  const g = new Group();
  g.add(box(70, 18, 32, M.wood, 0, 9, 0, 0.8));
  return g;
}
function makeParallettes() {
  // a pair of low push-up handles (grip 13 cm up, 30 cm long, running along z); w: distance between their centres
  const g = new Group();
  for (const k of [-1, 1]) {
    const u = new Group(); u.name = 'unit'; u.userData.k = k;
    const grip = cyl(1.6, 30, M.woodDark, 'z'); grip.position.y = 13; u.add(grip);
    for (const z of [-13, 13]) { u.add(box(3, 12, 3, M.wood, 0, 6.5, z, 0.6)); u.add(box(10, 1.6, 6, M.wood, 0, 0.8, z, 0.5)); }
    g.add(u);
  }
  return g;
}
function makePad() { const g = new Group(); g.add(box(22, 1.2, 17, M.towel, 0, 0.6, 0, 0.5)); return g; }   // folded towel on the floor
function makeDumbbell() {
  const g = new Group();
  const h = cyl(1.6, 14, M.iron, 'x'); g.add(h);
  for (const x of [-9, 9]) { const p = cyl(6.5, 4, M.iron, 'x'); p.position.x = x; g.add(p); }
  return g;
}

export function buildProps(scene) {
  const all = {
    mat: makeMat(), chair: makeChair(), wall: makeWall(), door: makeDoor(), doorEdge: makeDoorEdge(), lowbar: makeLowBar(), dumbbell: makeDumbbell(),
    step: makeStep(), pad1: makePad(), pad2: makePad(), parallettes: makeParallettes(),
  };
  for (const o of Object.values(all)) { o.visible = false; scene.add(o); }
  // band and towel: rebuilt along the points given each frame
  const flex = { band: { mesh: null, r: 0.55, m: M.band }, towel: { mesh: null, r: 1.6, m: M.towel } };
  function setFlex(name, spec) {
    const f = flex[name];
    // a list of points, or { pts, ref } where ref is the direction the towel's width leans towards (default up)
    const pts = spec && !Array.isArray(spec) ? spec.pts : spec, ref = (spec && spec.ref) || [0, 1, 0];
    if (f.mesh) { scene.remove(f.mesh); f.mesh.geometry.dispose(); f.mesh = null; }
    if (!pts || pts.length < 2) return;
    const curve = new CatmullRomCurve3(pts.map(p => new Vector3(p[0], p[1], p[2])), false, 'centripetal');
    const geo = name === 'towel' ? ribbon(curve, 11, 48, ref) : new TubeGeometry(curve, Math.min(64, 12 * (pts.length - 1)), f.r, 8, false);
    f.mesh = new Mesh(geo, f.m); f.mesh.castShadow = true; f.mesh.scale.set(1, 1, 1);
    scene.add(f.mesh);
  }
  // spec: { mat: { at, yaw } | true, chair: {..}, wall: {..}, door: { at, yaw, bar: height, leaf: true }, lowbar: { at, yaw, h },
  //         step: { at, yaw, h }, parallettes: { at, w }, pads: [[x, y, z], [x, y, z]] (towels under the heels), dumbbell: { at, rot: [x, y, z] },
  //         band: [[x, y, z], ...], towel: [[x, y, z], ...] or { pts, ref } }
  function set(spec = {}) {
    const pads = spec.pads || [];
    spec = { ...spec, pad1: pads[0] && { at: pads[0] }, pad2: pads[1] && { at: pads[1] } };
    for (const [name, o] of Object.entries(all)) {
      const s = spec[name];
      o.visible = !!s;
      if (!s) continue;
      const v = s === true ? {} : s;
      const at = v.at || [0, 0, 0];
      o.position.set(at[0], at[1], at[2]);
      o.rotation.set(0, (v.yaw || 0) * Math.PI / 180, 0);
      if (name === 'door') {
        o.userData.bar.visible = v.bar !== undefined && v.bar !== false;
        if (o.userData.bar.visible) o.userData.bar.position.set(0, v.bar, v.barZ ?? 6);
        o.userData.leaf.visible = !!v.leaf;
        // narrower wall beside the doorway, so that a camera from the side still sees the coach
        const side = v.side || 110;
        for (const c of o.children) if (c.name === 'side') { c.scale.x = side / 110; c.position.x = c.userData.k * (82 / 2 + side / 2 + 4); }
      }
      if (name === 'lowbar') {
        const h = v.h || 95;
        o.userData.bar.position.y = h;
        for (const c of o.children) if (c.name === 'post') { c.scale.y = (h + 4) / 100; c.position.y = (h + 4) / 2; }
      }
      if (name === 'step') o.scale.y = (v.h || 18) / 18;
      if (name === 'parallettes') for (const c of o.children) c.position.x = c.userData.k * (v.w || 46) / 2;
      if (name === 'dumbbell' && v.rot) o.rotation.set(...v.rot.map(a => a * Math.PI / 180));
    }
    setFlex('band', spec.band);
    setFlex('towel', spec.towel);
  }
  return { set, all };
}
