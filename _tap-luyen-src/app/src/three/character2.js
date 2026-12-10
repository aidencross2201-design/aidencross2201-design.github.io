// Sculpted, skinned character built from window.CHAR_DATA (made by sculpt/sculpt.py).
// One smooth body mesh bound to the rig's bones; muscle regions are coloured through vertex colours.
import { Group, Bone, Skeleton, SkinnedMesh, Mesh, BufferGeometry, BufferAttribute, Uint16BufferAttribute, Float32BufferAttribute, MeshStandardMaterial, Matrix4, Vector3, Color, SphereGeometry } from 'three';

const COLORS = { skin: '#B0714D', shorts: '#4B5058', shoe: '#2F6BD3', sole: '#F3F4F6', hair: '#2A1D16', eye: '#1E130D', lip: '#8C4F3E', red: '#E01B17', pink: '#FF8A62' };

function bytes(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

function geometry(m) {
  const p16 = new Int16Array(bytes(m.pos).buffer), pos = new Float32Array(p16.length);
  for (let i = 0; i < p16.length; i++) pos[i] = p16[i] / 100;
  const n8 = new Int8Array(bytes(m.nrm).buffer), nrm = new Float32Array(n8.length);
  for (let i = 0; i < n8.length; i++) nrm[i] = n8[i] / 127;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nrm, 3));
  const ib = bytes(m.idx).buffer;
  g.setIndex(new BufferAttribute(m.idx32 ? new Uint32Array(ib) : new Uint16Array(ib), 1));
  if (m.skinIdx) {
    g.setAttribute('skinIndex', new Uint16BufferAttribute(Uint16Array.from(bytes(m.skinIdx)), 4));
    const w = bytes(m.skinW), wf = new Float32Array(w.length);
    for (let i = 0; i < w.length; i++) wf[i] = w[i] / 255;
    g.setAttribute('skinWeight', new Float32BufferAttribute(wf, 4));
    g.setAttribute('color', new Float32BufferAttribute(new Float32Array(m.n * 3), 3));
    g.userData.mus = bytes(m.mus);
  }
  return g;
}

export function buildCharacter() {
  const D = window.CHAR_DATA;
  const root = new Group();
  const std = (color, roughness, extra = {}) => new MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
  const mats = {
    body: std('#ffffff', 0.5, { vertexColors: true }),
    shorts: std('#ffffff', 0.78, { vertexColors: true }),
    skin: std(COLORS.skin, 0.5), shoe: std(COLORS.shoe, 0.45), sole: std(COLORS.sole, 0.6), hair: std(COLORS.hair, 0.85),
    eye: std(COLORS.eye, 0.3), lip: std(COLORS.lip, 0.6),
  };
  // bones: flat list, each placed directly from the rig's frames
  const bones = D.bones.map(name => { const b = new Bone(); b.name = name; root.add(b); return b; });
  const byName = Object.fromEntries(bones.map(b => [b.name, b]));
  const m4 = new Matrix4(), vx = new Vector3(), vy = new Vector3(), vz = new Vector3();
  const basis = f => m4.clone().makeBasis(vx.set(...f.X), vy.set(...f.Y), vz.set(...f.Z)).setPosition(f.o[0], f.o[1], f.o[2]);
  const inverses = D.bones.map(name => basis(D.rest[name]).invert());
  const skeleton = new Skeleton(bones, inverses);
  const skinned = [];
  for (const [key, mat] of [['body', mats.body], ['shorts', mats.shorts]]) {
    const mesh = new SkinnedMesh(geometry(D[key]), mat);
    mesh.bind(skeleton, new Matrix4());
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.userData.base = new Color(key === 'body' ? COLORS.skin : COLORS.shorts);
    root.add(mesh); skinned.push(mesh);
  }
  for (const r of D.rigid) {
    const mesh = new Mesh(geometry(r), mats[r.mat]);
    mesh.castShadow = true; mesh.receiveShadow = true;
    byName[r.bone].add(mesh);
  }
  // face details on the head bone
  const sph = new SphereGeometry(1, 16, 12);
  const dot = (mat, c, s, parent = byName.head) => { const m = new Mesh(sph, mat); m.position.set(...c); m.scale.set(...s); parent.add(m); return m; };
  for (const k of [1, -1]) {
    dot(mats.eye, [8.05, 1.0, 3.2 * k], [0.55, 0.8, 0.95]);
    const brow = dot(mats.hair, [8.55, 3.55, 3.3 * k], [0.45, 0.45, 1.9]); brow.rotation.x = -0.12 * k;
  }
  dot(mats.lip, [8.95, -5.4, 0], [0.35, 0.35, 1.9]);

  const red = new Color(COLORS.red), pink = new Color(COLORS.pink), tmp = new Color();
  function highlight(primary = [], secondary = []) {
    const P = D.groups.map(g => primary.includes(g)), S = D.groups.map(g => secondary.includes(g));
    for (const mesh of skinned) {
      const mus = mesh.geometry.userData.mus, col = mesh.geometry.attributes.color, base = mesh.userData.base;
      for (let i = 0; i < col.count; i++) {
        const g1 = mus[i * 4], w1 = mus[i * 4 + 1] / 255, g2 = mus[i * 4 + 2], w2 = mus[i * 4 + 3] / 255;
        let pr = (P[g1] ? w1 : 0) + (P[g2] ? w2 : 0), se = (S[g1] ? w1 : 0) + (S[g2] ? w2 : 0);
        pr = Math.min(1, pr); se = Math.min(1 - pr, se);
        tmp.copy(base).multiplyScalar(1 - pr - se).add(red.clone().multiplyScalar(pr)).add(pink.clone().multiplyScalar(se));
        col.setXYZ(i, tmp.r, tmp.g, tmp.b);
      }
      col.needsUpdate = true;
    }
  }
  function apply({ F }) {
    for (const b of bones) {
      const f = F[b.name];
      if (!f) continue;
      b.position.set(f.o[0], f.o[1], f.o[2]);
      b.quaternion.setFromRotationMatrix(m4.makeBasis(vx.set(...f.X), vy.set(...f.Y), vz.set(...f.Z)));
    }
  }
  highlight();
  return { root, apply, highlight, bones: byName };
}
