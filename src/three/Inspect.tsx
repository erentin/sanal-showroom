import { Suspense, useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { formatPrice } from '../data/api';
import { activeVariant, isTouch, priceOf, useStore } from '../store';
import type { Product, Variant } from '../types';
import { StudioEnvironment, useProductObject } from './model';
import { VariantPicker } from '../ui/VariantPicker';

function InspectModel({ url, variant, front = false }: { url: string; variant: Variant | null; front?: boolean }) {
  const { object, offset, size } = useProductObject(url, variant);
  const { camera, controls } = useThree();

  // Kamerayı modelin boyutuna göre yerleştir.
  useLayoutEffect(() => {
    const span = Math.max(size.x, size.y, size.z);
    const d = span * 1.9 + 0.4;
    if (front) camera.position.set(0, size.y * 0.6 + d * 0.15, d * 1.1);
    else camera.position.set(d * 0.65, size.y * 0.55 + d * 0.3, d * 0.8);
    const c = controls as OrbitControlsImpl | null;
    if (c) {
      c.target.set(0, size.y / 2, 0);
      c.minDistance = span * 0.7;
      c.maxDistance = span * 4 + 1;
      c.update();
    } else camera.lookAt(0, size.y / 2, 0);
  }, [camera, controls, size, front]);

  return (
    <>
      <group position={offset}>
        <primitive object={object} />
      </group>
      <ContactShadows position={[0, 0.001, 0]} scale={Math.max(size.x, size.z) * 3} opacity={0.45} blur={2.2} far={2} resolution={512} />
    </>
  );
}

/** Yakın inceleme: ürün tek başına, 360° döndürülerek ve ayrıntılı modeliyle görüntülenir */
export function Inspect({ product }: { product: Product }) {
  const variant = useStore((s) => (s.catalog ? activeVariant(s.catalog, product.id, s.variantChoice) : null));
  const close = () => useStore.getState().setInspecting(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const controls = useRef<OrbitControlsImpl>(null);
  // Ayrıntılı model yalnızca bu ekran açıldığında indirilir (ihtiyaç anında yükleme).
  const url = product.model_detail_url || product.model_url;

  return (
    <div className="inspect">
      <Canvas dpr={isTouch ? [1, 1.5] : [1, 2]} camera={{ fov: 40, near: 0.05, far: 50, position: [2, 1.5, 2.5] }} style={{ touchAction: 'none' }}>
        <color attach="background" args={['#ebe7e0']} />
        <hemisphereLight args={['#ffffff', '#cbbfae', 0.6]} />
        <directionalLight position={[3, 5, 2]} intensity={1.6} />
        <StudioEnvironment intensity={0.9} />
        <OrbitControls
          ref={controls}
          makeDefault
          enablePan={false}
          enableDamping
          maxPolarAngle={Math.PI / 2 + 0.05}
          autoRotate={autoRotate}
          autoRotateSpeed={1.2}
          onStart={() => setAutoRotate(false)}
        />
        <Suspense
          fallback={
            <Html center>
              <div className="tag">Ayrıntılı model yükleniyor…</div>
            </Html>
          }
        >
          <InspectModel url={url} variant={variant} />
        </Suspense>
      </Canvas>

      <button className="btn inspect-close" onClick={close} aria-label="Yakın incelemeyi kapat">
        ← Showroom'a dön
      </button>
      <div className="inspect-info">
        <div>
          <h2>{product.name}</h2>
          <p className="muted">
            {product.width_cm} × {product.depth_cm} × {product.height_cm} cm (G × D × Y) · {formatPrice(priceOf(product, variant), product.currency)}
          </p>
        </div>
        <VariantPicker product={product} />
        <p className="hint">Döndürmek için sürükleyin, yakınlaşmak için kaydırın{isTouch ? ' veya iki parmakla sıkıştırın' : ''}.</p>
      </div>
    </div>
  );
}

/**
 * Model önizleme (geliştirici aracı): #/onizleme/models/dosya.glb
 * Hazırlanan bir GLB'yi ürün kaydı açmadan kontrol etmek için. Eksenler: kırmızı +X, yeşil +Y, mavi +Z (ürünün ön yüzü +Z'ye bakmalı).
 */
export function Preview({ url: raw }: { url: string }) {
  // Adresin sonuna "?on" eklenirse model tam karşıdan (+Z yönünden) gösterilir.
  const front = raw.endsWith('?on');
  const url = raw.replace(/\?on$/, '');
  return (
    <div className="inspect">
      <Canvas dpr={[1, 2]} camera={{ fov: 40, near: 0.05, far: 50, position: [2, 1.5, 2.5] }}>
        <color attach="background" args={['#ebe7e0']} />
        <hemisphereLight args={['#ffffff', '#cbbfae', 0.6]} />
        <directionalLight position={[3, 5, 2]} intensity={1.6} />
        <StudioEnvironment intensity={0.9} />
        <OrbitControls makeDefault />
        <axesHelper args={[1.5]} />
        <gridHelper args={[4, 8, '#999', '#ccc']} />
        <Suspense fallback={null}>
          <InspectModel url={url} variant={null} front={front} />
        </Suspense>
      </Canvas>
      <div className="inspect-info">
        <strong>{url}</strong>
        <p className="hint">Kırmızı +X, yeşil +Y, mavi +Z. Izgara karesi 0,5 m.</p>
      </div>
    </div>
  );
}
