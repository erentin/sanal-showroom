import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, type Color, type Material, type Mesh, type MeshPhysicalMaterial, type Texture, Vector3 } from 'three';
import { assetUrl } from '../data/api';
import { chosenOptions } from '../store';
import type { Config, Product } from '../types';
import { requestShadowUpdate } from './Lighting';

interface Original {
  color: Color;
  sheenColor: Color | null;
  roughness: number;
  metalness: number;
  map: Texture | null;
  roughnessMap: Texture | null;
  metalnessMap: Texture | null;
}

/**
 * GLB dosyasını yükler (Meshopt çözücüyle), yerleşime özel bir kopya üretir,
 * tabanını y=0'a ve merkezini x/z=0'a hizalar ve malzeme bölgesi seçimlerini uygular.
 * Aynı adres bir kez indirilir; her yerleşim geometriyi paylaşır, malzemeleri kendine aittir.
 */
export function useModel(url: string, product?: Product | null, config?: Config) {
  // useDraco=false: Draco çözücüsü dış CDN gerektirir; modeller Meshopt ile sıkıştırıldı.
  const { scene } = useGLTF(assetUrl(url), false, true);

  const prepared = useMemo(() => {
    const object = scene.clone(true);
    const materials: MeshPhysicalMaterial[] = [];
    const seen = new Map<Material, Material>();
    object.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const cloneOne = (m: Material) => {
        if (seen.has(m)) return seen.get(m)!;
        const c = m.clone() as MeshPhysicalMaterial;
        if (c.color) {
          c.userData.original = { color: c.color.clone(), sheenColor: c.sheenColor?.clone() ?? null, roughness: c.roughness, metalness: c.metalness, map: c.map, roughnessMap: c.roughnessMap, metalnessMap: c.metalnessMap } satisfies Original;
          materials.push(c);
        }
        seen.set(m, c);
        return c;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cloneOne) : cloneOne(mesh.material);
    });
    const box = new Box3().setFromObject(object);
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    return { object, materials, size, offset: new Vector3(-center.x, -box.min.y, -center.z) };
  }, [scene]);

  const key = product ? JSON.stringify(config ?? {}) : '';
  useEffect(() => {
    if (!product) return;
    const chosen = chosenOptions(product, config);
    for (const m of prepared.materials) {
      const orig = m.userData.original as Original;
      const hadMap = !!m.map;
      m.color.copy(orig.color);
      if (orig.sheenColor) m.sheenColor.copy(orig.sheenColor);
      m.roughness = orig.roughness;
      m.metalness = orig.metalness;
      m.map = orig.map;
      m.roughnessMap = orig.roughnessMap;
      m.metalnessMap = orig.metalnessMap;
      const hit = chosen.find((c) => c.zone.materials.includes(m.name));
      const opt = hit?.option;
      if (opt && opt.mode !== 'original') {
        if (opt.color) m.color.set(opt.color);
        if (opt.sheen_color && orig.sheenColor) m.sheenColor.set(opt.sheen_color);
        if (opt.mode === 'solid') {
          // Yeniden döşeme: renk dokusu kaldırılır; yüzey kabartısı (normal) korunur
          m.map = null;
          if (opt.metalness != null) {
            m.metalnessMap = null;
            m.roughnessMap = null;
          }
        }
        if (opt.roughness != null) m.roughness = opt.roughness;
        if (opt.metalness != null) m.metalness = opt.metalness;
      }
      if (hadMap !== !!m.map) m.needsUpdate = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepared, product, key]);

  useEffect(() => {
    requestShadowUpdate();
    return () => {
      for (const m of prepared.materials) m.dispose();
      requestShadowUpdate();
    };
  }, [prepared]);

  return prepared;
}

export function Model({ url, product, config }: { url: string; product?: Product | null; config?: Config }) {
  const { object, offset } = useModel(url, product, config);
  return (
    <group position={offset}>
      <primitive object={object} />
    </group>
  );
}
