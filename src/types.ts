export interface Category {
  id: string;
  name: string;
  sort: number;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  description: string;
  width_cm: number;
  depth_cm: number;
  height_cm: number;
  material: string;
  price: number;
  currency: string;
  /** Showroom sahnesinde kullanılan hafif model */
  model_url: string;
  /** Yalnızca yakın incelemede indirilen ayrıntılı model */
  model_detail_url: string | null;
  cover_url: string | null;
  published: boolean;
  /** Model kaynağı ve lisans bilgisi */
  attribution: string | null;
}

export interface Variant {
  id: string;
  product_id: string;
  name: string;
  /** GLB içindeki malzeme adı; varyant yalnızca bu malzemeyi değiştirir */
  target_material: string;
  /** Ana renk (baseColor) */
  color: string;
  /** Kadife gibi kumaşlarda parlama rengi (sheen); yoksa null */
  sheen_color: string | null;
  roughness: number | null;
  metalness: number | null;
  price_delta: number;
  sort: number;
}

export interface Placement {
  id: string;
  product_id: string;
  x: number;
  z: number;
  /** Derece cinsinden, Y ekseni etrafında */
  rot_y: number;
  scale: number;
}

export interface Catalog {
  categories: Category[];
  products: Product[];
  variants: Variant[];
  placements: Placement[];
}

export interface QuoteItem {
  product_id: string;
  variant_id: string | null;
  qty: number;
}

export type QuoteStatus = 'yeni' | 'yanitlandi' | 'kapandi';

export interface QuoteRequest {
  id: string;
  name: string;
  email: string;
  phone: string;
  note: string;
  status: QuoteStatus;
  created_at: string;
  items: QuoteItem[];
}

export interface CollectionItem {
  product_id: string;
  variant_id: string | null;
}
