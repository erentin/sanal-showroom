import { useEffect, useRef, type ReactNode } from 'react';
import { BRAND } from '../brand';
import { assetUrl, api } from '../data/api';
import { BOXES, PODIUM, STAFF, ZONES, zoneById } from '../showroom/plan';
import { cameraBus, isTouch, pose, useStore, type Panel } from '../store';

// ---- ince çizgili ikonlar
const icon = (d: string) =>
  function Icon({ size = 20 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    );
  };
export const Icons = {
  grid: icon('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'),
  search: icon('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4'),
  map: icon('M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14'),
  chat: icon('M4 5h16v11H9l-5 4V5z'),
  bookmark: icon('M6 4h12v16l-6-4-6 4V4z'),
  settings: icon('M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4'),
  close: icon('M6 6l12 12M18 6 6 18'),
  back: icon('M15 5l-7 7 7 7'),
  plus: icon('M12 5v14M5 12h14'),
  rotate: icon('M4 12a8 8 0 0 1 14-5l2-2v6h-6l2-2a5.5 5.5 0 1 0 1.3 5.5'),
  expand: icon('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'),
  ruler: icon('M3 16 16 3l5 5L8 21l-5-5zM7 14l2 2M10 11l2 2M13 8l2 2'),
  play: icon('M7 5l12 7-12 7V5z'),
  pause: icon('M8 5v14M16 5v14'),
  next: icon('M6 5l9 7-9 7V5zM18 5v14'),
  prev: icon('M18 5 9 12l9 7V5zM6 5v14'),
  home: icon('M4 11l8-7 8 7v9h-5v-6H9v6H4v-9z'),
  eye: icon('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'),
  trash: icon('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'),
  send: icon('M4 12 20 4l-6 16-3-7-7-1z'),
  route: icon('M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6'),
};

export function Wordmark({ small = false }: { small?: boolean }) {
  return <span className={'wordmark' + (small ? ' small' : '')}>{BRAND.name}</span>;
}

export function Thumb({ id, alt = '' }: { id: string; alt?: string }) {
  return <img className="thumb" src={assetUrl(`thumbs/${id}.webp`)} alt={alt} loading="lazy" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />;
}

export function Header() {
  const panel = useStore((s) => s.panel);
  const zoneId = useStore((s) => s.zoneId);
  const count = useStore((s) => s.collections.reduce((n, c) => n + c.items.length, 0));
  const set = useStore((s) => s.setPanel);
  const toggle = (p: Panel) => set(panel === p ? 'none' : p);
  const item = (p: Panel, label: string, glyph: ReactNode, extra?: ReactNode) => (
    <button className={'nav-btn' + (panel === p ? ' on' : '')} onClick={() => toggle(p)} aria-label={label} aria-pressed={panel === p}>
      {glyph}
      <span>{label}</span>
      {extra}
    </button>
  );
  return (
    <header className="header">
      <button className="brand" onClick={() => cameraBus.reset?.()} title="Girişe dön">
        <Wordmark />
        <span className="zone">{zoneById(zoneId)?.name}</span>
      </button>
      <nav aria-label="Ana menü">
        {item('catalog', 'Koleksiyonlar', <Icons.search />)}
        {item('plan', 'Harita', <Icons.map />)}
        {item('assistant', 'Asistan', <Icons.chat />)}
        {item('collections', 'Koleksiyonum', <Icons.bookmark />, count > 0 ? <em className="count">{count}</em> : null)}
        {item('settings', 'Ayarlar', <Icons.settings />)}
      </nav>
      {api.mode === 'local' && <span className="demo-flag" title="Supabase bağlı değil: koleksiyonlar ve teklif talepleri yalnızca bu tarayıcıda saklanır">Demo modu</span>}
    </header>
  );
}

export function Toast() {
  const toast = useStore((s) => s.toast);
  return (
    <div className={'toast' + (toast ? ' on' : '')} role="status" aria-live="polite">
      {toast}
    </div>
  );
}

/** Kat planı çizimi: mini harita ve tam ekran plan aynı bileşeni kullanır; veriler plan.ts'ten gelir */
export function PlanSvg({ labels = false, onZone }: { labels?: boolean; onZone?: (id: string) => void }) {
  const player = useRef<SVGGElement>(null);
  const current = useStore((s) => s.zoneId);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      player.current?.setAttribute('transform', `translate(${pose.x} ${pose.z}) rotate(${(-pose.yaw * 180) / Math.PI})`);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <svg className="plan-svg" viewBox="-20.6 -13.6 41.2 27.4" role="img" aria-label="Showroom kat planı">
      <rect x={-20.3} y={-13.3} width={40.6} height={26.6} className="plan-shell" />
      {ZONES.map((z) =>
        z.rects.map(([x0, z0, x1, z1], i) => (
          <rect key={z.id + i} x={x0} y={z0} width={x1 - x0} height={z1 - z0} fill={z.color} className={'plan-zone' + (z.id === current ? ' here' : '')} onClick={() => onZone?.(z.id)}>
            <title>{z.name}</title>
          </rect>
        )),
      )}
      {BOXES.filter((b) => b.solid && b.y[0] < 1.2 && b.m !== 'none').map((b, i) => (
        <rect key={i} x={b.x[0]} y={b.z[0]} width={b.x[1] - b.x[0]} height={b.z[1] - b.z[0]} className="plan-wall" />
      ))}
      <circle cx={PODIUM.x} cy={PODIUM.z} r={PODIUM.r} className="plan-podium" />
      <line x1={-20} y1={13.15} x2={20} y2={13.15} className="plan-glass" />
      <rect x={-1.9} y={12.95} width={3.8} height={0.4} className="plan-door" />
      {labels &&
        ZONES.map((z, i) => {
          const [x0, z0, x1, z1] = z.rects[0];
          return (
            <text key={z.id} x={(x0 + x1) / 2} y={(z0 + z1) / 2} className="plan-label" onClick={() => onZone?.(z.id)}>
              <tspan className="n">{String(i + 1).padStart(2, '0')}</tspan>
              <tspan x={(x0 + x1) / 2} dy="1.1">
                {z.name.replace(' Collection', '').replace('Material & Design ', 'Material ').replace('Lighting & Accessories', 'Lighting')}
              </tspan>
            </text>
          );
        })}
      {STAFF.map((p) => (
        <circle key={p.id} cx={p.p[0]} cy={p.p[1]} r={labels ? 0.32 : 0.45} className="plan-staff">
          <title>{`${p.name} · ${p.role}`}</title>
        </circle>
      ))}
      <g ref={player} className="plan-player">
        <path d="M0 -1.25 0.8 0.75 0 0.35 -0.8 0.75Z" />
      </g>
    </svg>
  );
}

export function MiniMap() {
  const go = useStore((s) => s.goToZone);
  const open = useStore((s) => s.setPanel);
  return (
    <div className="minimap">
      <PlanSvg onZone={go} />
      <button className="icon-btn" onClick={() => open('plan')} aria-label="Kat planını büyüt">
        <Icons.expand size={16} />
      </button>
    </div>
  );
}

/** Dokunmatik ekranlar için sanal kumanda kolu: pose.input üzerinden yürütür */
export function Joystick() {
  const knob = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isTouch) return;
    const el = base.current!;
    let id: number | null = null;
    const set = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const m = Math.hypot(dx, dy);
      if (m > 1) {
        dx /= m;
        dy /= m;
      }
      pose.input.x = dx * 0.9;
      pose.input.z = -dy;
      knob.current!.style.transform = `translate(${dx * 26}px, ${dy * 26}px)`;
    };
    const down = (e: PointerEvent) => {
      id = e.pointerId;
      el.setPointerCapture(id);
      set(e);
    };
    const move = (e: PointerEvent) => e.pointerId === id && set(e);
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      pose.input.x = pose.input.z = 0;
      knob.current!.style.transform = '';
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      pose.input.x = pose.input.z = 0;
    };
  }, []);
  if (!isTouch) return null;
  return (
    <div ref={base} className="joystick" aria-label="Yürüme kumandası" role="application">
      <div ref={knob} className="knob" />
    </div>
  );
}

/** Yakındaki çalışana ve tura hızlı erişim: yalnızca gerektiğinde görünen bağlamsal düğmeler */
export function ContextBar() {
  const near = useStore((s) => s.nearStaff);
  const panel = useStore((s) => s.panel);
  const tour = useStore((s) => s.tour.active);
  const selected = useStore((s) => s.selectedProductId);
  if (tour || selected || panel !== 'none') return null;
  const staff = STAFF.find((p) => p.id === near);
  return (
    <div className="context">
      {staff && (
        <button className="btn light" onClick={() => useStore.getState().openAssistant(staff.id)}>
          <Icons.chat size={18} /> {staff.name} ile konuş
        </button>
      )}
      <button className="btn light" onClick={() => useStore.getState().tourStart()}>
        <Icons.route size={18} /> Rehberli tur
      </button>
    </div>
  );
}

export function Sheet({ title, kicker, onClose, children, className = '', wide = false }: { title: ReactNode; kicker?: ReactNode; onClose: () => void; children: ReactNode; className?: string; wide?: boolean }) {
  return (
    <aside className={`sheet ${wide ? 'wide' : ''} ${className}`} role="dialog" aria-label={typeof title === 'string' ? title : undefined}>
      <header className="sheet-head">
        <div>
          {kicker && <span className="kicker">{kicker}</span>}
          <h2>{title}</h2>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Kapat">
          <Icons.close />
        </button>
      </header>
      <div className="sheet-body">{children}</div>
    </aside>
  );
}
