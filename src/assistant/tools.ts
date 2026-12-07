// Asistanın katalog araçları. Saf fonksiyonlardır (tarayıcıya bağlı değil): hem yerel danışman
// hem de sunucu tarafındaki LLM ucu (api/assistant.ts) aynı kodu kullanır. Asistan ürün bilgisini
// yalnızca bu fonksiyonların döndürdüğü katalog verisinden alır.
import type { Catalog, Product } from '../types';

/** Türkçe metni eşleştirme için sadeleştirir: küçük harf, aksansız */
export function norm(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/â/g, 'a')
    .replace(/[^a-z0-9\s.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SearchQuery {
  text?: string;
  category?: string;
  collection?: string;
  maxPrice?: number;
  minPrice?: number;
  /** Renk / malzeme sözcüğü: ad, malzeme, açıklama ve seçenek adlarında aranır */
  attribute?: string;
  minWidthCm?: number;
  limit?: number;
}

export interface ProductSummary {
  id: string;
  sku: string;
  name: string;
  category: string;
  collection: string;
  price: number;
  currency: string;
  size_cm: string;
  material: string;
  description: string;
  options: { zone: string; choices: string[] }[];
}

export function summarize(catalog: Catalog, p: Product): ProductSummary {
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: catalog.categories.find((c) => c.id === p.category_id)?.name ?? p.category_id,
    collection: p.collection,
    price: p.price,
    currency: p.currency,
    size_cm: `${p.width_cm} × ${p.depth_cm} × ${p.height_cm} (G × D × Y)`,
    material: p.material,
    description: p.description,
    options: p.material_zones.map((z) => ({ zone: z.name, choices: z.options.map((o) => o.name) })),
  };
}

function haystack(p: Product): string {
  return norm([p.name, p.material, p.description, p.collection, ...p.material_zones.flatMap((z) => [z.name, ...z.options.map((o) => o.name)])].join(' '));
}

export function searchProducts(catalog: Catalog, q: SearchQuery): Product[] {
  const words = q.text ? norm(q.text).split(' ').filter((w) => w.length > 1) : [];
  const attr = q.attribute ? norm(q.attribute) : '';
  const scored = catalog.products
    .filter((p) => p.published)
    .filter((p) => !q.category || p.category_id === q.category)
    .filter((p) => !q.collection || norm(p.collection) === norm(q.collection))
    .filter((p) => q.maxPrice == null || p.price <= q.maxPrice)
    .filter((p) => q.minPrice == null || p.price >= q.minPrice)
    .filter((p) => q.minWidthCm == null || p.width_cm >= q.minWidthCm)
    .map((p) => {
      const h = haystack(p);
      const name = norm(p.name);
      let score = 0;
      for (const w of words) score += name.includes(w) ? 3 : h.includes(w) ? 1 : 0;
      if (attr) score += h.includes(attr) ? 2 : -5;
      return { p, score };
    })
    .filter((x) => (words.length || attr ? x.score > 0 : true))
    .sort((a, b) => b.score - a.score || a.p.price - b.p.price);
  return scored.slice(0, q.limit ?? 6).map((x) => x.p);
}

export const getProductDetails = (catalog: Catalog, id: string): Product | null => catalog.products.find((p) => p.id === id && p.published) ?? null;

/** Ad veya ürün kodundan ürün bulur (serbest metin içinde geçen en uzun eşleşme) */
export function findByName(catalog: Catalog, text: string): Product[] {
  const t = norm(text);
  return catalog.products
    .filter((p) => p.published)
    .map((p) => {
      const name = norm(p.name);
      const parts = name.split(' ');
      // Tam ad, ürün kodu ya da adın ayırt edici ilk sözcüğü (ör. "Vela", "Chester")
      const hit = t.includes(name) ? name.length + 10 : t.includes(norm(p.sku)) ? 20 : parts[0].length > 3 && new RegExp(`\\b${parts[0]}\\b`).test(t) ? parts[0].length : 0;
      return { p, hit };
    })
    .filter((x) => x.hit > 0)
    .sort((a, b) => b.hit - a.hit)
    .map((x) => x.p);
}

export interface Comparison {
  a: ProductSummary;
  b: ProductSummary;
  rows: { label: string; a: string; b: string }[];
}

export function compareProducts(catalog: Catalog, idA: string, idB: string): Comparison | null {
  const [pa, pb] = [getProductDetails(catalog, idA), getProductDetails(catalog, idB)];
  if (!pa || !pb) return null;
  const [a, b] = [summarize(catalog, pa), summarize(catalog, pb)];
  const money = (p: Product) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: p.currency, maximumFractionDigits: 0 }).format(p.price);
  return {
    a,
    b,
    rows: [
      { label: 'Fiyat', a: money(pa), b: money(pb) },
      { label: 'Ölçü (cm)', a: a.size_cm, b: b.size_cm },
      { label: 'Malzeme', a: a.material, b: b.material },
      { label: 'Koleksiyon', a: a.collection, b: b.collection },
      { label: 'Seçenekler', a: a.options.map((o) => `${o.zone} (${o.choices.length})`).join(', ') || 'Tek seçenek', b: b.options.map((o) => `${o.zone} (${o.choices.length})`).join(', ') || 'Tek seçenek' },
    ],
  };
}

/** Hangi kategori hangisiyle birlikte önerilir */
const PAIRS: Record<string, string[]> = {
  oturma: ['masa', 'aydinlatma', 'aksesuar'],
  masa: ['oturma', 'aydinlatma', 'aksesuar'],
  depolama: ['aksesuar', 'aydinlatma'],
  yatak: ['depolama', 'aydinlatma'],
  aydinlatma: ['masa', 'oturma'],
  aksesuar: ['masa', 'depolama'],
};

export interface RecommendQuery {
  /** Bu ürüne eşlik edecek parçalar */
  forProductId?: string;
  /** İstenen kategori (ör. "masa"); verilmezse eşleşen kategoriler kullanılır */
  category?: string;
  collection?: string;
  /** Ad içinde geçmesi istenen sözcük (ör. "sehpa", "sandalye") */
  nameHint?: string;
  maxPrice?: number;
  limit?: number;
}

/** Öneri: önce aynı koleksiyon, sonra diğerleri; fiyat sınırı ve ad ipucu uygulanır */
export function recommendProducts(catalog: Catalog, q: RecommendQuery): Product[] {
  const base = q.forProductId ? getProductDetails(catalog, q.forProductId) : null;
  const collection = q.collection ?? base?.collection;
  const cats = q.category ? [q.category] : base ? PAIRS[base.category_id] ?? [] : [];
  const hint = q.nameHint ? norm(q.nameHint) : '';
  return catalog.products
    .filter((p) => p.published && p.id !== base?.id)
    .filter((p) => !cats.length || cats.includes(p.category_id))
    .filter((p) => !hint || norm(p.name + ' ' + p.description).includes(hint))
    .filter((p) => q.maxPrice == null || p.price <= q.maxPrice)
    .map((p) => ({ p, score: (collection && norm(p.collection) === norm(collection) ? 10 : 0) + (cats.length ? cats.length - cats.indexOf(p.category_id) : 0) }))
    .sort((a, b) => b.score - a.score || a.p.price - b.p.price)
    .slice(0, q.limit ?? 4)
    .map((x) => x.p);
}

/** İstemcide çalıştırılan eylemler (LLM ucu bunları yalnızca önerir; uygulamayı tarayıcı yapar) */
export type ClientAction =
  | { tool: 'navigateToZone'; zone: string }
  | { tool: 'focusProduct'; productId: string }
  | { tool: 'changeProductVariant'; productId: string; zoneId: string; optionId: string }
  | { tool: 'addToCollection'; productId: string }
  | { tool: 'showCollection' }
  | { tool: 'prepareQuoteRequest' }
  | { tool: 'startTour' };
