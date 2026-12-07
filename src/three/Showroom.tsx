import { Suspense, useRef } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { activeVariant, isTouch, useStore } from '../store';
import type { Placement, Product } from '../types';
import { CameraRig } from './CameraRig';
import { ModelView, StudioEnvironment } from './model';
import { Room } from './Room';

/** Model inene kadar ürünün ölçülerinde tel kafes kutu gösterilir */
function Placeholder({ product }: { product: Product }) {
  const [w, h, d] = [product.width_cm / 100, product.height_cm / 100, product.depth_cm / 100];
  return (
    <mesh position={[0, h / 2, 0]}>
      <boxGeometry args={[w, h, d]} />
      <meshBasicMaterial color="#8b8377" wireframe />
    </mesh>
  );
}

function PlacedProduct({ placement, product }: { placement: Placement; product: Product }) {
  const variant = useStore((s) => (s.catalog ? activeVariant(s.catalog, product.id, s.variantChoice) : null));
  const selected = useStore((s) => s.selectedPlacementId === placement.id);
  const hovered = useStore((s) => s.hoveredPlacementId === placement.id);
  const radius = Math.hypot(product.width_cm, product.depth_cm) / 200 + 0.12;

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    useStore.getState().select(product.id, placement.id);
  };
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (isTouch) return;
    useStore.getState().setHovered(placement.id);
    document.body.style.cursor = 'pointer';
  };
  const onOut = () => {
    if (useStore.getState().hoveredPlacementId === placement.id) useStore.getState().setHovered(null);
    document.body.style.cursor = '';
  };

  return (
    <group
      position={[placement.x, 0, placement.z]}
      rotation-y={(placement.rot_y * Math.PI) / 180}
      scale={placement.scale}
      onClick={onClick}
      onPointerOver={onOver}
      onPointerOut={onOut}
    >
      <Suspense fallback={<Placeholder product={product} />}>
        <ModelView url={product.model_url} variant={variant} />
      </Suspense>
      {(selected || hovered) && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.015}>
          <ringGeometry args={[radius, radius + (selected ? 0.05 : 0.025), 72]} />
          <meshBasicMaterial color={selected ? '#c2410c' : '#ffffff'} transparent opacity={selected ? 0.95 : 0.7} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      {hovered && !selected && (
        <Html position={[0, product.height_cm / 100 + 0.25, 0]} center style={{ pointerEvents: 'none' }}>
          <div className="tag">{product.name}</div>
        </Html>
      )}
    </group>
  );
}

/** ?perf=1 ile açılır: kare hızı, çizim çağrısı ve üçgen sayısı (rapor ölçümleri için) */
function PerfOverlay() {
  const { gl } = useThree();
  const acc = useRef({ frames: 0, time: 0 });
  useFrame((_, dt) => {
    const a = acc.current;
    a.frames++;
    a.time += dt;
    if (a.time < 0.5) return;
    const el = document.getElementById('perf');
    if (el) el.textContent = `${Math.round(a.frames / a.time)} FPS · ${gl.info.render.calls} çizim çağrısı · ${gl.info.render.triangles.toLocaleString('tr-TR')} üçgen`;
    a.frames = 0;
    a.time = 0;
  });
  return null;
}

const showPerf = new URLSearchParams(location.search).has('perf');

export function Showroom() {
  const catalog = useStore((s) => s.catalog);
  const inspecting = useStore((s) => s.inspecting);
  if (!catalog) return null;
  const products = new Map(catalog.products.filter((p) => p.published).map((p) => [p.id, p]));

  return (
    <>
      <Canvas
        shadows="percentage"
        dpr={isTouch ? [1, 1.5] : [1, 2]}
        camera={{ fov: 62, near: 0.1, far: 40, position: [0, 1.6, 2.7] }}
        // Yakın inceleme açıkken arka plandaki sahne çizilmez; GPU tek sahneye ayrılır.
        frameloop={inspecting ? 'never' : 'always'}
        onPointerMissed={() => useStore.getState().select(null)}
        style={{ touchAction: 'none' }}
      >
        <color attach="background" args={['#d9d4cb']} />
        <hemisphereLight args={['#ffffff', '#b7a48a', 0.75]} />
        <directionalLight
          position={[3.5, 6, 2.5]}
          intensity={1.5}
          castShadow
          shadow-mapSize={isTouch ? [1024, 1024] : [2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        >
          <orthographicCamera attach="shadow-camera" args={[-7, 7, 6, -6, 0.5, 20]} />
        </directionalLight>
        <StudioEnvironment />
        <Room />
        {catalog.placements.map((pl) => {
          const product = products.get(pl.product_id);
          return product ? <PlacedProduct key={pl.id} placement={pl} product={product} /> : null;
        })}
        <CameraRig />
        {showPerf && <PerfOverlay />}
      </Canvas>
      {showPerf && <div id="perf" className="perf" />}
    </>
  );
}
