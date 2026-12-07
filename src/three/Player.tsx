// Göz hizasında gezinme. Girdi yöntemleri:
//  - sürükle: etrafa bak (fare ve dokunmatik)      - zemine tıkla / dokun: yol bulup o noktaya yürü
//  - W A S D / ok tuşları: yürü (Shift: hızlı)      - mobil joystick (pose.input)
//  - tekerlek / iki parmak: yakınlaş               - R: girişe dön
// Kamera yalnızca gezinme ızgarasının açık hücrelerinde durabilir; duvar ve mobilyaların içinden geçemez.
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils, type PerspectiveCamera, Vector3 } from 'three';
import { clearView, findPath, isFree, nearestFree } from '../showroom/nav';
import { STAFF, ZONES, zoneAt } from '../showroom/plan';
import { cameraBus, pose, reducedMotion, useStore } from '../store';

export const EYE = 1.62;
const WALK = 2.7;
const view = { pitch: -0.05, fov: 62 };
/** ?fast: otomatik testler için yürüyüşler anında tamamlanır */
const FAST = new URLSearchParams(location.search).has('fast');

function fade(then: () => void) {
  const el = document.getElementById('fade');
  if (!el) return then();
  el.classList.add('on');
  setTimeout(() => {
    then();
    requestAnimationFrame(() => el.classList.remove('on'));
  }, 240);
}

export function Player() {
  const { camera, gl } = useThree();
  const s = useRef({
    path: [] as [number, number][],
    speed: 0,
    look: null as { x: number; y: number; z: number; yawBias: number; pitchBias: number } | null,
    fly: false,
    keys: new Set<string>(),
    tick: 0,
  });

  useEffect(() => {
    const st = s.current;
    const yawTo = (x: number, z: number) => Math.atan2(-(x - pose.x), -(z - pose.z));
    cameraBus.walkTo = (x, z) => {
      const path = findPath(pose.x, pose.z, x, z);
      if (!path) return;
      st.path = path;
      st.look = null;
      st.fly = false;
    };
    cameraBus.focusOn = (x, y, z, size) => {
      // Ürünün çevresinde, kameranın geldiği yöne en yakın açık noktayı bul
      const dist = MathUtils.clamp(size * 1.35 + 1.3, 2.0, 4.4);
      const base = Math.atan2(pose.x - x, pose.z - z);
      let spot: [number, number] | null = null;
      // Önce ideal mesafe; sığmıyorsa biraz yakın ya da uzak. Sehpa gibi alçak mobilyalar yürümeyi keser ama görüşü kesmez.
      for (const k of [1, 0.85, 1.2, 0.7]) {
        for (let i = 0; i < 16 && !spot; i++) {
          const a = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
          const [px, pz] = [x + Math.sin(a) * dist * k, z + Math.cos(a) * dist * k];
          // Duvara yaslı ürünlerde merkez duvar payına düşebilir; görüş hattı ürünün ön yüzüne kadar denetlenir
          const e = Math.min(size / 2, 0.6);
          if (isFree(px, pz) && clearView(px, pz, x + Math.sin(a) * e, z + Math.cos(a) * e)) spot = [px, pz];
        }
        if (spot) break;
      }
      spot ??= nearestFree(x, z);
      if (spot) st.path = findPath(pose.x, pose.z, spot[0], spot[1]) ?? [];
      const narrow = window.innerWidth <= 760;
      // Bilgi paneli ürünü kapatmasın: geniş ekranda panel sağda, telefonda altta açılır
      st.look = { x, y, z, yawBias: narrow ? 0 : -0.2, pitchBias: narrow ? -0.24 : 0 };
      st.fly = false;
    };
    cameraBus.jumpTo = (cam, look, instant) => {
      const go = () => {
        const p = nearestFree(cam[0], cam[1]) ?? cam;
        pose.x = p[0];
        pose.z = p[1];
        pose.yaw = yawTo(look[0], look[1]);
        view.pitch = -0.04;
        st.path = [];
        st.look = null;
        st.fly = false;
      };
      if (instant) go();
      else fade(go);
    };
    cameraBus.flyTo = (cam, look) => {
      if (reducedMotion) {
        cameraBus.jumpTo!(cam, [look[0], look[2]]);
        return;
      }
      const path = findPath(pose.x, pose.z, cam[0], cam[1]);
      if (!path || path.length > 14) return cameraBus.jumpTo!(cam, [look[0], look[2]]);
      st.path = path;
      st.look = { x: look[0], y: look[1], z: look[2], yawBias: 0, pitchBias: 0 };
      st.fly = true;
    };
    cameraBus.reset = () => cameraBus.jumpTo!(ZONES[0].cam, ZONES[0].look);
    // Otomatik testler için: dünya noktasının ekrandaki piksel konumu (kamera arkasındaysa null)
    const v = new Vector3();
    cameraBus.project = (x, y, z) => {
      v.set(x, y, z).project(camera);
      const r = gl.domElement.getBoundingClientRect();
      return v.z > 1 || v.z < -1 ? null : [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
    };
    return () => {
      cameraBus.walkTo = cameraBus.focusOn = cameraBus.jumpTo = cameraBus.flyTo = cameraBus.reset = cameraBus.project = undefined;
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
        if (pinch) view.fov = MathUtils.clamp(view.fov - (d - pinch) * 0.1, 34, 70);
        pinch = d;
        return;
      }
      if (Math.abs(dx) + Math.abs(dy) < 0.5) return;
      st.look = null; // kullanıcı bakışı devraldı
      const k = 0.0042 * (view.fov / 62);
      pose.yaw += dx * k;
      view.pitch = MathUtils.clamp(view.pitch + dy * k, -1.0, 0.75);
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      pinch = 0;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      view.fov = MathUtils.clamp(view.fov + Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 60) * 0.035, 34, 70);
    };
    const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');
    const keydown = (e: KeyboardEvent) => {
      if (typing() || e.metaKey || e.ctrlKey) return;
      st.keys.add(e.code);
      if (e.code === 'KeyR') cameraBus.reset?.();
    };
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
    const dt = Math.min(rawDt, 0.08);
    const k = st.keys;
    const store = useStore.getState();
    if (!store.entered) {
      // Yükleme ekranı sırasında girişten nefe doğru çok yavaş bir ilerleme
      camera.position.set(pose.x, EYE, pose.z);
      camera.rotation.set(view.pitch, pose.yaw, 0, 'YXZ');
      return;
    }

    // ---- klavye ve joystick
    let fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + pose.input.z;
    let side = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + pose.input.x;
    const mag = Math.hypot(fwd, side);
    if (mag > 0.05) {
      if (store.tour.active) store.tourStop();
      st.path = [];
      st.fly = false;
      st.look = null;
      if (mag > 1) {
        fwd /= mag;
        side /= mag;
      }
      const speed = WALK * (k.has('ShiftLeft') || k.has('ShiftRight') ? 1.7 : 1);
      const sin = Math.sin(pose.yaw);
      const cos = Math.cos(pose.yaw);
      const nx = pose.x + (-sin * fwd + cos * side) * speed * dt;
      const nz = pose.z + (-cos * fwd - sin * side) * speed * dt;
      // Eksen eksen dene: duvara çarpınca yüzey boyunca kay
      if (isFree(nx, pose.z)) pose.x = nx;
      if (isFree(pose.x, nz)) pose.z = nz;
    }

    // ---- yol takibi
    if (FAST && st.path.length) {
      [pose.x, pose.z] = st.path[st.path.length - 1];
      st.path = [];
    }
    if (st.path.length) {
      const [tx, tz] = st.path[0];
      const dx = tx - pose.x;
      const dz = tz - pose.z;
      const d = Math.hypot(dx, dz);
      const remaining = d + st.path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - st.path[i][0], p[1] - st.path[i][1]), 0);
      const top = st.fly ? 2.3 : 3.4;
      const target = Math.min(top, Math.max(0.6, remaining * 1.6));
      st.speed += (target - st.speed) * Math.min(1, dt * 4);
      const step = st.speed * Math.min(rawDt, 0.25);
      if (d <= step) {
        pose.x = tx;
        pose.z = tz;
        st.path.shift();
      } else {
        pose.x += (dx / d) * step;
        pose.z += (dz / d) * step;
      }
      // Tur sırasında hedefe yaklaşana kadar yürüyüş yönüne bak
      if (st.fly && remaining > 3.2 && d > 0.2) {
        const want = Math.atan2(-dx, -dz);
        pose.yaw += (MathUtils.euclideanModulo(want - pose.yaw + Math.PI, Math.PI * 2) - Math.PI) * Math.min(1, dt * 2.2);
        view.pitch += (-0.03 - view.pitch) * Math.min(1, dt * 2);
      }
    } else {
      st.speed = 0;
      if (st.fly) st.fly = false;
    }

    // ---- hedefe bakış
    if (st.look && !(st.fly && st.path.length && pathLength(st.path) > 3.2)) {
      const dx = st.look.x - pose.x;
      const dz = st.look.z - pose.z;
      const want = Math.atan2(-dx, -dz) + st.look.yawBias;
      const wantPitch = MathUtils.clamp(Math.atan2(st.look.y - EYE, Math.hypot(dx, dz)) + st.look.pitchBias, -0.9, 0.5);
      const dyaw = MathUtils.euclideanModulo(want - pose.yaw + Math.PI, Math.PI * 2) - Math.PI;
      const t = FAST ? 1 : Math.min(1, dt * (st.fly ? 2.4 : 4.5));
      pose.yaw += dyaw * t;
      view.pitch += (wantPitch - view.pitch) * t;
      if (!st.path.length && Math.abs(dyaw) < 0.003 && Math.abs(wantPitch - view.pitch) < 0.003) st.look = null;
    }

    camera.position.set(pose.x, EYE, pose.z);
    camera.rotation.set(view.pitch, pose.yaw, 0, 'YXZ');
    const cam = camera as PerspectiveCamera;
    if (Math.abs(cam.fov - view.fov) > 0.01) {
      cam.fov += (view.fov - cam.fov) * Math.min(1, dt * 9);
      cam.updateProjectionMatrix();
    }

    // ---- bulunduğu bölüm ve yakındaki çalışan
    st.tick -= dt;
    if (st.tick <= 0) {
      st.tick = 0.25;
      const zone = zoneAt(pose.x, pose.z);
      if (zone) store.setZone(zone.id);
      const near = STAFF.find((p) => Math.hypot(p.p[0] - pose.x, p.p[1] - pose.z) < 3.6);
      store.setNearStaff(near?.id ?? null);
      pose.moving = st.path.length > 0;
    }
  });

  return null;
}

function pathLength(path: [number, number][]) {
  let d = Math.hypot(path[0][0] - pose.x, path[0][1] - pose.z);
  for (let i = 1; i < path.length; i++) d += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return d;
}
