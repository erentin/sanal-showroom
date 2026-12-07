import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, uid } from './data/api';
import { buildNav, type Footprint } from './showroom/nav';
import { TOUR, zoneById } from './showroom/plan';
import type { Catalog, Collection, CollectionItem, Config, Placement, Product, Quality, StaffId, Tier, ZoneOption } from './types';

/** Kamera komutları: sahne dışındaki arayüz bileşenleri kamerayı buradan yönlendirir (Player bileşeni doldurur) */
export const cameraBus: {
  walkTo?: (x: number, z: number) => void;
  focusOn?: (x: number, y: number, z: number, size: number) => void;
  project?: (x: number, y: number, z: number) => [number, number] | null;
  jumpTo?: (cam: [number, number], look: [number, number], instant?: boolean) => void;
  flyTo?: (cam: [number, number], look: [number, number, number]) => void;
  reset?: () => void;
} = {};

/** Kameranın anlık konumu; mini harita ve çalışanlar her karede buradan okur (React durumu değildir) */
export const pose = { x: 0, z: 11.6, yaw: 0, moving: false, input: { x: 0, z: 0 } };

export type Panel = 'none' | 'catalog' | 'collections' | 'assistant' | 'plan' | 'settings' | 'quote' | 'help';

export interface QuoteDraftItem {
  product_id: string;
  config: Config;
  qty: number;
}

interface State {
  catalog: Catalog | null;
  error: string | null;
  /** Yükleme ekranı geçildi mi */
  entered: boolean;
  selectedProductId: string | null;
  selectedPlacementId: string | null;
  hoveredPlacementId: string | null;
  inspecting: boolean;
  panel: Panel;
  /** Ürün başına malzeme bölgesi seçimleri */
  configs: Record<string, Config>;
  collections: Collection[];
  activeCollectionId: string | null;
  quoteDraft: { items: QuoteDraftItem[]; from: string } | null;
  quality: Quality;
  tier: Tier;
  tour: { active: boolean; index: number; paused: boolean };
  persona: StaffId;
  nearStaff: StaffId | null;
  zoneId: string;
  /** Modelleri sahnede bulunan bölümler (bölge bazlı yükleme) */
  mounted: string[];
  toast: string | null;
  helpSeen: boolean;

  load(): Promise<void>;
  enter(): void;
  select(productId: string | null, placementId?: string | null, focus?: boolean): void;
  setHovered(id: string | null): void;
  setInspecting(v: boolean): void;
  setPanel(p: Panel): void;
  setOption(productId: string, zoneId: string, optionId: string): void;
  addToCollection(productId: string, config?: Config, collectionId?: string): void;
  updateItem(collectionId: string, itemId: string, patch: Partial<CollectionItem>): void;
  removeItem(collectionId: string, itemId: string): void;
  createCollection(name: string): string;
  renameCollection(id: string, name: string): void;
  deleteCollection(id: string): void;
  setActiveCollection(id: string): void;
  setCollections(c: Collection[]): void;
  startQuote(items: QuoteDraftItem[], from: string): void;
  setQuality(q: Quality): void;
  setTier(t: Tier): void;
  openAssistant(persona: StaffId): void;
  setNearStaff(id: StaffId | null): void;
  setZone(id: string): void;
  mount(zones: string[]): void;
  goToZone(id: string): void;
  tourStart(): void;
  tourGo(index: number): void;
  tourStop(): void;
  tourPause(paused: boolean): void;
  notify(text: string): void;
}

const isTouchDevice = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
export const isTouch = isTouchDevice;
export const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function footprints(catalog: Catalog): Footprint[] {
  const byId = new Map(catalog.products.map((p) => [p.id, p]));
  return catalog.placements.flatMap((pl) => {
    const p = byId.get(pl.product_id);
    if (!p || !p.published || pl.y > 0.5) return []; // kaide/masa üstündekiler ve tavandan asılanlar yürümeyi engellemez
    const w = (p.width_cm / 100) * pl.scale;
    const d = (p.depth_cm / 100) * pl.scale;
    const a = (pl.rot_y * Math.PI) / 180;
    const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
    return [{ x: pl.x, z: pl.z, hx: (c * w + s * d) / 2, hz: (s * w + c * d) / 2 }];
  });
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      catalog: null,
      error: null,
      entered: false,
      selectedProductId: null,
      selectedPlacementId: null,
      hoveredPlacementId: null,
      inspecting: false,
      panel: 'none',
      configs: {},
      collections: [],
      activeCollectionId: null,
      quoteDraft: null,
      quality: 'auto',
      tier: isTouchDevice ? 'low' : 'medium',
      tour: { active: false, index: 0, paused: false },
      persona: 'deniz',
      nearStaff: null,
      zoneId: 'giris',
      mounted: ['giris', 'yeni'],
      toast: null,
      helpSeen: false,

      async load() {
        try {
          const catalog = await api.loadCatalog();
          buildNav(footprints(catalog));
          set({ catalog, error: null });
          const remote = await api.loadCollections().catch(() => null);
          if (remote) set({ collections: remote, activeCollectionId: remote[0]?.id ?? null });
        } catch (e) {
          set({ error: e instanceof Error ? e.message : String(e) });
        }
      },
      enter: () => set({ entered: true }),
      select(productId, placementId = null, focus = true) {
        const { catalog } = get();
        if (!productId || !catalog) {
          set({ selectedProductId: null, selectedPlacementId: null, inspecting: false });
          return;
        }
        const product = catalog.products.find((p) => p.id === productId);
        const placement = catalog.placements.find((p) => (placementId ? p.id === placementId : p.product_id === productId));
        set({ selectedProductId: productId, selectedPlacementId: placement?.id ?? null, panel: 'none' });
        if (product && placement && focus) {
          const size = (Math.max(product.width_cm, product.depth_cm, product.height_cm) / 100) * placement.scale;
          cameraBus.focusOn?.(placement.x, placement.y + (product.height_cm / 200) * placement.scale, placement.z, size);
        }
      },
      setHovered: (id) => set({ hoveredPlacementId: id }),
      setInspecting: (v) => set({ inspecting: v }),
      setPanel: (p) => set({ panel: p, helpSeen: get().helpSeen || p === 'help' }),
      setOption: (productId, zoneId, optionId) => set({ configs: { ...get().configs, [productId]: { ...get().configs[productId], [zoneId]: optionId } } }),

      addToCollection(productId, config, collectionId) {
        const s = get();
        const product = s.catalog?.products.find((p) => p.id === productId);
        if (!product) return;
        let collections = s.collections;
        let id = collectionId ?? s.activeCollectionId ?? collections[0]?.id;
        if (!id || !collections.some((c) => c.id === id)) {
          id = uid();
          collections = [...collections, { id, name: 'Beğendiklerim', items: [], created_at: new Date().toISOString() }];
        }
        const cfg = fullConfig(product, config ?? s.configs[productId]);
        const key = JSON.stringify(cfg);
        collections = collections.map((c) => {
          if (c.id !== id) return c;
          const existing = c.items.find((i) => i.product_id === productId && JSON.stringify(i.config) === key);
          return existing ? { ...c, items: c.items.map((i) => (i === existing ? { ...i, qty: i.qty + 1 } : i)) } : { ...c, items: [...c.items, { id: uid(), product_id: productId, config: cfg, note: '', qty: 1 }] };
        });
        set({ collections, activeCollectionId: id });
        get().notify(`${product.name}, “${collections.find((c) => c.id === id)!.name}” koleksiyonuna eklendi`);
      },
      updateItem: (collectionId, itemId, patch) => set({ collections: get().collections.map((c) => (c.id === collectionId ? { ...c, items: c.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) } : c)) }),
      removeItem: (collectionId, itemId) => set({ collections: get().collections.map((c) => (c.id === collectionId ? { ...c, items: c.items.filter((i) => i.id !== itemId) } : c)) }),
      createCollection(name) {
        const id = uid();
        set({ collections: [...get().collections, { id, name: name.trim() || 'Yeni koleksiyon', items: [], created_at: new Date().toISOString() }], activeCollectionId: id });
        return id;
      },
      renameCollection: (id, name) => set({ collections: get().collections.map((c) => (c.id === id ? { ...c, name: name.trim() || c.name } : c)) }),
      deleteCollection(id) {
        const collections = get().collections.filter((c) => c.id !== id);
        set({ collections, activeCollectionId: collections[0]?.id ?? null });
      },
      setActiveCollection: (id) => set({ activeCollectionId: id }),
      setCollections: (collections) => set({ collections, activeCollectionId: collections[0]?.id ?? null }),
      startQuote: (items, from) => set({ quoteDraft: { items, from }, panel: 'quote' }),

      setQuality(q) {
        set({ quality: q, ...(q !== 'auto' ? { tier: q } : {}) });
      },
      setTier: (t) => set({ tier: t }),
      openAssistant: (persona) => set({ persona, panel: 'assistant', selectedProductId: get().selectedProductId }),
      setNearStaff: (id) => get().nearStaff !== id && set({ nearStaff: id }),
      setZone: (id) => get().zoneId !== id && set({ zoneId: id }),
      mount: (zones) => set({ mounted: zones }),
      goToZone(id) {
        const zone = zoneById(id);
        if (!zone) return;
        set({ panel: 'none', selectedProductId: null, selectedPlacementId: null });
        cameraBus.jumpTo?.(zone.cam, zone.look);
      },
      tourStart() {
        set({ tour: { active: true, index: 0, paused: false }, panel: 'none', selectedProductId: null, selectedPlacementId: null, inspecting: false });
        cameraBus.flyTo?.(TOUR[0].cam, TOUR[0].look);
      },
      tourGo(index) {
        if (index < 0 || index >= TOUR.length) return get().tourStop();
        set({ tour: { active: true, index, paused: false } });
        cameraBus.flyTo?.(TOUR[index].cam, TOUR[index].look);
      },
      tourStop: () => set({ tour: { active: false, index: 0, paused: false } }),
      tourPause: (paused) => set({ tour: { ...get().tour, paused } }),
      notify(text) {
        set({ toast: text });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => set({ toast: null }), 3200);
      },
    }),
    {
      name: 'forma-ui-v1',
      partialize: (s) => ({ collections: s.collections, activeCollectionId: s.activeCollectionId, configs: s.configs, quality: s.quality, helpSeen: s.helpSeen }),
      onRehydrateStorage: () => (state) => {
        if (state && state.quality !== 'auto') state.tier = state.quality;
      },
    },
  ),
);

// Oturum açıkken koleksiyon değişikliklerini sunucuya yaz (yerel modda işlem yapmaz)
let syncTimer: ReturnType<typeof setTimeout> | undefined;
useStore.subscribe((s, prev) => {
  if (s.collections === prev.collections || api.mode !== 'supabase') return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => api.saveCollections(s.collections).catch(() => undefined), 800);
});

// ------------------------------------------------------------- katalog yardımcıları

/** Her bölge için bir seçim içeren tam yapılandırma (eksikler ilk seçenekle doldurulur) */
export function fullConfig(product: Product, config: Config | undefined): Config {
  const out: Config = {};
  for (const z of product.material_zones) out[z.id] = z.options.some((o) => o.id === config?.[z.id]) ? config![z.id] : z.options[0].id;
  return out;
}

export function chosenOptions(product: Product, config: Config | undefined): { zone: Product['material_zones'][number]; option: ZoneOption }[] {
  const cfg = fullConfig(product, config);
  return product.material_zones.map((zone) => ({ zone, option: zone.options.find((o) => o.id === cfg[zone.id])! }));
}

export function priceOf(product: Product, config: Config | undefined): number {
  return product.price + chosenOptions(product, config).reduce((s, c) => s + c.option.price_delta, 0);
}

/** "Kumaş: Şampanya · Ayak: Pirinç" */
export function configLabel(product: Product, config: Config | undefined): string {
  return chosenOptions(product, config)
    .map((c) => `${c.zone.name}: ${c.option.name}`)
    .join(' · ');
}

/** Arayüzdeki renk örneği */
export function swatchColor(o: ZoneOption, fallback = '#cfc6b8'): string {
  if (o.mode === 'original' || !o.color) return fallback;
  if (!o.sheen_color) return o.color;
  const mix = (i: number) =>
    Math.round((parseInt(o.color!.slice(i, i + 2), 16) + parseInt(o.sheen_color!.slice(i, i + 2), 16)) / 2)
      .toString(16)
      .padStart(2, '0');
  return `#${mix(1)}${mix(3)}${mix(5)}`;
}

export const productById = (catalog: Catalog, id: string) => catalog.products.find((p) => p.id === id) ?? null;
export const placementsOf = (catalog: Catalog, productId: string): Placement[] => catalog.placements.filter((p) => p.product_id === productId);
