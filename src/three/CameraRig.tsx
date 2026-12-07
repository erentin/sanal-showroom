import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils, type PerspectiveCamera, Vector3 } from 'three';
import { cameraBus } from '../store';
import { WALK } from './Room';

const EYE = 1.6; // göz yüksekliği (m)
const SPEED = 2.4; // klavye ile yürüme hızı (m/sn)
const clampX = (x: number) => MathUtils.clamp(x, -WALK.x, WALK.x);
const clampZ = (z: number) => MathUtils.clamp(z, -WALK.z, WALK.z);

/**
 * Göz hizasında serbest gezinme:
 *  - sürükle: etrafa bak (fare ve dokunmatik)
 *  - zemine tıkla / dokun: o noktaya ilerle
 *  - W A S D veya ok tuşları: yürü
 *  - tekerlek / iki parmak: yakınlaştır (görüş açısı)
 *  - ürün seçilince kamera ürünün karşısına kayar
 */
export function CameraRig() {
  const { camera, gl } = useThree();
  const s = useRef({
    yaw: 0,
    pitch: -0.08,
    pos: new Vector3(0, EYE, 2.7),
    target: new Vector3(0, EYE, 2.7),
    lookYaw: null as number | null,
    lookPitch: 0,
    fov: 62,
    keys: new Set<string>(),
  });

  useEffect(() => {
    const st = s.current;
    cameraBus.moveTo = (x, z) => {
      st.target.set(clampX(x), EYE, clampZ(z));
    };
    cameraBus.focusOn = (x, z, height, size) => {
      // Ürüne, kameranın şu an bulunduğu taraftan yaklaş.
      const dir = new Vector3(st.pos.x - x, 0, st.pos.z - z);
      if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
      dir.normalize();
      const dist = Math.max(2.2, size * 1.5);
      st.target.set(clampX(x + dir.x * dist), EYE, clampZ(z + dir.z * dist));
      const dx = x - st.target.x;
      const dz = z - st.target.z;
      // Bilgi paneli ürünü kapatmasın: geniş ekranda panel sağda, telefonda altta açılır.
      const narrow = window.innerWidth <= 720;
      st.lookYaw = Math.atan2(-dx, -dz) - (narrow ? 0 : 0.2);
      st.lookPitch = Math.atan2(height * 0.5 - EYE, Math.hypot(dx, dz)) - (narrow ? 0.3 : 0);
    };
    return () => {
      cameraBus.moveTo = cameraBus.focusOn = undefined;
    };
  }, []);

  useEffect(() => {
    const st = s.current;
    const el = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch = 0;

    const down = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      pinch = 0;
    };
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) st.fov = MathUtils.clamp(st.fov - (d - pinch) * 0.12, 30, 72);
        pinch = d;
        return;
      }
      st.lookYaw = null; // kullanıcı bakışı devraldı
      st.yaw += dx * 0.0045;
      st.pitch = MathUtils.clamp(st.pitch + dy * 0.0045, -1.1, 0.7);
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      pinch = 0;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      st.fov = MathUtils.clamp(st.fov + e.deltaY * 0.03, 30, 72);
    };
    const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');
    const keydown = (e: KeyboardEvent) => !typing() && st.keys.add(e.code);
    const keyup = (e: KeyboardEvent) => st.keys.delete(e.code);
    const blur = () => st.keys.clear();

    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', blur);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', blur);
    };
  }, [gl]);

  useFrame((_, rawDt) => {
    const st = s.current;
    const dt = Math.min(rawDt, 0.1);
    const k = st.keys;

    const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const side = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    if (fwd || side) {
      const sin = Math.sin(st.yaw);
      const cos = Math.cos(st.yaw);
      const len = Math.hypot(fwd, side);
      const vx = (-sin * fwd + cos * side) / len;
      const vz = (-cos * fwd - sin * side) / len;
      st.target.set(clampX(st.pos.x + vx * SPEED * 0.35), EYE, clampZ(st.pos.z + vz * SPEED * 0.35));
      st.lookYaw = null;
    }

    st.pos.lerp(st.target, 1 - Math.exp(-4.5 * dt));
    if (st.lookYaw !== null) {
      const d = MathUtils.euclideanModulo(st.lookYaw - st.yaw + Math.PI, Math.PI * 2) - Math.PI;
      const t = 1 - Math.exp(-5 * dt);
      st.yaw += d * t;
      st.pitch += (st.lookPitch - st.pitch) * t;
      if (Math.abs(d) < 0.002 && Math.abs(st.lookPitch - st.pitch) < 0.002) st.lookYaw = null;
    }

    camera.position.copy(st.pos);
    camera.rotation.set(st.pitch, st.yaw, 0, 'YXZ');
    const cam = camera as PerspectiveCamera;
    if (Math.abs(cam.fov - st.fov) > 0.01) {
      cam.fov += (st.fov - cam.fov) * (1 - Math.exp(-10 * dt));
      cam.updateProjectionMatrix();
    }
  });

  return null;
}
