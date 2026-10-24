import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '../../shared/types';
import { ApiError } from '../api';
import { formatMoney } from '../format';
import { useAnnounce, useCart } from '../state';

interface Props {
  product: Product;
  /** Heading level for the product name, so the page outline stays in order. */
  headingLevel: 2 | 3;
}

export function ProductCard({ product, headingLevel }: Props) {
  const { add } = useCart();
  const announce = useAnnounce();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const Heading = `h${headingLevel}` as const;
  const single = product.variants.length === 1 ? product.variants[0]! : null;
  const soldOut = product.stock === 0;

  async function onAdd() {
    if (!single) return;
    setBusy(true);
    setError('');
    try {
      await add(single.id, 1);
      announce(`Added ${product.name} to cart`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not add this to your cart.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="product-card" data-testid="product-card">
      <Link to={`/products/${product.slug}`} className="product-card-image" tabIndex={-1} aria-hidden="true">
        <img src={product.images[0]} alt="" width={600} height={600} loading="lazy" />
      </Link>
      <div className="product-card-body">
        <Heading className="product-card-name">
          <Link to={`/products/${product.slug}`}>{product.name}</Link>
        </Heading>
        <p className="product-card-meta">{product.category.name}</p>
        <p className="price" data-testid="price">
          {formatMoney(product.price)}
        </p>
        {soldOut && <p className="stock-note stock-none">Out of stock</p>}
        {!soldOut && product.stock === 1 && <p className="stock-note stock-low">Only 1 left</p>}
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {single ? (
          <button type="button" className="button" onClick={onAdd} disabled={soldOut || busy}>
            Add to cart
          </button>
        ) : (
          // Products with sizes or colours need a choice first.
          <Link className="button button-quiet" to={`/products/${product.slug}`}>
            Choose options
          </Link>
        )}
      </div>
    </article>
  );
}
