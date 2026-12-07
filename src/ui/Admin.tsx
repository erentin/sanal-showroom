// Yönetim paneli: genel bakış, ürünler, showroom yerleşimi (2B plan editörü), teklifler, varlıklar.
// Supabase bağlıyken yalnızca "admin" rolündeki hesaplar girebilir (ayrıca veritabanında RLS ile zorlanır).
// Demo modunda panel açıktır ama yalnızca ziyaretçinin kendi tarayıcısındaki demo verisini değiştirir.
import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent } from 'react';
import assets from '../data/assets.json';
import staffAssets from '../data/staff-assets.json';
import { api, formatPrice, uid, type Account } from '../data/api';
import { BOXES, PODIUM, ZONES, zoneAt } from '../showroom/plan';
import { useStore } from '../store';
import type { MaterialZone, Placement, Product, QuoteRequest, QuoteStatus, ZoneOption } from '../types';
import { Thumb, Wordmark } from './Shell';

const STATUS: Record<QuoteStatus, string> = { yeni: 'Yeni', yanitlandi: 'Yanıtlandı', kapandi: 'Kapandı' };
type Tab = 'genel' | 'urunler' | 'showroom' | 'teklifler' | 'varliklar';

function Login({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api.signIn(String(f.get('email')), String(f.get('password')));
      const a = await api.account();
      if (!a?.isAdmin) throw new Error('Bu hesabın yönetici yetkisi yok.');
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

// ------------------------------------------------------------------ genel bakış

function Dashboard({ quotes }: { quotes: QuoteRequest[] | null }) {
  const catalog = useStore((s) => s.catalog)!;
  const collections = new Set(catalog.products.map((p) => p.collection)).size;
  const stat = (label: string, value: string | number, note?: string) => (
    <div className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
  return (
    <>
      <div className="stats">
        {stat('Ürün', catalog.products.length, `${catalog.products.filter((p) => p.published).length} yayında`)}
        {stat('Koleksiyon', collections)}
        {stat('Showroom bölümü', ZONES.length)}
        {stat('Yerleşim', catalog.placements.length, `${catalog.decor.length} dekor nesnesi`)}
        {stat('Malzemesi seçilebilir ürün', catalog.products.filter((p) => p.material_zones.length).length)}
        {stat('Teklif talebi', quotes?.length ?? '…', quotes ? `${quotes.filter((q) => q.status === 'yeni').length} yeni` : undefined)}
      </div>
      <p className="muted small">Ziyaretçi istatistiği toplanmıyor; bu yüzden burada gösterilmiyor.</p>
      <h3>Bölümlere göre ürün yerleşimi</h3>
      <table className="grid-table">
        <tbody>
          {ZONES.map((z) => (
            <tr key={z.id}>
              <td>{z.name}</td>
              <td className="num">{catalog.placements.filter((p) => p.zone_id === z.id).length} yerleşim</td>
              <td className="muted">{z.blurb}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

// ------------------------------------------------------------------ ürünler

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((old) => ({ ...old, [k]: v }));
  const num = (v: string) => (v === '' ? 0 : Number(v));
  const setZone = (i: number, patch: Partial<MaterialZone>) => set('material_zones', p.material_zones.map((z, j) => (j === i ? { ...z, ...patch } : z)));
  const setOpt = (i: number, k: number, patch: Partial<ZoneOption>) => setZone(i, { options: p.material_zones[i].options.map((o, j) => (j === k ? { ...o, ...patch } : o)) });
  const modelMaterials = assets.models.find((m) => m.light.file === p.model_url)?.materials.map((m) => m.name) ?? [];

  const upload = async (file: File | undefined, key: 'model_url' | 'model_detail_url') => {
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
      if (p.material_zones.some((z) => !z.options.length || !z.materials.length)) throw new Error('Her malzeme bölgesinde en az bir malzeme adı ve bir seçenek olmalı.');
      await api.saveProduct({ ...p, id }, catalog.placements.filter((x) => x.product_id === p.id).map((x) => ({ ...x, product_id: id })));
      onClose(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
      setBusy(false);
    }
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
            Ürün kodu
            <input value={p.sku} onChange={(e) => set('sku', e.target.value)} required />
          </label>
          <label>
            Fiyat ({p.currency})
            <input type="number" min={0} value={p.price} onChange={(e) => set('price', num(e.target.value))} required />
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
            Koleksiyon
            <input value={p.collection} onChange={(e) => set('collection', e.target.value)} list="collections" required />
            <datalist id="collections">
              {[...new Set(catalog.products.map((x) => x.collection))].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="span2">
            Malzeme
            <input value={p.material} onChange={(e) => set('material', e.target.value)} />
          </label>
          {(['width_cm', 'depth_cm', 'height_cm'] as const).map((k) => (
            <label key={k}>
              {{ width_cm: 'Genişlik', depth_cm: 'Derinlik', height_cm: 'Yükseklik' }[k]} (cm)
              <input type="number" min={1} value={p[k]} onChange={(e) => set(k, num(e.target.value))} required />
            </label>
          ))}
          <label className="check">
            <input type="checkbox" checked={p.published} onChange={(e) => set('published', e.target.checked)} /> Yayında
          </label>
          <label className="span4">
            Açıklama
            <textarea rows={2} value={p.description} onChange={(e) => set('description', e.target.value)} />
          </label>
        </div>
      </fieldset>
      <fieldset>
        <legend>3B model</legend>
        <p className="muted small">
          Hafif model showroom’da, ayrıntılı model yalnızca inceleme stüdyosunda indirilir. Dosyaları <code>scripts/optimize-model.mjs</code> ya da <code>scripts/convert-fbx.mjs</code> ile hazırlayın.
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
              <input value={p[key] ?? ''} onChange={(e) => set(key, e.target.value || (key === 'model_url' ? '' : null)!)} placeholder="models/urun.glb" required={key === 'model_url'} />
              {api.mode === 'supabase' && <input type="file" accept=".glb" onChange={(e) => upload(e.target.files?.[0], key)} />}
            </span>
          </label>
        ))}
        <label>
          Model kaynağı ve lisansı
          <input value={p.attribution ?? ''} onChange={(e) => set('attribution', e.target.value || null)} />
        </label>
      </fieldset>
      <fieldset>
        <legend>Malzeme bölgeleri</legend>
        <p className="muted small">
          Her bölge modeldeki bir ya da birkaç malzemeyi hedefler. {modelMaterials.length > 0 && <>Bu modeldeki malzeme adları: {modelMaterials.map((m) => <code key={m}>{m}</code>)}</>}
        </p>
        {p.material_zones.map((z, i) => (
          <div className="zone-edit" key={i}>
            <div className="row">
              <input aria-label="Bölge adı" placeholder="Bölge adı (örn. Kumaş)" value={z.name} onChange={(e) => setZone(i, { name: e.target.value, id: z.id || slug(e.target.value) })} required />
              <input aria-label="Malzeme adları" placeholder="GLB malzeme adları, virgülle" value={z.materials.join(', ')} onChange={(e) => setZone(i, { materials: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} required />
              <button type="button" className="link danger" onClick={() => set('material_zones', p.material_zones.filter((_, j) => j !== i))}>
                Bölgeyi sil
              </button>
            </div>
            {z.options.map((o, k) => (
              <div className="row opt" key={k}>
                <input aria-label="Seçenek adı" placeholder="Seçenek" value={o.name} onChange={(e) => setOpt(i, k, { name: e.target.value, id: o.id || slug(e.target.value) })} required />
                <select aria-label="Uygulama biçimi" value={o.mode} onChange={(e) => setOpt(i, k, { mode: e.target.value as ZoneOption['mode'] })}>
                  <option value="original">Modelin kendi malzemesi</option>
                  <option value="tint">Dokuyu renklendir</option>
                  <option value="solid">Düz renk (doku yok)</option>
                </select>
                <input aria-label="Renk" type="color" value={o.color ?? '#b9a48c'} disabled={o.mode === 'original'} onChange={(e) => setOpt(i, k, { color: e.target.value })} />
                <input aria-label="Fiyat farkı" type="number" placeholder="Fiyat farkı" value={o.price_delta} onChange={(e) => setOpt(i, k, { price_delta: num(e.target.value) })} />
                <button type="button" className="link danger" onClick={() => setZone(i, { options: z.options.filter((_, j) => j !== k) })}>
                  Sil
                </button>
              </div>
            ))}
            <button type="button" className="link" onClick={() => setZone(i, { options: [...z.options, { id: uid().slice(0, 8), name: '', mode: z.options.length ? 'tint' : 'original', color: '#b9a48c', price_delta: 0 }] })}>
              + Seçenek ekle
            </button>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => set('material_zones', [...p.material_zones, { id: '', name: '', materials: [], options: [{ id: 'orijinal', name: 'Standart', mode: 'original', price_delta: 0 }] }])}>
          + Bölge ekle
        </button>
      </fieldset>
      {error && <p className="error">{error}</p>}
      <div className="actions">
        {!isNew && (
          <button type="button" className="btn danger" onClick={async () => confirm(`“${p.name}” silinsin mi? Showroom yerleşimleri de silinir.`) && (await api.deleteProduct(p.id), onClose(true))}>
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

function Products() {
  const catalog = useStore((s) => s.catalog)!;
  const [editing, setEditing] = useState<{ product: Product; isNew: boolean } | null>(null);
  const [filter, setFilter] = useState('');
  const blank = (): Product => ({ id: uid(), sku: `FRM-${String(catalog.products.length + 1).padStart(3, '0')}`, category_id: catalog.categories[0]?.id ?? '', collection: '', name: '', description: '', width_cm: 100, depth_cm: 50, height_cm: 80, material: '', price: 0, currency: 'TRY', model_url: '', model_detail_url: null, material_zones: [], published: true, attribution: null });
  if (editing) return <ProductEditor initial={editing.product} isNew={editing.isNew} onClose={(changed) => (setEditing(null), changed && useStore.getState().load())} />;
  const rows = catalog.products.filter((p) => (p.name + p.sku + p.collection).toLocaleLowerCase('tr').includes(filter.toLocaleLowerCase('tr'))).sort((a, b) => a.sku.localeCompare(b.sku));
  return (
    <>
      <div className="toolbar">
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Ad, kod ya da koleksiyon" aria-label="Ürün filtrele" />
        <button className="btn primary" onClick={() => setEditing({ product: blank(), isNew: true })}>
          + Yeni ürün
        </button>
      </div>
      <table className="grid-table">
        <thead>
          <tr>
            <th />
            <th>Kod</th>
            <th>Ürün</th>
            <th>Koleksiyon</th>
            <th>Fiyat</th>
            <th>Bölge</th>
            <th>Yerleşim</th>
            <th>Durum</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>
                <Thumb id={p.id} />
              </td>
              <td className="num">{p.sku}</td>
              <td>{p.name}</td>
              <td>{p.collection}</td>
              <td className="num">{formatPrice(p.price, p.currency)}</td>
              <td className="num">{p.material_zones.length}</td>
              <td className="num">{catalog.placements.filter((x) => x.product_id === p.id).length}</td>
              <td>{p.published ? 'Yayında' : 'Pasif'}</td>
              <td>
                <button className="link" onClick={() => setEditing({ product: p, isNew: false })}>
                  Düzenle
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

// ------------------------------------------------------------------ showroom yerleşim editörü

function PlacementEditor() {
  const catalog = useStore((s) => s.catalog)!;
  const [items, setItems] = useState<Placement[]>(() => catalog.placements.map((p) => ({ ...p })));
  const [sel, setSel] = useState<string | null>(null);
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dz: number } | null>(null);
  const products = useMemo(() => new Map(catalog.products.map((p) => [p.id, p])), [catalog]);
  const selected = items.find((p) => p.id === sel) ?? null;

  const patch = (id: string, change: Partial<Placement>) => {
    setItems((list) => list.map((p) => (p.id === id ? { ...p, ...change } : p)));
    setDirty((d) => new Set(d).add(id));
  };
  const point = (e: RPointerEvent) => {
    const pt = svg.current!.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.current!.getScreenCTM()!.inverse());
  };
  const save = async () => {
    setBusy(true);
    await api.savePlacements(items.filter((p) => dirty.has(p.id)));
    setDirty(new Set());
    setBusy(false);
    useStore.getState().load();
  };
  const add = (productId: string) => {
    const p: Placement = { id: uid().slice(0, 8), product_id: productId, zone_id: 'giris', x: 0, y: 0, z: 9.5, rot_y: 0, scale: 1 };
    setItems((l) => [...l, p]);
    setDirty((d) => new Set(d).add(p.id));
    setSel(p.id);
  };

  return (
    <div className="placer">
      <div>
        <svg
          ref={svg}
          className="plan-svg editor-plan"
          viewBox="-20.6 -13.6 41.2 27.4"
          onPointerMove={(e) => {
            if (!drag.current) return;
            const pt = point(e);
            const x = Math.round((pt.x - drag.current.dx) * 20) / 20;
            const z = Math.round((pt.y - drag.current.dz) * 20) / 20;
            patch(drag.current.id, { x, z, zone_id: zoneAt(x, z)?.id ?? 'giris' });
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={() => (drag.current = null)}
        >
          <rect x={-20.3} y={-13.3} width={40.6} height={26.6} className="plan-shell" />
          {ZONES.map((z) => z.rects.map(([x0, z0, x1, z1], i) => <rect key={z.id + i} x={x0} y={z0} width={x1 - x0} height={z1 - z0} fill={z.color} className="plan-zone" />))}
          {BOXES.filter((b) => b.solid && b.y[0] < 1.2 && b.m !== 'none').map((b, i) => (
            <rect key={i} x={b.x[0]} y={b.z[0]} width={b.x[1] - b.x[0]} height={b.z[1] - b.z[0]} className="plan-wall" />
          ))}
          <circle cx={PODIUM.x} cy={PODIUM.z} r={PODIUM.r} className="plan-podium" />
          {items.map((pl) => {
            const p = products.get(pl.product_id);
            if (!p) return null;
            const [w, d] = [(p.width_cm / 100) * pl.scale, (p.depth_cm / 100) * pl.scale];
            return (
              <g
                key={pl.id}
                transform={`translate(${pl.x} ${pl.z}) rotate(${-pl.rot_y})`}
                className={'piece' + (pl.id === sel ? ' sel' : '') + (pl.y > 0.05 ? ' raised' : '')}
                onPointerDown={(e) => {
                  const pt = point(e);
                  drag.current = { id: pl.id, dx: pt.x - pl.x, dz: pt.y - pl.z };
                  setSel(pl.id);
                }}
              >
                <rect x={-w / 2} y={-d / 2} width={w} height={d} />
                {/* Ön yüz işareti (+Z) */}
                <line x1={0} y1={d / 2} x2={0} y2={d / 2 + 0.25} />
                <title>{p.name}</title>
              </g>
            );
          })}
        </svg>
        <p className="muted small">Bir yerleşimi sürükleyerek taşıyın (5 cm’lik adımlarla). Kısa çizgi ürünün ön yüzünü gösterir. Kesik çizgili olanlar kaide, masa üstü ya da tavandadır.</p>
      </div>
      <aside className="form">
        {selected ? (
          <>
            <h3>{products.get(selected.product_id)?.name}</h3>
            <div className="grid two">
              {(
                [
                  ['x', 'X (m)', 0.05],
                  ['z', 'Z (m)', 0.05],
                  ['y', 'Yükseklik (m)', 0.01],
                  ['rot_y', 'Dönüş (°)', 15],
                  ['scale', 'Ölçek', 0.05],
                ] as const
              ).map(([k, label, step]) => (
                <label key={k}>
                  {label}
                  <input type="number" step={step} value={selected[k]} onChange={(e) => patch(selected.id, { [k]: Number(e.target.value) || (k === 'scale' ? 1 : 0) })} />
                </label>
              ))}
              <label>
                Bölüm
                <select value={selected.zone_id} onChange={(e) => patch(selected.id, { zone_id: e.target.value })}>
                  {ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        ) : (
          <p className="muted">Düzenlemek için plandan bir yerleşim seçin.</p>
        )}
        <label>
          Yeni yerleşim ekle
          <select value="" onChange={(e) => e.target.value && add(e.target.value)}>
            <option value="">Ürün seçin…</option>
            {catalog.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} · {p.name}
              </option>
            ))}
          </select>
        </label>
        <button className="btn primary" disabled={!dirty.size || busy} onClick={save}>
          {busy ? 'Kaydediliyor…' : dirty.size ? `${dirty.size} değişikliği kaydet` : 'Değişiklik yok'}
        </button>
        <p className="muted small">Mimari (duvarlar, bölümler, kamera başlangıç ve tur noktaları) kodda tanımlıdır: <code>src/showroom/plan.ts</code>. Bu ekran yalnızca ürün yerleşimlerini düzenler.</p>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------ teklifler

function Quotes({ quotes, reload }: { quotes: QuoteRequest[] | null; reload: () => void }) {
  const catalog = useStore((s) => s.catalog)!;
  if (!quotes) return <p className="muted">Yükleniyor…</p>;
  if (!quotes.length) return <p className="muted">Henüz teklif talebi yok.</p>;
  return (
    <div className="quotes">
      {api.mode === 'local' && <p className="notice">Demo verisi: bu talepler yalnızca bu tarayıcıda oluşturuldu ve saklanıyor.</p>}
      {quotes.map((q) => (
        <article key={q.id} className="quote">
          <header>
            <div>
              <strong>
                {q.number} · {q.name}
              </strong>
              <small>
                {q.email}
                {q.phone && ` · ${q.phone}`} · {new Date(q.created_at).toLocaleString('tr-TR')}
              </small>
            </div>
            <select value={q.status} aria-label="Talep durumu" onChange={async (e) => (await api.updateQuote(q.id, { status: e.target.value as QuoteStatus }), reload())}>
              {Object.entries(STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </header>
          <table className="grid-table">
            <tbody>
              {q.items.map((it, i) => (
                <tr key={i}>
                  <td className="num">{it.qty} ×</td>
                  <td>{catalog.products.find((p) => p.id === it.product_id)?.name ?? it.product_id}</td>
                  <td className="muted">{it.config_label}</td>
                  <td className="num">{formatPrice(it.unit_price * it.qty)}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={3}>Tahmini toplam</td>
                <td className="num">
                  <strong>{formatPrice(q.items.reduce((s, it) => s + it.unit_price * it.qty, 0))}</strong>
                </td>
              </tr>
            </tbody>
          </table>
          {q.note && <p className="note">{q.note}</p>}
          <label className="admin-note">
            Yönetici notu
            <textarea defaultValue={q.admin_note} rows={2} onBlur={async (e) => e.target.value !== q.admin_note && (await api.updateQuote(q.id, { admin_note: e.target.value }), reload())} />
          </label>
        </article>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ varlıklar

function Assets() {
  const catalog = useStore((s) => s.catalog)!;
  const used = (file: string) => catalog.products.filter((p) => p.model_url === file).length + catalog.decor.filter((d) => d.model_url === file).length;
  const total = assets.models.reduce((s, m) => s + m.light.kb, 0);
  return (
    <>
      <p>
        {assets.models.length} model, {assets.textures.length} doku / HDRI, {staffAssets.length} karakter. Hafif modeller toplam {(total / 1024).toFixed(1)} MB; tümünün lisansı doğrulanmıştır. Liste <code>scripts/build-assets.mjs</code> tarafından üretilir.
      </p>
      <table className="grid-table">
        <thead>
          <tr>
            <th>Varlık</th>
            <th>Kaynak</th>
            <th>Yazar</th>
            <th>Lisans</th>
            <th>Ham</th>
            <th>Hafif</th>
            <th>Ayrıntılı</th>
            <th>Üçgen</th>
            <th>Kullanım</th>
          </tr>
        </thead>
        <tbody>
          {assets.models.map((m) => (
            <tr key={m.id}>
              <td>{m.id}</td>
              <td>
                <a href={m.source_url} target="_blank" rel="noreferrer">
                  {m.source}
                </a>
              </td>
              <td>{m.author}</td>
              <td>
                <a href={m.license_url} target="_blank" rel="noreferrer">
                  {m.license}
                </a>
              </td>
              <td className="num">{m.raw_kb} KB</td>
              <td className="num">{m.light.kb} KB</td>
              <td className="num">{m.detail ? `${m.detail.kb} KB` : ''}</td>
              <td className="num">{m.light.triangles.toLocaleString('tr-TR')}</td>
              <td className="num">{used(m.light.file) || 'kullanılmıyor'}</td>
            </tr>
          ))}
          {staffAssets.map((s) => (
            <tr key={s.id}>
              <td>{s.id} (çalışan)</td>
              <td>
                <a href={s.source_url} target="_blank" rel="noreferrer">
                  {s.source}
                </a>
              </td>
              <td>{s.author}</td>
              <td>
                <a href={s.license_url} target="_blank" rel="noreferrer">
                  {s.license}
                </a>
              </td>
              <td />
              <td className="num">{s.kb} KB</td>
              <td />
              <td />
              <td className="num">1</td>
            </tr>
          ))}
          {assets.textures.map((t) => (
            <tr key={t.id}>
              <td>{t.id} ({'kind' in t ? 'HDRI' : 'doku'})</td>
              <td>
                <a href={t.source_url} target="_blank" rel="noreferrer">
                  {t.source}
                </a>
              </td>
              <td>Poly Haven</td>
              <td>{t.license}</td>
              <td />
              <td className="num">{t.kb} KB</td>
              <td />
              <td />
              <td />
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function Admin() {
  const catalog = useStore((s) => s.catalog);
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>('genel');
  const [quotes, setQuotes] = useState<QuoteRequest[] | null>(null);
  const allowed = api.mode === 'local' || !!account?.isAdmin;
  const loadQuotes = () => api.listQuotes().then(setQuotes).catch(() => setQuotes([]));

  useEffect(() => {
    api.account().then(setAccount);
  }, []);
  useEffect(() => {
    if (allowed) loadQuotes();
  }, [allowed]);

  const tabs: [Tab, string][] = [
    ['genel', 'Genel bakış'],
    ['urunler', 'Ürünler'],
    ['showroom', 'Showroom'],
    ['teklifler', `Teklifler${quotes?.length ? ` (${quotes.length})` : ''}`],
    ['varliklar', 'Varlıklar'],
  ];
  return (
    <div className="admin">
      <header className="admin-bar">
        <a href="#/" className="brand">
          <Wordmark small /> <span className="zone">Yönetim</span>
        </a>
        <nav>
          {allowed &&
            tabs.map(([id, label]) => (
              <button key={id} className={'chip' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
        </nav>
        <span className="grow" />
        {api.mode === 'supabase' && account && (
          <button className="btn small" onClick={() => api.signOut().then(() => setAccount(null))}>
            Çıkış
          </button>
        )}
        <a className="btn small" href="#/">
          Showroom’a dön
        </a>
      </header>
      <main>
        {account === undefined || !catalog ? (
          <p className="muted">Yükleniyor…</p>
        ) : !allowed ? (
          <Login onDone={() => api.account().then(setAccount)} />
        ) : (
          <>
            {api.mode === 'local' && (
              <p className="notice">
                Demo yönetim paneli: Supabase bağlı olmadığı için giriş istenmez ve yapılan değişiklikler yalnızca bu tarayıcıdaki demo verisini etkiler; diğer ziyaretçiler görmez.{' '}
                <button className="link" onClick={() => confirm('Tüm yerel değişiklikler silinip örnek veri geri yüklensin mi?') && (api.resetDemo?.(), useStore.getState().load(), loadQuotes())}>
                  Örnek veriyi geri yükle
                </button>
              </p>
            )}
            {tab === 'genel' && <Dashboard quotes={quotes} />}
            {tab === 'urunler' && <Products />}
            {tab === 'showroom' && <PlacementEditor />}
            {tab === 'teklifler' && <Quotes quotes={quotes} reload={loadQuotes} />}
            {tab === 'varliklar' && <Assets />}
          </>
        )}
      </main>
    </div>
  );
}
