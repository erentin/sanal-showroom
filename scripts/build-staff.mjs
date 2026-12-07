// Mağaza çalışanı modelleri: Microsoft Rocketbox Avatar Library (MIT lisansı)
//   https://github.com/microsoft/Microsoft-Rocketbox
// Avatar FBX + TGA dokuları -> public/staff/<ad>.glb ; animasyon FBX'leri -> public/staff/anim-*.glb (yalnızca dönüş kanalları)
// Kullanım: node scripts/build-staff.mjs <Rocketbox deposunun Assets klasörü>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import assimpjs from 'assimpjs';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, textureCompress, getBounds } from '@gltf-transform/functions';

const ROOT = process.argv[2];
if (!ROOT) throw new Error('Kullanım: node scripts/build-staff.mjs <Rocketbox Assets klasörü>');
const OUT = path.resolve('public/staff');
const TMP = path.resolve('assets-src/rocketbox');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });

const ajs = await assimpjs();
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

/** Assimp çıktısındaki kırık dış doku başvurularını ayıklayıp belgeyi açar */
async function fbxToDoc(file) {
  const list = new ajs.FileList();
  list.AddFile('a.fbx', new Uint8Array(fs.readFileSync(file)));
  const result = ajs.ConvertFileList(list, 'glb2');
  if (!result.IsSuccess()) throw new Error(`Dönüştürülemedi: ${file}`);
  const glb = result.GetFile(0).GetContent();
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
  const jsonLen = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLen)));
  const binStart = 20 + jsonLen + 8;
  const bin = glb.slice(binStart, binStart + view.getUint32(20 + jsonLen, true));
  delete json.images;
  delete json.textures;
  delete json.samplers;
  for (const m of json.materials ?? []) {
    for (const k of ['normalTexture', 'occlusionTexture', 'emissiveTexture', 'extensions']) delete m[k];
    if (m.pbrMetallicRoughness) for (const k of ['baseColorTexture', 'metallicRoughnessTexture']) delete m.pbrMetallicRoughness[k];
  }
  delete json.extensionsUsed;
  delete json.extensionsRequired;
  return io.readJSON({ json, resources: { '@glb.bin': bin } });
}

/** TGA -> PNG (sharp TGA okuyamaz; Pillow kullanılır) */
function png(tga, size) {
  const out = path.join(TMP, path.basename(tga).replace(/\.tga$/i, `.${size}.png`));
  if (!fs.existsSync(out)) execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]); s=int(sys.argv[3]); im=im.resize((s,s)); im.save(sys.argv[2])', tga, out, String(size)]);
  return fs.readFileSync(out);
}

const AVATARS = [
  ['deniz', 'Professions/Business_Female_01', 1.68],
  ['selin', 'Professions/Business_Female_02', 1.66],
  ['mert', 'Professions/Business_Male_01', 1.8],
];
const report = [];
for (const [name, rel, height] of AVATARS) {
  const dir = path.join(ROOT, 'Avatars', rel);
  const base = path.basename(rel);
  const doc = await fbxToDoc(path.join(dir, 'Export', `${base}.fbx`));
  const texDir = path.join(dir, 'Textures');
  const files = fs.readdirSync(texDir);
  for (const mat of doc.getRoot().listMaterials()) {
    const key = mat.getName().split('_').slice(1).join('_'); // f014_body -> body
    const color = files.find((f) => f.toLowerCase().includes(`_${key}_color`));
    const normal = files.find((f) => f.toLowerCase().includes(`_${key}_normal`));
    mat.setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(key === 'head' ? 0.62 : 0.78).setEmissiveFactor([0, 0, 0]);
    if (color) mat.setBaseColorTexture(doc.createTexture(`${key}_color`).setImage(png(path.join(texDir, color), 1024)).setMimeType('image/png'));
    if (normal) mat.setNormalTexture(doc.createTexture(`${key}_normal`).setImage(png(path.join(texDir, normal), 512)).setMimeType('image/png'));
    // Saç, kirpik ve gözlük: alfa kanallı doku
    if (/opacity/.test(key)) mat.setAlphaMode('MASK').setAlphaCutoff(0.35).setDoubleSided(true);
  }
  for (const anim of doc.getRoot().listAnimations()) anim.dispose(); // bağlama pozundaki tek karelik "Take 001"
  const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  const { min, max } = getBounds(scene);
  const size = max.map((v, i) => v - min[i]);
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 84 }));
  const file = path.join(OUT, `${name}.glb`);
  await io.write(file, doc);
  report.push({ id: name, source: `Microsoft Rocketbox · ${base}`, source_url: `https://github.com/microsoft/Microsoft-Rocketbox/tree/master/Assets/Avatars/${rel}`, author: 'Microsoft', license: 'MIT', license_url: 'https://github.com/microsoft/Microsoft-Rocketbox/blob/master/LICENSE.md', kb: Math.round(fs.statSync(file).size / 1024), bounds: size.map((v) => +v.toFixed(2)), target_height_m: height, joints: doc.getRoot().listSkins()[0]?.listJoints().length ?? 0 });
  console.log(name, report.at(-1).kb, 'KB sınır', report.at(-1).bounds, 'eklem', report.at(-1).joints);
}

const ANIMS = ['f_idle_neutral_01', 'f_wave_01', 'f_gestic_talk_neutral_01', 'm_idle_neutral_01', 'm_wave_01', 'm_gestic_talk_neutral_01'];
for (const a of ANIMS) {
  const doc = await fbxToDoc(path.join(ROOT, 'Animations/all_animations_max_motextr_static', `${a}.max.fbx`));
  for (const anim of doc.getRoot().listAnimations()) {
    anim.setName(a);
    // Avatarların kemik uzunlukları farklıdır: yalnızca dönüş kanalları taşınır, konum ve ölçek atılır
    for (const ch of anim.listChannels()) if (ch.getTargetPath() !== 'rotation') ch.dispose();
  }
  await doc.transform(resample(), prune());
  const file = path.join(OUT, `anim-${a.replace(/_0?\d$/, '').replace(/_/g, '-')}.glb`);
  await io.write(file, doc);
  console.log(path.basename(file), Math.round(fs.statSync(file).size / 1024), 'KB', doc.getRoot().listAnimations()[0]?.listChannels().length, 'kanal');
}
fs.writeFileSync('src/data/staff-assets.json', JSON.stringify(report, null, 1));
