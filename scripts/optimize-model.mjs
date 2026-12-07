// Ham bir GLB dosyasını showroom için iki sürüme dönüştürür:
//   <ad>.glb         -> hafif sürüm (showroom sahnesi)
//   <ad>.detail.glb  -> ayrıntılı sürüm (yakın inceleme)
// Kullanım: node scripts/optimize-model.mjs <girdi.glb> <ad> [--ratio 0.35]
// Çıktılar public/models/ altına yazılır; önce/sonra ölçümleri docs/optimizasyon-olcumleri.json dosyasına eklenir.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, meshopt, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const [input, name, ...rest] = process.argv.slice(2);
if (!input || !name) {
  console.error('Kullanım: node scripts/optimize-model.mjs <girdi.glb> <ad> [--ratio 0.35]');
  process.exit(1);
}
const ratioArg = rest.indexOf('--ratio');
const ratio = ratioArg >= 0 ? Number(rest[ratioArg + 1]) : 0.35;

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
  'meshopt.decoder': MeshoptDecoder,
});

function stats(doc) {
  let triangles = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      const pos = prim.getAttribute('POSITION');
      triangles += (idx ? idx.getCount() : pos.getCount()) / 3;
    }
  const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  const { min, max } = getBounds(scene);
  return {
    ucgen: Math.round(triangles),
    doku: doc.getRoot().listTextures().length,
    olcu_m: max.map((v, i) => +(v - min[i]).toFixed(3)),
    malzemeler: doc.getRoot().listMaterials().map((m) => m.getName()),
  };
}

async function build(maxTexture, simplifyRatio) {
  const doc = await io.read(input);
  await doc.transform(
    dedup(),
    prune(),
    weld(),
    ...(simplifyRatio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio: simplifyRatio, error: 0.002 })] : []),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [maxTexture, maxTexture], quality: 80 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  return doc;
}

const outDir = path.resolve('public/models');
fs.mkdirSync(outDir, { recursive: true });
const before = { boyut_kb: Math.round(fs.statSync(input).size / 1024), ...stats(await io.read(input)) };

const light = await build(1024, ratio);
const lightPath = path.join(outDir, `${name}.glb`);
await io.write(lightPath, light);
const detail = await build(2048, 1);
const detailPath = path.join(outDir, `${name}.detail.glb`);
await io.write(detailPath, detail);

const report = {
  model: name,
  ham: before,
  hafif: { boyut_kb: Math.round(fs.statSync(lightPath).size / 1024), ...stats(light) },
  ayrintili: { boyut_kb: Math.round(fs.statSync(detailPath).size / 1024), ...stats(detail) },
};
console.log(JSON.stringify(report, null, 2));

const logPath = path.resolve('docs/optimizasyon-olcumleri.json');
const log = fs.existsSync(logPath) ? JSON.parse(fs.readFileSync(logPath, 'utf8')) : [];
fs.writeFileSync(logPath, JSON.stringify([...log.filter((r) => r.model !== name), report], null, 2));
