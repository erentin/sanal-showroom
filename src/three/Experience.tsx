import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { isTouch, useStore } from '../store';
import type { Tier } from '../types';
import { Architecture } from './Architecture';
import { Lighting } from './Lighting';
import { Player } from './Player';
import { Products } from './Products';
import { Staff } from './Staff';

const ORDER: Tier[] = ['low', 'medium', 'high', 'ultra'];
const DPR: Record<Tier, number> = { low: 1, medium: 1.5, high: 2, ultra: 2 };

/** "Otomatik" kalite: kare hızı düşerse kademeyi indirir, rahatsa yükseltir */
const auto = { changes: 0 };
function AutoQuality() {
  const step = (dir: 1 | -1) => {
    const s = useStore.getState();
    // Kademe değişimi tuvali yeniden kurabildiği için en çok dört kez ayar yapılır; sonra bulunan kademede kalınır
    if (s.quality !== 'auto' || auto.changes >= 4) return;
    auto.changes++;
    const max = isTouch ? 1 : 2; // otomatik mod telefonda en çok "orta", masaüstünde "yüksek" seçer
    const i = Math.min(max, Math.max(0, ORDER.indexOf(s.tier) + dir));
    if (ORDER[i] !== s.tier) s.setTier(ORDER[i]);
  };
  return <PerformanceMonitor ms={300} iterations={8} threshold={0.8} bounds={(hz) => (hz > 90 ? [45, 85] : [34, 56])} flipflops={2} onDecline={() => step(-1)} onIncline={() => step(1)} />;
}

export const perfEnabled = new URLSearchParams(location.search).has('perf');
export const perfStats = { fps: 0, ms: 0, calls: 0, triangles: 0, textures: 0, geometries: 0, meshes: 0 };

/** ?perf=1: ölçülen değerleri perfStats'e ve #perf öğesine yazar */
function PerfProbe() {
  const { gl, scene } = useThree();
  const acc = useRef({ frames: 0, time: 0, worst: 0 });
  // Post-processing birden çok geçiş çizer; kare başına toplamı görmek için sayaç elle sıfırlanır
  useEffect(() => {
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = true;
    };
  }, [gl]);
  // Bir önceki karenin toplamı, yeni kare başlamadan hemen önce okunur (tüm geçişler bittikten sonra)
  const last = useRef({ calls: 0, triangles: 0 });
  useFrame(() => {
    last.current.calls = gl.info.render.calls;
    last.current.triangles = gl.info.render.triangles;
    gl.info.reset();
  }, -10);
  useFrame((_, dt) => {
    const a = acc.current;
    a.frames++;
    a.time += dt;
    a.worst = Math.max(a.worst, dt);
    if (a.time < 0.5) return;
    let meshes = 0;
    scene.traverseVisible((o) => {
      if ((o as { isMesh?: boolean }).isMesh) meshes++;
    });
    Object.assign(perfStats, { fps: Math.round(a.frames / a.time), ms: +((a.time / a.frames) * 1000).toFixed(1), calls: last.current.calls, triangles: last.current.triangles, textures: gl.info.memory.textures, geometries: gl.info.memory.geometries, meshes });
    const el = document.getElementById('perf');
    if (el) {
      const res = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).reduce((s, r) => s + (r.transferSize || r.encodedBodySize || 0), 0);
      el.textContent = `${perfStats.fps} FPS · ${perfStats.ms} ms (en kötü ${(a.worst * 1000).toFixed(0)}) · ${perfStats.calls} çizim · ${perfStats.triangles.toLocaleString('tr-TR')} üçgen · ${perfStats.meshes} mesh · ${perfStats.textures} doku · ${(res / 1048576).toFixed(1)} MB indirildi · kademe: ${useStore.getState().tier}`;
    }
    a.frames = 0;
    a.time = 0;
    a.worst = 0;
  });
  return null;
}

function GlInfo() {
  // WebGL bağlamı kaybolursa (bellek baskısı) kullanıcıya haber ver
  const { gl } = useThree();
  useEffect(() => {
    const lost = (e: Event) => {
      e.preventDefault();
      useStore.getState().notify('Grafik bağlamı kayboldu. Sayfayı yenileyin veya Ayarlar’dan kaliteyi düşürün.');
    };
    gl.domElement.addEventListener('webglcontextlost', lost);
    return () => gl.domElement.removeEventListener('webglcontextlost', lost);
  }, [gl]);
  return null;
}

export function Experience() {
  const tier = useStore((s) => s.tier);
  const quality = useStore((s) => s.quality);
  const inspecting = useStore((s) => s.inspecting);
  const ready = useStore((s) => s.catalog !== null);
  return (
    <Canvas
      // Gölge ve kenar yumuşatma ayarı bağlam kurulurken belirlenir; düşük kademeye geçişte tuval yeniden kurulur
      key={tier === 'low' ? 'low' : 'full'}
      shadows={tier === 'low' ? false : 'percentage'}
      dpr={Math.min(window.devicePixelRatio || 1, DPR[tier])}
      camera={{ fov: 62, near: 0.1, far: 400, position: [0, 1.62, 11.6] }}
      gl={{ antialias: tier === 'low', powerPreference: 'high-performance', stencil: false }}
      // İnceleme stüdyosu açıkken arka plandaki showroom çizilmez
      frameloop={inspecting ? 'never' : 'always'}
      onPointerMissed={() => useStore.getState().select(null)}
      style={{ touchAction: 'none' }}
    >
      <Suspense fallback={null}>
        <Lighting tier={tier} />
      </Suspense>
      <Architecture />
      {ready && <Products />}
      <Suspense fallback={null}>
        <Staff />
      </Suspense>
      <Player />
      <GlInfo />
      {quality === 'auto' && <AutoQuality />}
      {perfEnabled && <PerfProbe />}
    </Canvas>
  );
}
