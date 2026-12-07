// Ürün inceleme stüdyosu: sonsuz fonlu fotoğraf stüdyosu, stüdyo HDRI'si, 360° inceleme,
// ölçü göstergeleri ve malzeme konfigürasyonu. Ayrıntılı model yalnızca bu ekran açıldığında indirilir.
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Line, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { BackSide, type Vector3 } from 'three';
import { assetUrl, formatPrice } from '../data/api';
import { isTouch, priceOf, reducedMotion, useStore } from '../store';
import type { Config, Product } from '../types';
import { Configurator } from '../ui/ProductPanel';
import { Icons } from '../ui/Shell';
import { useModel } from './model';

function Backdrop() {
  // Sonsuz fon: zemin ve arka silindir aynı renkte; birleşim sis ile yumuşatılır
  return (
    <>
      <fog attach="fog" args={['#d9d5ce', 9, 26]} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[30, 64]} />
        <meshStandardMaterial color="#d9d5ce" roughness={0.95} />
      </mesh>
      <mesh position-y={10}>
        <cylinderGeometry args={[30, 30, 20, 64, 1, true]} />
        <meshBasicMaterial color="#d9d5ce" side={BackSide} />
      </mesh>
    </>
  );
}

function Dimensions({ size, product }: { size: Vector3; product: Product }) {
  const [hx, hz, h] = [size.x / 2, size.z / 2, size.y];
  const pad = 0.12;
  const label = (text: string, position: [number, number, number]) => (
    <Html position={position} center style={{ pointerEvents: 'none' }} zIndexRange={[3, 0]}>
      <span className="dim">{text}</span>
    </Html>
  );
  const tick = (a: [number, number, number], b: [number, number, number]) => <Line points={[a, b]} color="#8a5a2b" lineWidth={1.5} />;
  return (
    <group>
      {tick([-hx, 0.005, hz + pad], [hx, 0.005, hz + pad])}
      {tick([-hx, 0.005, hz + pad - 0.05], [-hx, 0.005, hz + pad + 0.05])}
      {tick([hx, 0.005, hz + pad - 0.05], [hx, 0.005, hz + pad + 0.05])}
      {label(`${product.width_cm} cm`, [0, 0.02, hz + pad + 0.1])}
      {tick([hx + pad, 0.005, -hz], [hx + pad, 0.005, hz])}
      {tick([hx + pad - 0.05, 0.005, -hz], [hx + pad + 0.05, 0.005, -hz])}
      {tick([hx + pad - 0.05, 0.005, hz], [hx + pad + 0.05, 0.005, hz])}
      {label(`${product.depth_cm} cm`, [hx + pad + 0.14, 0.02, 0])}
      {tick([-hx - pad, 0, -hz], [-hx - pad, h, -hz])}
      {tick([-hx - pad - 0.05, 0, -hz], [-hx - pad + 0.05, 0, -hz])}
      {tick([-hx - pad - 0.05, h, -hz], [-hx - pad + 0.05, h, -hz])}
      {label(`${product.height_cm} cm`, [-hx - pad - 0.12, h / 2, -hz])}
    </group>
  );
}

function Subject({ product, config, dims, thumb = false, onReady }: { product: Product; config?: Config; dims: boolean; thumb?: boolean; onReady?: () => void }) {
  const { object, offset, size } = useModel(thumb ? product.model_url : product.model_detail_url || product.model_url, product, config);
  const { camera, controls } = useThree();
  useLayoutEffect(() => {
    const span = Math.max(size.x, size.y, size.z);
    const d = span * (thumb ? 1.75 : 2.05) + 0.35;
    camera.position.set(d * 0.62, size.y * 0.55 + d * 0.28, d * 0.82);
    const c = controls as OrbitControlsImpl | null;
    if (c) {
      c.target.set(0, size.y * 0.48, 0);
      c.minDistance = span * 0.6;
      c.maxDistance = span * 4.5 + 1.2;
      c.update();
      c.saveState();
    } else camera.lookAt(0, size.y * 0.48, 0);
  }, [camera, controls, size, thumb]);
  useEffect(() => {
    onReady?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [object]);
  useEffect(() => {
    if (thumb) setTimeout(() => ((window as unknown as { __thumbReady?: string }).__thumbReady = product.id), 400);
  }, [thumb, product.id]);
  return (
    <>
      <group position={offset}>
        <primitive object={object} />
      </group>
      <ContactShadows position={[0, 0.003, 0]} scale={Math.max(size.x, size.z) * 3.2 + 1} opacity={0.55} blur={2.4} far={2.5} resolution={thumb ? 256 : 512} frames={thumb ? 2 : Infinity} />
      {dims && <Dimensions size={size} product={product} />}
    </>
  );
}

export function Studio({ product }: { product: Product }) {
  const config = useStore((s) => s.configs[product.id]);
  const [auto, setAuto] = useState(!reducedMotion);
  const [dims, setDims] = useState(false);
  const [ready, setReady] = useState(false);
  const controls = useRef<OrbitControlsImpl>(null);
  const close = () => useStore.getState().setInspecting(false);
  const st = useStore.getState();
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => undefined));

  return (
    <div className="studio">
      <Canvas shadows="percentage" dpr={[1, isTouch ? 1.5 : 2]} camera={{ fov: 34, near: 0.05, far: 80, position: [2.4, 1.6, 3] }} style={{ touchAction: 'none' }}>
        <color attach="background" args={['#d9d5ce']} />
        <Backdrop />
        <Suspense fallback={null}>
          <Environment files={assetUrl('hdri/studio_small_09.hdr')} environmentIntensity={0.85} />
        </Suspense>
        <directionalLight position={[3.5, 6, 3]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}>
          <orthographicCamera attach="shadow-camera" args={[-4, 4, 4, -4, 0.5, 20]} />
        </directionalLight>
        <directionalLight position={[-4, 3, -2]} intensity={0.5} color="#dfe8ff" />
        <OrbitControls ref={controls} makeDefault enablePan={false} enableDamping maxPolarAngle={Math.PI / 2 - 0.03} autoRotate={auto} autoRotateSpeed={0.9} onStart={() => setAuto(false)} />
        {/* Yükleme göstergesi tuvalin dışında, DOM'da çizilir: drei <Html> bir Suspense yedeği olarak kullanıldığında
            kaldırılırken React'in "removeChild" hatasına yol açıyordu. */}
        <Suspense fallback={null}>
          <Subject product={product} config={config} dims={dims} onReady={() => setReady(true)} />
        </Suspense>
      </Canvas>

      {!ready && (
        <div className="studio-loading" role="status">
          <span className="tag">Ayrıntılı model yükleniyor…</span>
        </div>
      )}
      <button className="btn light studio-back" onClick={close}>
        <Icons.back size={18} /> Showroom’a dön
      </button>
      <div className="studio-tools" role="toolbar" aria-label="Stüdyo araçları">
        <button className={'icon-btn solid' + (auto ? ' on' : '')} onClick={() => setAuto(!auto)} aria-pressed={auto} title="Otomatik dönüş" aria-label="Otomatik dönüş">
          <Icons.rotate size={18} />
        </button>
        <button className={'icon-btn solid' + (dims ? ' on' : '')} onClick={() => setDims(!dims)} aria-pressed={dims} title="Ölçüleri göster" aria-label="Ölçüleri göster">
          <Icons.ruler size={18} />
        </button>
        <button className="icon-btn solid" onClick={() => (setAuto(false), controls.current?.reset())} title="Kamerayı sıfırla" aria-label="Kamerayı sıfırla">
          <Icons.home size={18} />
        </button>
        <button className="icon-btn solid" onClick={fullscreen} title="Tam ekran" aria-label="Tam ekran">
          <Icons.expand size={18} />
        </button>
      </div>
      <aside className="studio-panel">
        <span className="kicker">
          {product.collection} · {product.sku}
        </span>
        <h2>{product.name}</h2>
        <p className="price">{formatPrice(priceOf(product, config), product.currency)}</p>
        <p className="muted small">
          {product.width_cm} × {product.depth_cm} × {product.height_cm} cm (G × D × Y) · {product.material}
        </p>
        <Configurator product={product} />
        <div className="actions">
          <button className="btn primary" onClick={() => st.addToCollection(product.id)}>
            <Icons.bookmark size={18} /> Koleksiyona ekle
          </button>
        </div>
        <p className="hint">Döndürmek için sürükleyin, yakınlaşmak için {isTouch ? 'iki parmakla sıkıştırın' : 'kaydırın'}. Seçimleriniz showroom’daki ürüne de uygulanır.</p>
      </aside>
    </div>
  );
}

/** Ürün küçük resmi üretimi için sahne: #/thumb/<ürün> (bkz. scripts/build-thumbs.mjs) */
export function ThumbStage({ productId }: { productId: string }) {
  const product = useStore((s) => s.catalog?.products.find((p) => p.id === productId));
  const bg = useMemo(() => '#ece8e1', []);
  if (!product) return null;
  return (
    <div className="studio" style={{ background: bg }}>
      <Canvas dpr={2} camera={{ fov: 30, near: 0.05, far: 80, position: [2.4, 1.6, 3] }} gl={{ preserveDrawingBuffer: true }}>
        <color attach="background" args={[bg]} />
        <Suspense fallback={null}>
          <Environment files={assetUrl('hdri/studio_small_09.hdr')} environmentIntensity={0.9} />
          <directionalLight position={[3.5, 6, 3]} intensity={1.4} />
          <Subject product={product} dims={false} thumb />
        </Suspense>
      </Canvas>
    </div>
  );
}
