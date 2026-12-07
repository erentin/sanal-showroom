import { useState } from 'react';
import { formatPrice } from '../data/api';
import { zoneById } from '../showroom/plan';
import { chosenOptions, configLabel, fullConfig, priceOf, swatchColor, useStore } from '../store';
import type { Product } from '../types';
import { Icons, Sheet, Thumb } from './Shell';

/** Malzeme bölgeleri: her bölge ayrı seçilir. Yalnızca modelde gerçekten ayrı malzemesi olan bölgeler listelenir. */
export function Configurator({ product, compact = false }: { product: Product; compact?: boolean }) {
  const config = useStore((s) => s.configs[product.id]);
  const setOption = useStore((s) => s.setOption);
  const chosen = chosenOptions(product, config);
  if (!product.material_zones.length) return compact ? null : <p className="muted small">Bu model tek malzeme seçeneğiyle sunuluyor.</p>;
  return (
    <div className="config">
      {chosen.map(({ zone, option }) => (
        <fieldset key={zone.id} className="zone-field">
          <legend>
            {zone.name} <span>{option.name}{option.price_delta ? ` · ${option.price_delta > 0 ? '+' : ''}${formatPrice(option.price_delta, product.currency)}` : ''}</span>
          </legend>
          <div className="swatches" role="radiogroup" aria-label={zone.name}>
            {zone.options.map((o) => (
              <button
                key={o.id}
                role="radio"
                aria-checked={o.id === option.id}
                aria-label={`${zone.name}: ${o.name}`}
                title={o.name}
                className={'swatch' + (o.id === option.id ? ' on' : '') + (o.mode === 'original' ? ' orig' : '')}
                style={{ background: swatchColor(o, 'transparent') }}
                onClick={() => setOption(product.id, zone.id, o.id)}
              />
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

export function ProductPanel({ product }: { product: Product }) {
  const catalog = useStore((s) => s.catalog)!;
  const config = useStore((s) => s.configs[product.id]);
  const collections = useStore((s) => s.collections);
  const activeId = useStore((s) => s.activeCollectionId);
  const placementZone = useStore((s) => catalog.placements.find((p) => p.id === s.selectedPlacementId)?.zone_id);
  const [picking, setPicking] = useState(false);
  const st = useStore.getState();
  const category = catalog.categories.find((c) => c.id === product.category_id);
  const similar = catalog.products.filter((p) => p.published && p.id !== product.id && (p.collection === product.collection || p.category_id === product.category_id)).sort((a, b) => Number(b.collection === product.collection && b.category_id === product.category_id) - Number(a.collection === product.collection && a.category_id === product.category_id) || Number(b.category_id === product.category_id) - Number(a.category_id === product.category_id)).slice(0, 3);
  const cfg = fullConfig(product, config);

  return (
    <Sheet className="product" kicker={`${product.collection} · ${category?.name ?? ''}`} title={product.name} onClose={() => st.select(null)}>
      <div className="product-top">
        <Thumb id={product.id} alt="" />
        <div>
          <p className="price">{formatPrice(priceOf(product, config), product.currency)}</p>
          <p className="muted small">
            {product.sku}
            {placementZone && ` · ${zoneById(placementZone)?.name}`}
          </p>
        </div>
      </div>
      <p>{product.description}</p>
      <dl className="specs">
        <dt>Ölçüler</dt>
        <dd>
          {product.width_cm} × {product.depth_cm} × {product.height_cm} cm <span className="muted">G × D × Y</span>
        </dd>
        <dt>Malzeme</dt>
        <dd>{product.material}</dd>
      </dl>
      <Configurator product={product} />
      <div className="actions">
        <button className="btn primary" onClick={() => st.setInspecting(true)}>
          <Icons.eye size={18} /> Stüdyoda incele
        </button>
        <button className="btn" onClick={() => (collections.length > 1 ? setPicking(!picking) : st.addToCollection(product.id))}>
          <Icons.bookmark size={18} /> Koleksiyona ekle
        </button>
        <button className="btn ghost" onClick={() => st.startQuote([{ product_id: product.id, config: cfg, qty: 1 }], product.name)}>
          Teklif iste
        </button>
      </div>
      {picking && (
        <div className="picker">
          {collections.map((c) => (
            <button key={c.id} className={'chip' + (c.id === activeId ? ' on' : '')} onClick={() => (st.addToCollection(product.id, undefined, c.id), setPicking(false))}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      {similar.length > 0 && (
        <section className="similar">
          <h3>Benzer ürünler</h3>
          <div className="cards">
            {similar.map((p) => (
              <button key={p.id} className="card" onClick={() => st.select(p.id)}>
                <Thumb id={p.id} />
                <strong>{p.name}</strong>
                <span>{formatPrice(p.price, p.currency)}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {product.attribution && <p className="attribution">3B model: {product.attribution}</p>}
      <p className="sr-only" aria-live="polite">{configLabel(product, config)}</p>
    </Sheet>
  );
}
