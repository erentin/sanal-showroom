// Mimari yüzey malzemeleri. Dokular Poly Haven (CC0); bkz. src/data/assets.json
import { CanvasTexture, Color, DoubleSide, LinearSRGBColorSpace, type Material, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Texture, TextureLoader } from 'three';
import { assetUrl } from '../data/api';

const loader = new TextureLoader();
const cache = new Map<string, Texture>();

function tex(id: string, map: 'diff' | 'nor' | 'arm'): Texture {
  const key = `${id}_${map}`;
  let t = cache.get(key);
  if (!t) {
    t = loader.load(assetUrl(`textures/${key}.webp`));
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = map === 'diff' ? SRGBColorSpace : LinearSRGBColorSpace;
    t.anisotropy = 8;
    cache.set(key, t);
  }
  return t;
}

interface Spec {
  /** Poly Haven doku kimliği; diff: renk dokusu da kullanılsın mı */
  tex?: string;
  diff?: boolean;
  color: string | [number, number, number];
  roughness?: number;
  metalness?: number;
  /** Bir doku tekrarının metre cinsinden boyu */
  tile: number;
  /** Düşey yüzeylerde damar yönü düşey olsun */
  grainV?: boolean;
  emissive?: string;
  emissiveIntensity?: number;
  normalScale?: number;
  env?: number;
  /** Öz ışımalı ama ton eşlemeye dahil (ışık kaynağı değil, aydınlık yüzey) */
  toneMap?: boolean;
}

const SPECS: Record<string, Spec> = {
  plaster: { tex: 'plastered_wall_04', color: '#efe9df', roughness: 0.92, tile: 3, normalScale: 0.35},
  plasterWarm: { tex: 'plastered_wall_04', color: '#e6dccb', roughness: 0.9, tile: 3, normalScale: 0.35 },
  sage: { tex: 'plastered_wall_04', color: '#8e9a85', roughness: 0.9, tile: 3, normalScale: 0.3 },
  charcoal: { tex: 'plastered_wall_04', color: '#2b2928', roughness: 0.85, tile: 3, normalScale: 0.4 },
  white: { color: '#f5f1ea', roughness: 0.6, tile: 1 },
  // Tavanlar gölgede kaldığı için hafif öz ışıma ile aydınlık tutulur (yansıyan ışığın yerine)
  ceiling: { color: '#f3efe8', roughness: 0.95, tile: 1, emissive: '#efe9df', emissiveIntensity: 0.3, toneMap: true },
  redLacquer: { color: '#6f241d', roughness: 0.32, tile: 1, env: 1.2 },
  column: { tex: 'brushed_concrete', color: '#d6d0c6', roughness: 0.8, tile: 2.5, normalScale: 0.6 },
  concrete: { tex: 'brushed_concrete', color: '#aea89d', roughness: 0.42, tile: 5, normalScale: 0.12, env: 1.0 },
  concreteDark: { tex: 'brushed_concrete', color: '#77736d', roughness: 0.75, tile: 3, normalScale: 0.25 },
  paving: { tex: 'brushed_concrete', color: '#b9b4aa', roughness: 0.9, tile: 5, normalScale: 0.2 },
  hedge: { color: '#4d6a45', roughness: 1, tile: 1 },
  parquet: { tex: 'wood_floor', diff: true, color: '#ffffff', roughness: 0.55, tile: 2.6, env: 0.9 },
  parquetDark: { tex: 'wood_floor', diff: true, color: '#8d7566', roughness: 0.5, tile: 2.6, env: 0.9 },
  parquetLight: { tex: 'laminate_floor_02', diff: true, color: '#fff6ea', roughness: 0.55, tile: 3, env: 0.9 },
  oak: { tex: 'oak_veneer_01', diff: true, color: '#ffffff', roughness: 0.6, tile: 1.8 },
  walnut: { tex: 'walnut_veneer', diff: true, color: '#b79c86', roughness: 0.5, tile: 1.8 },
  marble: { tex: 'marble_01', diff: true, color: [1.12, 1.1, 1.06], roughness: 0.3, tile: 2.6, env: 1.1 },
  granite: { tex: 'granite_tile', diff: true, color: '#b9b6b2', roughness: 0.38, tile: 2.2, env: 1.1 },
  linen: { tex: 'rough_linen', color: '#e4dccd', roughness: 1, tile: 0.7, normalScale: 0.9 },
  metal: { color: '#19191b', roughness: 0.45, metalness: 0.85, tile: 1 },
  brass: { color: '#b8925a', roughness: 0.28, metalness: 1, tile: 1, env: 1.3 },
  led: { color: '#000000', emissive: '#ffd6a0', emissiveIntensity: 3.2, tile: 1 },
  sky: { color: '#000000', emissive: '#eef4ff', emissiveIntensity: 2.4, tile: 1 },
};

/** Doku tekrar boyu ve damar yönü: geometri UV'leri üretilirken kullanılır */
export function uvSpec(key: string): { tile: number; grainV: boolean } {
  if (key.startsWith('f:')) return { tile: 0.5, grainV: false };
  const s = SPECS[key];
  return { tile: s?.tile ?? 1, grainV: !!s?.grainV };
}

const materials = new Map<string, Material>();

export function material(key: string): Material {
  let m = materials.get(key);
  if (m) return m;
  if (key.startsWith('c:')) {
    // c:#renk:pürüzlülük:metaliklik  (numune panoları: deri, metal)
    const [, color, rough, metal] = key.split(':');
    m = new MeshStandardMaterial({ color, roughness: Number(rough), metalness: Number(metal) });
  } else if (key.startsWith('f:')) {
    // f:#renk  (kumaş numunesi: keten dokusunun yüzey kabartısı + düz renk)
    m = new MeshStandardMaterial({ color: key.slice(2), roughness: 1, normalMap: tex('rough_linen', 'nor') });
  } else {
    const s = SPECS[key] ?? SPECS.plaster;
    const std = new MeshStandardMaterial({ roughness: s.roughness ?? 1, metalness: s.metalness ?? 0, envMapIntensity: s.env ?? 1 });
    if (Array.isArray(s.color)) std.color.setRGB(...s.color);
    else std.color.set(s.color);
    if (s.tex) {
      if (s.diff) std.map = tex(s.tex, 'diff');
      std.normalMap = tex(s.tex, 'nor');
      std.normalScale.setScalar(s.normalScale ?? 1);
      if (s.diff) std.roughnessMap = tex(s.tex, 'arm');
    }
    if (s.emissive) {
      std.emissive = new Color(s.emissive);
      std.emissiveIntensity = s.emissiveIntensity ?? 1;
      std.toneMapped = !!s.toneMap;
    }
    m = std;
  }
  m.name = key;
  materials.set(key, m);
  return m;
}

export const glassMaterial = new MeshStandardMaterial({ color: '#cfe0e6', transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0, envMapIntensity: 1.6, depthWrite: false, side: DoubleSide });

/** Yumuşak dairesel geçiş dokusu: temas gölgeleri ve ışık havuzları için */
export function radialTexture(inner: string, outer: string, falloff = 1): CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.45 * falloff, inner.replace(/[\d.]+\)$/, (a) => `${parseFloat(a) * 0.55})`));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
}

let blob: MeshBasicMaterial | null = null;
/** Ürünlerin altındaki yumuşak temas gölgesi */
export function blobShadowMaterial(): MeshBasicMaterial {
  blob ??= new MeshBasicMaterial({ map: radialTexture('rgba(20,14,8,0.55)', 'rgba(20,14,8,0)'), transparent: true, depthWrite: false, toneMapped: false });
  return blob;
}
