import { useEffect, useState, type FormEvent } from 'react';
import { api, formatPrice, uid } from '../data/api';
import { useStore } from '../store';
import type { Placement, Product, QuoteRequest, QuoteStatus, Variant } from '../types';

const STATUS: Record<QuoteStatus, string> = { yeni: 'Yeni', yanitlandi: 'Yanıtlandı', kapandi: 'Kapandı' };

function Login({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api.signIn(String(f.get('email')), String(f.get('password')));
      if (!(await api.isAdmin())) throw new Error('Bu hesabın yönetici yetkisi yok.');
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş başarısız.');
    }
  };
  return (
    <form className="form admin-login" onSubmit={submit}>
      <h2>Yönetici girişi</h2>
      <label>
        E-posta
        <input name="email" type="email" required autoComplete="username" />
      </label>
      <label>
        Parola
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn primary">Giriş yap</button>
    </form>
  );
}

function slug(s: string) {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };
  return (
    s
      .toLowerCase()
      .replace(/[çğıöşü]/g, (c) => map[c])
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || uid()
  );
}

function ProductEditor({ initial, isNew, onClose }: { initial: Product; isNew: boolean; onClose: (changed: boolean) => void }) {
  const catalog = useStore((s) => s.catalog)!;
  const [p, setP] = useState<Product>(initial);
  const [variants, setVariants] = useState<Variant[]>(() => catalog.variants.filter((v) => v.product_id === initial.id).sort((a, b) => a.sort - b.sort));
  const [placements, setPlacements] = useState<Placement[]>(() => catalog.placements.filter((x) => x.product_id === initial.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP({ ...p, [k]: v });
  const num = (v: string) => (v === '' ? 0 : Number(v));
  const setVar = (i: number, patch: Partial<Variant>) => setVariants(variants.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  const setPl = (i: number, patch: Partial<Placement>) => setPlacements(placements.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  const upload = async (file: File | undefined, key: 'model_url' | 'model_detail_url' | 'cover_url') => {
    if (!file) return;
    try {
      set(key, await api.uploadAsset(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yükleme başarısız.');
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const id = isNew ? slug(p.name) : p.id;
      if (isNew && catalog.products.some((x) => x.id === id)) throw new Error('Bu adla bir ürün zaten var.');
      await api.saveProduct(
        { ...p, id },
        variants.map((v, i) => ({ ...v, product_id: id, sort: i })),
        placements.map((x) => ({ ...x, product_id: id })),
      );
      onClose(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm(`"${p.name}" silinsin mi? Varyantları ve sahne yerleşimleri de silinir.`)) return;
    await api.deleteProduct(p.id);
    onClose(true);
  };

  return (
    <form className="form editor" onSubmit={save}>
      <div className="editor-head">
        <h2>{isNew ? 'Yeni ürün' : p.name}</h2>
        <button type="button" className="btn" onClick={() => onClose(false)}>
          Vazgeç
        </button>
      </div>

      <fieldset>
        <legend>Ürün bilgisi</legend>
        <div className="grid">
          <label className="span2">
            Ad
            <input value={p.name} onChange={(e) => set('name', e.target.value)} required />
          </label>
          <label>
            Kategori
            <select value={p.category_id} onChange={(e) => set('category_id', e.target.value)}>
              {catalog.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Fiyat ({p.currency})
            <input type="number" min={0} value={p.price} onChange={(e) => set('price', num(e.target.value))} required />
          </label>
          <label>
            Genişlik (cm)
            <input type="number" min={1} value={p.width_cm} onChange={(e) => set('width_cm', num(e.target.value))} required />
          </label>
          <label>
            Derinlik (cm)
            <input type="number" min={1} value={p.depth_cm} onChange={(e) => set('depth_cm', num(e.target.value))} required />
          </label>
          <label>
            Yükseklik (cm)
            <input type="number" min={1} value={p.height_cm} onChange={(e) => set('height_cm', num(e.target.value))} required />
          </label>
          <label>
            Malzeme
            <input value={p.material} onChange={(e) => set('material', e.target.value)} />
          </label>
          <label className="span4">
            Açıklama
            <textarea rows={3} value={p.description} onChange={(e) => set('description', e.target.value)} />
          </label>
          <label className="check span4">
            <input type="checkbox" checked={p.published} onChange={(e) => set('published', e.target.checked)} /> Yayında (showroom'da görünür)
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>3B modeller</legend>
        <p className="muted">
          Hafif model showroom'da, ayrıntılı model yalnızca yakın incelemede indirilir. Dosyaları önce <code>npm run optimize</code> ile hazırlayın.
        </p>
        {(
          [
            ['model_url', 'Hafif model (GLB)'],
            ['model_detail_url', 'Ayrıntılı model (GLB)'],
          ] as const
        ).map(([key, label]) => (
          <label key={key}>
            {label}
            <span className="row">
              <input value={p[key] ?? ''} onChange={(e) => set(key, e.target.value)} placeholder="models/urun.glb" required={key === 'model_url'} />
              {api.mode === 'supabase' && <input type="file" accept=".glb" onChange={(e) => upload(e.target.files?.[0], key)} />}
            </span>
          </label>
        ))}
        <label>
          Model kaynağı / lisans
          <input value={p.attribution ?? ''} onChange={(e) => set('attribution', e.target.value || null)} />
        </label>
      </fieldset>

      <fieldset>
        <legend>Renk ve materyal seçenekleri</legend>
        <p className="muted">"Hedef malzeme", GLB dosyasındaki malzeme adıdır; seçenek yalnızca o malzemeyi değiştirir.</p>
        <div className="table">
          {variants.map((v, i) => (
            <div className="trow" key={v.id}>
              <input aria-label="Seçenek adı" placeholder="Ad" value={v.name} onChange={(e) => setVar(i, { name: e.target.value })} required />
              <input aria-label="Hedef malzeme" placeholder="Hedef malzeme" value={v.target_material} onChange={(e) => setVar(i, { target_material: e.target.value })} required />
              <input aria-label="Renk" title="Ana renk" type="color" value={v.color} onChange={(e) => setVar(i, { color: e.target.value })} />
              <input aria-label="Parlama rengi" title="Parlama rengi (kadife); boş bırakılabilir" placeholder="Parlama #hex" pattern="#[0-9a-fA-F]{6}" value={v.sheen_color ?? ''} onChange={(e) => setVar(i, { sheen_color: e.target.value || null })} />
              <input
                aria-label="Pürüzlülük"
                placeholder="Pürüz. 0-1"
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={v.roughness ?? ''}
                onChange={(e) => setVar(i, { roughness: e.target.value === '' ? null : Number(e.target.value) })}
              />
              <input
                aria-label="Metaliklik"
                placeholder="Metal 0-1"
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={v.metalness ?? ''}
                onChange={(e) => setVar(i, { metalness: e.target.value === '' ? null : Number(e.target.value) })}
              />
              <input aria-label="Fiyat farkı" placeholder="Fiyat farkı" type="number" value={v.price_delta} onChange={(e) => setVar(i, { price_delta: num(e.target.value) })} />
              <button type="button" className="link danger" onClick={() => setVariants(variants.filter((_, j) => j !== i))}>
                Sil
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn"
          onClick={() =>
            setVariants([
              ...variants,
              { id: uid(), product_id: p.id, name: '', target_material: variants[0]?.target_material ?? '', color: '#b9a48c', sheen_color: null, roughness: null, metalness: null, price_delta: 0, sort: variants.length },
            ])
          }
        >
          + Seçenek ekle
        </button>
      </fieldset>

      <fieldset>
        <legend>Sahne yerleşimi</legend>
        <p className="muted">Oda merkezi (0, 0); X sağa, Z izleyiciye doğru artar. Oda 9 × 7 m. Birim metre, dönüş derece.</p>
        <div className="table">
          {placements.map((x, i) => (
            <div className="trow" key={x.id}>
              <label>
                X <input type="number" step={0.05} value={x.x} onChange={(e) => setPl(i, { x: num(e.target.value) })} />
              </label>
              <label>
                Z <input type="number" step={0.05} value={x.z} onChange={(e) => setPl(i, { z: num(e.target.value) })} />
              </label>
              <label>
                Dönüş <input type="number" step={15} value={x.rot_y} onChange={(e) => setPl(i, { rot_y: num(e.target.value) })} />
              </label>
              <label>
                Ölçek <input type="number" step={0.05} min={0.1} value={x.scale} onChange={(e) => setPl(i, { scale: num(e.target.value) || 1 })} />
              </label>
              <button type="button" className="link danger" onClick={() => setPlacements(placements.filter((_, j) => j !== i))}>
                Sil
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="btn" onClick={() => setPlacements([...placements, { id: uid(), product_id: p.id, x: 0, z: 0, rot_y: 0, scale: 1 }])}>
          + Yerleşim ekle
        </button>
      </fieldset>

      {error && <p className="error">{error}</p>}
      <div className="actions">
        {!isNew && (
          <button type="button" className="btn danger" onClick={remove}>
            Ürünü sil
          </button>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      </div>
    </form>
  );
}

function Quotes() {
  const catalog = useStore((s) => s.catalog)!;
  const [quotes, setQuotes] = useState<QuoteRequest[] | null>(null);
  const [error, setError] = useState('');
  const load = () =>
    api
      .listQuotes()
      .then(setQuotes)
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!quotes) return <p className="muted">Yükleniyor…</p>;
  if (!quotes.length) return <p className="muted">Henüz teklif talebi yok.</p>;
  return (
    <div className="quotes">
      {quotes.map((q) => (
        <article key={q.id} className="quote">
          <header>
            <div>
              <strong>{q.name}</strong>
              <small>
                {q.email}
                {q.phone && ` · ${q.phone}`} · {new Date(q.created_at).toLocaleString('tr-TR')}
              </small>
            </div>
            <select
              value={q.status}
              aria-label="Talep durumu"
              onChange={async (e) => {
                await api.setQuoteStatus(q.id, e.target.value as QuoteStatus);
                load();
              }}
            >
              {Object.entries(STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </header>
          <ul>
            {q.items.map((it, i) => {
              const product = catalog.products.find((p) => p.id === it.product_id);
              const variant = catalog.variants.find((v) => v.id === it.variant_id);
              return (
                <li key={i}>
                  {it.qty} × {product?.name ?? it.product_id}
                  {variant && ` (${variant.name})`}
                </li>
              );
            })}
          </ul>
          {q.note && <p className="note">{q.note}</p>}
        </article>
      ))}
    </div>
  );
}

export function Admin() {
  const catalog = useStore((s) => s.catalog);
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'products' | 'quotes'>('products');
  const [editing, setEditing] = useState<{ product: Product; isNew: boolean } | null>(null);

  useEffect(() => {
    api.isAdmin().then(setAuthed);
  }, []);

  const blank = (): Product => ({
    id: uid(),
    category_id: catalog?.categories[0]?.id ?? '',
    name: '',
    description: '',
    width_cm: 100,
    depth_cm: 50,
    height_cm: 80,
    material: '',
    price: 0,
    currency: 'TRY',
    model_url: '',
    model_detail_url: null,
    cover_url: null,
    published: true,
    attribution: null,
  });

  return (
    <div className="admin">
      <header className="topbar static">
        <div className="brand">
          <strong>Sanal Showroom</strong> <span className="badge">yönetim</span>
        </div>
        <nav>
          <a className="btn" href="#/">
            Showroom'a git
          </a>
          {api.mode === 'supabase' && authed && (
            <button
              className="btn"
              onClick={async () => {
                await api.signOut();
                setAuthed(false);
              }}
            >
              Çıkış
            </button>
          )}
        </nav>
      </header>

      <main>
        {authed === null || !catalog ? (
          <p className="muted">Yükleniyor…</p>
        ) : !authed ? (
          <Login onDone={() => setAuthed(true)} />
        ) : editing ? (
          <ProductEditor
            initial={editing.product}
            isNew={editing.isNew}
            onClose={(changed) => {
              setEditing(null);
              if (changed) useStore.getState().load();
            }}
          />
        ) : (
          <>
            {api.mode === 'local' && (
              <p className="notice">
                Yerel demo modu: Supabase bağlı değil. Değişiklikler ve teklif talepleri yalnızca bu tarayıcıda saklanır.{' '}
                <button
                  className="link"
                  onClick={() => {
                    if (!confirm('Tüm yerel değişiklikler silinip örnek veri geri yüklensin mi?')) return;
                    api.resetDemo?.();
                    useStore.getState().load();
                  }}
                >
                  Örnek veriyi geri yükle
                </button>
              </p>
            )}
            <div className="tabs">
              <button className={'chip' + (tab === 'products' ? ' on' : '')} onClick={() => setTab('products')}>
                Ürünler ({catalog.products.length})
              </button>
              <button className={'chip' + (tab === 'quotes' ? ' on' : '')} onClick={() => setTab('quotes')}>
                Teklif talepleri
              </button>
              {tab === 'products' && (
                <button className="btn primary push" onClick={() => setEditing({ product: blank(), isNew: true })}>
                  + Yeni ürün
                </button>
              )}
            </div>
            {tab === 'quotes' ? (
              <Quotes />
            ) : (
              <table className="grid-table">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th>Kategori</th>
                    <th>Fiyat</th>
                    <th>Seçenek</th>
                    <th>Sahnede</th>
                    <th>Durum</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {[...catalog.products]
                    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
                    .map((p) => (
                      <tr key={p.id}>
                        <td>{p.name}</td>
                        <td>{catalog.categories.find((c) => c.id === p.category_id)?.name}</td>
                        <td>{formatPrice(p.price, p.currency)}</td>
                        <td>{catalog.variants.filter((v) => v.product_id === p.id).length}</td>
                        <td>{catalog.placements.filter((x) => x.product_id === p.id).length}</td>
                        <td>{p.published ? 'Yayında' : 'Taslak'}</td>
                        <td>
                          <button className="link" onClick={() => setEditing({ product: p, isNew: false })}>
                            Düzenle
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </main>
    </div>
  );
}
