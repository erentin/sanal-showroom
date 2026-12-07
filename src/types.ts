export interface Category {
  id: string;
  name: string;
  sort: number;
}

/** Bir malzeme bölgesi seçeneği. mode: original = modelin kendi malzemesi, tint = doku korunur ve renklendirilir, solid = doku kaldırılır, düz renk uygulanır */
export interface ZoneOption {
  id: string;
  name: string;
  mode: 'original' | 'tint' | 'solid';
  color?: string;
  sheen_color?: string;
  roughness?: number;
  metalness?: number;
  price_delta: number;
}

/** Ürünün ayrı ayrı değiştirilebilen bir malzeme bölgesi (kumaş, ayak, tabla...). Yalnızca modelde gerçekten ayrı malzeme olan bölgeler tanımlanır. */
export interface MaterialZone {
  id: string;
  name: string;
  /** GLB içindeki malzeme adları */
  materials: string[];
  options: ZoneOption[];
}

/** Bölge kimliği -> seçenek kimliği */
export type Config = Record<string, string>;

export interface Product {
  id: string;
  sku: string;
  category_id: string;
  collection: string;
  name: string;
  description: string;
  width_cm: number;
  depth_cm: number;
  height_cm: number;
  material: string;
  price: number;
  currency: string;
  model_url: string;
  model_detail_url: string | null;
  material_zones: MaterialZone[];
  published: boolean;
  attribution: string | null;
}

export interface Placement {
  id: string;
  product_id: string;
  zone_id: string;
  x: number;
  /** Zeminden yükseklik (kaide, masa üstü, tavandan asılı) */
  y: number;
  z: number;
  rot_y: number;
  scale: number;
}

/** Satışta olmayan, etkileşimsiz dekor nesnesi */
export interface Decor {
  id: string;
  asset_id: string;
  model_url: string;
  zone_id: string;
  x: number;
  y: number;
  z: number;
  rot_y: number;
  scale: number;
}

export interface Catalog {
  categories: Category[];
  products: Product[];
  placements: Placement[];
  decor: Decor[];
}

export interface CollectionItem {
  id: string;
  product_id: string;
  config: Config;
  note: string;
  qty: number;
}

export interface Collection {
  id: string;
  name: string;
  items: CollectionItem[];
  created_at: string;
}

export interface QuoteItem {
  product_id: string;
  config: Config;
  /** Talep anındaki seçimlerin okunur özeti ve birim fiyat; katalog sonradan değişse de talep sabit kalır */
  config_label: string;
  unit_price: number;
  qty: number;
}

export type QuoteStatus = 'yeni' | 'yanitlandi' | 'kapandi';

export interface QuoteRequest {
  id: string;
  /** Kullanıcıya gösterilen talep numarası */
  number: string;
  name: string;
  email: string;
  phone: string;
  note: string;
  status: QuoteStatus;
  admin_note: string;
  created_at: string;
  items: QuoteItem[];
}

export type Quality = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export type Tier = Exclude<Quality, 'auto'>;
export type StaffId = 'deniz' | 'selin' | 'mert';
