import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Product, Variant } from '../../shared/types';
import { ApiError } from '../api';
import { formatMoney } from '../format';
import { useDocumentTitle, useResource } from '../hooks';
import { useAnnounce, useCart } from '../state';
import { NotFound } from './Misc';

function unique(values: Array<string | null>): string[] {
  return [...new Set(values.filter((v): v is string => v !== null))];
}

function stockText(variant: Variant | null, needsChoice: string | null): { text: string; tone: string } {
  if (!variant) return { text: needsChoice ?? 'Choose an option', tone: 'stock-choose' };
  if (variant.stock === 0) return { text: 'Out of stock', tone: 'stock-none' };
  if (variant.stock <= 3) return { text: `Only ${variant.stock} left`, tone: 'stock-low' };
  return { text: 'In stock', tone: 'stock-ok' };
}

function Gallery({ product }: { product: Product }) {
  const [active, setActive] = useState(0);
  useEffect(() => setActive(0), [product.id]);
  const images = product.images;
  return (
    <div className="gallery">
      <img
        className="gallery-main"
        src={images[active]}
        alt={`${product.name}, view ${active + 1} of ${images.length}`}
        width={600}
        height={600}
      />
      {images.length > 1 && (
        <ul className="gallery-thumbs" aria-label="Product images">
          {images.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                aria-label={`Show image ${i + 1} of ${images.length}`}
                aria-pressed={i === active}
                onClick={() => setActive(i)}
              >
                {/* Thumbnails below the fold load only when scrolled near. */}
                <img src={src} alt="" width={120} height={120} loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Purchase({ product }: { product: Product }) {
  const { add } = useCart();
  const announce = useAnnounce();
  const colors = useMemo(() => unique(product.variants.map((v) => v.color)), [product]);
  const sizes = useMemo(() => unique(product.variants.map((v) => v.size)), [product]);
  const [color, setColor] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const quantityId = useId();
  const errorId = useId();

  // The chosen variant: the one that matches every picker the product has.
  const variant =
    product.variants.find(
      (v) => (colors.length === 0 || v.color === color) && (sizes.length === 0 || v.size === size),
    ) ?? null;

  let needsChoice: string | null = null;
  if (colors.length > 0 && !color && sizes.length > 0 && !size) needsChoice = 'Choose a color and a size';
  else if (colors.length > 0 && !color) needsChoice = 'Choose a color';
  else if (sizes.length > 0 && !size) needsChoice = 'Choose a size';

  const max = variant?.stock ?? 1;
  useEffect(() => {
    // A smaller stock than the chosen quantity pulls the quantity down with it.
    if (variant && variant.stock > 0 && quantity > variant.stock) setQuantity(variant.stock);
  }, [variant, quantity]);

  const stock = stockText(variant, needsChoice);
  const canAdd = variant !== null && variant.stock > 0 && !busy;

  /** Whether a size has any stock left in the chosen colour (or at all). */
  const sizeAvailable = (s: string) =>
    product.variants.some((v) => v.size === s && (colors.length === 0 || !color || v.color === color) && v.stock > 0);

  async function onAdd() {
    if (!variant) return;
    setBusy(true);
    setError('');
    try {
      await add(variant.id, quantity);
      announce(`Added ${product.name} to cart`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not add this to your cart.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="purchase">
      {colors.length > 0 && (
        <fieldset className="choice">
          <legend>Color</legend>
          <div className="choice-options">
            {colors.map((c) => (
              <label key={c} className="choice-option">
                <input type="radio" name="color" value={c} checked={color === c} onChange={() => setColor(c)} />
                <span>{c}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {sizes.length > 0 && (
        <fieldset className="choice">
          <legend>Size</legend>
          <div className="choice-options">
            {sizes.map((s) => {
              const available = sizeAvailable(s);
              return (
                <label key={s} className={`choice-option${available ? '' : ' is-unavailable'}`}>
                  <input
                    type="radio"
                    name="size"
                    value={s}
                    checked={size === s}
                    disabled={!available}
                    // The name says why the option cannot be chosen.
                    aria-label={available ? undefined : `${s}, sold out`}
                    onChange={() => setSize(s)}
                  />
                  <span>{s}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <p className={`stock-note ${stock.tone}`} data-testid="stock-status">
        {stock.text}
      </p>

      <div className="quantity">
        <label htmlFor={quantityId}>Quantity</label>
        <div className="stepper">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={quantity <= 1}
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
          >
            −
          </button>
          <input
            id={quantityId}
            type="number"
            min={1}
            max={Math.max(1, max)}
            value={quantity}
            onChange={(e) => {
              const value = Math.floor(Number(e.target.value));
              if (Number.isFinite(value) && value >= 1) setQuantity(Math.min(value, Math.max(1, max)));
            }}
          />
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={!variant || quantity >= max}
            onClick={() => setQuantity((q) => Math.min(Math.max(1, max), q + 1))}
          >
            +
          </button>
        </div>
      </div>

      {error && (
        <p className="field-error" id={errorId} role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className="button button-large"
        disabled={!canAdd}
        aria-describedby={error ? errorId : undefined}
        onClick={onAdd}
      >
        Add to cart
      </button>
    </div>
  );
}

export function ProductDetail() {
  const { slug = '' } = useParams();
  const product = useResource<Product>(`/api/products/${encodeURIComponent(slug)}`);
  useDocumentTitle(product.data?.name ?? 'Product');

  if (product.state === 'loading') {
    return (
      <div className="page">
        <p>Loading product…</p>
      </div>
    );
  }
  if (product.state === 'error') {
    if (product.error.status === 404) return <NotFound />;
    return (
      <div className="page">
        <div className="notice notice-error" role="alert">
          <p>This product could not be loaded.</p>
          <button type="button" className="button" onClick={product.reload}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const p = product.data;
  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/">Home</Link>
          </li>
          <li>
            <Link to={`/search?category=${p.category.slug}`}>{p.category.name}</Link>
          </li>
          <li aria-current="page">{p.name}</li>
        </ol>
      </nav>
      <div className="product-layout">
        <Gallery product={p} />
        <div className="product-info">
          <h1>{p.name}</h1>
          {!p.published && <p className="notice">This product is not listed in the store. Only people with the link can see it.</p>}
          <p className="price price-large" data-testid="price">
            {formatMoney(p.price)}
          </p>
          <p className="product-description">{p.description}</p>
          {/* A new product gets a fresh form, so choices never carry over. */}
          <Purchase key={p.id} product={p} />
        </div>
      </div>
    </div>
  );
}
