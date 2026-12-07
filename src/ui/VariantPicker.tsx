import { activeVariant, swatchColor, useStore, variantsOf } from '../store';
import type { Product } from '../types';

/** Renk / materyal seçenekleri. Seçim hem showroom'da hem yakın incelemede anında uygulanır. */
export function VariantPicker({ product }: { product: Product }) {
  const catalog = useStore((s) => s.catalog)!;
  const choice = useStore((s) => s.variantChoice);
  const variants = variantsOf(catalog, product.id);
  const active = activeVariant(catalog, product.id, choice);
  if (variants.length < 2) return null;
  return (
    <div className="variants">
      <span className="label">Renk / materyal: {active?.name}</span>
      <div className="swatches" role="radiogroup" aria-label="Renk ve materyal seçenekleri">
        {variants.map((v) => (
          <button
            key={v.id}
            role="radio"
            aria-checked={v.id === active?.id}
            aria-label={v.name}
            title={v.name}
            className={'swatch' + (v.id === active?.id ? ' on' : '')}
            style={{ background: swatchColor(v) }}
            onClick={() => useStore.getState().chooseVariant(product.id, v.id)}
          />
        ))}
      </div>
    </div>
  );
}
