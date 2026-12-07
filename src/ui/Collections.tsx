import { useState, type FormEvent } from 'react';
import { api, formatPrice, quoteNumber, uid } from '../data/api';
import { configLabel, priceOf, useStore } from '../store';
import type { QuoteItem } from '../types';
import { Icons, Sheet, Thumb } from './Shell';

/** Kişisel koleksiyonlar: sepet değil, adlandırılmış dekorasyon listeleri (Yeni Evim, Ofis Projem...) */
export function Collections() {
  const catalog = useStore((s) => s.catalog)!;
  const collections = useStore((s) => s.collections);
  const activeId = useStore((s) => s.activeCollectionId);
  const st = useStore.getState();
  const [naming, setNaming] = useState<'new' | 'rename' | null>(null);
  const active = collections.find((c) => c.id === activeId) ?? collections[0] ?? null;
  const rows = (active?.items ?? []).flatMap((item) => {
    const product = catalog.products.find((p) => p.id === item.product_id);
    return product ? [{ item, product, unit: priceOf(product, item.config) }] : [];
  });
  const total = rows.reduce((s, r) => s + r.unit * r.item.qty, 0);

  const submitName = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get('name') ?? '');
    if (naming === 'new') st.createCollection(name);
    else if (active) st.renameCollection(active.id, name);
    setNaming(null);
  };

  return (
    <Sheet title="Koleksiyonum" kicker={collections.length ? `${collections.length} koleksiyon` : undefined} onClose={() => st.setPanel('none')} wide>
      <div className="chips">
        {collections.map((c) => (
          <button key={c.id} className={'chip' + (c.id === active?.id ? ' on' : '')} onClick={() => st.setActiveCollection(c.id)}>
            {c.name} <em>{c.items.length}</em>
          </button>
        ))}
        <button className="chip add" onClick={() => setNaming('new')}>
          <Icons.plus size={14} /> Yeni koleksiyon
        </button>
      </div>
      {naming && (
        <form className="inline-form" onSubmit={submitName}>
          <input name="name" defaultValue={naming === 'rename' ? active?.name : ''} placeholder="Örn. Yeni Evim, Ofis Projem" maxLength={40} autoFocus aria-label="Koleksiyon adı" />
          <button className="btn primary">{naming === 'new' ? 'Oluştur' : 'Kaydet'}</button>
          <button type="button" className="btn ghost" onClick={() => setNaming(null)}>
            Vazgeç
          </button>
        </form>
      )}

      {!active ? (
        <div className="empty">
          <p>Henüz koleksiyonunuz yok.</p>
          <p className="muted">Showroom’da bir ürünü seçip “Koleksiyona ekle” dediğinizde ilk koleksiyonunuz oluşur. Farklı odalar ya da projeler için ayrı koleksiyonlar açabilirsiniz.</p>
        </div>
      ) : (
        <>
          <div className="collection-head">
            <h3>{active.name}</h3>
            <div>
              <button className="link" onClick={() => setNaming('rename')}>
                Yeniden adlandır
              </button>
              <button className="link danger" onClick={() => confirm(`“${active.name}” koleksiyonu silinsin mi?`) && st.deleteCollection(active.id)}>
                Sil
              </button>
            </div>
          </div>
          {rows.length === 0 ? (
            <p className="empty">Bu koleksiyon boş.</p>
          ) : (
            <ul className="items">
              {rows.map(({ item, product, unit }) => (
                <li key={item.id}>
                  <Thumb id={product.id} />
                  <div className="item-main">
                    <strong>{product.name}</strong>
                    <span className="muted small">
                      {configLabel(product, item.config) || product.material} · {product.width_cm} × {product.depth_cm} × {product.height_cm} cm
                    </span>
                    <textarea value={item.note} onChange={(e) => st.updateItem(active.id, item.id, { note: e.target.value })} placeholder="Not ekleyin (örn. salon, pencere önü)" rows={1} maxLength={200} aria-label={`${product.name} notu`} />
                    <div className="item-actions">
                      <button className="link" onClick={() => (useStore.setState((s) => ({ configs: { ...s.configs, [product.id]: item.config } })), st.select(product.id))}>
                        Showroom’da göster
                      </button>
                      <button className="link danger" onClick={() => st.removeItem(active.id, item.id)}>
                        Kaldır
                      </button>
                    </div>
                  </div>
                  <div className="item-side">
                    <span className="num">{formatPrice(unit * item.qty, product.currency)}</span>
                    <label className="qty">
                      Adet
                      <input type="number" min={1} max={99} value={item.qty} onChange={(e) => st.updateItem(active.id, item.id, { qty: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })} />
                    </label>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {rows.length > 0 && (
            <footer className="collection-foot">
              <p>
                <span>Tahmini toplam (liste fiyatı)</span>
                <strong className="num">{formatPrice(total)}</strong>
              </p>
              <button className="btn primary wide" onClick={() => st.startQuote(active.items.map((i) => ({ product_id: i.product_id, config: i.config, qty: i.qty })), active.name)}>
                Bu koleksiyon için teklif iste
              </button>
            </footer>
          )}
        </>
      )}
    </Sheet>
  );
}

/** Teklif talebi: form -> özet ve onay -> talep numarası. Demo modunda hiçbir firmaya iletilmez ve bu açıkça belirtilir. */
export function Quote() {
  const catalog = useStore((s) => s.catalog)!;
  const draft = useStore((s) => s.quoteDraft);
  const st = useStore.getState();
  const [step, setStep] = useState<'form' | 'confirm' | 'done'>('form');
  const [contact, setContact] = useState({ name: '', email: '', phone: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [number, setNumber] = useState('');
  if (!draft) return null;
  const rows = draft.items.flatMap((i) => {
    const product = catalog.products.find((p) => p.id === i.product_id);
    return product ? [{ i, product, unit: priceOf(product, i.config), label: configLabel(product, i.config) }] : [];
  });
  const total = rows.reduce((s, r) => s + r.unit * r.i.qty, 0);
  const close = () => st.setPanel('none');

  const review = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setContact({ name: String(f.get('name')).trim(), email: String(f.get('email')).trim(), phone: String(f.get('phone')).trim(), note: String(f.get('note')).trim() });
    setStep('confirm');
  };
  const send = async () => {
    setBusy(true);
    setError('');
    try {
      const n = quoteNumber();
      const items: QuoteItem[] = rows.map((r) => ({ product_id: r.product.id, config: r.i.config, config_label: r.label, unit_price: r.unit, qty: r.i.qty }));
      await api.submitQuote({ id: uid(), number: n, ...contact, items });
      setNumber(n);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Talep kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const summary = (
    <ul className="items compact">
      {rows.map((r, k) => (
        <li key={k}>
          <Thumb id={r.product.id} />
          <div className="item-main">
            <strong>
              {r.i.qty} × {r.product.name}
            </strong>
            <span className="muted small">{r.label || r.product.material}</span>
          </div>
          <span className="num">{formatPrice(r.unit * r.i.qty, r.product.currency)}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <Sheet title={step === 'done' ? 'Talebiniz kaydedildi' : 'Teklif talebi'} kicker={draft.from} onClose={close} wide>
      {step === 'form' && (
        <>
          {summary}
          <p className="total-line">
            <span>Tahmini toplam</span>
            <strong className="num">{formatPrice(total)}</strong>
          </p>
          <form className="form" onSubmit={review}>
            <label>
              Ad soyad
              <input name="name" required maxLength={120} autoComplete="name" defaultValue={contact.name} />
            </label>
            <label>
              E-posta
              <input name="email" type="email" required maxLength={160} autoComplete="email" defaultValue={contact.email} />
            </label>
            <label>
              Telefon <span className="muted">isteğe bağlı</span>
              <input name="phone" type="tel" maxLength={30} autoComplete="tel" defaultValue={contact.phone} />
            </label>
            <label>
              Açıklama <span className="muted">isteğe bağlı</span>
              <textarea name="note" rows={3} maxLength={1000} defaultValue={contact.note} />
            </label>
            <button className="btn primary wide">Özeti gör</button>
          </form>
        </>
      )}
      {step === 'confirm' && (
        <>
          <p>Göndermeden önce bilgileri kontrol edin.</p>
          {summary}
          <dl className="specs">
            <dt>Ad soyad</dt>
            <dd>{contact.name}</dd>
            <dt>E-posta</dt>
            <dd>{contact.email}</dd>
            {contact.phone && (
              <>
                <dt>Telefon</dt>
                <dd>{contact.phone}</dd>
              </>
            )}
            {contact.note && (
              <>
                <dt>Açıklama</dt>
                <dd>{contact.note}</dd>
              </>
            )}
            <dt>Tahmini toplam</dt>
            <dd className="num">{formatPrice(total)}</dd>
          </dl>
          {api.mode === 'local' && <p className="notice">Demo modu: bu talep yalnızca bu tarayıcıya kaydedilir, herhangi bir firmaya iletilmez.</p>}
          {error && <p className="error">{error}</p>}
          <div className="actions">
            <button className="btn" onClick={() => setStep('form')}>
              Düzenle
            </button>
            <button className="btn primary" onClick={send} disabled={busy}>
              {busy ? 'Kaydediliyor…' : 'Onayla ve gönder'}
            </button>
          </div>
        </>
      )}
      {step === 'done' && (
        <div className="quote-done">
          <p className="kicker">Talep numaranız</p>
          <p className="quote-number">{number}</p>
          {api.mode === 'local' ? (
            <p className="notice">Demo modu: talep bu tarayıcıdaki demo verisine kaydedildi ve yönetim panelinde “Teklifler” altında görünür. Gerçek bir firmaya iletilmedi.</p>
          ) : (
            <p>Talebiniz ekibimize ulaştı. {contact.email} adresi üzerinden size dönüş yapılacak.</p>
          )}
          <button className="btn primary" onClick={close}>
            Showroom’a dön
          </button>
        </div>
      )}
    </Sheet>
  );
}
