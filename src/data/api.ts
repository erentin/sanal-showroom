// Veri katmanı. İki uygulaması vardır ve arayüz yalnızca `api` nesnesini bilir:
//  - Supabase: VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY tanımlıysa (PostgreSQL + Auth + Storage)
//  - Yerel demo: tarayıcı depolaması. Hesap gerekmez; veriler yalnızca bu tarayıcıda kalır.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import seed from './seed.json';
import type { Catalog, Collection, Placement, Product, QuoteRequest } from '../types';

export interface Account {
  id: string;
  email: string;
  isAdmin: boolean;
}

export interface Api {
  mode: 'supabase' | 'local';
  loadCatalog(): Promise<Catalog>;
  /** Ürünü ve showroom yerleşimlerini birlikte kaydeder */
  saveProduct(product: Product, placements: Placement[]): Promise<void>;
  savePlacements(placements: Placement[]): Promise<void>;
  deleteProduct(id: string): Promise<void>;
  submitQuote(q: Omit<QuoteRequest, 'status' | 'created_at' | 'admin_note'>): Promise<void>;
  listQuotes(): Promise<QuoteRequest[]>;
  updateQuote(id: string, patch: Partial<Pick<QuoteRequest, 'status' | 'admin_note'>>): Promise<void>;
  /** Oturum açmış hesap; yerel modda null */
  account(): Promise<Account | null>;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Hesaba bağlı koleksiyonlar. Yerel modda ve oturum yokken null döner (koleksiyonlar tarayıcıda tutulur). */
  loadCollections(): Promise<Collection[] | null>;
  saveCollections(collections: Collection[]): Promise<void>;
  uploadAsset(file: File): Promise<string>;
  resetDemo?(): void;
}

export const uid = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

/** Kullanıcıya gösterilen talep numarası: FRM-YYAAGG-XXXX */
export function quoteNumber(now = new Date()): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, '');
  return `FRM-${d}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

// ---------------------------------------------------------------- yerel demo

const KEY = 'forma-db-v1';
interface LocalDb {
  catalog: Catalog;
  quotes: QuoteRequest[];
}

function readLocal(): LocalDb {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as LocalDb;
  } catch {
    /* depolama kapalıysa tohum veriye dön */
  }
  return { catalog: structuredClone(seed) as Catalog, quotes: [] };
}

function writeLocal(db: LocalDb) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* gizli sekme vb. */
  }
}

const localApi: Api = {
  mode: 'local',
  async loadCatalog() {
    return readLocal().catalog;
  },
  async saveProduct(product, placements) {
    const db = readLocal();
    const c = db.catalog;
    c.products = [...c.products.filter((p) => p.id !== product.id), product];
    c.placements = [...c.placements.filter((p) => p.product_id !== product.id), ...placements];
    writeLocal(db);
  },
  async savePlacements(placements) {
    const db = readLocal();
    const ids = new Set(placements.map((p) => p.id));
    db.catalog.placements = [...db.catalog.placements.filter((p) => !ids.has(p.id)), ...placements];
    writeLocal(db);
  },
  async deleteProduct(id) {
    const db = readLocal();
    db.catalog.products = db.catalog.products.filter((p) => p.id !== id);
    db.catalog.placements = db.catalog.placements.filter((p) => p.product_id !== id);
    writeLocal(db);
  },
  async submitQuote(q) {
    const db = readLocal();
    db.quotes.unshift({ ...q, status: 'yeni', admin_note: '', created_at: new Date().toISOString() });
    writeLocal(db);
  },
  async listQuotes() {
    return readLocal().quotes;
  },
  async updateQuote(id, patch) {
    const db = readLocal();
    db.quotes = db.quotes.map((q) => (q.id === id ? { ...q, ...patch } : q));
    writeLocal(db);
  },
  async account() {
    return null;
  },
  async signIn() {},
  async signUp() {},
  async signOut() {},
  async loadCollections() {
    return null;
  },
  async saveCollections() {},
  async uploadAsset() {
    throw new Error('Dosya yükleme yalnızca Supabase bağlıyken kullanılabilir. Demo modunda dosyayı public/models altına koyup yolunu yazın.');
  },
  resetDemo() {
    localStorage.removeItem(KEY);
  },
};

// ------------------------------------------------------------------ supabase

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

function supabaseApi(sb: SupabaseClient): Api {
  const user = async () => (await sb.auth.getUser()).data.user;
  return {
    mode: 'supabase',
    async loadCatalog() {
      const [categories, products, placements, decor] = await Promise.all([
        sb.from('categories').select('*').order('sort'),
        sb.from('products').select('*').order('sku'),
        sb.from('product_placements').select('*'),
        sb.from('decor_placements').select('*'),
      ]);
      return { categories: check(categories), products: check(products), placements: check(placements), decor: check(decor) } as Catalog;
    },
    async saveProduct(product, placements) {
      check(await sb.from('products').upsert(product));
      if (placements.length) check(await sb.from('product_placements').upsert(placements));
      let del = sb.from('product_placements').delete().eq('product_id', product.id);
      if (placements.length) del = del.not('id', 'in', `(${placements.map((r) => `"${r.id}"`).join(',')})`);
      check(await del);
    },
    async savePlacements(placements) {
      if (placements.length) check(await sb.from('product_placements').upsert(placements));
    },
    async deleteProduct(id) {
      check(await sb.from('products').delete().eq('id', id));
    },
    async submitQuote(q) {
      // Kimlik istemcide üretilir: anonim kullanıcı kaydı geri okuyamaz (RLS), bu yüzden dönen satıra güvenilmez.
      const { items, ...head } = q;
      check(await sb.from('quote_requests').insert({ ...head, user_id: (await user())?.id ?? null }));
      check(await sb.from('quote_request_items').insert(items.map((i) => ({ ...i, request_id: q.id }))));
    },
    async listQuotes() {
      return check(await sb.from('quote_requests').select('*, items:quote_request_items(product_id, config, config_label, unit_price, qty)').order('created_at', { ascending: false })) as QuoteRequest[];
    },
    async updateQuote(id, patch) {
      check(await sb.from('quote_requests').update(patch).eq('id', id));
    },
    async account() {
      const u = await user();
      if (!u) return null;
      const res = await sb.from('profiles').select('role').eq('id', u.id).maybeSingle();
      return { id: u.id, email: u.email ?? '', isAdmin: res.data?.role === 'admin' };
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },
    async signUp(email, password) {
      const { error } = await sb.auth.signUp({ email, password });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      await sb.auth.signOut();
    },
    async loadCollections() {
      const u = await user();
      if (!u) return null;
      const rows = check(await sb.from('collections').select('id, name, created_at, items:collection_items(id, product_id, config, note, qty)').eq('user_id', u.id).order('created_at'));
      return rows as Collection[];
    },
    async saveCollections(collections) {
      const u = await user();
      if (!u) return;
      // Basit eşitleme: kullanıcının koleksiyonları istemcideki durumla değiştirilir.
      check(await sb.from('collections').delete().eq('user_id', u.id));
      if (!collections.length) return;
      check(await sb.from('collections').insert(collections.map((c) => ({ id: c.id, user_id: u.id, name: c.name, created_at: c.created_at }))));
      const items = collections.flatMap((c) => c.items.map((i) => ({ ...i, collection_id: c.id })));
      if (items.length) check(await sb.from('collection_items').insert(items));
    },
    async uploadAsset(file) {
      const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error } = await sb.storage.from('assets').upload(path, file, { cacheControl: '31536000' });
      if (error) throw new Error(error.message);
      return sb.storage.from('assets').getPublicUrl(path).data.publicUrl;
    },
  };
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const api: Api = url && key ? supabaseApi(createClient(url, key)) : localApi;

/** Göreli model / doku yollarını uygulamanın yayınlandığı dizine göre çözer */
export function assetUrl(path: string): string {
  return /^(https?:|data:|blob:)/.test(path) ? path : import.meta.env.BASE_URL + path.replace(/^\//, '');
}

export { formatPrice } from '../format';
