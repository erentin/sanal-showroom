import { useState, type FormEvent } from 'react';
import { useProgress } from '@react-three/drei';
import { api, formatPrice, uid } from '../data/api';
import { activeVariant, isTouch, priceOf, swatchColor, useStore } from '../store';
import type { Product } from '../types';
import { VariantPicker } from './VariantPicker';

export function TopBar() {
  const count = useStore((s) => s.collection.length);
  const setPanel = useStore((s) => s.setPanel);
  const panel = useStore((s) => s.panel);
  const toggle = (p: 'list' | 'collection' | 'help') => setPanel(panel === p ? 'none' : p);
  return (
    <header className="topbar">
      <div className="brand">
        <strong>Sanal Showroom</strong>
        {api.mode === 'local' && <span className="badge" title="Supabase bağlı değil; veriler bu tarayıcıda saklanır">demo verisi</span>}
      </div>
      <nav>
        <button className="btn" onClick={() => toggle('list')}>
          Ürünler
        </button>
        <button className="btn" onClick={() => toggle('collection')}>
          Koleksiyon{count > 0 && <span className="count">{count}</span>}
        </button>
        <button className="btn ghost" onClick={() => toggle('help')} aria-label="Yardım">
          ?
        </button>
      </nav>
    </header>
  );
}

/** İlk açılış yükleme göstergesi (oda ve hafif modeller) */
export function Loader() {
  const { active, progress } = useProgress();
  const ready = useStore((s) => s.catalog !== null);
  if (ready && !active) return null;
  return (
    <div className="loader" role="status">
      <div className="bar">
        <div style={{ width: `${ready ? Math.max(8, progress) : 4}%` }} />
      </div>
      <span>Showroom yükleniyor… {ready ? Math.round(progress) : 0}%</span>
    </div>
  );
}

export function ProductPanel({ product }: { product: Product }) {
  const catalog = useStore((s) => s.catalog)!;
  const choice = useStore((s) => s.variantChoice);
  const collection = useStore((s) => s.collection);
  const variant = activeVariant(catalog, product.id, choice);
  const category = catalog.categories.find((c) => c.id === product.category_id);
  const item = { product_id: product.id, variant_id: variant?.id ?? null };
  const inCollection = collection.some((c) => c.product_id === item.product_id && c.variant_id === item.variant_id);
  const st = useStore.getState();

  return (
    <aside className="panel product" aria-label="Ürün bilgisi">
      <button className="close" onClick={() => st.select(null)} aria-label="Kapat">
        ×
      </button>
      <span className="label">{category?.name}</span>
      <h2>{product.name}</h2>
      <p className="price">{formatPrice(priceOf(product, variant), product.currency)}</p>
      <p>{product.description}</p>
      <dl>
        <dt>Ölçüler</dt>
        <dd>
          {product.width_cm} × {product.depth_cm} × {product.height_cm} cm <span className="muted">(G × D × Y)</span>
        </dd>
        <dt>Malzeme</dt>
        <dd>{product.material}</dd>
      </dl>
      <VariantPicker product={product} />
      <div className="actions">
        <button className="btn primary" onClick={() => st.setInspecting(true)}>
          Yakından incele
        </button>
        <button className={'btn' + (inCollection ? ' on' : '')} onClick={() => st.toggleCollection(item)}>
          {inCollection ? '✓ Koleksiyonda' : 'Koleksiyona ekle'}
        </button>
      </div>
      {product.attribution && <p className="attribution">Model: {product.attribution}</p>}
    </aside>
  );
}

export function ProductList() {
  const catalog = useStore((s) => s.catalog)!;
  const [cat, setCat] = useState<string | null>(null);
  const st = useStore.getState();
  const products = catalog.products.filter((p) => p.published && (!cat || p.category_id === cat));
  return (
    <aside className="panel list" aria-label="Ürün listesi">
      <button className="close" onClick={() => st.setPanel('none')} aria-label="Kapat">
        ×
      </button>
      <h2>Ürünler</h2>
      <div className="chips">
        <button className={'chip' + (!cat ? ' on' : '')} onClick={() => setCat(null)}>
          Tümü
        </button>
        {catalog.categories.map((c) => (
          <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      <ul className="rows">
        {products.map((p) => {
          const placed = catalog.placements.some((pl) => pl.product_id === p.id);
          return (
            <li key={p.id}>
              <button onClick={() => st.select(p.id)} disabled={!placed} title={placed ? 'Showroom\'da göster' : 'Bu ürün sahnede yer almıyor'}>
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    {p.width_cm} × {p.depth_cm} × {p.height_cm} cm
                  </small>
                </span>
                <span>{formatPrice(p.price, p.currency)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

export function CollectionDrawer() {
  const catalog = useStore((s) => s.catalog)!;
  const collection = useStore((s) => s.collection);
  const st = useStore.getState();
  const [step, setStep] = useState<'list' | 'form' | 'done'>('list');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const rows = collection.flatMap((item) => {
    const product = catalog.products.find((p) => p.id === item.product_id);
    if (!product) return [];
    const variant = catalog.variants.find((v) => v.id === item.variant_id) ?? null;
    const key = `${item.product_id}:${item.variant_id}`;
    return [{ item, product, variant, key, qty: qty[key] ?? 1 }];
  });
  const total = rows.reduce((sum, r) => sum + priceOf(r.product, r.variant) * r.qty, 0);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api.submitQuote({
        id: uid(),
        name: String(f.get('name')).trim(),
        email: String(f.get('email')).trim(),
        phone: String(f.get('phone')).trim(),
        note: String(f.get('note')).trim(),
        items: rows.map((r) => ({ product_id: r.product.id, variant_id: r.variant?.id ?? null, qty: r.qty })),
      });
      st.clearCollection();
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Talep gönderilemedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="panel collection" aria-label="Koleksiyon">
      <button className="close" onClick={() => st.setPanel('none')} aria-label="Kapat">
        ×
      </button>
      <h2>{step === 'form' ? 'Teklif talebi' : 'Koleksiyonum'}</h2>

      {step === 'done' && (
        <div className="empty">
          <p>
            <strong>Teklif talebiniz alındı.</strong>
          </p>
          <p className="muted">Ekibimiz belirttiğiniz iletişim bilgileri üzerinden size dönüş yapacak.</p>
          <button className="btn" onClick={() => st.setPanel('none')}>
            Showroom'a dön
          </button>
        </div>
      )}

      {step !== 'done' && rows.length === 0 && (
        <div className="empty">
          <p>Koleksiyonunuz boş.</p>
          <p className="muted">Showroom'da bir ürün seçip "Koleksiyona ekle" düğmesini kullanın.</p>
        </div>
      )}

      {step !== 'done' && rows.length > 0 && (
        <>
          <ul className="rows">
            {rows.map((r) => (
              <li key={r.key} className="citem">
                <span className="dot" style={{ background: r.variant ? swatchColor(r.variant) : '#bbb' }} />
                <span className="grow">
                  <button className="link" onClick={() => (r.variant && st.chooseVariant(r.product.id, r.variant.id), st.select(r.product.id))}>
                    {r.product.name}
                  </button>
                  <small>
                    {r.variant?.name ?? 'Standart'} · {formatPrice(priceOf(r.product, r.variant), r.product.currency)}
                  </small>
                </span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={r.qty}
                  aria-label={`${r.product.name} adet`}
                  onChange={(e) => setQty({ ...qty, [r.key]: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })}
                />
                <button className="link danger" onClick={() => st.removeFromCollection(r.item)} aria-label={`${r.product.name} ürününü çıkar`}>
                  Çıkar
                </button>
              </li>
            ))}
          </ul>
          <p className="total">
            <span>Liste fiyatı toplamı</span>
            <strong>{formatPrice(total)}</strong>
          </p>

          {step === 'list' && (
            <button className="btn primary wide" onClick={() => setStep('form')}>
              Teklif iste
            </button>
          )}
          {step === 'form' && (
            <form onSubmit={submit} className="form">
              <label>
                Ad soyad
                <input name="name" required maxLength={120} autoComplete="name" />
              </label>
              <label>
                E-posta
                <input name="email" type="email" required maxLength={160} autoComplete="email" />
              </label>
              <label>
                Telefon <span className="muted">(isteğe bağlı)</span>
                <input name="phone" type="tel" maxLength={30} autoComplete="tel" />
              </label>
              <label>
                Not <span className="muted">(isteğe bağlı)</span>
                <textarea name="note" rows={3} maxLength={1000} />
              </label>
              {error && <p className="error">{error}</p>}
              <div className="actions">
                <button type="button" className="btn" onClick={() => setStep('list')}>
                  Geri
                </button>
                <button className="btn primary" disabled={busy}>
                  {busy ? 'Gönderiliyor…' : 'Talebi gönder'}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </aside>
  );
}

export function Help() {
  const close = () => useStore.getState().setPanel('none');
  return (
    <div className="modal" role="dialog" aria-label="Nasıl gezilir" onClick={close}>
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <h2>Showroom'da gezinme</h2>
        <ul>
          <li>
            <strong>Etrafa bak:</strong> {isTouch ? 'ekranı sürükleyin' : 'fareyle sürükleyin'}
          </li>
          <li>
            <strong>İlerle:</strong> zeminde gitmek istediğiniz noktaya {isTouch ? 'dokunun' : 'tıklayın'}
            {!isTouch && ' veya W A S D tuşlarını kullanın'}
          </li>
          <li>
            <strong>Yakınlaş:</strong> {isTouch ? 'iki parmakla sıkıştırın' : 'fare tekerleğini çevirin'}
          </li>
          <li>
            <strong>Ürün seç:</strong> bir mobilyaya {isTouch ? 'dokunun' : 'tıklayın'}; bilgi, renk seçenekleri ve yakın inceleme açılır
          </li>
        </ul>
        <button className="btn primary" onClick={close}>
          Gezmeye başla
        </button>
      </div>
    </div>
  );
}
