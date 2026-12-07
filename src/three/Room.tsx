import { Suspense, useEffect, useMemo, useRef } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Box3, CanvasTexture, type Mesh, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';
import { assetUrl } from '../data/api';
import { cameraBus, isTouch, useStore } from '../store';

/**
 * Dış oda modeli (isteğe bağlı). .env dosyasında VITE_ROOM_MODEL=models/oda.glb
 * tanımlanırsa kodla üretilen oda yerine bu GLB kullanılır.
 */
const ROOM_MODEL = (import.meta.env.VITE_ROOM_MODEL as string | undefined) || null;

/** Oda ölçüleri (metre). 1 birim = 1 metre. */
export const ROOM = { width: 9, depth: 7, height: 2.9 };
/** Kameranın gezebileceği alan: duvarlardan 40 cm içeride. Dış oda modeli yüklenince güncellenir. */
export const WALK = { x: ROOM.width / 2 - 0.4, z: ROOM.depth / 2 - 0.4 };

/** Tıklanınca kameranın o noktaya ilerlediği zemin yüzeyi ve fare işaretçisi */
function Floor({ width, depth, children }: { width: number; depth: number; children: React.ReactNode }) {
  const marker = useRef<Mesh>(null);
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return; // sürükleme (etrafa bakma) tıklama sayılmaz
    e.stopPropagation();
    useStore.getState().select(null);
    cameraBus.moveTo?.(e.point.x, e.point.z);
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (isTouch || !marker.current) return;
    marker.current.visible = true;
    marker.current.position.set(e.point.x, 0.02, e.point.z);
  };
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow onClick={onClick} onPointerMove={onMove} onPointerOut={() => marker.current && (marker.current.visible = false)}>
        <planeGeometry args={[width, depth]} />
        {children}
      </mesh>
      <mesh ref={marker} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.16, 0.2, 40]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.75} depthWrite={false} />
      </mesh>
    </>
  );
}

/** GLB olarak verilen oda: tabanı y=0'a, merkezi orijine hizalanır; gezinme sınırı modelin ölçüsünden hesaplanır */
function ModelRoom({ url }: { url: string }) {
  const { scene } = useGLTF(assetUrl(url), false, true);
  const { offset, size } = useMemo(() => {
    scene.traverse((o) => ((o as Mesh).isMesh ? (o.receiveShadow = true) : null));
    const box = new Box3().setFromObject(scene);
    const c = box.getCenter(new Vector3());
    return { size: box.getSize(new Vector3()), offset: new Vector3(-c.x, -box.min.y, -c.z) };
  }, [scene]);
  useEffect(() => {
    WALK.x = size.x / 2 - 0.4;
    WALK.z = size.z / 2 - 0.4;
  }, [size]);
  return (
    <>
      <primitive object={scene} position={offset} />
      {/* Modelin zemininin 1 cm üstünde görünmez tıklama yüzeyi */}
      <group position-y={0.01}>
        <Floor width={size.x} depth={size.z}>
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </Floor>
      </group>
    </>
  );
}

export function Room() {
  return ROOM_MODEL ? (
    <Suspense fallback={null}>
      <ModelRoom url={ROOM_MODEL} />
    </Suspense>
  ) : (
    <BuiltRoom />
  );
}

function plankTexture(): CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const plank = size / 8;
  for (let col = 0; col < 8; col++) {
    let y = -rnd() * 300;
    while (y < size) {
      const len = 260 + rnd() * 320;
      const l = 62 + rnd() * 9;
      ctx.fillStyle = `hsl(${30 + rnd() * 5}, ${34 + rnd() * 8}%, ${l}%)`;
      ctx.fillRect(col * plank, y, plank, len);
      ctx.fillStyle = 'rgba(60,40,20,0.05)';
      for (let i = 0; i < 6; i++) ctx.fillRect(col * plank + rnd() * plank, y, 1 + rnd() * 2, len);
      ctx.fillStyle = 'rgba(50,30,15,0.35)';
      ctx.fillRect(col * plank, y + len - 2, plank, 2);
      y += len;
    }
    ctx.fillStyle = 'rgba(50,30,15,0.35)';
    ctx.fillRect(col * plank, 0, 2, size);
  }
  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(ROOM.width / 2, ROOM.depth / 2);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function BuiltRoom() {
  const floorMap = useMemo(plankTexture, []);
  const { width: W, depth: D, height: H } = ROOM;
  const wall = '#eee8de';

  return (
    <group>
      <Floor width={W} depth={D}>
        <meshStandardMaterial map={floorMap} roughness={0.55} />
      </Floor>

      {/* Tavan ve duvarlar */}
      <mesh position={[0, H, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#f7f4ee" roughness={1} />
      </mesh>
      <mesh position={[0, H / 2, -D / 2]} receiveShadow>
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial color={wall} roughness={0.95} />
      </mesh>
      <mesh position={[0, H / 2, D / 2]} rotation-y={Math.PI} receiveShadow>
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial color={wall} roughness={0.95} />
      </mesh>
      <mesh position={[-W / 2, H / 2, 0]} rotation-y={Math.PI / 2} receiveShadow>
        <planeGeometry args={[D, H]} />
        <meshStandardMaterial color="#e3dccf" roughness={0.95} />
      </mesh>
      <mesh position={[W / 2, H / 2, 0]} rotation-y={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[D, H]} />
        <meshStandardMaterial color={wall} roughness={0.95} />
      </mesh>

      {/* Süpürgelikler */}
      {[
        [0, -D / 2 + 0.01, W, 0],
        [0, D / 2 - 0.01, W, 0],
        [-W / 2 + 0.01, 0, D, Math.PI / 2],
        [W / 2 - 0.01, 0, D, Math.PI / 2],
      ].map(([x, z, len, rot], i) => (
        <mesh key={i} position={[x, 0.05, z]} rotation-y={rot}>
          <boxGeometry args={[len, 0.1, 0.02]} />
          <meshStandardMaterial color="#fbf9f5" roughness={0.6} />
        </mesh>
      ))}

      {/* Pencere (arka duvar, yemek alanı) */}
      <group position={[2.6, 1.6, -D / 2 + 0.02]}>
        <mesh>
          <planeGeometry args={[2.4, 1.4]} />
          <meshBasicMaterial color="#eef5fb" toneMapped={false} />
        </mesh>
        {[
          [0, 0.72, 2.52, 0.06],
          [0, -0.72, 2.52, 0.06],
          [-1.23, 0, 0.06, 1.5],
          [1.23, 0, 0.06, 1.5],
          [0, 0, 0.04, 1.4],
        ].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0.02]}>
            <boxGeometry args={[w, h, 0.05]} />
            <meshStandardMaterial color="#fbf9f5" roughness={0.5} />
          </mesh>
        ))}
      </group>

      {/* Oturma alanı halısı */}
      <mesh position={[-2.3, 0.006, -1.6]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[3.6, 2.6]} />
        <meshStandardMaterial color="#cfc6b8" roughness={1} />
      </mesh>
      <mesh position={[-2.3, 0.004, -1.6]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[3.72, 2.72]} />
        <meshStandardMaterial color="#8d8474" roughness={1} />
      </mesh>

      {/* Kanepe üstü tablo */}
      <group position={[-2.3, 1.65, -D / 2 + 0.03]}>
        <mesh>
          <boxGeometry args={[1.5, 0.9, 0.03]} />
          <meshStandardMaterial color="#2d2a26" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[1.4, 0.8]} />
          <meshStandardMaterial color="#d9c7a8" roughness={0.9} />
        </mesh>
        <mesh position={[-0.25, -0.08, 0.025]}>
          <circleGeometry args={[0.24, 40]} />
          <meshStandardMaterial color="#b5643c" roughness={0.9} />
        </mesh>
        <mesh position={[0.3, 0.1, 0.025]}>
          <planeGeometry args={[0.5, 0.36]} />
          <meshStandardMaterial color="#3f5873" roughness={0.9} />
        </mesh>
      </group>

      {/* Duvar televizyonu */}
      <mesh position={[-2.3, 1.5, D / 2 - 0.04]}>
        <boxGeometry args={[1.3, 0.75, 0.04]} />
        <meshStandardMaterial color="#111214" roughness={0.25} metalness={0.4} />
      </mesh>

      {/* Yemek masası sarkıtı */}
      <group position={[2.4, 0, -0.6]}>
        <mesh position={[0, 2.45, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 0.9, 6]} />
          <meshStandardMaterial color="#222" />
        </mesh>
        <mesh position={[0, 1.95, 0]}>
          <sphereGeometry args={[0.16, 32, 16]} />
          <meshStandardMaterial color="#fff6e0" emissive="#ffd9a0" emissiveIntensity={1.4} roughness={0.4} />
        </mesh>
        <pointLight position={[0, 1.8, 0]} intensity={5} distance={6} color="#ffe2b8" />
      </group>
    </group>
  );
}
