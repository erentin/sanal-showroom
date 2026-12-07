import { useEffect, useMemo } from 'react';
import { useGLTF, Environment, Lightformer } from '@react-three/drei';
import { Box3, Color, type Material, type Mesh, type MeshPhysicalMaterial, Vector3 } from 'three';
import { assetUrl } from '../data/api';
import type { Variant } from '../types';

interface Original {
  color: Color;
  sheenColor: Color | null;
  roughness: number;
  metalness: number;
}

/**
 * GLB dosyasını yükler (Meshopt çözücü ile), örneğe özel bir kopya üretir,
 * tabanını y=0'a ve merkezini x/z=0'a hizalar ve seçili varyantı uygular.
 * Aynı adres için dosya yalnızca bir kez indirilir; her yerleşim kendi kopyasını alır.
 */
export function useProductObject(url: string, variant: Variant | null) {
  // useDraco=false: Draco çözücüsü dış CDN gerektirir; modeller Meshopt ile sıkıştırıldı.
  const { scene } = useGLTF(assetUrl(url), false, true);

  const prepared = useMemo(() => {
    const object = scene.clone(true);
    const materials: MeshPhysicalMaterial[] = [];
    object.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const cloneOne = (m: Material) => {
        const c = m.clone() as MeshPhysicalMaterial;
        if (c.color) {
          c.userData.original = { color: c.color.clone(), sheenColor: c.sheenColor?.clone() ?? null, roughness: c.roughness, metalness: c.metalness } satisfies Original;
          materials.push(c);
        }
        return c;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cloneOne) : cloneOne(mesh.material);
    });
    const box = new Box3().setFromObject(object);
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    return { object, materials, size, offset: new Vector3(-center.x, -box.min.y, -center.z) };
  }, [scene]);

  useEffect(() => {
    for (const m of prepared.materials) {
      const o = m.userData.original as Original;
      m.color.copy(o.color);
      if (o.sheenColor) m.sheenColor.copy(o.sheenColor);
      m.roughness = o.roughness;
      m.metalness = o.metalness;
      if (variant && m.name === variant.target_material) {
        m.color.set(variant.color);
        if (variant.sheen_color && o.sheenColor) m.sheenColor.set(variant.sheen_color);
        if (variant.roughness != null) m.roughness = variant.roughness;
        if (variant.metalness != null) m.metalness = variant.metalness;
      }
    }
  }, [prepared, variant]);

  useEffect(
    () => () => {
      for (const m of prepared.materials) m.dispose();
    },
    [prepared],
  );

  return prepared;
}

export function ModelView({ url, variant }: { url: string; variant: Variant | null }) {
  const { object, offset } = useProductObject(url, variant);
  return (
    <group position={offset}>
      <primitive object={object} />
    </group>
  );
}

/** Dış dosya indirmeden, kodla üretilen yansıma ortamı */
export function StudioEnvironment({ intensity = 0.55 }: { intensity?: number }) {
  return (
    <Environment resolution={128} frames={1} environmentIntensity={intensity}>
      <color attach="background" args={['#b9b2a6']} />
      <Lightformer form="rect" intensity={3} position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[8, 6, 1]} />
      <Lightformer form="rect" intensity={2.5} position={[1.5, 1.6, -5]} scale={[4, 2, 1]} />
      <Lightformer form="rect" intensity={1} position={[5, 1.5, 0]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
      <Lightformer form="rect" intensity={1} position={[-5, 1.5, 0]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
      <Lightformer form="rect" intensity={0.6} position={[0, 1.5, 5]} rotation-y={Math.PI} scale={[6, 3, 1]} />
    </Environment>
  );
}
