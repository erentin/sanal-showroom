// FBX modelini PBR dokularıyla birlikte ham GLB'ye çevirir, ardından optimize-model.mjs ile
// hafif ve ayrıntılı sürümleri üretir.
// Kullanım: node scripts/convert-fbx.mjs <model.fbx> <doku-klasörü> <ad> [--size 2.2] [--ratio 0.5]
//   --rot  : modeli Y ekseni etrafında derece cinsinden döndürür (ön yüz +Z'ye baksın diye).
//   --zup  : Z ekseni yukarı bakan (3ds Max) modelleri Y-yukarı düzene çevirir.
//   --materials '<json>' : dokusu olmayan malzemelere değer atar, ör. {"Metal 12":{"color":"#c9a25a","metalness":1,"roughness":0.3}}
//   --size : modelin en uzun kenarı bu değere (metre) ölçeklenir; verilmezse yalnızca cm->m düzeltmesi yapılır.
// Doku klasöründe <...>_<MalzemeAdı>_BaseColor|Normal|Roughness|Metallic.png dosyaları beklenir.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import assimpjs from 'assimpjs';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { getBounds, prune } from '@gltf-transform/functions';

const [fbx, texDir, name, ...rest] = process.argv.slice(2);
if (!fbx || !texDir || !name) {
  console.error('Kullanım: node scripts/convert-fbx.mjs <model.fbx> <doku-klasörü> <ad> [--ratio 0.5]');
  process.exit(1);
}

// 1) FBX -> GLB (Assimp, WebAssembly)
const ajs = await assimpjs();
const list = new ajs.FileList();
list.AddFile(path.basename(fbx), new Uint8Array(fs.readFileSync(fbx)));
const result = ajs.ConvertFileList(list, 'glb2');
if (!result.IsSuccess() || result.FileCount() === 0) {
  console.error('Dönüştürme başarısız:', result.GetErrorCode());
  process.exit(1);
}
const io = new NodeIO();
// FBX'in içindeki (çoğu zaman kırık, dış dosyaya işaret eden) doku başvurularını GLB'den ayıkla;
// dokular 2. adımda klasörden bağlanır.
function stripImages(glb) {
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
  const jsonLen = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLen)));
  const binStart = 20 + jsonLen + 8;
  const bin = glb.byteLength > binStart ? glb.slice(binStart, binStart + view.getUint32(20 + jsonLen, true)) : new Uint8Array(0);
  delete json.images;
  delete json.textures;
  delete json.samplers;
  for (const m of json.materials ?? []) {
    for (const k of ['normalTexture', 'occlusionTexture', 'emissiveTexture']) delete m[k];
    if (m.pbrMetallicRoughness) for (const k of ['baseColorTexture', 'metallicRoughnessTexture']) delete m.pbrMetallicRoughness[k];
    delete m.extensions;
  }
  delete json.extensionsUsed;
  delete json.extensionsRequired;
  return { json, resources: { '@glb.bin': bin } };
}
const doc = await io.readJSON(stripImages(result.GetFile(0).GetContent()));
const root = doc.getRoot();

// 2) Dokuları malzeme adına göre bağla
const files = fs.readdirSync(texDir);
const find = (mat, kind) => {
  const hit = files.find((f) => f.toLowerCase().endsWith(`_${kind}.png`.toLowerCase()) && f.toLowerCase().includes(mat.toLowerCase()));
  return hit ?? (root.listMaterials().length === 1 ? files.find((f) => f.toLowerCase().endsWith(`_${kind}.png`.toLowerCase())) : undefined);
};
for (const mat of root.listMaterials()) {
  const m = mat.getName();
  const base = find(m, 'BaseColor');
  const normal = find(m, 'Normal');
  const rough = find(m, 'Roughness');
  const metal = find(m, 'Metallic');
  const make = (file, label) => doc.createTexture(`${m}_${label}`).setImage(fs.readFileSync(path.join(texDir, file))).setMimeType('image/png');
  mat.setBaseColorFactor([1, 1, 1, 1]).setEmissiveFactor([0, 0, 0]);
  if (base) mat.setBaseColorTexture(make(base, 'BaseColor'));
  if (normal) mat.setNormalTexture(make(normal, 'Normal'));
  if (rough || metal) {
    // glTF kuralı: pürüzlülük G kanalında, metaliklik B kanalında tek dokuda tutulur.
    const meta = await sharp(path.join(texDir, rough ?? metal)).metadata();
    const gray = async (file, fallback) =>
      file
        ? sharp(path.join(texDir, file)).resize(meta.width, meta.height).greyscale().raw().toBuffer()
        : Buffer.alloc(meta.width * meta.height, fallback);
    const [r, g, b] = [Buffer.alloc(meta.width * meta.height, 255), await gray(rough, 255), await gray(metal, 0)];
    const rgb = Buffer.alloc(meta.width * meta.height * 3);
    for (let i = 0; i < r.length; i++) {
      rgb[i * 3] = r[i];
      rgb[i * 3 + 1] = g[i];
      rgb[i * 3 + 2] = b[i];
    }
    const png = await sharp(rgb, { raw: { width: meta.width, height: meta.height, channels: 3 } }).png().toBuffer();
    mat.setMetallicRoughnessTexture(doc.createTexture(`${m}_ORM`).setImage(png).setMimeType('image/png'));
    mat.setRoughnessFactor(1).setMetallicFactor(metal ? 1 : 0);
  }
  console.log(`malzeme "${m}":`, { base, normal, rough, metal });
}

const matArg = rest.indexOf('--materials');
if (matArg >= 0) {
  const overrides = JSON.parse(rest[matArg + 1]);
  rest.splice(matArg, 2);
  const lin = (hex) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  for (const mat of root.listMaterials()) {
    const o = overrides[mat.getName()];
    if (!o) continue;
    if (o.color) mat.setBaseColorFactor([...lin(o.color), 1]);
    if (o.roughness != null) mat.setRoughnessFactor(o.roughness);
    if (o.metalness != null) mat.setMetallicFactor(o.metalness);
    if (o.emissive) mat.setEmissiveFactor(lin(o.emissive));
    if (o.doubleSided) mat.setDoubleSided(true);
  }
}

const zup = rest.indexOf('--zup');
if (zup >= 0) {
  rest.splice(zup, 1);
  const sc = root.getDefaultScene() || root.listScenes()[0];
  const pivot = doc.createNode('eksen').setRotation([-Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
  for (const child of sc.listChildren()) {
    sc.removeChild(child);
    pivot.addChild(child);
  }
  sc.addChild(pivot);
}

// Ön yüzü +Z'ye çevir (isteğe bağlı)
const rotArg = rest.indexOf('--rot');
if (rotArg >= 0) {
  const half = (Number(rest[rotArg + 1]) * Math.PI) / 360;
  rest.splice(rotArg, 2);
  const sc = root.getDefaultScene() || root.listScenes()[0];
  const pivot = doc.createNode('yon').setRotation([0, Math.sin(half), 0, Math.cos(half)]);
  for (const child of sc.listChildren()) {
    sc.removeChild(child);
    pivot.addChild(child);
  }
  sc.addChild(pivot);
}

// 3) Birim: FBX çoğunlukla santimetredir; glTF metre bekler.
const scene = root.getDefaultScene() || root.listScenes()[0];
let { min, max } = getBounds(scene);
const longest = Math.max(...max.map((v, i) => v - min[i]));
const sizeArg = rest.indexOf('--size');
const factor = sizeArg >= 0 ? Number(rest[sizeArg + 1]) / longest : longest > 12 ? 0.01 : 1;
if (sizeArg >= 0) rest.splice(sizeArg, 2);
if (factor !== 1) {
  for (const node of scene.listChildren()) node.setScale(node.getScale().map((s) => s * factor)).setTranslation(node.getTranslation().map((t) => t * factor));
  ({ min, max } = getBounds(scene));
}
console.log('ölçü (m):', max.map((v, i) => +(v - min[i]).toFixed(3)));
await doc.transform(prune());

const rawDir = path.resolve('models-raw');
fs.mkdirSync(rawDir, { recursive: true });
const raw = path.join(rawDir, `${name}.glb`);
await io.write(raw, doc);

// 4) Hafif + ayrıntılı sürümler
const r = spawnSync(process.execPath, ['scripts/optimize-model.mjs', raw, name, ...rest], { stdio: 'inherit' });
process.exit(r.status ?? 0);
