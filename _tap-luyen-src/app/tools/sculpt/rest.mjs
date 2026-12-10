// Writes the bone frames of the rest pose (A-pose) used to sculpt and bind the character.
import fs from 'fs';
const src = fs.readFileSync(new URL('../../src/three/rig3d.js', import.meta.url), 'utf8');
const { solve } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
export const REST_POSE = {
  pelvis: [0, 94, 0], torso: 90, head: 90, bend: 0,
  legL: { fk: [-90, -90, -18], dz: [0.07, 0, 0] }, legR: { fk: [-90, -90, -18], dz: [0.07, 0, 0] },
  armL: { fk: [-90, -90, -90], dz: [0.62, 0.62, 0.62] }, armR: { fk: [-90, -90, -90], dz: [0.62, 0.62, 0.62] },
};
const { J, F } = solve(REST_POSE);
const out = {};
for (const [k, f] of Object.entries(F)) out[k] = { o: f.o, X: f.X, Y: f.Y, Z: f.Z };
fs.writeFileSync(new URL('./rest.json', import.meta.url), JSON.stringify({ frames: out, joints: J }, null, 1));
console.log('bones:', Object.keys(out).join(' '), '| head top ~', (J.head[1] + 11).toFixed(1), 'cm');
