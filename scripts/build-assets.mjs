// Varlık üretim hattı: assets-src/ altındaki kaynakları web için optimize eder.
//   public/models/<slug>.glb          hafif sürüm (showroom)
//   public/models/<slug>.detail.glb   ayrıntılı sürüm (inceleme stüdyosu)
//   public/textures/*.webp            mimari yüzey dokuları
//   public/hdri/*.hdr                 ortam ışığı
//   src/data/assets.json              varlık manifesti (kaynak, yazar, lisans, yapılan işlemler, ölçümler)
// Kullanım: python3 scripts/fetch-sources.py && node scripts/build-assets.mjs [--only <kimlik>]
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, meshopt, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const SRC = path.resolve('assets-src');
const OUT = path.resolve('public/models');
const cfg = JSON.parse(fs.readFileSync('scripts/assets.sources.json', 'utf8'));
const phIndex = JSON.parse(fs.readFileSync(path.join(SRC, 'polyhaven/_index.json'), 'utf8'));
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
fs.mkdirSync(OUT, { recursive: true });

// Katman başına hedefler: [renk dokusu px, diğer dokular px, üçgen sınırı]
const TIERS = {
  L: { light: [1024, 512, 25000], detail: [2048, 1024, Infinity] },
  S: { light: [512, 512, 10000], detail: [1024, 1024, Infinity] },
  D: { light: [512, 256, 12000], detail: null },
};
const COLOR_SLOTS = /^(baseColorTexture|emissiveTexture|sheenColorTexture|specularColorTexture)$/;

const slugOf = (id) => id.replace(/([a-z])([A-Z])/g, '$1-$2').replace(/_/g, '-').toLowerCase();
const kb = (file) => Math.round(fs.statSync(file).size / 1024);
const dirKb = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).reduce((s, e) => s + fs.statSync(path.join(e.parentPath, e.name)).size, 0) / 1024;

function measure(doc) {
  let triangles = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) triangles += (prim.getIndices() ?? prim.getAttribute('POSITION')).getCount() / 3;
  const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  const { min, max } = getBounds(scene);
  return { triangles: Math.round(triangles), size_m: max.map((v, i) => +(v - min[i]).toFixed(3)) };
}

async function variant(input, [colorPx, otherPx, triLimit]) {
  const doc = await io.read(input);
  // Model içine gömülü ışıklar sahneyi bozar; geçirgenlik (transmission) ek çizim geçişi gerektirir.
  // İkisi de ayıklanır; geçirgen malzemeler yarı saydam alfa karışımına çevrilir.
  for (const ext of doc.getRoot().listExtensionsUsed()) {
    if (ext.extensionName === 'KHR_lights_punctual') ext.dispose();
    if (ext.extensionName === 'KHR_materials_transmission' || ext.extensionName === 'KHR_materials_volume') {
      for (const m of doc.getRoot().listMaterials()) {
        if (m.getExtension('KHR_materials_transmission')) {
          const c = m.getBaseColorFactor();
          m.setBaseColorFactor([c[0], c[1], c[2], 0.32]).setAlphaMode('BLEND').setRoughnessFactor(Math.min(m.getRoughnessFactor(), 0.15));
        }
      }
      ext.dispose();
    }
  }
  const before = measure(doc);
  const ratio = Math.min(1, triLimit / before.triangles);
  await doc.transform(
    dedup(),
    prune(),
    weld(),
    ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.01 })] : []),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, resize: [colorPx, colorPx], slots: COLOR_SLOTS }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 80, resize: [otherPx, otherPx], slots: /^(?!baseColorTexture|emissiveTexture|sheenColorTexture|specularColorTexture).*$/ }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  return doc;
}

async function build({ id, tier, lightSrc, detailSrc, rawKb, meta }) {
  const slug = slugOf(id);
  const light = await variant(lightSrc, TIERS[tier].light);
  await io.write(path.join(OUT, `${slug}.glb`), light);
  const entry = {
    id: slug,
    ...meta,
    tier,
    raw_kb: Math.round(rawKb),
    light: { file: `models/${slug}.glb`, kb: kb(path.join(OUT, `${slug}.glb`)), ...measure(light) },
    detail: null,
    materials: light.getRoot().listMaterials().map((m) => ({ name: m.getName(), textured: !!m.getBaseColorTexture() })),
    extensions: light.getRoot().listExtensionsUsed().map((e) => e.extensionName).filter((n) => !/meshopt|quantization|webp/.test(n)),
  };
  if (TIERS[tier].detail) {
    const detail = await variant(detailSrc, TIERS[tier].detail);
    await io.write(path.join(OUT, `${slug}.detail.glb`), detail);
    entry.detail = { file: `models/${slug}.detail.glb`, kb: kb(path.join(OUT, `${slug}.detail.glb`)), ...measure(detail) };
  }
  entry.changes = [
    'glTF -> GLB',
    `dokular WebP (${TIERS[tier].light[0]} px hafif${TIERS[tier].detail ? `, ${TIERS[tier].detail[0]} px ayrıntılı` : ''})`,
    'Meshopt geometri sıkıştırma',
    ...(entry.light.triangles < (entry.detail?.triangles ?? Infinity) * 0.98 ? ['hafif sürümde üçgen azaltma'] : []),
  ];
  console.log(`${slug.padEnd(30)} ${tier}  ham ${String(entry.raw_kb).padStart(6)} KB -> hafif ${String(entry.light.kb).padStart(5)} KB (${entry.light.triangles} üçgen)${entry.detail ? `, ayrıntılı ${entry.detail.kb} KB` : ''}`);
  return entry;
}

const manifest = [];
const errors = [];

for (const tier of ['L', 'S', 'D']) {
  for (const id of cfg.polyhaven[tier]) {
    if (only && id !== only) continue;
    const base = path.join(SRC, 'polyhaven', id);
    if (!fs.existsSync(path.join(base, '1k', `${id}.gltf`))) continue;
    const info = phIndex[id] ?? {};
    try {
      manifest.push(
        await build({
          id,
          tier,
          lightSrc: path.join(base, '1k', `${id}.gltf`),
          detailSrc: path.join(base, tier === 'L' ? '2k' : '1k', `${id}.gltf`),
          rawKb: dirKb(path.join(base, tier === 'L' ? '2k' : '1k')),
          meta: {
            title: info.name ?? id,
            source: 'Poly Haven',
            source_url: `https://polyhaven.com/a/${id}`,
            author: Object.keys(info.authors ?? {}).join(', ') || 'Poly Haven',
            license: 'CC0 1.0',
            license_url: 'https://polyhaven.com/license',
            license_verified: true,
          },
        }),
      );
    } catch (e) {
      errors.push(`${id}: ${e.message}`);
      console.error('HATA', id, e.message);
    }
  }
}

for (const name of cfg.khronos) {
  if (only && name !== only) continue;
  const dir = path.join(SRC, 'khronos', name);
  const lic = fs.readFileSync(path.join(dir, 'LICENSE.md'), 'utf8');
  // Model dosyalarına ait lisans, LICENSE.md içindeki ilk SPDX kimliğidir.
  const spdx = lic.match(/SPDX license identifier: "([^"]+)"/)?.[1] ?? 'BİLİNMİYOR';
  try {
    manifest.push(
      await build({
        id: name,
        tier: 'L',
        lightSrc: path.join(dir, `${name}.glb`),
        detailSrc: path.join(dir, `${name}.glb`),
        rawKb: kb(path.join(dir, `${name}.glb`)),
        meta: {
          title: name,
          source: 'Khronos glTF Sample Assets',
          source_url: `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/${name}`,
          author: /Wayfair/.test(lic + name) || /Sheen|Glam|Damask|Silk/.test(name) ? 'Wayfair LLC' : 'Khronos Group katkıcıları',
          license: spdx.replace('CC-BY-4.0', 'CC BY 4.0').replace('CC0-1.0', 'CC0 1.0'),
          license_url: `https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/${name}/LICENSE.md`,
          license_verified: spdx !== 'BİLİNMİYOR',
        },
      }),
    );
  } catch (e) {
    errors.push(`${name}: ${e.message}`);
    console.error('HATA', name, e.message);
  }
}

// ---- mimari dokular ve HDRI
const textures = [];
if (!only) {
  fs.mkdirSync('public/textures', { recursive: true });
  for (const id of cfg.textures) {
    for (const [map, px] of [['diff', 1024], ['nor', 1024], ['arm', 512]]) {
      await sharp(path.join(SRC, 'textures', id, `${map}.jpg`)).resize(px, px).webp({ quality: map === 'nor' ? 85 : 80 }).toFile(`public/textures/${id}_${map}.webp`);
    }
    textures.push({ id, source: 'Poly Haven', source_url: `https://polyhaven.com/a/${id}`, license: 'CC0 1.0', kb: ['diff', 'nor', 'arm'].reduce((s, m) => s + kb(`public/textures/${id}_${m}.webp`), 0) });
  }
  fs.mkdirSync('public/hdri', { recursive: true });
  for (const id of cfg.hdris) {
    fs.copyFileSync(path.join(SRC, 'hdri', `${id}.hdr`), `public/hdri/${id}.hdr`);
    textures.push({ id, kind: 'hdri', source: 'Poly Haven', source_url: `https://polyhaven.com/a/${id}`, license: 'CC0 1.0', kb: kb(`public/hdri/${id}.hdr`) });
  }
  fs.writeFileSync('src/data/assets.json', JSON.stringify({ generated_by: 'scripts/build-assets.mjs', models: manifest, textures }, null, 1));
}
console.log(`\n${manifest.length} model işlendi, ${errors.length} hata.`);
if (errors.length) console.log(errors.join('\n'));
