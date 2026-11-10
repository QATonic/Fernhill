// Log in, sign up, order history, order details and the order confirmation.

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Order, OrderStatus, OrderStatusEvent } from '../../shared/types';
import { ApiError } from '../api';
import { formatMoney, relativeTime, safeReturnTo, STATUS_LABELS } from '../format';
import { useDocumentTitle, useNow, useResource } from '../hooks';
import { useAnnounce, useAuth } from '../state';
import { confirmationKey } from './Checkout';
import { NotFound } from './Misc';

const homeFor = (role: string) => (role === 'customer' ? '/account/orders' : '/admin');

// ---------- Log in ----------

export function Login() {
  useDocumentTitle('Log in');
  const { account, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const ids = { email: useId(), password: useId() };
  const returnTo = params.get('returnTo');

  // Someone who is already logged in has no use for this page.
  if (account && !busy) return <Navigate to={safeReturnTo(returnTo, homeFor(account.role))} replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!email.trim()) errors.email = 'Enter your email address.';
    if (!password) errors.password = 'Enter your password.';
    setFieldErrors(errors);
    setFormError('');
    if (Object.keys(errors).length > 0) return;

    setBusy(true);
    try {
      const loggedIn = await login(email, password);
      navigate(safeReturnTo(returnTo, homeFor(loggedIn.role)), { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) setFieldErrors(e.fields);
      else setFormError(e instanceof ApiError ? e.message : 'Could not log in. Try again.');
      setBusy(false);
    }
  }

  const signupLink = returnTo ? `/signup?returnTo=${encodeURIComponent(returnTo)}` : '/signup';

  return (
    <div className="page page-narrow">
      <h1>Log in</h1>
      {params.get('reason') === 'expired' && (
        <p className="notice" role="status">
          Your session expired. Log in again to continue.
        </p>
      )}
      {formError && (
        <p className="notice notice-error" role="alert">
          {formError}
        </p>
      )}
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor={ids.email}>Email</label>
          <input
            id={ids.email}
            type="email"
            autoComplete="username"
            value={email}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? `${ids.email}-error` : undefined}
            onChange={(e) => setEmail(e.target.value)}
          />
          {fieldErrors.email && (
            <p className="field-error" id={`${ids.email}-error`}>
              {fieldErrors.email}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor={ids.password}>Password</label>
          <input
            id={ids.password}
            type="password"
            autoComplete="current-password"
            value={password}
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={fieldErrors.password ? `${ids.password}-error` : undefined}
            onChange={(e) => setPassword(e.target.value)}
          />
          {fieldErrors.password && (
            <p className="field-error" id={`${ids.password}-error`}>
              {fieldErrors.password}
            </p>
          )}
        </div>
        <button type="submit" className="button button-large" disabled={busy}>
          Log in
        </button>
      </form>
      <p>
        New here? <Link to={signupLink}>Create an account</Link>
      </p>
    </div>
  );
}

// ---------- Sign up ----------

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signupError(field: string, value: string): string {
  if (field === 'name') return value.trim() ? '' : 'Enter your name.';
  if (field === 'email') return EMAIL_PATTERN.test(value.trim()) ? '' : 'Enter a valid email address.';
  return value.length >= 8 ? '' : 'Use at least 8 characters.';
}

export function Signup() {
  useDocumentTitle('Create an account');
  const { account, signup } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const baseId = useId();
  const returnTo = params.get('returnTo');

  if (account && !busy) return <Navigate to={safeReturnTo(returnTo, homeFor(account.role))} replace />;

  const fields = [
    { key: 'name', label: 'Name', type: 'text', autoComplete: 'name', hint: '' },
    { key: 'email', label: 'Email', type: 'email', autoComplete: 'email', hint: '' },
    { key: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters.' },
  ] as const;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    for (const f of fields) {
      const message = signupError(f.key, values[f.key]);
      if (message) found[f.key] = message;
    }
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      await signup(values.name.trim(), values.email.trim(), values.password);
      navigate(safeReturnTo(returnTo, '/'), { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'EMAIL_TAKEN') setErrors({ email: e.message });
      else if (e instanceof ApiError && e.status === 422) setErrors(e.fields);
      else setFormError(e instanceof ApiError ? e.message : 'Could not create the account. Try again.');
      setBusy(false);
    }
  }

  return (
    <div className="page page-narrow">
      <h1>Create an account</h1>
      {formError && (
        <p className="notice notice-error" role="alert">
          {formError}
        </p>
      )}
      <form onSubmit={onSubmit} noValidate>
        {fields.map((f) => {
          const id = `${baseId}-${f.key}`;
          const message = errors[f.key];
          const describedBy = [f.hint ? `${id}-hint` : '', message ? `${id}-error` : ''].filter(Boolean).join(' ');
          return (
            <div className="field" key={f.key}>
              <label htmlFor={id}>{f.label}</label>
              <input
                id={id}
                type={f.type}
                autoComplete={f.autoComplete}
                value={values[f.key]}
                aria-invalid={message ? true : undefined}
                aria-describedby={describedBy || undefined}
                onChange={(e) => {
                  setValues({ ...values, [f.key]: e.target.value });
                  // Typing clears the message; leaving the field checks it again.
                  if (message) setErrors((current) => ({ ...current, [f.key]: '' }));
                }}
                onBlur={(e) => setErrors((current) => ({ ...current, [f.key]: signupError(f.key, e.target.value) }))}
              />
              {f.hint && (
                <p className="field-hint" id={`${id}-hint`}>
                  {f.hint}
                </p>
              )}
              {/* The space for a message is always there. A message that appears when a
                  field loses focus must not move the button the visitor is about to click. */}
              <p className="field-error field-error-slot" id={`${id}-error`}>
                {message}
              </p>
            </div>
          );
        })}
        <button type="submit" className="button button-large" disabled={busy}>
          Create account
        </button>
      </form>
      <p>
        Already have an account?{' '}
        <Link to={returnTo ? `/login?returnTo=${encodeURIComponent(returnTo)}` : '/login'}>Log in</Link>
      </p>
    </div>
  );
}

// ---------- Order history ----------

export function Orders() {
  useDocumentTitle('Your orders');
  const orders = useResource<Order[]>('/api/orders');
  const now = useNow(30_000);

  return (
    <div className="page">
      <h1>Your orders</h1>
      {orders.state === 'loading' && <p>Loading your orders…</p>}
      {orders.state === 'error' && (
        <div className="notice notice-error" role="alert">
          <p>Your orders could not be loaded.</p>
          <button type="button" className="button" onClick={orders.reload}>
            Try again
          </button>
        </div>
      )}
      {orders.state === 'ready' && orders.data.length === 0 && (
        <div className="empty">
          <p>You have not placed an order yet.</p>
          <Link className="button" to="/search">
            Browse products
          </Link>
        </div>
      )}
      {orders.state === 'ready' && orders.data.length > 0 && (
        <div className="table-scroll">
          <table className="table">
            <caption className="visually-hidden">Your orders, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Placed</th>
                <th scope="col">Status</th>
                <th scope="col" className="numeric">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.data.map((order) => (
                <tr key={order.id} data-testid="order-row">
                  <th scope="row">
                    <Link to={`/account/orders/${order.id}`}>{order.id}</Link>
                  </th>
                  <td>
                    <time dateTime={order.createdAt}>{relativeTime(order.createdAt, now)}</time>
                  </td>
                  <td>{STATUS_LABELS[order.status]}</td>
                  <td className="numeric">{formatMoney(order.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------- Order details ----------

const PROGRESS: OrderStatus[] = ['paid', 'packed', 'shipped', 'delivered'];

export function OrderDetail() {
  const { id = '' } = useParams();
  const order = useResource<Order>(`/api/orders/${encodeURIComponent(id)}`);
  const announce = useAnnounce();
  const [liveStatus, setLiveStatus] = useState<OrderStatus | null>(null);
  const shown = useRef<OrderStatus | null>(null);
  const now = useNow(30_000);
  useDocumentTitle(`Order ${id}`);

  // While the page is open, status changes arrive over a WebSocket.
  const loadedId = order.data?.id;
  useEffect(() => {
    if (!loadedId) return;
    setLiveStatus(null);
    shown.current = order.data?.status ?? null;
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${scheme}://${window.location.host}/ws/orders/${encodeURIComponent(loadedId)}`);
    socket.addEventListener('message', (message) => {
      try {
        const event = JSON.parse(String(message.data)) as OrderStatusEvent;
        if (event.orderId !== loadedId) return;
        // The socket's first message is the status the page may already show: announce changes only.
        if (event.status === shown.current) return;
        shown.current = event.status;
        setLiveStatus(event.status);
        announce(`Order status: ${STATUS_LABELS[event.status]}`);
      } catch {
        // Not a status event; ignore it.
      }
    });
    return () => socket.close();
  }, [loadedId, announce]);

  if (order.state === 'loading') {
    return (
      <div className="page">
        <p>Loading order…</p>
      </div>
    );
  }
  if (order.state === 'error') {
    if (order.error.status === 404) return <NotFound />;
    return (
      <div className="page">
        <div className="notice notice-error" role="alert">
          <p>This order could not be loaded.</p>
          <button type="button" className="button" onClick={order.reload}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const o = order.data;
  const status = liveStatus ?? o.status;
  const reached = PROGRESS.indexOf(status);

  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/account/orders">Your orders</Link>
          </li>
          <li aria-current="page">{o.id}</li>
        </ol>
      </nav>
      <h1>Order {o.id}</h1>
      <p className="order-meta">
        Placed <time dateTime={o.createdAt}>{relativeTime(o.createdAt, now)}</time>. Paid with card ending{' '}
        {o.cardLast4}.
      </p>

      <p className="order-status-line">
        Status:{' '}
        <strong className={`status-badge status-${status}`} data-testid="order-status">
          {STATUS_LABELS[status]}
        </strong>
      </p>
      {status !== 'cancelled' && (
        <ol className="progress" aria-label="Order progress">
          {PROGRESS.map((s, i) => (
            <li
              key={s}
              className={i <= reached ? 'is-done' : undefined}
              aria-current={i === reached ? 'step' : undefined}
            >
              {STATUS_LABELS[s]}
            </li>
          ))}
        </ol>
      )}

      <div className="order-layout">
        <section aria-labelledby="order-items-title">
          <h2 id="order-items-title">Items</h2>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col" className="numeric">
                    Quantity
                  </th>
                  <th scope="col" className="numeric">
                    Price
                  </th>
                  <th scope="col" className="numeric">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {o.items.map((item) => (
                  <tr key={item.variantId}>
                    <th scope="row">
                      {item.name}
                      <span className="review-variant"> ({item.variantLabel})</span>
                    </th>
                    <td className="numeric">{item.quantity}</td>
                    <td className="numeric">{formatMoney(item.unitPrice)}</td>
                    <td className="numeric">{formatMoney(item.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="summary" aria-labelledby="order-summary-title">
          <h2 id="order-summary-title">Summary</h2>
          <dl className="totals">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatMoney(o.subtotal)}</dd>
            </div>
            <div>
              <dt>Shipping</dt>
              <dd>{o.shipping.amount === 0 ? 'Free' : formatMoney(o.shipping)}</dd>
            </div>
            <div className="totals-grand">
              <dt>Total</dt>
              <dd data-testid="order-total">{formatMoney(o.total)}</dd>
            </div>
          </dl>
          <h3>Ship to</h3>
          <address>
            {o.shippingAddress.fullName}
            <br />
            {o.shippingAddress.line1}
            <br />
            {o.shippingAddress.city} {o.shippingAddress.postalCode}
            <br />
            {o.shippingAddress.country}
          </address>
          <a className="button button-quiet" href={`/api/orders/${o.id}/invoice`} download>
            Download invoice
          </a>
        </section>
      </div>
    </div>
  );
}

// ---------- Order confirmation ----------

export function Confirmation() {
  const { id = '' } = useParams();
  useDocumentTitle('Order confirmed');
  // The page is shown once, straight after the order. The marker is read when the
  // page opens and removed once it has been shown, so a reload goes to the order page.
  const [justOrdered] = useState(() => {
    try {
      return sessionStorage.getItem(confirmationKey(id)) === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.removeItem(confirmationKey(id));
    } catch {
      // Storage is unavailable; nothing to remove.
    }
  }, [id]);
  const order = useResource<Order>(justOrdered ? `/api/orders/${encodeURIComponent(id)}` : null);

  if (!justOrdered) return <Navigate to={`/account/orders/${id}`} replace />;

  return (
    <div className="page page-narrow">
      <h1>Thank you for your order</h1>
      <p>
        Your order number is <strong data-testid="order-number">{id}</strong>.
      </p>
      {order.state === 'ready' && (
        <p>
          We charged <strong data-testid="order-total">{formatMoney(order.data.total)}</strong> to the card ending{' '}
          {order.data.cardLast4}.
        </p>
      )}
      <p>
        <Link className="button" to={`/account/orders/${id}`}>
          View your order
        </Link>
      </p>
      <p>
        <Link to="/search">Keep shopping</Link>
      </p>
    </div>
  );
}
