// Mağaza çalışanları: Deniz (karşılama), Selin (iç mimari danışman), Mert (satış danışmanı).
// Modeller ve animasyonlar Microsoft Rocketbox Avatar Library'den (MIT) dönüştürülmüştür; bkz. scripts/build-staff.mjs
// Davranış: beklerken nefes alıp duruş değiştirir; kullanıcı yaklaşınca ona döner ve el sallar;
// asistan paneli o çalışanla açıkken konuşma jestleri oynar.
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import { AnimationClip, AnimationMixer, type AnimationAction, type Group, LoopOnce, LoopRepeat, MathUtils, type Mesh, type Object3D } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { assetUrl } from '../data/api';
import staffAssets from '../data/staff-assets.json';
import { STAFF, type StaffSpot } from '../showroom/plan';
import { pose, useStore } from '../store';
import { blobShadowMaterial } from './materials';

const NEAR = 3.8;

/** Klibi bu avatarın iskeletinde bulunan kemiklerle sınırlar (eksik kemik uyarılarını önler) */
function fit(clip: AnimationClip, root: Object3D, name: string) {
  // Kök zincirindeki düğümler (eksen dönüşümü yardımcıları ve Bip01) atlanır: animasyon dosyaları Z-yukarı,
  // avatarlar Y-yukarı dışa aktarıldığı için kök dönüşleri uyuşmaz; gövde duruşu avatarın kendi kökünden gelir.
  const tracks = clip.tracks.filter((t) => {
    const node = t.name.slice(0, t.name.lastIndexOf('.'));
    return !/AssimpFbx|^RootNode$|^Bip01$|Footsteps/.test(node) && root.getObjectByName(node);
  });
  return new AnimationClip(name, clip.duration, tracks);
}

function Person({ spot }: { spot: StaffSpot }) {
  const sex = spot.id === 'mert' ? 'm' : 'f';
  const gltf = useGLTF(assetUrl(`staff/${spot.model}.glb`));
  const idle = useGLTF(assetUrl(`staff/anim-${sex}-idle-neutral.glb`));
  const wave = useGLTF(assetUrl(`staff/anim-${sex}-wave.glb`));
  const talk = useGLTF(assetUrl(`staff/anim-${sex}-gestic-talk-neutral.glb`));
  const group = useRef<Group>(null);
  const near = useStore((s) => s.nearStaff === spot.id);
  const talking = useStore((s) => s.panel === 'assistant' && s.persona === spot.id);
  const info = staffAssets.find((a) => a.id === spot.model)!;
  const scale = info.target_height_m / info.bounds[1];

  const rig = useMemo(() => {
    const object = cloneSkinned(gltf.scene);
    object.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false; // iskelet animasyonunda sınır kutusu güvenilir değil
      mesh.castShadow = false; // güneş gölgesi statik hesaplanır; hareketli gövde için temas gölgesi kullanılır
      mesh.receiveShadow = true;
    });
    const mixer = new AnimationMixer(object);
    const actions = {
      idle: mixer.clipAction(fit(idle.animations[0], object, 'idle')),
      wave: mixer.clipAction(fit(wave.animations[0], object, 'wave')),
      talk: mixer.clipAction(fit(talk.animations[0], object, 'talk')),
    };
    actions.idle.setLoop(LoopRepeat, Infinity).play();
    actions.wave.setLoop(LoopOnce, 1);
    actions.wave.clampWhenFinished = true;
    actions.talk.setLoop(LoopRepeat, Infinity);
    return { object, mixer, actions, current: actions.idle as AnimationAction, greetedAt: -100 };
  }, [gltf, idle, wave, talk]);

  useEffect(() => () => void rig.mixer.stopAllAction(), [rig]);

  const play = (next: AnimationAction, fadeTime = 0.35) => {
    if (rig.current === next) return;
    next.reset().setEffectiveWeight(1).fadeIn(fadeTime).play();
    rig.current.fadeOut(fadeTime);
    rig.current = next;
  };

  // Yaklaşınca selamla; panel açıkken konuş; aksi halde bekle
  useEffect(() => {
    const now = performance.now() / 1000;
    if (talking) play(rig.actions.talk);
    else if (near && now - rig.greetedAt > 25) {
      rig.greetedAt = now;
      play(rig.actions.wave, 0.25);
    } else if (rig.current === rig.actions.talk) play(rig.actions.idle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, talking, rig]);

  useEffect(() => {
    const done = (e: { action: AnimationAction }) => {
      if (e.action === rig.actions.wave && rig.current === rig.actions.wave) play(useStore.getState().panel === 'assistant' && useStore.getState().persona === spot.id ? rig.actions.talk : rig.actions.idle, 0.5);
    };
    rig.mixer.addEventListener('finished', done);
    return () => rig.mixer.removeEventListener('finished', done);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rig, spot.id]);

  useFrame((_, dt) => {
    rig.mixer.update(Math.min(dt, 0.1));
    const g = group.current;
    if (!g) return;
    // Kullanıcı yakınsa ona dön (duruş yönünden en çok ±75°)
    const d = Math.hypot(pose.x - spot.p[0], pose.z - spot.p[1]);
    let want = spot.ry;
    if (d < NEAR + 1.5) {
      const to = Math.atan2(pose.x - spot.p[0], pose.z - spot.p[1]);
      const diff = MathUtils.clamp(MathUtils.euclideanModulo(to - spot.ry + Math.PI, Math.PI * 2) - Math.PI, -1.3, 1.3);
      want = spot.ry + diff;
    }
    g.rotation.y += (MathUtils.euclideanModulo(want - g.rotation.y + Math.PI, Math.PI * 2) - Math.PI) * Math.min(1, dt * 3);
  });

  const open = () => useStore.getState().openAssistant(spot.id);
  return (
    <group position={[spot.p[0], 0, spot.p[1]]}>
      <group ref={group} rotation-y={spot.ry}>
        <primitive object={rig.object} scale={scale} />
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.012} material={blobShadowMaterial()} scale={[1.0, 0.8, 1]} renderOrder={1}>
        <planeGeometry />
      </mesh>
      {/* Tıklama gövdesi: iskeletli mesh yerine basit bir silindir */}
      <mesh
        position-y={0.9}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          open();
        }}
        onPointerOver={(e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer'))}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <cylinderGeometry args={[0.32, 0.32, 1.8, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {near && !talking && (
        <Html position={[0, info.target_height_m + 0.28, 0]} center zIndexRange={[5, 0]}>
          <button className="staff-chip" onClick={open}>
            <strong>{spot.name}</strong>
            <span>{spot.role} · Konuş</span>
          </button>
        </Html>
      )}
    </group>
  );
}

export function Staff() {
  const entered = useStore((s) => s.entered);
  return (
    <>
      {STAFF.map((spot, i) =>
        // Yükleme ekranında yalnızca girişteki Deniz yüklenir; diğerleri içeri girildikten sonra gelir
        i === 0 || entered ? (
          <Suspense key={spot.id} fallback={null}>
            <Person spot={spot} />
          </Suspense>
        ) : null,
      )}
    </>
  );
}
