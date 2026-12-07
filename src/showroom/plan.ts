// FORMA showroom mimari planı.
// Bina 40 x 26 m (1.040 m²), tek kat. Eksenler: +X doğu, +Z güney (giriş cephesi), +Y yukarı. 1 birim = 1 metre.
// Yüksek hacim (5,8 m): giriş holü ve kuzey-güney doğrultusundaki ana nef. Alçak hacim (4,0 m): doğu ve batı kanatları.
// Bu dosya tek gerçek kaynaktır: 3B mimari, çarpışma, yol bulma, mini harita ve tur aynı veriden üretilir.

export const B = { W: 20, D: 13, HL: 4.0, HH: 5.8, T: 0.3 } as const;

/** Malzeme anahtarı: tanımlı adlardan biri veya "c:#renk:pürüz:metal" / "f:#renk" (kumaş) */
export type Mat = string;

export interface Box {
  m: Mat;
  x: [number, number];
  y: [number, number];
  z: [number, number];
  /** Yürümeyi engeller */
  solid?: boolean;
  /** Güneş gölgesi düşürür */
  cast?: boolean;
}

export interface Zone {
  id: string;
  name: string;
  /** Kısa tanıtım (yön panosu, tur kartı, mini harita) */
  blurb: string;
  /** [x0, z0, x1, z1] dikdörtgenleri */
  rects: [number, number, number, number][];
  /** Bölüme geçişte kameranın duracağı nokta ve bakacağı yer */
  cam: [number, number];
  look: [number, number];
  color: string;
}

export interface Fixture {
  p: [number, number, number];
  t: [number, number, number];
  /** Işığın düştüğü yüzey: zemin veya duvarın baktığı yön */
  on: 'floor' | 'e' | 'w' | 'n' | 's';
  intensity: number;
  angle: number;
  radius: number;
}

export const ZONES: Zone[] = [
  { id: 'giris', name: 'Karşılama', blurb: 'Resepsiyon, yön panosu ve bekleme alanı.', rects: [[-8, 6.5, 8, 13]], cam: [0, 11.6], look: [0, 0], color: '#b9a88f' },
  { id: 'yeni', name: 'Yeni Koleksiyon', blurb: 'Sezonun öne çıkan parçaları, mermer podyumda.', rects: [[-4, 0, 4, 6.5]], cam: [0, 6.42], look: [0, 3.2], color: '#c8b08a' },
  { id: 'salon', name: 'Living Collection', blurb: 'Üç salon kurgusu: Modern Loft, Klasik Salon, Doğu Mirası.', rects: [[-20, -13, -4, 6.5]], cam: [-7.2, 3.25], look: [-15, 3.25], color: '#a9917a' },
  { id: 'yemek', name: 'Dining Collection', blurb: 'Gün ışığında bistro ve bar; ahşap tavanlı yemek odası.', rects: [[4, 0, 20, 6.5], [8, 6.5, 20, 13]], cam: [7.2, 3.25], look: [15, 3.25], color: '#b5967a' },
  { id: 'yatak', name: 'Bedroom Collection', blurb: 'Klasik yatak odası ve misafir odası düzenleri.', rects: [[4, -6.5, 20, 0]], cam: [7.2, -3.25], look: [16, -3.25], color: '#b3a595' },
  { id: 'ofis', name: 'Home Office', blurb: 'Endüstriyel çizgide çalışma alanı.', rects: [[4, -13, 12, -6.5]], cam: [6, -7.4], look: [8.2, -11], color: '#8f9488' },
  { id: 'aydinlatma', name: 'Lighting & Accessories', blurb: 'Koyu duvarlı galeride aydınlatma ve objeler.', rects: [[12, -13, 20, -6.5]], cam: [13.2, -7.6], look: [16.5, -10.5], color: '#6f6a66' },
  { id: 'studyo', name: 'Material & Design Studio', blurb: 'Ahşap, kumaş, deri, metal ve taş numuneleri; konfigürasyon.', rects: [[-4, -13, 4, -6.5]], cam: [0, -7.1], look: [0, -12], color: '#c2a37c' },
  { id: 'galeri', name: 'Nef Galerisi', blurb: 'Ana aks boyunca heykel ve peyzaj.', rects: [[-4, -6.5, 4, 0]], cam: [0, -0.6], look: [0, -3.2], color: '#bdb5a8' },
  { id: 'danisma', name: 'Consultation Lounge', blurb: 'Koleksiyonunuzu değerlendirin, teklif isteyin.', rects: [[-20, 6.5, -8, 13]], cam: [-11.4, 10.7], look: [-15.5, 8.9], color: '#b9a48d' },
];

export function zoneAt(x: number, z: number): Zone | null {
  for (const zone of ZONES) for (const [x0, z0, x1, z1] of zone.rects) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return zone;
  return null;
}
export const zoneById = (id: string) => ZONES.find((z) => z.id === id) ?? null;
export function zoneCenter(zone: Zone): [number, number] {
  const [x0, z0, x1, z1] = zone.rects[0];
  return [(x0 + x1) / 2, (z0 + z1) / 2];
}

// ------------------------------------------------------------------ mimari

const boxes: Box[] = [];
const glass: Box[] = [];
const b = (m: Mat, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: Partial<Box> = {}) =>
  boxes.push({ m, x: [Math.min(x0, x1), Math.max(x0, x1)], y: [y0, y1], z: [Math.min(z0, z1), Math.max(z0, z1)], ...o });
const { W, D, HL, HH } = B;
const SOLID = { solid: true, cast: true };

// Döşeme ve zemin kaplamaları
b('concrete', -W - 0.3, W + 0.3, -0.3, 0, -D - 0.3, D + 0.3);
const inset = (m: Mat, x0: number, x1: number, z0: number, z1: number) => b(m, x0, x1, 0, 0.008, z0, z1);
inset('parquet', -19.99, -9, 0.16, 6.34); // salon A
inset('parquet', -19.99, -9, -6.34, -0.16); // salon B
inset('parquetDark', -19.99, -9, -12.99, -6.66); // salon C
inset('parquetLight', -19.99, -8.3, 6.66, 12.84); // danışma
inset('parquetLight', 8.3, 19.99, 6.66, 12.84); // bistro
inset('parquet', 9, 19.99, 0.16, 6.34); // yemek odası
inset('parquetLight', 9, 19.99, -6.34, -0.16); // yatak odası
inset('parquet', 4.3, 11.84, -12.99, -6.66); // ofis
inset('granite', 12.16, 19.99, -12.99, -6.66); // aydınlatma galerisi
inset('marble', -4, 4, -12.99, -6.8); // stüdyo
b('paving', -45, 45, -0.3, -0.03, D + 0.3, 48);

// Dış duvarlar
b('plaster', -W - 0.3, W + 0.3, 0, HL, -D - 0.3, -D, SOLID);
b('plaster', -4.3, 4.3, HL, HH, -D - 0.3, -D, { cast: true });
b('plaster', -W - 0.3, -W, 0, HL, -D, D + 0.3, SOLID);
b('plaster', W, W + 0.3, 0, HL, -D, D + 0.3, SOLID);
// Güney cephe: tamamı cam. Çarpışma için görünmez gövde ayrıca eklenir.
b('none', -W, W, 0, 2, D, D + 0.3, { solid: true });

// Çatı döşemeleri (güneşi keser)
const ROOF = { cast: true };
b('ceiling', -W - 0.3, -8, HL, HL + 0.25, 6.5, D + 0.3, ROOF);
b('ceiling', -W - 0.3, -4, HL, HL + 0.25, -D - 0.3, 6.5, ROOF);
b('ceiling', 8, W + 0.3, HL, HL + 0.25, 6.5, D + 0.3, ROOF);
b('ceiling', 4, W + 0.3, HL, HL + 0.25, -D - 0.3, 6.5, ROOF);
b('ceiling', -8.25, 8.25, HH, HH + 0.25, 6.25, D + 0.3, ROOF);
b('ceiling', -4.25, 4.25, HH, HH + 0.25, -D - 0.3, 6.25, ROOF);

// Yüksek hacmin kenarları: kuşaklı tepe pencereleri (gün ışığı bandı)
function clerestory(axis: 'x' | 'z', at: number, from: number, to: number, facing: 1 | -1) {
  const t0 = facing > 0 ? at : at - 0.25;
  const t1 = t0 + 0.25;
  const put = (m: Mat, y0: number, y1: number, a0 = from, a1 = to, depth: [number, number] = [t0, t1]) =>
    axis === 'x' ? b(m, depth[0], depth[1], y0, y1, a0, a1, { cast: m !== 'sky' }) : b(m, a0, a1, y0, y1, depth[0], depth[1], { cast: m !== 'sky' });
  put('plaster', HL, HL + 0.4);
  put('plaster', HH - 0.3, HH);
  put('sky', HL + 0.4, HH - 0.3, from, to, [t0 + 0.1, t1 - 0.1]);
  for (let a = from; a <= to + 0.01; a += (to - from) / Math.max(1, Math.round((to - from) / 1.625))) put('metal', HL + 0.4, HH - 0.3, a - 0.03, a + 0.03);
}
clerestory('x', -4, -D, 6.25, -1);
clerestory('x', 4, -D, 6.25, 1);
clerestory('x', -8, 6.5, D, -1);
clerestory('x', 8, 6.5, D, 1);
clerestory('z', 6.5, -8, -4.25, -1);
clerestory('z', 6.5, 4.25, 8, -1);

// Nef tavanı: boydan boya çatı ışıklığı ve kirişler
b('sky', -1.5, 1.5, HH - 0.03, HH, -11.6, 4.6);
for (let z = -11.6; z <= 4.61; z += 1.8) b('ceiling', -1.7, 1.7, HH - 0.28, HH, z - 0.07, z + 0.07);
b('ceiling', -1.7, -1.5, HH - 0.28, HH, -11.67, 4.67);
b('ceiling', 1.5, 1.7, HH - 0.28, HH, -11.67, 4.67);

// Kolonlar
for (const x of [-4.125, 4.125]) for (const z of [-9.75, -3.25, 3.25]) b('column', x - 0.27, x + 0.27, 0, HH, z - 0.27, z + 0.27, SOLID);
for (const x of [-8.125, 8.125]) {
  b('column', x - 0.27, x + 0.27, 0, HH, 6.1, 6.64, SOLID);
  b('column', x - 0.2, x + 0.2, 0, HH, 12.6, 13, SOLID);
}

// Kanat bölmeleri: tavana değmeyen 3,4 m'lik sergi duvarları, üstlerinde gizli LED
const PH = 3.4;
function partition(x0: number, x1: number, z: number, m: Mat = 'plasterWarm') {
  b(m, x0, x1, 0, PH, z - 0.15, z + 0.15, SOLID);
  b('led', x0 + 0.1, x1 - 0.1, PH, PH + 0.015, z - 0.06, z + 0.06);
  const end = Math.abs(x0) < Math.abs(x1) ? x0 : x1;
  b('oak', end - 0.03, end + 0.03, 0, PH, z - 0.17, z + 0.17);
}
partition(-20, -12, 6.5);
partition(-20, -10, 0);
partition(-20, -10, -6.5);
partition(12, 20, 6.5);
partition(10, 20, 0);
partition(10, 20, -6.5);
b('charcoal', 11.85, 12.15, 0, HL, -13, -9, SOLID); // ofis / aydınlatma galerisi

// ---- Giriş holü
b('marble', 7.6, 8.0, 0, PH, 7.6, 12.6, SOLID); // resepsiyon arkası taş duvar
b('led', 7.62, 7.98, PH, PH + 0.015, 7.7, 12.5);
b('oak', 5.25, 5.95, 0, 1.02, 8.9, 11.3, SOLID); // resepsiyon bankosu
b('marble', 5.15, 6.05, 1.02, 1.07, 8.8, 11.4);
b('brass', 5.23, 5.25, 0.08, 0.1, 8.9, 11.3);
b('led', 5.2, 5.25, 0.02, 0.05, 8.95, 11.25);
// Batı yanında ahşap çıtalı paravan
b('none', -8.1, -7.9, 0, 2, 8, 12.6, { solid: true });
for (let z = 8; z <= 12.61; z += 0.2) b('oak', -8.06, -7.94, 0.04, HL - 0.04, z - 0.035, z + 0.035, { cast: true });
b('metal', -8.08, -7.92, 0, 0.04, 7.96, 12.64);
b('metal', -8.08, -7.92, HL - 0.04, HL, 7.96, 12.64);
// Yön panosu
b('charcoal', -3.0, -2.3, 0, 2.15, 8.54, 8.66, SOLID);
// Kapı çerçevesi ve paspas
b('brass', -1.95, -1.89, 0, 3.1, D - 0.02, D + 0.1);
b('brass', 1.89, 1.95, 0, 3.1, D - 0.02, D + 0.1);
b('brass', -1.95, 1.95, 3.1, 3.16, D - 0.02, D + 0.1);
b('granite', -1.8, 1.8, 0, 0.01, 11.9, 12.9);

// Yeni koleksiyon podyumu, silindir olarak ayrıca çizilir (bkz. PODIUM)

// ---- Living: duvar kaplamaları
b('walnut', -20, -19.94, 0, PH, 0.15, 6.35); // Modern Loft: ceviz panel
b('led', -19.94, -19.9, PH, PH + 0.015, 0.2, 6.3);
b('sage', -20, -19.95, 0, PH, -6.35, -0.15); // Klasik: adaçayı boyalı duvar
b('sage', -20, -10, 0, PH, -0.2, -0.15);
b('sage', -20, -10, 0, PH, -6.35, -6.3);
for (const zc of [-5.15, -3.25, -1.35]) {
  // Duvar çıtaları (klasik pano çerçeveleri)
  const [w, y0, y1, x] = [0.75, 0.55, 2.9, -19.93];
  b('white', x - 0.02, x, y0, y1, zc - w, zc - w + 0.035);
  b('white', x - 0.02, x, y0, y1, zc + w - 0.035, zc + w);
  b('white', x - 0.02, x, y0, y0 + 0.035, zc - w, zc + w);
  b('white', x - 0.02, x, y1 - 0.035, y1, zc - w, zc + w);
}
b('redLacquer', -20, -19.95, 0, PH, -12.99, -6.65); // Doğu Mirası
b('walnut', -20, -10, 0, PH, -13, -12.95);

// ---- Danışma
b('marble', -20, -19.95, 0, 3.6, 7.2, 12.4);
b('walnut', -16.7, -14.3, 0.72, 0.78, 8.45, 9.4); // danışman masası
b('marble', -16.55, -16.45, 0, 0.72, 8.5, 9.35);
b('marble', -14.55, -14.45, 0, 0.72, 8.5, 9.35);
b('none', -16.7, -14.3, 0, 1, 8.45, 9.4, { solid: true });

// ---- Dining
b('oak', 19.94, 20, 0, PH, 0.15, 6.35);
for (let x = 10.6; x <= 19.2; x += 0.3) b('oak', x - 0.04, x + 0.04, 3.28, 3.42, 0.9, 5.6); // ahşap çıtalı tavan
b('metal', 10.5, 19.3, 3.42, 3.45, 0.86, 0.9);
b('metal', 10.5, 19.3, 3.42, 3.45, 5.6, 5.64);
b('walnut', 19.94, 20, 0, PH, 7.0, 12.7); // bar arkası
for (const y of [1.55, 2.0, 2.45]) b('oak', 19.62, 19.94, y, y + 0.04, 8, 12);
b('walnut', 18.15, 18.25, 0, 1.05, 8, 12, { cast: true }); // bar tezgâhı
b('marble', 18.05, 19.0, 1.05, 1.1, 7.9, 12.1, { cast: true });
b('brass', 18.13, 18.15, 0.18, 0.21, 8, 12);
b('none', 18.05, 19.0, 0, 1, 7.9, 12.1, { solid: true });

// ---- Bedroom: serbest duran döşemeli başlık duvarı; arkasında misafir odası
b('plasterWarm', 15.95, 16.2, 0, PH, -5.3, -1.2, SOLID);
b('linen', 15.9, 15.95, 0, PH, -5.3, -1.2);
for (let z = -5.3; z <= -1.19; z += 0.82) b('plasterWarm', 15.89, 15.9, 0, PH, z - 0.008, z + 0.008);
b('led', 15.97, 16.18, PH, PH + 0.015, -5.2, -1.3);
b('sage', 19.95, 20, 0, PH, -6.35, -0.15);

// ---- Ofis ve aydınlatma galerisi
b('concreteDark', 4, 11.85, 0, PH, -13, -12.95);
b('charcoal', 12.15, 20, 0, HL, -13, -12.95);
b('charcoal', 19.95, 20, 0, HL, -12.95, -6.65);
b('charcoal', 12.15, 20, 0, PH, -6.69, -6.65);
b('charcoal', 12.2, 19.95, 3.86, 3.9, -12.95, -6.7);

// ---- Material & Design Studio: nefin kuzey ucunda tam yükseklikte meşe duvar
b('oak', -4, 4, 0, HH, -13, -12.94);
for (let x = -3.9; x <= 3.91; x += 0.2) b('oak', x - 0.025, x + 0.025, 3.25, HH - 0.3, -12.94, -12.87);
b('led', -3.9, 3.9, 3.2, 3.22, -12.94, -12.9);
b('oak', -1.7, 1.7, 0, 0.9, -10.5, -9.5, SOLID); // ada
b('marble', -1.78, 1.78, 0.9, 0.94, -10.58, -9.42);
b('led', -1.68, 1.68, 0.02, 0.05, -10.52, -10.5);
/** Stüdyo duvarındaki numune panoları ve adadaki küçük numuneler */
export const SAMPLE_MATS: { m: Mat; label: string; group: string }[] = [
  { m: 'oak', label: 'Meşe', group: 'Ahşap' },
  { m: 'walnut', label: 'Ceviz', group: 'Ahşap' },
  { m: 'parquetDark', label: 'Füme meşe', group: 'Ahşap' },
  { m: 'parquetLight', label: 'Akçaağaç', group: 'Ahşap' },
  { m: 'marble', label: 'Traverten bej', group: 'Taş' },
  { m: 'granite', label: 'Antrasit granit', group: 'Taş' },
  { m: 'concrete', label: 'Mikro beton', group: 'Taş' },
  { m: 'f:#e9e2d4', label: 'Keten krem', group: 'Kumaş' },
  { m: 'f:#8d9a86', label: 'Adaçayı', group: 'Kumaş' },
  { m: 'f:#3d4f86', label: 'Gece mavisi', group: 'Kumaş' },
  { m: 'f:#b5643c', label: 'Kiremit', group: 'Kumaş' },
  { m: 'f:#4a4c52', label: 'Antrasit', group: 'Kumaş' },
  { m: 'c:#7a4a2b:0.45:0', label: 'Konyak deri', group: 'Deri' },
  { m: 'c:#1d1b1a:0.4:0', label: 'Siyah deri', group: 'Deri' },
  { m: 'c:#c9bfae:0.5:0', label: 'Kum deri', group: 'Deri' },
  { m: 'brass', label: 'Pirinç', group: 'Metal' },
  { m: 'metal', label: 'Mat siyah', group: 'Metal' },
  { m: 'c:#d8d8dc:0.15:1', label: 'Krom', group: 'Metal' },
];
SAMPLE_MATS.forEach((s, i) => {
  const col = i % 6;
  const row = Math.floor(i / 6);
  const x = -3.25 + col * 1.3;
  const y = 2.45 - row * 0.85;
  b(s.m, x - 0.5, x + 0.5, y - 0.33, y + 0.33, -12.94, -12.9);
  b(s.m, -1.5 + (i % 9) * 0.36, -1.5 + (i % 9) * 0.36 + 0.26, 0.94, 0.965, i < 9 ? -10.4 : -9.86, i < 9 ? -10.14 : -9.6);
});

// ---- Nef galerisi: heykel kaidesi
b('marble', -0.9, 0.9, 0, 0.45, -4.4, -2.1, SOLID);
b('led', -0.88, 0.88, 0.0, 0.02, -4.42, -4.4);
b('led', -0.88, 0.88, 0.0, 0.02, -2.1, -2.08);

// ---- Asma tavan adaları (farklı tavan yükseklikleri) ve çevre LED'leri
function raft(x0: number, x1: number, z0: number, z1: number, m: Mat = 'ceiling', y = 3.38) {
  b(m, x0, x1, y, y + 0.12, z0, z1, { cast: true });
  b('led', x0 - 0.02, x1 + 0.02, y + 0.12, y + 0.135, z0 - 0.02, z1 + 0.02);
}
raft(-18.6, -11, 1.0, 5.5);
raft(-18.6, -11, -5.5, -1.0);
raft(-18.6, -11, -12.0, -7.5, 'walnut');
raft(-18.6, -9.6, 8.0, 12.0);
raft(10.6, 15.6, -5.5, -1.0);
raft(5.4, 10.6, -12.0, -7.6, 'concreteDark');
raft(9.6, 17.2, 8.2, 12.2);

// ---- Saksılar (beton)
export const PLANTERS: [number, number, number][] = [
  [-3.1, 12.2, 1.35],
  [3.1, 12.2, 1.35],
  [-3.2, -6.3, 1.2],
  [3.2, -6.3, 1.2],
  [-9.2, 12.3, 1.25],
  [9.3, 6.95, 1.1],
  [-9.3, -0.1, 1.15],
  [9.3, -12.3, 1.0],
  [-3.2, 0.2, 1.1],
  [3.2, 0.2, 1.1],
];
for (const [x, z] of PLANTERS) b('concreteDark', x - 0.3, x + 0.3, 0, 0.5, z - 0.3, z + 0.3, SOLID);

// ---- Sergi kaideleri (aydınlatma galerisi). Üzerlerine ürün yerleşir.
export const PLINTHS: { x: number; z: number; h: number; s?: number }[] = [
  { x: 13.3, z: -12.3, h: 1.0 },
  { x: 14.6, z: -12.3, h: 0.85 },
  { x: 15.9, z: -12.3, h: 1.1 },
  { x: 17.2, z: -12.3, h: 0.85 },
  { x: 18.5, z: -12.3, h: 1.0 },
  { x: 19.3, z: -11.0, h: 0.9 },
  { x: 19.3, z: -9.7, h: 1.1 },
  { x: 19.3, z: -8.4, h: 0.9 },
  { x: 18.2, z: -7.3, h: 1.0 },
  { x: 16.9, z: -7.3, h: 0.85 },
  { x: 15.6, z: -7.3, h: 1.0 },
  { x: 14.3, z: -7.3, h: 0.9 },
  { x: 16.0, z: -9.8, h: 0.42, s: 0.9 },
];
for (const p of PLINTHS) {
  const s = (p.s ?? 0.46) / 2;
  b('plasterWarm', p.x - s, p.x + s, 0, p.h, p.z - s, p.z + s, SOLID);
}

// ---- Ray spot sistemleri (siyah ray; armatür başlıkları FIXTURES'tan çizilir)
for (const z of [3.25, -3.25, -9.75]) {
  b('metal', -18.8, -10.2, HL - 0.26, HL - 0.22, z - 0.02, z + 0.02);
  b('metal', 10.2, 19.4, HL - 0.26, HL - 0.22, z - 0.02, z + 0.02);
}
b('metal', -18.8, -9, HL - 0.26, HL - 0.22, 9.98, 10.02);
b('metal', 9, 17.8, HL - 0.26, HL - 0.22, 9.98, 10.02);
b('metal', -3.6, -3.56, HH - 0.5, HH - 0.46, -12, 12.4);
b('metal', 3.56, 3.6, HH - 0.5, HH - 0.46, -12, 12.4);

// ---- Dış mekân
b('ceiling', -5, 5, 4.4, 4.6, D + 0.3, 16.6, { cast: true }); // giriş saçağı
b('column', -4.8, -4.5, 0, 4.4, 16.1, 16.4);
b('column', 4.5, 4.8, 0, 4.4, 16.1, 16.4);
for (const x of [-16, -10, 10, 16]) {
  b('concreteDark', x - 2, x + 2, 0, 0.5, 15.2, 16.1);
  b('hedge', x - 1.9, x + 1.9, 0.5, 1.15, 15.3, 16.0);
}

// ---- Cam cephe: doğramalar ve camlar
for (let x = -W; x <= W + 0.01; x += 2) {
  const h = Math.abs(x) <= 8.01 ? HH : HL;
  if (Math.abs(x) > 1.9 || Math.abs(x) < 0.01) b('metal', x - 0.035, x + 0.035, 0, h, D + 0.02, D + 0.16);
}
b('metal', -W, W, 0, 0.07, D + 0.02, D + 0.16);
b('metal', -W, -8, HL - 0.12, HL, D + 0.02, D + 0.16);
b('metal', 8, W, HL - 0.12, HL, D + 0.02, D + 0.16);
b('metal', -8, 8, HH - 0.12, HH, D + 0.02, D + 0.16);
b('metal', -8, 8, 3.1, 3.16, D + 0.04, D + 0.14);
glass.push({ m: 'glass', x: [-W, -8], y: [0.07, HL - 0.12], z: [D + 0.08, D + 0.1] });
glass.push({ m: 'glass', x: [8, W], y: [0.07, HL - 0.12], z: [D + 0.08, D + 0.1] });
glass.push({ m: 'glass', x: [-8, 8], y: [0.07, HH - 0.12], z: [D + 0.08, D + 0.1] });

export const BOXES = boxes;
export const GLASS = glass;
export const PODIUM = { x: 0, z: 3.25, r: 2.7, h: 0.14 };

// ------------------------------------------------------------------ aydınlatma

const fixtures: Fixture[] = [];
function spot(p: [number, number, number], t: [number, number, number], on: Fixture['on'] = 'floor', intensity = 1, angle = 0.55, radius?: number) {
  const dist = Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]);
  fixtures.push({ p, t, on, intensity, angle, radius: radius ?? Math.tan(angle) * dist * 0.95 });
}
const TY = HL - 0.3;
// Living: oturma gruplarına ve arka duvarlara
for (const z of [3.25, -3.25, -9.75]) {
  spot([-16.5, TY, z], [-16.5, 0, z], 'floor', 1.1);
  spot([-14, TY, z], [-14.2, 0, z], 'floor', 1.1);
  spot([-12, TY, z], [-12.6, 0, z + 0.4], 'floor', 0.8);
  spot([-18.4, TY, z - 1.6], [-19.93, 1.9, z - 1.6], 'e', 0.9, 0.5);
  spot([-18.4, TY, z + 1.6], [-19.93, 1.9, z + 1.6], 'e', 0.9, 0.5);
}
// Dining ve Bedroom
for (const z of [3.25, -3.25]) {
  spot([14.5, TY, z], [14.5, 0, z], 'floor', 1.1);
  spot([17.5, TY, z], [17.6, 0, z], 'floor', 0.9);
  spot([11.6, TY, z], [11.8, 0, z], 'floor', 0.8);
  spot([18.4, TY, z - 1.6], [19.93, 1.9, z - 1.6], 'w', 0.8, 0.5);
  spot([18.4, TY, z + 1.6], [19.93, 1.9, z + 1.6], 'w', 0.8, 0.5);
}
// Bistro ve danışma
for (const x of [11, 14]) spot([x, TY, 10], [x, 0, 10.6], 'floor', 0.9);
spot([17.4, TY, 10], [18.5, 1.1, 10], 'floor', 0.9, 0.5, 1.2);
spot([-15.5, TY, 10], [-15.5, 0.78, 9], 'floor', 1.0, 0.5, 1.3);
spot([-17.4, TY, 10], [-17.3, 0, 11.3], 'floor', 0.9);
spot([-11.5, TY, 10], [-11.6, 0, 11.2], 'floor', 0.9);
spot([-18.3, TY, 9.8], [-19.93, 1.9, 9.8], 'e', 0.9, 0.55);
// Ofis
spot([8, TY, -9.75], [8, 0.8, -10.6], 'floor', 1.1, 0.5, 1.5);
spot([5.6, TY, -9.75], [5.6, 1.6, -12.9], 's', 0.8, 0.5);
spot([10.4, TY, -9.75], [10.4, 1.6, -12.9], 's', 0.8, 0.5);
// Aydınlatma galerisi: her kaideye dar ışık
for (const p of PLINTHS) spot([p.x + (p.x > 18.8 ? -1.1 : 0), 3.8, p.z + (p.z < -11.5 ? 1.1 : p.z > -7.8 ? -1.1 : 0)], [p.x, p.h, p.z], 'floor', 1.5, 0.3, 0.55);
// Hol, podyum, nef, stüdyo
const NY = HH - 0.55;
spot([3.58, NY, 10.2], [5.6, 1.07, 10.1], 'floor', 1.2, 0.4, 1.4);
spot([3.58, NY, 9], [7.58, 2.3, 10.1], 'w', 1.4, 0.45, 1.8);
spot([-3.58, NY, 10.2], [-5.4, 0, 10.2], 'floor', 1.0, 0.45);
spot([-3.58, NY, 8.4], [-2.65, 1.3, 8.67], 's', 0.9, 0.3, 0.9);
for (const a of [0.4, 2.5, 4.6]) spot([Math.cos(a) * 3.58 > 0 ? 3.58 : -3.58, NY, 3.25 + Math.sin(a) * 2.5], [Math.cos(a) * 0.9, 0.14, 3.25 + Math.sin(a) * 0.6], 'floor', 1.3, 0.4, 1.9);
spot([-3.58, NY, -3.25], [0, 0.45, -3.25], 'floor', 1.2, 0.35, 1.5);
spot([3.58, NY, -3.25], [0, 0.45, -3.25], 'floor', 1.0, 0.35, 1.5);
spot([-3.58, NY, -8.6], [0, 0.94, -10], 'floor', 1.3, 0.4, 2.0);
spot([3.58, NY, -8.6], [0, 0.94, -10], 'floor', 1.0, 0.4, 2.0);
spot([-2.2, NY, -9.2], [-2.2, 1.9, -12.9], 's', 1.3, 0.45, 2.0);
spot([2.2, NY, -9.2], [2.2, 1.9, -12.9], 's', 1.3, 0.45, 2.0);
export const FIXTURES = fixtures;

// ------------------------------------------------------------------ tabela, sanat, tekstil

export interface Sign {
  title: string;
  sub?: string;
  p: [number, number, number];
  ry: number;
  w: number;
}
const R = Math.PI / 2;
/** Koridor girişlerinde tavandan sarkan bölüm tabelaları */
export const SIGNS: Sign[] = [
  { title: 'LIVING', sub: 'Modern Loft', p: [-9.6, 3.05, 3.25], ry: R, w: 2.2 },
  { title: 'LIVING', sub: 'Klasik Salon', p: [-9.6, 3.05, -3.25], ry: R, w: 2.2 },
  { title: 'LIVING', sub: 'Doğu Mirası', p: [-9.6, 3.05, -9.75], ry: R, w: 2.2 },
  { title: 'DINING', sub: 'Yemek Odası', p: [9.6, 3.05, 3.25], ry: -R, w: 2.2 },
  { title: 'BEDROOM', sub: 'Yatak Odası', p: [9.6, 3.05, -3.25], ry: -R, w: 2.2 },
  { title: 'HOME OFFICE', p: [8, 3.05, -6.9], ry: 0, w: 2.2 },
  { title: 'LIGHTING', sub: 'Accessories', p: [12.6, 3.05, -7.8], ry: -R, w: 2.0 },
  { title: 'DINING', sub: 'Bistro & Bar', p: [10, 3.05, 6.9], ry: 0, w: 2.2 },
  { title: 'CONSULTATION', sub: 'Lounge', p: [-10, 3.05, 6.9], ry: 0, w: 2.4 },
  { title: 'MATERIAL STUDIO', p: [0, 3.6, -6.6], ry: 0, w: 3.0 },
];

export interface Art {
  p: [number, number, number];
  ry: number;
  w: number;
  h: number;
  seed: number;
}
/** Özgün, kodla üretilen soyut tablolar */
const ART_ALL: Art[] = [
  { p: [-15.6, 1.75, 6.33], ry: Math.PI, w: 1.8, h: 1.2, seed: 3 },
  { p: [-17.6, 1.7, 0.17], ry: 0, w: 1.3, h: 1.6, seed: 8 },
  { p: [15, 1.75, 0.17], ry: 0, w: 2.2, h: 1.2, seed: 5 },
  { p: [15, 1.7, 6.33], ry: Math.PI, w: 1.2, h: 1.5, seed: 11 },
  { p: [13.2, 1.7, -0.17], ry: Math.PI, w: 1.2, h: 1.5, seed: 14 },
  { p: [-14, 1.8, 12.98], ry: Math.PI, w: 0, h: 0, seed: 0 },
  { p: [8, 1.9, -12.93], ry: 0, w: 2.4, h: 1.1, seed: 21 },
  { p: [-12.4, 1.7, -6.67], ry: Math.PI, w: 1.2, h: 1.5, seed: 17 },
];
export const ARTWORKS = ART_ALL.filter((a) => a.w > 0);

/** Halılar: [x, z, genişlik, derinlik, renk] */
export const RUGS: [number, number, number, number, string][] = [
  [-14.9, 3.25, 5.6, 4.2, '#d8d0c2'],
  [-14.9, -3.25, 5.6, 4.2, '#c9b9a0'],
  [-14.9, -9.75, 5.4, 4.0, '#8a3b2e'],
  [-5.3, 10.2, 3.6, 3.0, '#cfc6b8'],
  [-16.9, 11.4, 3.6, 2.6, '#bfb6a6'],
  [14.5, 3.25, 3.6, 3.6, '#c7b79d'],
  [13.7, -3.25, 4.2, 3.8, '#e2dbcf'],
  [18.3, -3.25, 2.6, 3.2, '#b9a892'],
  [-15.5, 9.6, 3.4, 2.6, '#cfc6b8'],
  [8, -10.6, 3.8, 3.0, '#6f7468'],
];

/** Keten perdeler: [x0, x1, z, yükseklik] cepheye paralel; duvar boyunca olanlar axis 'z' */
export const CURTAINS: { axis: 'x' | 'z'; a0: number; a1: number; at: number; h: number }[] = [
  { axis: 'x', a0: -19.8, a1: -17.2, at: 12.75, h: 3.8 },
  { axis: 'x', a0: 17.2, a1: 19.8, at: 12.75, h: 3.8 },
  { axis: 'z', a0: -6.3, a1: -5.65, at: 19.8, h: 3.3 },
  { axis: 'z', a0: -0.85, a1: -0.2, at: 19.8, h: 3.3 },
];

// ------------------------------------------------------------------ çalışanlar ve tur

export interface StaffSpot {
  id: 'deniz' | 'selin' | 'mert';
  name: string;
  role: string;
  zone: string;
  p: [number, number];
  ry: number;
  model: string;
  greeting: string;
}
export const STAFF: StaffSpot[] = [
  { id: 'deniz', name: 'Deniz', role: 'Karşılama Görevlisi', zone: 'giris', p: [6.75, 10.1], ry: -R, model: 'deniz', greeting: 'FORMA’ya hoş geldiniz. Showroom’u birlikte gezebilir ya da size doğrudan aradığınız bölümü gösterebilirim.' },
  { id: 'selin', name: 'Selin', role: 'İç Mimari Danışmanı', zone: 'studyo', p: [2.6, -9.2], ry: -0.5, model: 'selin', greeting: 'Merhaba, ben Selin. Malzeme ve renk seçiminde, ürünleri birbiriyle eşleştirmede yardımcı olurum.' },
  { id: 'mert', name: 'Mert', role: 'Satış Danışmanı', zone: 'danisma', p: [-15.5, 7.75], ry: 0, model: 'mert', greeting: 'Hoş geldiniz, ben Mert. Koleksiyonunuzdaki ürünleri birlikte gözden geçirip teklif talebinizi hazırlayabiliriz.' },
];

export interface TourStop {
  zone: string;
  title: string;
  text: string;
  cam: [number, number];
  look: [number, number, number];
}
export const TOUR: TourStop[] = [
  { zone: 'giris', title: 'Karşılama', text: 'FORMA’ya hoş geldiniz. Sağınızda resepsiyon ve Deniz, solunuzda bekleme alanı; önünüzde 26 metrelik ana nef uzanıyor.', cam: [0, 11.4], look: [0, 1.6, 2] },
  { zone: 'yeni', title: 'Yeni Koleksiyon', text: 'Mermer podyumda sezonun kadife serisi. Her parçanın kumaş ve ayak rengi ayrı ayrı değiştirilebilir.', cam: [2.9, 7.4], look: [0, 0.7, 3.2] },
  { zone: 'salon', title: 'Living · Modern Loft', text: 'Ceviz panelli duvar önünde deri oturma grubu. Üç salon kurgusu batı kanadı boyunca art arda sıralanıyor.', cam: [-9.4, 4.6], look: [-15.2, 0.8, 3.1] },
  { zone: 'salon', title: 'Living · Klasik Salon', text: 'Adaçayı tonlu duvar, pano çıtaları ve oymalı ahşap mobilyalar.', cam: [-9.6, -1.6], look: [-15.2, 0.9, -3.4] },
  { zone: 'yemek', title: 'Dining Collection', text: 'Ahşap çıtalı tavanın altında yemek odası; cephe önünde bistro masaları ve mermer bar.', cam: [9.2, 4.8], look: [14.8, 0.9, 3.0] },
  { zone: 'yatak', title: 'Bedroom Collection', text: 'Döşemeli başlık duvarı önünde klasik yatak odası, yanında misafir odası düzeni.', cam: [9.4, -1.7], look: [16.5, 0.8, -3.4] },
  { zone: 'studyo', title: 'Material & Design Studio', text: 'Ahşap, taş, kumaş, deri ve metal numuneleri. Selin malzeme seçiminde size eşlik eder.', cam: [-0.4, -6.2], look: [0.6, 1.5, -12] },
  { zone: 'danisma', title: 'Consultation Lounge', text: 'Tur burada biter. Mert ile koleksiyonunuzu gözden geçirip teklif talebi oluşturabilirsiniz.', cam: [-10.2, 10.6], look: [-15.5, 1.2, 8.6] },
];
