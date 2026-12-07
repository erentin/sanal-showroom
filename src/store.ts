import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from './data/api';
import type { Catalog, CollectionItem, Product, Variant } from './types';

/** Kamera komutları: sahne dışındaki arayüz bileşenleri kamerayı buradan yönlendirir */
export const cameraBus: {
  moveTo?: (x: number, z: number) => void;
  focusOn?: (x: number, z: number, height: number, size: number) => void;
} = {};

interface State {
  catalog: Catalog | null;
  error: string | null;
  selectedProductId: string | null;
  selectedPlacementId: string | null;
  hoveredPlacementId: string | null;
  inspecting: boolean;
  panel: 'none' | 'list' | 'collection' | 'help';
  /** Ürün başına seçili varyant */
  variantChoice: Record<string, string>;
  collection: CollectionItem[];
  helpSeen: boolean;

  load(): Promise<void>;
  select(productId: string | null, placementId?: string | null): void;
  setHovered(id: string | null): void;
  setInspecting(v: boolean): void;
  setPanel(p: State['panel']): void;
  chooseVariant(productId: string, variantId: string): void;
  toggleCollection(item: CollectionItem): void;
  removeFromCollection(item: CollectionItem): void;
  clearCollection(): void;
}

const same = (a: CollectionItem, b: CollectionItem) => a.product_id === b.product_id && a.variant_id === b.variant_id;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      catalog: null,
      error: null,
      selectedProductId: null,
      selectedPlacementId: null,
      hoveredPlacementId: null,
      inspecting: false,
      panel: 'none',
      variantChoice: {},
      collection: [],
      helpSeen: false,

      async load() {
        try {
          const catalog = await api.loadCatalog();
          set({ catalog, error: null });
        } catch (e) {
          set({ error: e instanceof Error ? e.message : String(e) });
        }
      },
      select(productId, placementId = null) {
        const { catalog } = get();
        if (!productId || !catalog) {
          set({ selectedProductId: null, selectedPlacementId: null, inspecting: false });
          return;
        }
        const product = catalog.products.find((p) => p.id === productId);
        const placement = catalog.placements.find((p) => (placementId ? p.id === placementId : p.product_id === productId));
        set({ selectedProductId: productId, selectedPlacementId: placement?.id ?? null, panel: 'none' });
        if (product && placement) {
          const size = Math.max(product.width_cm, product.depth_cm, product.height_cm) / 100;
          cameraBus.focusOn?.(placement.x, placement.z, product.height_cm / 100, size);
        }
      },
      setHovered: (id) => set({ hoveredPlacementId: id }),
      setInspecting: (v) => set({ inspecting: v }),
      setPanel: (p) => set({ panel: p, helpSeen: get().helpSeen || p === 'help' }),
      chooseVariant: (productId, variantId) => set({ variantChoice: { ...get().variantChoice, [productId]: variantId } }),
      toggleCollection(item) {
        const { collection } = get();
        set({ collection: collection.some((c) => same(c, item)) ? collection.filter((c) => !same(c, item)) : [...collection, item] });
      },
      removeFromCollection: (item) => set({ collection: get().collection.filter((c) => !same(c, item)) }),
      clearCollection: () => set({ collection: [] }),
    }),
    {
      name: 'showroom-ui-v2',
      partialize: (s) => ({ collection: s.collection, variantChoice: s.variantChoice, helpSeen: s.helpSeen }),
    },
  ),
);

// ------------------------------------------------------------- seçiciler

export function variantsOf(catalog: Catalog, productId: string): Variant[] {
  return catalog.variants.filter((v) => v.product_id === productId).sort((a, b) => a.sort - b.sort);
}

/** Ürünün geçerli varyantı: kullanıcının seçimi, yoksa ilk varyant */
export function activeVariant(catalog: Catalog, productId: string, choice: Record<string, string>): Variant | null {
  const list = variantsOf(catalog, productId);
  return list.find((v) => v.id === choice[productId]) ?? list[0] ?? null;
}

export function priceOf(product: Product, variant: Variant | null): number {
  return product.price + (variant?.price_delta ?? 0);
}

export const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

/** Arayüzde gösterilecek renk örneği: kadifede ana renk ile parlama renginin ortalaması */
export function swatchColor(v: Variant): string {
  if (!v.sheen_color) return v.color;
  const mix = (i: number) => Math.round((parseInt(v.color.slice(i, i + 2), 16) + parseInt(v.sheen_color!.slice(i, i + 2), 16)) / 2)
    .toString(16)
    .padStart(2, '0');
  return `#${mix(1)}${mix(3)}${mix(5)}`;
}
