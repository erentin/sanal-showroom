// Veri katmanı. İki uygulaması var:
//  - Supabase (VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY tanımlıysa)
//  - Yerel demo (tarayıcı depolaması; hesap gerektirmez)
// Arayüz ve 3B sahne yalnızca bu dosyadaki `api` nesnesini kullanır.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import seed from './seed.json';
import type { Catalog, Placement, Product, QuoteRequest, QuoteStatus, Variant } from '../types';

export interface Api {
  mode: 'supabase' | 'local';
  loadCatalog(): Promise<Catalog>;
  /** Ürünü, varyantlarını ve sahne yerleşimlerini birlikte kaydeder */
  saveProduct(product: Product, variants: Variant[], placements: Placement[]): Promise<void>;
  deleteProduct(id: string): Promise<void>;
  submitQuote(q: Omit<QuoteRequest, 'status' | 'created_at'>): Promise<void>;
  listQuotes(): Promise<QuoteRequest[]>;
  setQuoteStatus(id: string, status: QuoteStatus): Promise<void>;
  /** Oturum açmış kullanıcı yönetici mi? Yerel modda her zaman true */
  isAdmin(): Promise<boolean>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Dosyayı depolamaya yükler, herkese açık adresini döndürür. Yerel modda desteklenmez */
  uploadAsset(file: File): Promise<string>;
  resetDemo?(): void;
}

export const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);

// ---------------------------------------------------------------- yerel demo

const KEY = 'showroom-db-v3';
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
    /* gizli sekme vb. durumlarda sessizce geç */
  }
}

const localApi: Api = {
  mode: 'local',
  async loadCatalog() {
    return readLocal().catalog;
  },
  async saveProduct(product, variants, placements) {
    const db = readLocal();
    const c = db.catalog;
    c.products = [...c.products.filter((p) => p.id !== product.id), product];
    c.variants = [...c.variants.filter((v) => v.product_id !== product.id), ...variants];
    c.placements = [...c.placements.filter((p) => p.product_id !== product.id), ...placements];
    writeLocal(db);
  },
  async deleteProduct(id) {
    const db = readLocal();
    const c = db.catalog;
    c.products = c.products.filter((p) => p.id !== id);
    c.variants = c.variants.filter((v) => v.product_id !== id);
    c.placements = c.placements.filter((p) => p.product_id !== id);
    writeLocal(db);
  },
  async submitQuote(q) {
    const db = readLocal();
    db.quotes.unshift({ ...q, status: 'yeni', created_at: new Date().toISOString() });
    writeLocal(db);
  },
  async listQuotes() {
    return readLocal().quotes;
  },
  async setQuoteStatus(id, status) {
    const db = readLocal();
    db.quotes = db.quotes.map((q) => (q.id === id ? { ...q, status } : q));
    writeLocal(db);
  },
  async isAdmin() {
    return true;
  },
  async signIn() {},
  async signOut() {},
  async uploadAsset() {
    throw new Error('Dosya yükleme yalnızca Supabase bağlıyken kullanılabilir. Yerel modda dosyayı public/models altına koyup adresini yazın.');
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
  return {
    mode: 'supabase',
    async loadCatalog() {
      const [categories, products, variants, placements] = await Promise.all([
        sb.from('categories').select('*').order('sort'),
        sb.from('products').select('*').order('name'),
        sb.from('product_variants').select('*').order('sort'),
        sb.from('scene_placements').select('*'),
      ]);
      return {
        categories: check(categories),
        products: check(products),
        variants: check(variants),
        placements: check(placements),
      } as Catalog;
    },
    async saveProduct(product, variants, placements) {
      check(await sb.from('products').upsert(product));
      // Kimlikleri koruyarak güncelle; listede kalmayanları sil.
      const children: [string, { id: string }[]][] = [
        ['product_variants', variants],
        ['scene_placements', placements],
      ];
      for (const [table, rows] of children) {
        if (rows.length) check(await sb.from(table).upsert(rows));
        let del = sb.from(table).delete().eq('product_id', product.id);
        if (rows.length) del = del.not('id', 'in', `(${rows.map((r) => `"${r.id}"`).join(',')})`);
        check(await del);
      }
    },
    async deleteProduct(id) {
      check(await sb.from('products').delete().eq('id', id));
    },
    async submitQuote(q) {
      // Kimlik istemcide üretilir; anonim kullanıcı kaydı geri okuyamadığı için gereklidir.
      const { items, ...head } = q;
      check(await sb.from('quote_requests').insert(head));
      check(await sb.from('quote_request_items').insert(items.map((i) => ({ ...i, request_id: q.id }))));
    },
    async listQuotes() {
      const rows = check(
        await sb.from('quote_requests').select('*, items:quote_request_items(product_id, variant_id, qty)').order('created_at', { ascending: false }),
      );
      return rows as QuoteRequest[];
    },
    async setQuoteStatus(id, status) {
      check(await sb.from('quote_requests').update({ status }).eq('id', id));
    },
    async isAdmin() {
      const { data } = await sb.auth.getUser();
      if (!data.user) return false;
      const res = await sb.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
      return res.data?.role === 'admin';
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      await sb.auth.signOut();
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

/** Göreli model/görsel yollarını uygulamanın yayınlandığı dizine göre çözer */
export function assetUrl(path: string): string {
  return /^(https?:|data:|blob:)/.test(path) ? path : import.meta.env.BASE_URL + path.replace(/^\//, '');
}

export function formatPrice(value: number, currency = 'TRY'): string {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
}
