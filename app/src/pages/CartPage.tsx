import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FREE_SHIPPING_THRESHOLD, type CartLine } from '../../shared/types';
import { ApiError } from '../api';
import { formatMoney } from '../format';
import { useDocumentTitle } from '../hooks';
import { useAnnounce, useCart } from '../state';

/** How long the cart waits after a quantity edit before saving it. */
export const QUANTITY_DEBOUNCE_MS = 400;

interface LineProps {
  line: CartLine;
  onBusy: (busy: boolean) => void;
}

function Line({ line, onBusy }: LineProps) {
  const { setQuantity, remove } = useCart();
  const announce = useAnnounce();
  const [text, setText] = useState(String(line.quantity));
  const [error, setError] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const inputId = useId();
  const errorId = useId();

  // Follow the saved quantity, for example after the server caps it.
  useEffect(() => setText(String(line.quantity)), [line.quantity]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function onChange(value: string) {
    setText(value);
    setError('');
    window.clearTimeout(timer.current);
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 1) return;
    if (quantity === line.quantity) {
      onBusy(false);
      return;
    }
    // Totals are marked as updating from the first keystroke until the save returns.
    onBusy(true);
    timer.current = window.setTimeout(async () => {
      try {
        await setQuantity(line.id, quantity);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'The quantity could not be changed.');
        setText(String(line.quantity));
      } finally {
        onBusy(false);
      }
    }, QUANTITY_DEBOUNCE_MS);
  }

  async function onRemove() {
    window.clearTimeout(timer.current);
    onBusy(true);
    try {
      await remove(line.id);
      announce(`Removed ${line.name} from cart`);
    } catch {
      setError('This item could not be removed. Try again.');
    } finally {
      onBusy(false);
    }
  }

  return (
    <li className="cart-line" data-testid="cart-line">
      <img src={line.image} alt="" width={96} height={96} />
      <div className="cart-line-main">
        <h2 className="cart-line-name">
          <Link to={`/products/${line.slug}`}>{line.name}</Link>
        </h2>
        <p className="cart-line-variant">{line.variantLabel}</p>
        <p className="cart-line-unit">{formatMoney(line.unitPrice)} each</p>
        {error && (
          <p className="field-error" id={errorId} role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="cart-line-quantity field">
        <label htmlFor={inputId}>
          Quantity<span className="visually-hidden"> of {line.name}</span>
        </label>
        <input
          id={inputId}
          type="number"
          min={1}
          max={line.stock}
          value={text}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <p className="cart-line-total" data-testid="line-total">
        {formatMoney(line.lineTotal)}
      </p>
      <button type="button" className="link-button cart-line-remove" onClick={onRemove}>
        Remove<span className="visually-hidden"> {line.name}</span>
      </button>
    </li>
  );
}

export function CartPage() {
  useDocumentTitle('Your cart');
  const { cart, loaded, clear } = useCart();
  const announce = useAnnounce();
  const [busyLines, setBusyLines] = useState(0);
  const busy = busyLines > 0;

  // Each line reports when it starts and stops saving; the summary is busy while any is.
  const trackers = useRef(new Map<string, boolean>());
  function setLineBusy(id: string, value: boolean) {
    trackers.current.set(id, value);
    setBusyLines([...trackers.current.values()].filter(Boolean).length);
  }

  async function onClear() {
    // A native browser dialog, on purpose.
    if (!window.confirm('Remove everything from your cart?')) return;
    await clear();
    trackers.current.clear();
    setBusyLines(0);
    announce('Your cart is empty');
  }

  if (!loaded) {
    return (
      <div className="page">
        <h1>Your cart</h1>
        <p>Loading your cart…</p>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="page">
        <h1>Your cart</h1>
        <div className="empty">
          <p>Your cart is empty.</p>
          <Link className="button" to="/search">
            Browse products
          </Link>
        </div>
      </div>
    );
  }

  const toFree = FREE_SHIPPING_THRESHOLD - cart.subtotal.amount;

  return (
    <div className="page">
      <h1>Your cart</h1>
      <div className="cart-layout">
        <div>
          <ul className="cart-lines">
            {cart.items.map((line) => (
              <Line key={line.id} line={line} onBusy={(value) => setLineBusy(line.id, value)} />
            ))}
          </ul>
          <button type="button" className="button button-quiet" onClick={onClear}>
            Clear cart
          </button>
        </div>

        <section className="summary" aria-labelledby="summary-title" aria-busy={busy}>
          <h2 id="summary-title">Order summary</h2>
          <dl className={`totals${busy ? ' is-stale' : ''}`}>
            <div>
              <dt>Subtotal</dt>
              <dd data-testid="cart-subtotal">{formatMoney(cart.subtotal)}</dd>
            </div>
            <div>
              <dt>Shipping</dt>
              <dd data-testid="cart-shipping">{cart.shipping.amount === 0 ? 'Free' : formatMoney(cart.shipping)}</dd>
            </div>
            <div className="totals-grand">
              <dt>Total</dt>
              <dd data-testid="cart-total">{formatMoney(cart.total)}</dd>
            </div>
          </dl>
          <p className="summary-note">
            {busy
              ? 'Updating totals…'
              : toFree > 0
                ? `Add ${formatMoney({ amount: toFree, currency: 'USD' })} more for free shipping.`
                : 'This order ships free.'}
          </p>
          <Link className="button button-large" to="/checkout">
            Checkout
          </Link>
        </section>
      </div>
    </div>
  );
}
