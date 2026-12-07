// Gezinme ızgarası: çarpışma ve yol bulma.
// Bina 25 cm'lik hücrelere bölünür; duvarlar, kolonlar, tezgâhlar ve mobilya ayak izleri kapalı hücre olur.
// Kamera yalnızca açık hücrelerde durabilir; zemine tıklanınca A* ile yol bulunur.
import { B, BOXES, PODIUM, STAFF } from './plan';

export const CELL = 0.25;
const COLS = Math.round((B.W * 2) / CELL);
const ROWS = Math.round((B.D * 2) / CELL);
/** Kullanıcı gövde yarıçapı: duvarlara bu kadar yaklaşılabilir */
const BODY = 0.34;

let grid = new Uint8Array(COLS * ROWS);
/** Yalnızca mimari (duvar, kolon, tezgâh): görüş hattı denetimi için */
let walls = new Uint8Array(COLS * ROWS);

const col = (x: number) => Math.floor((x + B.W) / CELL);
const row = (z: number) => Math.floor((z + B.D) / CELL);
const cx = (c: number) => -B.W + (c + 0.5) * CELL;
const cz = (r: number) => -B.D + (r + 0.5) * CELL;
const inside = (c: number, r: number) => c >= 0 && r >= 0 && c < COLS && r < ROWS;

function blockRect(x0: number, z0: number, x1: number, z1: number, pad: number) {
  for (let r = row(z0 - pad); r <= row(z1 + pad); r++) for (let c = col(x0 - pad); c <= col(x1 + pad); c++) if (inside(c, r)) grid[r * COLS + c] = 1;
}

export interface Footprint {
  x: number;
  z: number;
  /** Yarı genişlik ve yarı derinlik (dönüş uygulanmış, eksene hizalı) */
  hx: number;
  hz: number;
}

/** Izgarayı mimari ve verilen mobilya ayak izleriyle yeniden kurar */
export function buildNav(footprints: Footprint[]) {
  grid = new Uint8Array(COLS * ROWS);
  for (const b of BOXES) if (b.solid && b.y[0] < 1.2) blockRect(b.x[0], b.z[0], b.x[1], b.z[1], BODY);
  // Yuvarlak podyum
  const pr = PODIUM.r + BODY;
  for (let r = row(PODIUM.z - pr); r <= row(PODIUM.z + pr); r++)
    for (let c = col(PODIUM.x - pr); c <= col(PODIUM.x + pr); c++) if (inside(c, r) && Math.hypot(cx(c) - PODIUM.x, cz(r) - PODIUM.z) < pr) grid[r * COLS + c] = 1;
  // Çalışanlar
  walls = grid.slice();
  for (const p of STAFF) blockRect(p.p[0] - 0.25, p.p[1] - 0.25, p.p[0] + 0.25, p.p[1] + 0.25, 0.25);
  // Mobilyalar: gövdeden biraz daha dar pay; aralarında dolaşılabilsin
  for (const f of footprints) blockRect(f.x - f.hx, f.z - f.hz, f.x + f.hx, f.z + f.hz, 0.2);
  // Bina sınırı
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (r < 2 || c < 2 || r > ROWS - 3 || c > COLS - 3) grid[r * COLS + c] = 1;
}

export function isFree(x: number, z: number): boolean {
  const c = col(x);
  const r = row(z);
  return inside(c, r) && grid[r * COLS + c] === 0;
}

/** Verilen noktaya en yakın açık hücrenin merkezi (halka halka arama) */
export function nearestFree(x: number, z: number, maxRing = 40): [number, number] | null {
  const c0 = Math.min(COLS - 1, Math.max(0, col(x)));
  const r0 = Math.min(ROWS - 1, Math.max(0, row(z)));
  if (grid[r0 * COLS + c0] === 0) return [x, z];
  let best: [number, number] | null = null;
  let bestD = Infinity;
  for (let ring = 1; ring <= maxRing && !best; ring++) {
    for (let r = r0 - ring; r <= r0 + ring; r++)
      for (let c = c0 - ring; c <= c0 + ring; c++) {
        if (Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== ring || !inside(c, r) || grid[r * COLS + c]) continue;
        const d = Math.hypot(cx(c) - x, cz(r) - z);
        if (d < bestD) {
          bestD = d;
          best = [cx(c), cz(r)];
        }
      }
  }
  return best;
}

/** İki nokta arasında doğrudan yürünebilir mi (hücre hücre örnekleme) */
export function clearLine(ax: number, az: number, bx: number, bz: number): boolean {
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL * 0.5));
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0;
    if (!isFree(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
  }
  return true;
}

/** İki nokta arasında duvar var mı (mobilyalar görüşü kesmez sayılır) */
export function clearView(ax: number, az: number, bx: number, bz: number): boolean {
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL * 0.5));
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0;
    const c = col(ax + (bx - ax) * t);
    const r = row(az + (bz - az) * t);
    if (!inside(c, r) || walls[r * COLS + c]) return false;
  }
  return true;
}

/** A* yol bulma (8 yön, köşe kesmeden); sonuç görüş hattıyla sadeleştirilir. Yol yoksa null. */
export function findPath(ax: number, az: number, bx: number, bz: number): [number, number][] | null {
  const start = nearestFree(ax, az);
  const goal = nearestFree(bx, bz);
  if (!start || !goal) return null;
  if (clearLine(start[0], start[1], goal[0], goal[1])) return [goal];
  const sc = col(start[0]);
  const sr = row(start[1]);
  const gc = col(goal[0]);
  const gr = row(goal[1]);
  const N = COLS * ROWS;
  const g = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  // Küçük ızgara için basit ikili yığın
  const heap: number[] = [];
  const f = new Float32Array(N).fill(Infinity);
  const push = (i: number) => {
    heap.push(i);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (f[heap[p]] <= f[heap[k]]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = k * 2 + 1;
        const r = l + 1;
        let m = k;
        if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l;
        if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  const h = (c: number, r: number) => Math.hypot(c - gc, r - gr);
  const s = sr * COLS + sc;
  const goalIndex = gr * COLS + gc;
  g[s] = 0;
  f[s] = h(sc, sr);
  push(s);
  while (heap.length) {
    const cur = pop();
    if (cur === goalIndex) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const c = cur % COLS;
    const r = (cur - c) / COLS;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nc = c + dc;
        const nr = r + dr;
        if (!inside(nc, nr)) continue;
        const ni = nr * COLS + nc;
        if (grid[ni] || closed[ni]) continue;
        if (dr && dc && (grid[r * COLS + nc] || grid[nr * COLS + c])) continue; // köşe kesme
        const ng = g[cur] + (dr && dc ? 1.4142 : 1);
        if (ng < g[ni]) {
          g[ni] = ng;
          f[ni] = ng + h(nc, nr);
          came[ni] = cur;
          push(ni);
        }
      }
  }
  if (came[goalIndex] === -1) return null;
  const raw: [number, number][] = [];
  for (let i = goalIndex; i !== -1 && i !== s; i = came[i]) raw.push([cx(i % COLS), cz(Math.floor(i / COLS))]);
  raw.reverse();
  // Sadeleştirme: görülebilen en uzak noktaya atla
  const out: [number, number][] = [];
  let from: [number, number] = start;
  let i = 0;
  while (i < raw.length) {
    let j = raw.length - 1;
    while (j > i && !clearLine(from[0], from[1], raw[j][0], raw[j][1])) j--;
    out.push(raw[j]);
    from = raw[j];
    i = j + 1;
  }
  out[out.length - 1] = goal;
  return out;
}

/** Mini harita ve testler için: ızgaranın kopyası */
export const navInfo = () => ({ cols: COLS, rows: ROWS, cell: CELL, free: grid.reduce((n, v) => n + (v ? 0 : 1), 0) });
