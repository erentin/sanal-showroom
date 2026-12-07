// Showroom mimarisi: plan.ts içindeki kutu listesinden malzeme başına tek geometri üretir (az çizim çağrısı),
// üzerine podyum, cam cephe, tabelalar, marka yazısı, tablolar, halılar, perdeler ve armatürleri ekler.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { BackSide, BoxGeometry, type BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, type InstancedMesh, type Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, SphereGeometry, SRGBColorSpace, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BRAND } from '../brand';
import { ARTWORKS, B, BOXES, type Box, CURTAINS, FIXTURES, GLASS, PODIUM, RUGS, SIGNS, ZONES } from '../showroom/plan';
import { cameraBus, isTouch, useStore } from '../store';
import { glassMaterial, material, radialTexture, uvSpec } from './materials';

const stop = (e: ThreeEvent<MouseEvent | PointerEvent>) => e.stopPropagation();

/** Dünya koordinatlarına göre UV: komşu kutularda doku kesintisiz devam eder */
function boxGeometry(b: Box, tile: number, grainV: boolean): BufferGeometry {
  const g = new BoxGeometry(b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]);
  g.translate((b.x[0] + b.x[1]) / 2, (b.y[0] + b.y[1]) / 2, (b.z[0] + b.z[1]) / 2);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    let u: number;
    let v: number;
    if (Math.abs(nor.getY(i)) > 0.5) [u, v] = [x, z];
    else if (Math.abs(nor.getX(i)) > 0.5) [u, v] = grainV ? [y, z] : [z, y];
    else [u, v] = grainV ? [y, x] : [x, y];
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

function useMerged(boxes: Box[]) {
  return useMemo(() => {
    const groups = new Map<string, BufferGeometry[]>();
    for (const b of boxes) {
      if (b.m === 'none') continue;
      const key = `${b.m}|${b.cast ? 1 : 0}`;
      const { tile, grainV } = uvSpec(b.m);
      groups.set(key, [...(groups.get(key) ?? []), boxGeometry(b, tile, grainV)]);
    }
    return [...groups].map(([key, list]) => {
      const [m, cast] = key.split('|');
      const geometry = mergeGeometries(list)!;
      list.forEach((g) => g.dispose());
      return { key, m, cast: cast === '1', geometry };
    });
  }, [boxes]);
}

/** Yazı tipleri yüklendiğinde true olur; kanvas yazıları ondan sonra çizilir */
function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.all([document.fonts.load('600 64px "Cormorant Garamond"'), document.fonts.load('italic 500 40px "Cormorant Garamond"'), document.fonts.load('600 32px "Inter"')])
      .catch(() => undefined)
      .then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  // letterSpacing desteklenmeyen tarayıcılar için elle harf aralığı
  const total = [...text].reduce((s, ch) => s + ctx.measureText(ch).width + spacing, -spacing);
  let cx = x - total / 2;
  ctx.textAlign = 'left';
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

// ------------------------------------------------------------------ parçalar

function Podium() {
  const { x, z, r, h } = PODIUM;
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={h / 2} material={material('marble')} castShadow receiveShadow onClick={stop} onPointerOver={stop}>
        <cylinderGeometry args={[r, r, h, 72]} />
      </mesh>
      <mesh position-y={0.025} rotation-x={Math.PI / 2} material={material('led')}>
        <torusGeometry args={[r + 0.01, 0.012, 6, 96]} />
      </mesh>
      {/* Podyumun üstünde asılı halka armatür */}
      <mesh position-y={4.25} rotation-x={Math.PI / 2} material={material('led')}>
        <torusGeometry args={[2.25, 0.03, 8, 120]} />
      </mesh>
      <mesh position-y={4.29} rotation-x={Math.PI / 2} material={material('brass')}>
        <torusGeometry args={[2.25, 0.045, 8, 120, Math.PI * 2]} />
      </mesh>
      {[0, 2.1, 4.2].map((a) => (
        <mesh key={a} position={[Math.cos(a) * 2.25, (B.HH + 4.3) / 2, Math.sin(a) * 2.25]} material={material('metal')}>
          <cylinderGeometry args={[0.004, 0.004, B.HH - 4.3, 4]} />
        </mesh>
      ))}
    </group>
  );
}

function Exterior() {
  const sky = useMemo(() => {
    const g = new SphereGeometry(140, 24, 12);
    const colors = new Float32Array(g.attributes.position.count * 3);
    const top = new Color('#a9c8ea');
    const horizon = new Color('#f6f7f5');
    const c = new Color();
    for (let i = 0; i < g.attributes.position.count; i++) {
      const t = Math.max(0, Math.min(1, g.attributes.position.getY(i) / 90));
      c.copy(horizon).lerp(top, Math.pow(t, 0.7));
      colors.set([c.r * 1.6, c.g * 1.6, c.b * 1.6], i * 3);
    }
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    return g;
  }, []);
  return (
    <mesh geometry={sky}>
      <meshBasicMaterial vertexColors side={BackSide} toneMapped={false} fog={false} />
    </mesh>
  );
}

function SignBoard({ title, sub, w }: { title: string; sub?: string; w: number }) {
  const ready = useFontsReady();
  const tex = useMemo(
    () =>
      canvasTexture(1024, Math.round((1024 * 0.42) / w), (ctx, cw, ch) => {
        ctx.fillStyle = '#1b1a19';
        ctx.fillRect(0, 0, cw, ch);
        ctx.fillStyle = '#f1e9dc';
        ctx.textBaseline = 'middle';
        ctx.font = `600 ${ch * 0.3}px "Inter", sans-serif`;
        spaced(ctx, title, cw / 2, sub ? ch * 0.36 : ch * 0.5, ch * 0.09);
        if (sub) {
          ctx.font = `italic 500 ${ch * 0.28}px "Cormorant Garamond", serif`;
          ctx.fillStyle = '#c8a878';
          ctx.textAlign = 'center';
          ctx.fillText(sub, cw / 2, ch * 0.72);
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [title, sub, w, ready],
  );
  return (
    <>
      {[0, Math.PI].map((r) => (
        <mesh key={r} rotation-y={r} position-z={r ? -0.012 : 0.012}>
          <planeGeometry args={[w, 0.42]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      ))}
      <mesh material={material('metal')}>
        <boxGeometry args={[w + 0.02, 0.44, 0.02]} />
      </mesh>
      {[-w / 2 + 0.15, w / 2 - 0.15].map((x) => (
        <mesh key={x} position={[x, 0.22 + 0.4, 0]} material={material('metal')}>
          <cylinderGeometry args={[0.004, 0.004, 0.8, 4]} />
        </mesh>
      ))}
    </>
  );
}

/** Pirinç marka yazısı: kanvas yazısı alfa maskesi olarak kullanılır */
function BrandMark({ width, withTagline = true }: { width: number; withTagline?: boolean }) {
  const ready = useFontsReady();
  const h = width * (withTagline ? 0.34 : 0.24);
  const mat = useMemo(() => {
    const tex = canvasTexture(2048, Math.round((2048 * h) / width), (ctx, cw, ch) => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#fff';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${ch * (withTagline ? 0.62 : 0.86)}px "Cormorant Garamond", serif`;
      spaced(ctx, BRAND.name, cw / 2, ch * (withTagline ? 0.38 : 0.52), cw * 0.045);
      if (withTagline) {
        ctx.font = `500 ${ch * 0.12}px "Inter", sans-serif`;
        spaced(ctx, BRAND.tagline.toUpperCase(), cw / 2, ch * 0.84, cw * 0.012);
      }
    });
    return new MeshStandardMaterial({ color: '#c9a56a', metalness: 1, roughness: 0.25, alphaMap: tex, transparent: true, alphaTest: 0.35, envMapIntensity: 1.4 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, withTagline, ready]);
  return (
    <mesh material={mat}>
      <planeGeometry args={[width, h]} />
    </mesh>
  );
}

/** Giriş holündeki yön panosu; tıklanınca kat planı açılır */
function Directory() {
  const ready = useFontsReady();
  const tex = useMemo(
    () =>
      canvasTexture(512, 1536, (ctx, w, h) => {
        ctx.fillStyle = '#1b1a19';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#c8a878';
        ctx.font = '600 58px "Cormorant Garamond", serif';
        ctx.textBaseline = 'middle';
        spaced(ctx, BRAND.name, w / 2, 110, 22);
        ctx.fillStyle = '#8f877b';
        ctx.font = '500 22px "Inter", sans-serif';
        spaced(ctx, 'SHOWROOM REHBERİ', w / 2, 180, 5);
        ctx.strokeStyle = '#4a4540';
        ctx.beginPath();
        ctx.moveTo(60, 230);
        ctx.lineTo(w - 60, 230);
        ctx.stroke();
        ZONES.forEach((z, i) => {
          const y = 300 + i * 112;
          ctx.textAlign = 'left';
          ctx.fillStyle = '#c8a878';
          ctx.font = '500 26px "Inter", sans-serif';
          ctx.fillText(String(i + 1).padStart(2, '0'), 60, y);
          ctx.fillStyle = '#f1e9dc';
          ctx.font = '500 34px "Cormorant Garamond", serif';
          ctx.fillText(z.name, 120, y);
        });
        ctx.fillStyle = '#8f877b';
        ctx.font = '500 20px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Kat planı için dokunun', w / 2, h - 70);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready],
  );
  return (
    <mesh
      position={[-2.65, 1.12, 8.665]}
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        useStore.getState().setPanel('plan');
      }}
      onPointerOver={(e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer'))}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <planeGeometry args={[0.62, 1.86]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}

/** Kodla üretilen özgün soyut tablo */
function Artwork({ w, h, seed }: { w: number; h: number; seed: number }) {
  const tex = useMemo(
    () =>
      canvasTexture(512, Math.round((512 * h) / w), (ctx, cw, ch) => {
        let s = seed * 9301 + 49297;
        const rnd = () => ((s = (s * 233280 + 49297) % 2147483647), (s % 10000) / 10000);
        const palettes = [
          ['#e9e1d2', '#b5643c', '#2f3d4f', '#c8a878', '#8e9a85'],
          ['#ebe5d9', '#1f1e1d', '#c8a878', '#9a8474', '#d9c7a8'],
          ['#e4ddcf', '#6f7d6a', '#b98d5b', '#3b3a38', '#d6b79a'],
        ];
        const pal = palettes[seed % palettes.length];
        ctx.fillStyle = pal[0];
        ctx.fillRect(0, 0, cw, ch);
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = pal[1 + Math.floor(rnd() * 4)];
          ctx.globalAlpha = 0.82;
          const [x, y, r] = [rnd() * cw, rnd() * ch, (0.12 + rnd() * 0.22) * Math.min(cw, ch)];
          ctx.beginPath();
          if (rnd() > 0.5) ctx.arc(x, y, r, Math.PI, 0);
          else ctx.rect(x - r, y - r * 0.6, r * 2, r * 1.2 * (0.4 + rnd()));
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = pal[1];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cw * 0.1, ch * (0.3 + rnd() * 0.4));
        ctx.bezierCurveTo(cw * 0.35, ch * rnd(), cw * 0.65, ch * rnd(), cw * 0.9, ch * (0.3 + rnd() * 0.4));
        ctx.stroke();
      }),
    [w, h, seed],
  );
  return (
    <>
      <mesh material={material('oak')} position-z={0.015}>
        <boxGeometry args={[w + 0.08, h + 0.08, 0.03]} />
      </mesh>
      <mesh position-z={0.032}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
    </>
  );
}

function Rugs() {
  const mats = useMemo(() => RUGS.map(([, , , , color]) => new MeshStandardMaterial({ color, roughness: 1, normalMap: (material('linen') as MeshStandardMaterial).normalMap })), []);
  const geos = useMemo(
    () =>
      RUGS.map(([, , w, d]) => {
        const g = new PlaneGeometry(w, d);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 2.2, uv.getY(i) * d * 2.2);
        return g;
      }),
    [],
  );
  return (
    <>
      {RUGS.map(([x, z], i) => (
        <mesh key={i} geometry={geos[i]} material={mats[i]} position={[x, 0.014, z]} rotation-x={-Math.PI / 2} receiveShadow />
      ))}
    </>
  );
}

function Curtains() {
  const items = useMemo(
    () =>
      CURTAINS.map((c) => {
        const width = c.a1 - c.a0;
        const g = new PlaneGeometry(width, c.h, Math.round(width * 28), 1);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / width) * Math.PI * 2 * width * 2.6) * 0.045);
        g.computeVertexNormals();
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width * 2.5, uv.getY(i) * c.h * 2.5);
        const mid = (c.a0 + c.a1) / 2;
        return { g, position: (c.axis === 'x' ? [mid, c.h / 2 + 0.03, c.at] : [c.at, c.h / 2 + 0.03, mid]) as [number, number, number], ry: c.axis === 'x' ? 0 : Math.PI / 2 };
      }),
    [],
  );
  const mat = useMemo(() => new MeshStandardMaterial({ color: '#efe8da', roughness: 1, side: DoubleSide, normalMap: (material('linen') as MeshStandardMaterial).normalMap }), []);
  return (
    <>
      {items.map((it, i) => (
        <mesh key={i} geometry={it.g} material={mat} position={it.position} rotation-y={it.ry} castShadow />
      ))}
    </>
  );
}

/** Ray spot başlıkları ve ışık havuzları (zemin ve duvarlardaki sıcak ışık izleri) */
function FixturesAndPools() {
  const heads = useRef<InstancedMesh>(null);
  const pools = useRef<InstancedMesh>(null);
  const poolTex = useMemo(() => radialTexture('rgba(255,222,176,0.5)', 'rgba(255,222,176,0)'), []);
  useLayoutEffect(() => {
    const o = new Object3D();
    const up = new Vector3(0, 1, 0);
    FIXTURES.forEach((f, i) => {
      o.position.set(...f.p);
      o.quaternion.setFromUnitVectors(up, new Vector3(f.p[0] - f.t[0], f.p[1] - f.t[1], f.p[2] - f.t[2]).normalize());
      o.scale.set(1, 1, 1);
      o.updateMatrix();
      heads.current!.setMatrixAt(i, o.matrix);
      // Işık havuzu
      o.quaternion.identity();
      o.rotation.set(0, 0, 0);
      if (f.on === 'floor') {
        o.position.set(f.t[0], f.t[1] + 0.022, f.t[2]);
        o.rotation.x = -Math.PI / 2;
        o.scale.set(f.radius * 2.2, f.radius * 2.2, 1);
      } else {
        const n = { e: [1, 0], w: [-1, 0], n: [0, -1], s: [0, 1] }[f.on];
        o.position.set(f.t[0] + n[0] * 0.012, f.t[1] - 0.1, f.t[2] + n[1] * 0.012);
        o.rotation.y = Math.atan2(n[0], n[1]);
        o.scale.set(f.radius * 2.1, f.radius * 3.4, 1);
      }
      o.updateMatrix();
      pools.current!.setMatrixAt(i, o.matrix);
      pools.current!.setColorAt(i, new Color(1, 0.9, 0.74).multiplyScalar(0.55 * f.intensity));
    });
    heads.current!.instanceMatrix.needsUpdate = true;
    pools.current!.instanceMatrix.needsUpdate = true;
    if (pools.current!.instanceColor) pools.current!.instanceColor.needsUpdate = true;
  }, []);
  return (
    <>
      <instancedMesh ref={heads} args={[undefined, undefined, FIXTURES.length]} material={material('metal')} frustumCulled={false}>
        <cylinderGeometry args={[0.04, 0.05, 0.14, 12]} />
      </instancedMesh>
      <instancedMesh ref={pools} args={[undefined, undefined, FIXTURES.length]} frustumCulled={false} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={poolTex} transparent depthWrite={false} blending={2} toneMapped={false} polygonOffset polygonOffsetFactor={-2} />
      </instancedMesh>
    </>
  );
}

/** Tıklanınca kameranın o noktaya yürüdüğü görünmez zemin yüzeyi ve fare işaretçisi */
function WalkSurface() {
  const marker = useRef<Mesh>(null);
  return (
    <>
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={0.021}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          const s = useStore.getState();
          if (s.tour.active) return;
          s.select(null);
          cameraBus.walkTo?.(e.point.x, e.point.z);
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          if (isTouch || !marker.current) return;
          marker.current.visible = true;
          marker.current.position.set(e.point.x, 0.03, e.point.z);
        }}
        onPointerOut={() => marker.current && (marker.current.visible = false)}
      >
        <planeGeometry args={[B.W * 2, B.D * 2]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={marker} rotation-x={-Math.PI / 2} visible={false} renderOrder={3}>
        <ringGeometry args={[0.15, 0.18, 40]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.8} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}

export function Architecture() {
  const merged = useMerged(BOXES);
  const glass = useMerged(GLASS);
  return (
    <group>
      {merged.map((g) => (
        <mesh key={g.key} geometry={g.geometry} material={material(g.m)} castShadow={g.cast} receiveShadow onClick={stop} onPointerOver={stop} onPointerMove={stop} />
      ))}
      {glass.map((g) => (
        <mesh key={g.key} geometry={g.geometry} material={glassMaterial} renderOrder={1} />
      ))}
      <Podium />
      <Exterior />
      <WalkSurface />
      <Rugs />
      <Curtains />
      <FixturesAndPools />
      <Directory />
      {SIGNS.map((s, i) => (
        <group key={i} position={s.p} rotation-y={s.ry}>
          <SignBoard title={s.title} sub={s.sub} w={s.w} />
        </group>
      ))}
      {ARTWORKS.map((a, i) => (
        <group key={i} position={a.p} rotation-y={a.ry}>
          <Artwork w={a.w} h={a.h} seed={a.seed} />
        </group>
      ))}
      {/* Marka yazıları: resepsiyon arkasındaki taş duvar ve nefin kuzey ucu */}
      <group position={[7.585, 2.15, 10.1]} rotation-y={-Math.PI / 2}>
        <BrandMark width={3.6} />
      </group>
      <group position={[0, 4.45, -12.85]}>
        <BrandMark width={5.2} withTagline={false} />
      </group>
    </group>
  );
}
