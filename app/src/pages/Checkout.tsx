import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { AppConfig, Order, ShippingAddress } from '../../shared/types';
import { api, ApiError } from '../api';
import { formatMoney } from '../format';
import { useDocumentTitle, useResource } from '../hooks';
import { useAuth, useCart } from '../state';

const COUNTRIES = ['United States', 'Canada', 'United Kingdom', 'Germany', 'India', 'Australia'];

const EMPTY_ADDRESS: ShippingAddress = { fullName: '', line1: '', city: '', postalCode: '', country: '' };

const ADDRESS_FIELDS: Array<{ key: keyof ShippingAddress; label: string; message: string; autoComplete: string }> = [
  { key: 'fullName', label: 'Full name', message: 'Enter the full name for delivery.', autoComplete: 'name' },
  { key: 'line1', label: 'Street address', message: 'Enter the street address.', autoComplete: 'address-line1' },
  { key: 'city', label: 'City', message: 'Enter the city.', autoComplete: 'address-level2' },
  { key: 'postalCode', label: 'Postal code', message: 'Enter the postal code.', autoComplete: 'postal-code' },
];

type Step = 'shipping' | 'payment' | 'review';
interface Card {
  token: string;
  last4: string;
}

/** Remembered for one page view, so the confirmation page shows only after a real order. */
export const confirmationKey = (orderId: string) => `fernhill:just-ordered:${orderId}`;

export function Checkout() {
  useDocumentTitle('Checkout');
  const { account } = useAuth();
  const { cart, loaded, refresh } = useCart();
  const navigate = useNavigate();
  const config = useResource<AppConfig>('/api/config');

  const [step, setStep] = useState<Step>('shipping');
  const [address, setAddress] = useState<ShippingAddress>(EMPTY_ADDRESS);
  const [addressErrors, setAddressErrors] = useState<Partial<Record<keyof ShippingAddress, string>>>({});
  const [card, setCard] = useState<Card | null>(null);
  const [frameVersion, setFrameVersion] = useState(0);
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [error, setError] = useState<{ message: string; showCartLink?: boolean; showOrdersLink?: boolean } | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const formId = useId();
  const paymentHeading = useRef<HTMLHeadingElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);

  const paymentsOrigin = config.data?.paymentsOrigin ?? null;

  // The payment frame is on another origin. It hands the token over with postMessage,
  // and only a message from that origin and that frame is trusted.
  useEffect(() => {
    if (!paymentsOrigin) return;
    function onMessage(event: MessageEvent) {
      if (event.origin !== paymentsOrigin || event.source !== frame.current?.contentWindow) return;
      const data = event.data as { type?: string; token?: string; last4?: string } | null;
      if (data?.type !== 'fernhill:payment-token' || !data.token || !data.last4) return;
      setCard({ token: data.token, last4: data.last4 });
      setError(null);
      setStep('review');
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [paymentsOrigin]);

  // Moving to a step moves focus to its heading, so keyboard and screen reader users follow.
  useEffect(() => {
    if (step === 'payment') paymentHeading.current?.focus();
    if (step === 'review') reviewHeading.current?.focus();
  }, [step]);

  function onShippingSubmit(event: FormEvent) {
    event.preventDefault();
    const errors: Partial<Record<keyof ShippingAddress, string>> = {};
    for (const field of ADDRESS_FIELDS) {
      if (!address[field.key].trim()) errors[field.key] = field.message;
    }
    if (!address.country) errors.country = 'Choose a country.';
    setAddressErrors(errors);
    if (Object.keys(errors).length > 0) {
      const firstInvalid = [...ADDRESS_FIELDS.map((f) => f.key), 'country' as const].find((k) => errors[k]);
      document.getElementById(`${formId}-${firstInvalid}`)?.focus();
      return;
    }
    setStep(card ? 'review' : 'payment');
  }

  function changeCard() {
    setCard(null);
    setFrameVersion((v) => v + 1);
    setStep('payment');
  }

  async function placeOrder() {
    if (!card) return;
    setPlacing(true);
    setError(null);
    try {
      const order = await api.post<Order>('/api/orders', { shippingAddress: address, paymentToken: card.token });
      try {
        sessionStorage.setItem(confirmationKey(order.id), '1');
      } catch {
        // Storage can be unavailable; the confirmation page then falls back to the order page.
      }
      // From here the cart is empty; `placed` keeps the empty-cart message off screen
      // for the moment before the confirmation page appears.
      setPlaced(true);
      navigate(`/orders/${order.id}/confirmation`);
      await refresh().catch(() => {});
    } catch (e) {
      const apiError = e instanceof ApiError ? e : null;
      if (apiError?.status === 402) {
        setError({ message: 'Your card was declined. Enter a different card.' });
        changeCard();
      } else if (apiError?.status === 409) {
        setError({ message: `${apiError.message} Update your cart to continue.`, showCartLink: true });
        await refresh().catch(() => {});
      } else if (apiError?.status === 422 && apiError.fields.paymentToken) {
        setError({ message: 'Your card details have expired. Enter them again.' });
        changeCard();
      } else if (apiError?.status === 401) {
        navigate('/login?reason=expired&returnTo=%2Fcheckout');
      } else if (apiError?.code === 'NETWORK_ERROR') {
        // No answer, or one that could not be read: the order may have been placed.
        setError({ message: 'We could not confirm your order. Check your orders before you try again.', showOrdersLink: true });
      } else {
        // A failed request has taken nothing: the card token is still unused.
        setError({ message: 'Your order could not be placed and nothing was charged. Try again.' });
      }
    } finally {
      setPlacing(false);
    }
  }

  if (account && account.role !== 'customer') {
    return (
      <div className="page">
        <h1>Checkout</h1>
        <p className="notice">Staff accounts cannot place orders. Log in as a customer to check out.</p>
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="page">
        <h1>Checkout</h1>
        <p>Loading your cart…</p>
      </div>
    );
  }

  if (cart.items.length === 0 && !placing && !placed) {
    return (
      <div className="page">
        <h1>Checkout</h1>
        <div className="empty">
          <p>Your cart is empty, so there is nothing to check out.</p>
          <Link className="button" to="/search">
            Browse products
          </Link>
        </div>
      </div>
    );
  }

  const shippingDone = step !== 'shipping';
  const canPlace = shippingDone && card !== null && step === 'review' && !placing && !placed;
  const frameUrl = paymentsOrigin
    ? `${paymentsOrigin}/frame?parentOrigin=${encodeURIComponent(window.location.origin)}`
    : null;

  return (
    <div className="page">
      <h1>Checkout</h1>
      {error && (
        <div className="notice notice-error" role="alert">
          <p>{error.message}</p>
          {error.showCartLink && <Link to="/cart">Go to your cart</Link>}
          {error.showOrdersLink && <Link to="/account/orders">Go to your orders</Link>}
        </div>
      )}
      <div className="checkout-layout">
        <ol className="checkout-steps">
          <li className="checkout-step" aria-current={step === 'shipping' ? 'step' : undefined}>
            <h2>Shipping address</h2>
            {step === 'shipping' ? (
              <form onSubmit={onShippingSubmit} noValidate aria-label="Shipping address">
                {ADDRESS_FIELDS.map((field) => {
                  const id = `${formId}-${field.key}`;
                  const message = addressErrors[field.key];
                  return (
                    <div className="field" key={field.key}>
                      <label htmlFor={id}>{field.label}</label>
                      <input
                        id={id}
                        autoComplete={field.autoComplete}
                        value={address[field.key]}
                        aria-invalid={message ? true : undefined}
                        aria-describedby={message ? `${id}-error` : undefined}
                        onChange={(e) => setAddress({ ...address, [field.key]: e.target.value })}
                      />
                      {message && (
                        <p className="field-error" id={`${id}-error`}>
                          {message}
                        </p>
                      )}
                    </div>
                  );
                })}
                <div className="field">
                  <label htmlFor={`${formId}-country`}>Country</label>
                  <select
                    id={`${formId}-country`}
                    autoComplete="country-name"
                    value={address.country}
                    aria-invalid={addressErrors.country ? true : undefined}
                    aria-describedby={addressErrors.country ? `${formId}-country-error` : undefined}
                    onChange={(e) => setAddress({ ...address, country: e.target.value })}
                  >
                    <option value="">Choose a country</option>
                    {COUNTRIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  {addressErrors.country && (
                    <p className="field-error" id={`${formId}-country-error`}>
                      {addressErrors.country}
                    </p>
                  )}
                </div>
                <button type="submit" className="button">
                  Continue to payment
                </button>
              </form>
            ) : (
              <div className="step-summary">
                <address data-testid="shipping-summary">
                  {address.fullName}
                  <br />
                  {address.line1}
                  <br />
                  {address.city} {address.postalCode}
                  <br />
                  {address.country}
                </address>
                <button type="button" className="link-button" onClick={() => setStep('shipping')}>
                  Edit shipping address
                </button>
              </div>
            )}
          </li>

          <li className="checkout-step" aria-current={step === 'payment' ? 'step' : undefined}>
            <h2 ref={paymentHeading} tabIndex={-1}>
              Payment
            </h2>
            {step === 'shipping' && !card && <p className="step-waiting">Enter your shipping address first.</p>}
            {card && (
              <div className="step-summary">
                <p data-testid="card-summary">Card ending {card.last4}</p>
                <button type="button" className="link-button" onClick={changeCard}>
                  Use a different card
                </button>
              </div>
            )}
            {!card && shippingDone && (
              <>
                {config.state === 'error' && (
                  <p className="field-error" role="alert">
                    The payment form could not be loaded. Reload the page to try again.
                  </p>
                )}
                {frameUrl && (
                  <iframe
                    key={frameVersion}
                    ref={frame}
                    className="payment-frame"
                    title="Card payment"
                    src={frameUrl}
                  />
                )}
              </>
            )}
          </li>

          <li className="checkout-step" aria-current={step === 'review' ? 'step' : undefined}>
            <h2 ref={reviewHeading} tabIndex={-1}>
              Review your order
            </h2>
            {step !== 'review' ? (
              <p className="step-waiting">Check your order here before you pay.</p>
            ) : (
              <ul className="review-lines">
                {cart.items.map((line) => (
                  <li key={line.id} data-testid="review-line">
                    <span>
                      {line.quantity} × {line.name}
                      <span className="review-variant"> ({line.variantLabel})</span>
                    </span>
                    <span>{formatMoney(line.lineTotal)}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        </ol>

        <section className="summary" aria-labelledby="checkout-summary-title">
          <h2 id="checkout-summary-title">Order summary</h2>
          <dl className="totals">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatMoney(cart.subtotal)}</dd>
            </div>
            <div>
              <dt>Shipping</dt>
              <dd>{cart.shipping.amount === 0 ? 'Free' : formatMoney(cart.shipping)}</dd>
            </div>
            <div className="totals-grand">
              <dt>Total</dt>
              <dd data-testid="checkout-total">{formatMoney(cart.total)}</dd>
            </div>
          </dl>
          <button
            type="button"
            className="button button-large"
            disabled={!canPlace}
            aria-busy={placing}
            onClick={placeOrder}
          >
            Place order
          </button>
          <p className="summary-note" role="status">
            {placing
              ? 'Placing your order…'
              : canPlace
                ? ''
                : 'Complete the shipping address and payment to place your order.'}
          </p>
        </section>
      </div>
    </div>
  );
}
