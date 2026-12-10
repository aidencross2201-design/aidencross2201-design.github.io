// The coach: loads coach.glb (Microsoft Rocketbox avatar, MIT licence: src/three/LICENSE-rocketbox.txt, shipped in
// the app as licenses/rocketbox.txt and named in Settings),
// switches on shadows and adds the muscle highlight (main muscles red, helping muscles orange) to its materials.
import { Vector3, Color, Float32BufferAttribute } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Rig } from './rig.js';

export const GROUPS = ['Ngực', 'Vai', 'Tay sau', 'Tay trước', 'Cẳng tay', 'Lưng', 'Lưng dưới', 'Bụng', 'Liên sườn', 'Mông', 'Đùi trước', 'Đùi sau', 'Bắp chân'];
const RED = new Color('#D8261C'), ORANGE = new Color('#FF8A3D');

function addHighlight(material) {
  material.onBeforeCompile = sh => {
    sh.uniforms.hlRed = { value: RED }; sh.uniforms.hlOrange = { value: ORANGE };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 hl;\nvarying vec2 vHl;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHl = hl;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 hlRed;\nuniform vec3 hlOrange;\nvarying vec2 vHl;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n'
        + 'float hlP = clamp(vHl.x, 0.0, 1.0), hlS = clamp(vHl.y, 0.0, 1.0);\n'
        + 'diffuseColor.rgb = mix(diffuseColor.rgb, hlRed, hlP * 0.8);\n'
        + 'diffuseColor.rgb = mix(diffuseColor.rgb, hlOrange, hlS * 0.72);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n'
        + 'totalEmissiveRadiance += hlRed * hlP * 0.2 + hlOrange * hlS * 0.15;');
  };
  material.customProgramCacheKey = () => 'coach-hl';
  material.needsUpdate = true;
}

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const band = (lo, hi, x, soft = 3) => sstep(lo - soft, lo + soft, x) * (1 - sstep(hi - soft, hi + soft, x));

// Weight of every muscle group at a rest-pose vertex p (cm), from its position and the bone that moves it most.
function regionWeights(p, bone, R) {
  const w = {};
  const ax = Math.abs(p.x), side = p.x >= 0 ? 'L' : 'R';
  const torso = /^(Pelvis|Spine|Spine1|Spine2|Neck|L_Clavicle|R_Clavicle)$/.test(bone);
  const zAxis = R.Spine2.z;
  const front = sstep(zAxis + 1, zAxis + 6, p.z), back = sstep(zAxis - 1, zAxis - 6, p.z);
  const sho = R[side + '_UpperArm'], hipY = R.Pelvis.y, s1 = R.Spine1.y, s2 = R.Spine2.y, neck = R.Neck.y;
  // side of a limb segment: + in front of the bone line, - behind it
  const limb = (a, b) => {
    const A = R[side + '_' + a], B = R[side + '_' + b], ab = B.clone().sub(A);
    const t = Math.min(1, Math.max(0, p.clone().sub(A).dot(ab) / ab.lengthSq()));
    return { t, dz: p.z - (A.z + ab.z * t) };
  };
  const dSho = p.distanceTo(sho);
  w['Vai'] = (1 - sstep(8, 12.5, dSho)) * sstep(sho.y - 13, sho.y - 7, p.y) * (/UpperArm|Clavicle|Spine2|Neck/.test(bone) ? 1 : 0);
  w['Ngực'] = torso ? band(s2 - 14, sho.y + 2, p.y) * front * sstep(zAxis + 5, zAxis + 8, p.z) * (1 - sstep(sho.x - 3, sho.x + 1, ax)) * (1 - w['Vai']) : 0;
  if (/UpperArm/.test(bone)) {
    const { dz } = limb('UpperArm', 'Forearm');
    const away = sstep(6, 10, dSho);
    w['Tay sau'] = sstep(0.2, -2.2, dz) * away;
    w['Tay trước'] = sstep(-0.2, 2.2, dz) * away;
  }
  w['Cẳng tay'] = /Forearm/.test(bone) ? 1 : 0;
  w['Lưng'] = torso ? Math.max(
    band(s1 - 10, neck + 4, p.y) * back * sstep(zAxis - 4, zAxis - 7, p.z),
    band(s1 - 8, s2 + 2, p.y) * sstep(11, 15, ax) * (1 - sstep(zAxis + 1, zAxis + 4, p.z))) * (1 - w['Vai'] * 0.6) : 0;
  w['Lưng dưới'] = torso ? band(hipY + 3, s1 - 6, p.y) * back * sstep(zAxis - 3, zAxis - 6.5, p.z) * (1 - sstep(11, 14, ax)) : 0;
  w['Bụng'] = torso ? band(hipY + 2, s2 - 12, p.y) * front * sstep(zAxis + 5, zAxis + 8, p.z) * (1 - sstep(8.5, 11.5, ax)) : 0;
  w['Liên sườn'] = torso ? band(hipY + 4, s2 - 8, p.y) * sstep(8.5, 12, ax) * sstep(zAxis - 6, zAxis - 2, p.z) * (1 - w['Bụng']) : 0;
  w['Mông'] = /Pelvis|Spine$|Thigh/.test(bone) ? band(hipY - 22, hipY + 9, p.y) * sstep(-3, -7, p.z) * (1 - sstep(16, 19, ax)) : 0;
  if (/Thigh/.test(bone)) {
    const { dz, t } = limb('Thigh', 'Calf');
    const below = 1 - sstep(0.85, 0.97, t);
    w['Đùi trước'] = sstep(-0.5, 2, dz) * below;
    w['Đùi sau'] = sstep(0.5, -2, dz) * below * (1 - w['Mông']);
  }
  if (/Calf/.test(bone)) {
    const { dz, t } = limb('Calf', 'Foot');
    w['Bắp chân'] = sstep(0.5, -1.5, dz) * band(0.05, 0.75, t, 0.08);
  }
  return w;
}

export async function loadCoach(url) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const scene = gltf.scene;
  scene.scale.setScalar(100);                      // the file is in metres, the app works in cm
  const meshes = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    if (o.isSkinnedMesh) { meshes.push(o); addHighlight(o.material); }
  });
  scene.updateMatrixWorld(true);
  const rig = new Rig(scene);
  // muscle groups per vertex, worked out once in the rest pose, then smoothed over the mesh so the edges are soft
  const p = new Vector3();
  for (const mesh of meshes) {
    const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const n = pos.count, bones = mesh.skeleton.bones;
    let W = new Float32Array(n * GROUPS.length);
    for (let i = 0; i < n; i++) {
      mesh.getVertexPosition(i, p); p.applyMatrix4(mesh.matrixWorld);
      let best = 0, bw = -1;
      for (let k = 0; k < 4; k++) { const wt = sw.getComponent(i, k); if (wt > bw) { bw = wt; best = si.getComponent(i, k); } }
      const r = regionWeights(p, bones[best].name.replace(/^Bip01_?/, ''), rig.R);
      GROUPS.forEach((gname, j) => { W[i * GROUPS.length + j] = r[gname] || 0; });
    }
    // neighbours over triangles, plus vertices that share a position (texture seams)
    const nb = Array.from({ length: n }, () => []);
    const idx = g.index.array;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      nb[a].push(b, c); nb[b].push(a, c); nb[c].push(a, b);
    }
    const key = new Map();
    for (let i = 0; i < n; i++) {
      const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
      if (key.has(k)) { const j = key.get(k); nb[i].push(j); nb[j].push(i); } else key.set(k, i);
    }
    const G = GROUPS.length;
    for (let it = 0; it < 3; it++) {
      const out = new Float32Array(W.length);
      for (let i = 0; i < n; i++) for (let j = 0; j < G; j++) {
        let s = W[i * G + j] * 2, c = 2;
        for (const q of nb[i]) { s += W[q * G + j]; c++; }
        out[i * G + j] = s / c;
      }
      W = out;
    }
    g.userData.groups = W;
    g.setAttribute('hl', new Float32BufferAttribute(new Float32Array(n * 2), 2));
  }
  function highlight(primary = [], secondary = []) {
    const P = GROUPS.map(gname => primary.includes(gname)), S = GROUPS.map(gname => secondary.includes(gname));
    for (const mesh of meshes) {
      const W = mesh.geometry.userData.groups, a = mesh.geometry.attributes.hl, G = GROUPS.length;
      for (let i = 0; i < a.count; i++) {
        let pr = 0, se = 0;
        for (let j = 0; j < G; j++) { const v = W[i * G + j]; if (P[j]) pr = Math.max(pr, v); else if (S[j]) se = Math.max(se, v); }
        pr = Math.min(1, pr * 1.15); se = Math.min(1 - pr, se * 1.15);
        a.setXY(i, pr, se);
      }
      a.needsUpdate = true;
    }
  }
  rig.meshes = meshes;
  return { root: scene, rig, highlight, meshes };
}
