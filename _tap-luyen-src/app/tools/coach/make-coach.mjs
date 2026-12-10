// Build src/three/coach.glb, the coach character, from a Microsoft Rocketbox avatar (MIT licence).
//   node tools/coach/make-coach.mjs <input.glb> [output.glb]
// Input: the web tier of the GLB conversion on Hugging Face, for example
//   https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb/resolve/main/objects/sports-male-04/sports-male-04.glb
// Steps: drop the 175 face blend shapes (not used, they are most of the mesh data), scale the 2048 px textures
// down (colour 1024 px, normal maps 1024 px body and 512 px head) as WebP, then meshopt-compress the geometry.
// Needs @gltf-transform/core, extensions, functions, meshoptimizer and sharp in node_modules.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress, meshopt, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';

const [input, output = new URL('../../src/three/coach.glb', import.meta.url).pathname] = process.argv.slice(2);
if (!input) { console.error('usage: node tools/coach/make-coach.mjs <input.glb> [output.glb]'); process.exit(1); }
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();

for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) for (const t of prim.listTargets()) { prim.removeTarget(t); t.dispose(); }
  mesh.setWeights([]);
}
for (const tex of root.listTextures()) {
  const n = tex.getName() || tex.getURI();
  tex.setName(n.replace(/\.tga$/, ''));
}
await doc.transform(
  prune(), dedup(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, slots: /^baseColorTexture$/, resize: [1024, 1024] }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, pattern: /body_normal/, resize: [1024, 1024] }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, pattern: /head_normal/, resize: [512, 512] }),
  quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
root.getAsset().generator = 'tap-luyen make-coach.mjs (glTF-Transform)';
const glb = await io.writeBinary(doc);
fs.writeFileSync(output, glb);
console.log('wrote', output, (glb.byteLength / 1024).toFixed(0), 'KB');
