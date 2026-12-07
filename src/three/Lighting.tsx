// Aydınlatma ve görüntü işleme.
//  - Ortam: Poly Haven HDRI (görüntü tabanlı aydınlatma, yansımalar)
//  - Güneş: güney cam cepheden giren tek yönlü ışık; sahne statik olduğu için gölge haritası yalnızca içerik değişince yenilenir
//  - Spot havuzu: onlarca armatürün hepsi gerçek ışık değildir; kameraya en yakın birkaç armatüre sınırlı sayıda SpotLight atanır
//  - Kalite kademesine göre ortam perdelemesi (N8AO), parlama ve kenar yumuşatma
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { ACESFilmicToneMapping, NoToneMapping, Object3D, type SpotLight } from 'three';
import { assetUrl } from '../data/api';
import { B, FIXTURES, PODIUM } from '../showroom/plan';
import { pose } from '../store';
import type { Tier } from '../types';

let shadowDirty = 0;
/** Sahneye model eklendiğinde/çıkarıldığında çağrılır: güneş gölgesi birkaç kare boyunca yeniden hesaplanır */
export function requestShadowUpdate() {
  shadowDirty = 4;
}

const POOL: Record<Tier, number> = { low: 3, medium: 6, high: 8, ultra: 10 };
const SHADOW: Record<Tier, number> = { low: 0, medium: 2048, high: 4096, ultra: 4096 };

function Sun({ tier }: { tier: Tier }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    requestShadowUpdate();
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl, tier]);
  useFrame(() => {
    if (shadowDirty > 0) {
      gl.shadowMap.needsUpdate = true;
      shadowDirty--;
    }
  });
  const size = SHADOW[tier];
  return (
    <directionalLight position={[-9, 15, 34]} intensity={3.4} color="#fff1dc" castShadow={size > 0} shadow-mapSize={[size || 512, size || 512]} shadow-bias={-0.0006} shadow-normalBias={0.04}>
      <orthographicCamera attach="shadow-camera" args={[-B.W - 3, B.W + 3, B.D + 6, -B.D - 6, 1, 80]} />
    </directionalLight>
  );
}

function SpotPool({ count }: { count: number }) {
  const { scene } = useThree();
  const lights = useRef<(SpotLight | null)[]>([]);
  const state = useRef({ assigned: new Array<number>(count).fill(-1), level: new Array<number>(count).fill(0), wanted: [] as number[], timer: 0 });
  const targets = useMemo(() => Array.from({ length: count }, () => new Object3D()), [count]);

  useEffect(() => {
    targets.forEach((t, i) => {
      scene.add(t);
      if (lights.current[i]) lights.current[i]!.target = t;
    });
    state.current = { assigned: new Array<number>(count).fill(-1), level: new Array<number>(count).fill(0), wanted: [], timer: 0 };
    return () => targets.forEach((t) => scene.remove(t));
  }, [scene, targets, count]);

  useFrame((_, dt) => {
    const st = state.current;
    st.timer -= dt;
    if (st.timer <= 0) {
      st.timer = 0.3;
      const fx = -Math.sin(pose.yaw);
      const fz = -Math.cos(pose.yaw);
      // Kameraya yakın ve bakış yönündeki armatürler önceliklidir
      st.wanted = FIXTURES.map((f, i) => {
        const dx = f.t[0] - pose.x;
        const dz = f.t[2] - pose.z;
        const d = Math.hypot(dx, dz);
        return [i, d - 2.5 * ((dx * fx + dz * fz) / (d || 1))] as const;
      })
        .sort((a, b) => a[1] - b[1])
        .slice(0, count)
        .map((x) => x[0]);
    }
    for (let i = 0; i < count; i++) {
      const light = lights.current[i];
      if (!light) continue;
      const keep = st.wanted.includes(st.assigned[i]);
      st.level[i] += ((keep ? 1 : 0) - st.level[i]) * Math.min(1, dt * 5);
      if (!keep && st.level[i] < 0.03) {
        const next = st.wanted.find((w) => !st.assigned.includes(w));
        if (next !== undefined) {
          st.assigned[i] = next;
          const f = FIXTURES[next];
          light.position.set(...f.p);
          targets[i].position.set(...f.t);
          light.angle = f.angle;
        }
      }
      const f = FIXTURES[st.assigned[i]];
      light.intensity = f ? st.level[i] * f.intensity * 42 : 0;
    }
  });

  return (
    <>
      {targets.map((_, i) => (
        <spotLight key={i} ref={(l) => void (lights.current[i] = l)} color="#ffe2bd" penumbra={0.85} decay={1.7} distance={11} intensity={0} />
      ))}
    </>
  );
}

function ToneSetup({ composer }: { composer: boolean }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.toneMapping = composer ? NoToneMapping : ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.92;
  }, [gl, composer]);
  return null;
}

export function Lighting({ tier }: { tier: Tier }) {
  return (
    <>
      <Environment files={assetUrl('hdri/photo_studio_loft_hall.hdr')} environmentIntensity={0.55} />
      <hemisphereLight args={['#ffffff', '#e2d8ca', 0.36]} />
      <Sun tier={tier} />
      <SpotPool count={POOL[tier]} />
      {/* Podyum halkası ve nef ışıklığının verdiği yumuşak dolgu */}
      <pointLight position={[PODIUM.x, 4.0, PODIUM.z]} intensity={7} distance={9} decay={1.8} color="#ffe6c4" />
      <pointLight position={[0, 5.2, -6]} intensity={22} distance={14} decay={1.6} color="#f2f6ff" />
      <ToneSetup composer={tier !== 'low'} />
      {tier !== 'low' && (
        <EffectComposer multisampling={tier === 'medium' ? 0 : 4} enableNormalPass={false}>
          <N8AO aoRadius={0.85} intensity={2.4} distanceFalloff={1} halfRes={tier !== 'ultra'} quality={tier === 'ultra' ? 'high' : tier === 'high' ? 'medium' : 'low'} />
          {tier === 'medium' ? <SMAA /> : <Bloom mipmapBlur luminanceThreshold={1.05} luminanceSmoothing={0.25} intensity={0.28} radius={0.72} />}
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </>
  );
}
