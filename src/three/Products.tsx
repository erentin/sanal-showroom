// Ürün yerleşimleri, dekor ve bölge bazlı yükleme.
// Showroom'un tamamı ilk açılışta indirilmez: giriş çevresi önce gelir, diğer bölümler kameraya yakınlık sırasıyla akar.
// Düşük kalite kademesinde uzak bölümlerin modelleri bellekten bırakılır.
import { Component, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, useGLTF, useProgress } from '@react-three/drei';
import { assetUrl } from '../data/api';
import { ZONES, zoneCenter } from '../showroom/plan';
import { isTouch, pose, useStore } from '../store';
import type { Decor, Placement, Product } from '../types';
import { blobShadowMaterial } from './materials';
import { Model } from './model';

/** Bir model indirilemez ya da bozuksa yalnızca o nesne atlanır; sahnenin geri kalanı çalışmaya devam eder */
class ModelBoundary extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn(`[forma] model yüklenemedi: ${this.props.name}`, error instanceof Error ? error.message : error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function PlacedProduct({ placement, product }: { placement: Placement; product: Product }) {
  const config = useStore((s) => s.configs[product.id]);
  const selected = useStore((s) => s.selectedPlacementId === placement.id);
  const hovered = useStore((s) => s.hoveredPlacementId === placement.id);
  const [w, d, h] = [product.width_cm / 100, product.depth_cm / 100, product.height_cm / 100];
  const radius = Math.hypot(w, d) / 2 + 0.1;
  const onFloor = placement.y < 0.05;
  const hanging = placement.y > 1.9;

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    const s = useStore.getState();
    if (s.tour.active) s.tourStop();
    s.select(product.id, placement.id);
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
    <group position={[placement.x, placement.y, placement.z]}>
      <group rotation-y={(placement.rot_y * Math.PI) / 180} scale={placement.scale} onClick={onClick} onPointerOver={onOver} onPointerOut={onOut} onPointerMove={(e) => e.stopPropagation()}>
        <ModelBoundary key={product.model_url} name={product.model_url}>
          <Suspense fallback={null}>
            <Model url={product.model_url} product={product} config={config} />
          </Suspense>
        </ModelBoundary>
        {!hanging && (
          <mesh rotation-x={-Math.PI / 2} position-y={0.012} material={blobShadowMaterial()} scale={[w + 0.45, d + 0.45, 1]} renderOrder={1}>
            <planeGeometry />
          </mesh>
        )}
      </group>
      {(selected || hovered) && !hanging && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.02} renderOrder={3}>
          <ringGeometry args={[radius * placement.scale, radius * placement.scale + (selected ? 0.028 : 0.014), 80]} />
          <meshBasicMaterial color={selected ? '#c9a56a' : '#ffffff'} transparent opacity={selected ? 1 : 0.75} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      {hovered && !selected && (
        <Html position={[0, (hanging ? -0.25 : h * placement.scale + 0.22) + (onFloor ? 0 : 0), 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}>
          <div className="tag">
            {product.name}
            <small>{product.collection}</small>
          </div>
        </Html>
      )}
    </group>
  );
}

function DecorObject({ d }: { d: Decor }) {
  return (
    <group position={[d.x, d.y, d.z]} rotation-y={(d.rot_y * Math.PI) / 180} scale={d.scale}>
      <ModelBoundary name={d.model_url}>
        <Suspense fallback={null}>
          <Model url={d.model_url} />
        </Suspense>
      </ModelBoundary>
    </group>
  );
}

/** Bölümleri kameraya yakınlık sırasıyla sahneye alır; yükleme boşaldıkça bir sonrakini ekler */
function ZoneStreamer() {
  const timer = useRef(0);
  useFrame((_, dt) => {
    timer.current -= dt;
    if (timer.current > 0) return;
    timer.current = 0.4;
    const s = useStore.getState();
    if (!s.entered && s.mounted.length >= 2) return; // yükleme ekranı: yalnızca giriş çevresi
    const order = ZONES.map((z) => {
      const [cx, cz] = zoneCenter(z);
      return { id: z.id, d: Math.hypot(cx - pose.x, cz - pose.z) };
    }).sort((a, b) => a.d - b.d);
    let mounted = s.mounted;
    // Düşük kademede uzak bölümleri bırak (bellek)
    if (s.tier === 'low') {
      const selectedZone = s.catalog!.placements.find((p) => p.id === s.selectedPlacementId)?.zone_id;
      const keep = new Set(order.filter((o) => o.d < 17 || o.id === selectedZone).map((o) => o.id));
      const pruned = mounted.filter((id) => keep.has(id));
      if (pruned.length !== mounted.length) {
        const catalog = s.catalog!;
        for (const id of mounted.filter((m) => !keep.has(m))) {
          const stillUsed = new Set([...catalog.placements.filter((p) => pruned.includes(p.zone_id)).map((p) => catalog.products.find((x) => x.id === p.product_id)?.model_url), ...catalog.decor.filter((x) => pruned.includes(x.zone_id)).map((x) => x.model_url)]);
          for (const p of catalog.placements.filter((x) => x.zone_id === id)) {
            const url = catalog.products.find((x) => x.id === p.product_id)?.model_url;
            if (url && !stillUsed.has(url)) useGLTF.clear(assetUrl(url));
          }
        }
        mounted = pruned;
      }
    }
    if (!useProgress.getState().active) {
      const next = order.find((o) => !mounted.includes(o.id) && (s.tier !== 'low' || o.d < 15));
      if (next) mounted = [...mounted, next.id];
    }
    if (mounted !== s.mounted) s.mount(mounted);
  });
  return null;
}

export function Products() {
  const catalog = useStore((s) => s.catalog);
  const mounted = useStore((s) => s.mounted);
  // Seçili ürünün bölümü her zaman sahnede olsun
  const selectedZone = useStore((s) => s.catalog?.placements.find((p) => p.id === s.selectedPlacementId)?.zone_id);
  useEffect(() => {
    if (selectedZone && !mounted.includes(selectedZone)) useStore.getState().mount([...mounted, selectedZone]);
  }, [selectedZone, mounted]);
  if (!catalog) return null;
  const products = new Map(catalog.products.filter((p) => p.published).map((p) => [p.id, p]));
  const live = new Set(mounted);
  return (
    <>
      <ZoneStreamer />
      {catalog.placements.map((pl) => {
        const product = products.get(pl.product_id);
        return product && live.has(pl.zone_id) ? <PlacedProduct key={pl.id} placement={pl} product={product} /> : null;
      })}
      {catalog.decor.map((d) => (live.has(d.zone_id) ? <DecorObject key={d.id} d={d} /> : null))}
    </>
  );
}
