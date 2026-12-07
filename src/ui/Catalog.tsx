import { useMemo, useState } from 'react';
import { searchProducts } from '../assistant/tools';
import { formatPrice } from '../data/api';
import { useStore } from '../store';
import { Icons, Sheet, Thumb } from './Shell';

/** Koleksiyonlar ve ürün arama: merkezi katalogdan listeler; seçilen ürüne showroom'da gidilir */
export function Catalog() {
  const catalog = useStore((s) => s.catalog)!;
  const [text, setText] = useState('');
  const [collection, setCollection] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [configurable, setConfigurable] = useState(false);
  const st = useStore.getState();
  const collections = useMemo(() => [...new Set(catalog.products.filter((p) => p.published).map((p) => p.collection))], [catalog]);
  const results = useMemo(() => {
    const base = searchProducts(catalog, { text: text.trim() || undefined, category: category ?? undefined, collection: collection ?? undefined, limit: 200 });
    return (configurable ? base.filter((p) => p.material_zones.length > 0) : base).sort((a, b) => (text.trim() ? 0 : a.sku.localeCompare(b.sku)));
  }, [catalog, text, category, collection, configurable]);

  return (
    <Sheet title="Koleksiyonlar" kicker={`${results.length} ürün`} onClose={() => st.setPanel('none')} wide>
      <label className="search">
        <Icons.search size={18} />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ürün, malzeme veya renk arayın" aria-label="Ürün ara" autoFocus={window.innerWidth > 760} />
      </label>
      <div className="chips" aria-label="Koleksiyon filtresi">
        <button className={'chip' + (!collection ? ' on' : '')} onClick={() => setCollection(null)}>
          Tümü
        </button>
        {collections.map((c) => (
          <button key={c} className={'chip' + (collection === c ? ' on' : '')} onClick={() => setCollection(collection === c ? null : c)}>
            {c}
          </button>
        ))}
      </div>
      <div className="chips minor" aria-label="Kategori filtresi">
        {catalog.categories.map((c) => (
          <button key={c.id} className={'chip' + (category === c.id ? ' on' : '')} onClick={() => setCategory(category === c.id ? null : c.id)}>
            {c.name}
          </button>
        ))}
        <button className={'chip' + (configurable ? ' on' : '')} onClick={() => setConfigurable(!configurable)}>
          Malzemesi seçilebilir
        </button>
      </div>
      {results.length === 0 ? (
        <p className="empty">Bu ölçütlere uyan ürün yok. Filtreleri kaldırmayı deneyin.</p>
      ) : (
        <div className="cards grid">
          {results.map((p) => (
            <button key={p.id} className="card" onClick={() => st.select(p.id)}>
              <Thumb id={p.id} />
              <span className="kicker">{p.collection}</span>
              <strong>{p.name}</strong>
              <span>{formatPrice(p.price, p.currency)}</span>
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}
