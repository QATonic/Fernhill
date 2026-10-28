// The staff area: dashboard, products and orders. Admins can change things.
// Support staff see the same pages with every control disabled.

import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  type Category,
  type Order,
  type OrderStatus,
  type Product,
} from '../../../shared/types';
import { api, ApiError } from '../../api';
import { formatDate, formatMoney, STATUS_LABELS } from '../../format';
import { useDocumentTitle, useResource } from '../../hooks';
import { useAnnounce, useAuth } from '../../state';
import { NotFound } from '../Misc';

function useCanEdit(): boolean {
  return useAuth().account?.role === 'admin';
}

// ---------- Layout ----------

export function AdminLayout() {
  const canEdit = useCanEdit();
  return (
    <div className="page admin">
      <nav className="admin-nav" aria-label="Admin">
        <ul>
          <li>
            <NavLink to="/admin" end>
              Dashboard
            </NavLink>
          </li>
          <li>
            <NavLink to="/admin/products">Products</NavLink>
          </li>
          <li>
            <NavLink to="/admin/orders">Orders</NavLink>
          </li>
          <li>
            <NavLink to="/admin/reports">Reports</NavLink>
          </li>
        </ul>
      </nav>
      {!canEdit && (
        <p className="notice" data-testid="read-only-notice">
          You have read-only access. You can view products and orders, but not change them.
        </p>
      )}
      <Outlet />
    </div>
  );
}

// ---------- Dashboard ----------

export function Dashboard() {
  useDocumentTitle('Admin dashboard');
  const orders = useResource<Order[]>('/api/admin/orders');
  const products = useResource<{ items: Product[]; total: number }>('/api/admin/products');

  const counts = new Map<OrderStatus, number>(ORDER_STATUSES.map((s) => [s, 0]));
  for (const order of orders.data ?? []) counts.set(order.status, (counts.get(order.status) ?? 0) + 1);

  return (
    <>
      <h1>Admin dashboard</h1>
      {(orders.state === 'error' || products.state === 'error') && (
        <p className="notice notice-error" role="alert">
          The dashboard could not be loaded. Reload the page to try again.
        </p>
      )}
      <section aria-labelledby="dash-orders">
        <h2 id="dash-orders">Orders by status</h2>
        {orders.state === 'loading' ? (
          <p>Loading orders…</p>
        ) : (
          <dl className="stat-list">
            {ORDER_STATUSES.map((status) => (
              <div key={status} data-testid={`count-${status}`}>
                <dt>
                  <Link to={`/admin/orders?status=${status}`}>{STATUS_LABELS[status]}</Link>
                </dt>
                <dd>{counts.get(status)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      <section aria-labelledby="dash-products">
        <h2 id="dash-products">Catalogue</h2>
        {products.state === 'ready' && (
          <dl className="stat-list">
            <div data-testid="count-products">
              <dt>
                <Link to="/admin/products">Products</Link>
              </dt>
              <dd>{products.data.total}</dd>
            </div>
            <div data-testid="count-out-of-stock">
              <dt>Out of stock</dt>
              <dd>{products.data.items.filter((p) => p.stock === 0).length}</dd>
            </div>
          </dl>
        )}
      </section>
    </>
  );
}

// ---------- Delete confirmation ----------

interface DeleteDialogProps {
  product: Product | null;
  onClose: () => void;
  onDeleted: (product: Product) => void;
}

/** An in-page dialog, unlike the browser dialog the cart uses. */
function DeleteDialog({ product, onClose, onDeleted }: DeleteDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (product && !element.open) {
      setError('');
      element.showModal();
    }
    if (!product && element.open) element.close();
  }, [product]);

  async function onConfirm() {
    if (!product) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/api/admin/products/${product.id}`);
      onDeleted(product);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'The product could not be deleted.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>Delete {product?.name}?</h2>
      <p>This removes the product from the store. It cannot be undone.</p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" className="button button-danger" disabled={busy} onClick={onConfirm}>
          Delete product
        </button>
        <button type="button" className="button button-quiet" onClick={onClose}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}

// ---------- Product list ----------

type SortKey = 'name' | 'price' | 'stock';

export function AdminProducts() {
  useDocumentTitle('Products');
  const canEdit = useCanEdit();
  const navigate = useNavigate();
  const announce = useAnnounce();
  const products = useResource<{ items: Product[]; total: number }>('/api/admin/products');
  const [sort, setSort] = useState<{ key: SortKey; direction: 'ascending' | 'descending' } | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const items = [...(products.data?.items ?? [])];
  if (sort) {
    const value = (p: Product) => (sort.key === 'name' ? p.name.toLowerCase() : sort.key === 'price' ? p.price.amount : p.stock);
    items.sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      const order = x < y ? -1 : x > y ? 1 : a.id.localeCompare(b.id);
      return sort.direction === 'ascending' ? order : -order;
    });
  }

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current?.key === key && current.direction === 'ascending'
        ? { key, direction: 'descending' }
        : { key, direction: 'ascending' },
    );
  }

  const sortHeader = (key: SortKey, label: string, numeric = false) => (
    <th scope="col" className={numeric ? 'numeric' : undefined} aria-sort={sort?.key === key ? sort.direction : undefined}>
      <button type="button" className="sort-button" onClick={() => toggleSort(key)}>
        {label}
        <span aria-hidden="true">{sort?.key === key ? (sort.direction === 'ascending' ? ' ▲' : ' ▼') : ''}</span>
      </button>
    </th>
  );

  return (
    <>
      <div className="title-row">
        <h1>Products</h1>
        {canEdit ? (
          <Link className="button" to="/admin/products/new">
            New product
          </Link>
        ) : (
          <button type="button" className="button" disabled>
            New product
          </button>
        )}
      </div>
      {products.state === 'loading' && <p>Loading products…</p>}
      {products.state === 'error' && (
        <div className="notice notice-error" role="alert">
          <p>Products could not be loaded.</p>
          <button type="button" className="button" onClick={products.reload}>
            Try again
          </button>
        </div>
      )}
      {products.state === 'ready' && (
        <div className="table-scroll">
          <table className="table">
            <caption className="visually-hidden">All products</caption>
            <thead>
              <tr>
                {sortHeader('name', 'Name')}
                <th scope="col">Category</th>
                {sortHeader('price', 'Price', true)}
                {sortHeader('stock', 'Stock', true)}
                <th scope="col">Listed</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id} data-testid="product-row">
                  <th scope="row">{p.name}</th>
                  <td>{p.category.name}</td>
                  <td className="numeric">{formatMoney(p.price)}</td>
                  <td className="numeric">{p.stock}</td>
                  <td>{p.published ? 'Yes' : 'No'}</td>
                  <td>
                    <div className="row-actions">
                      {/* Icon-only buttons: the accessible name is all a test or a screen reader has. */}
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Edit ${p.name}`}
                        disabled={!canEdit}
                        onClick={() => navigate(`/admin/products/${p.id}`)}
                      >
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                          <path d="M4 20h4L19 9l-4-4L4 16v4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Delete ${p.name}`}
                        disabled={!canEdit}
                        onClick={() => setDeleting(p)}
                      >
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                          <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <DeleteDialog
        product={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(product) => {
          setDeleting(null);
          announce(`Deleted ${product.name}`);
          products.reload();
        }}
      />
    </>
  );
}

// ---------- Product form (new and edit) ----------

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

interface FormValues {
  name: string;
  description: string;
  categoryId: string;
  price: string;
  stock: string;
  published: boolean;
}

function ProductForm({ product, onSaved }: { product: Product | null; onSaved: (saved: Product, created: boolean) => void }) {
  const canEdit = useCanEdit();
  const categories = useResource<Category[]>('/api/categories');
  const baseId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<FormValues>({
    name: product?.name ?? '',
    description: product?.description ?? '',
    categoryId: product?.category.id ?? '',
    price: product ? (product.price.amount / 100).toFixed(2) : '',
    stock: '0',
    published: product?.published ?? true,
  });
  const [stocks, setStocks] = useState<Record<string, string>>(
    Object.fromEntries((product?.variants ?? []).map((v) => [v.id, String(v.stock)])),
  );
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!image) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  function chooseImage(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      setErrors((e) => ({ ...e, image: 'Upload a PNG, JPEG, WebP or GIF image.' }));
      return;
    }
    setErrors((e) => ({ ...e, image: '' }));
    setImage(file);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (canEdit) chooseImage(event.dataTransfer.files[0]);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    const whole = /^\d+$/;
    if (!values.name.trim()) found.name = 'Enter a product name.';
    if (!values.description.trim()) found.description = 'Enter a description.';
    if (!values.categoryId) found.categoryId = 'Choose a category.';
    if (!/^\d+(\.\d{1,2})?$/.test(values.price.trim())) found.price = 'Enter a price such as 49.00.';
    if (!product && !whole.test(values.stock.trim())) found.stock = 'Enter a whole number of 0 or more.';
    for (const v of product?.variants ?? []) {
      if (!whole.test((stocks[v.id] ?? '').trim())) found[`stock-${v.id}`] = 'Enter a whole number of 0 or more.';
    }
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length > 0) return;

    const common = {
      name: values.name.trim(),
      description: values.description.trim(),
      categoryId: values.categoryId,
      price: { amount: Math.round(Number(values.price) * 100), currency: 'USD' as const },
      published: values.published,
    };
    setBusy(true);
    try {
      let saved = product
        ? await api.patch<Product>(`/api/admin/products/${product.id}`, {
            ...common,
            variants: product.variants.map((v) => ({ id: v.id, stock: Number(stocks[v.id]) })),
          })
        : await api.post<Product>('/api/admin/products', { ...common, stock: Number(values.stock) });
      if (image) {
        const form = new FormData();
        form.append('image', image);
        saved = await api.post<Product>(`/api/admin/products/${saved.id}/image`, form);
      }
      onSaved(saved, !product);
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) setErrors(e.fields);
      else setFormError(e instanceof ApiError ? e.message : 'The product could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  const field = (key: string) => ({
    id: `${baseId}-${key}`,
    'aria-invalid': errors[key] ? (true as const) : undefined,
    'aria-describedby': errors[key] ? `${baseId}-${key}-error` : undefined,
    disabled: !canEdit,
  });
  const errorFor = (key: string) =>
    errors[key] ? (
      <p className="field-error" id={`${baseId}-${key}-error`}>
        {errors[key]}
      </p>
    ) : null;

  return (
    <form className="admin-form" onSubmit={onSubmit} noValidate>
      {formError && (
        <p className="notice notice-error" role="alert">
          {formError}
        </p>
      )}
      {product && (
        <div className="field">
          <label htmlFor={`${baseId}-address`}>Product address</label>
          {/* Fixed when the product is created, so links to it keep working. */}
          <input id={`${baseId}-address`} value={`/products/${product.slug}`} readOnly />
        </div>
      )}
      <div className="field">
        <label htmlFor={`${baseId}-name`}>Name</label>
        <input {...field('name')} value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} />
        {errorFor('name')}
      </div>
      <div className="field">
        <label htmlFor={`${baseId}-description`}>Description</label>
        <textarea
          {...field('description')}
          rows={4}
          value={values.description}
          onChange={(e) => setValues({ ...values, description: e.target.value })}
        />
        {errorFor('description')}
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor={`${baseId}-categoryId`}>Category</label>
          <select
            {...field('categoryId')}
            value={values.categoryId}
            onChange={(e) => setValues({ ...values, categoryId: e.target.value })}
          >
            <option value="">Choose a category</option>
            {(categories.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {errorFor('categoryId')}
        </div>
        <div className="field">
          <label htmlFor={`${baseId}-price`}>Price (USD)</label>
          <input
            {...field('price')}
            inputMode="decimal"
            value={values.price}
            onChange={(e) => setValues({ ...values, price: e.target.value })}
          />
          {errorFor('price')}
        </div>
      </div>

      {product ? (
        <fieldset className="stock-fields">
          <legend>Stock</legend>
          {product.variants.map((v) => (
            <div className="field field-inline" key={v.id}>
              <label htmlFor={`${baseId}-stock-${v.id}`}>{v.label}</label>
              <input
                {...field(`stock-${v.id}`)}
                inputMode="numeric"
                value={stocks[v.id] ?? ''}
                onChange={(e) => setStocks({ ...stocks, [v.id]: e.target.value })}
              />
              {errorFor(`stock-${v.id}`)}
            </div>
          ))}
        </fieldset>
      ) : (
        <div className="field">
          <label htmlFor={`${baseId}-stock`}>Stock</label>
          <input
            {...field('stock')}
            inputMode="numeric"
            value={values.stock}
            onChange={(e) => setValues({ ...values, stock: e.target.value })}
          />
          {errorFor('stock')}
        </div>
      )}

      <div className="field field-check">
        <input
          id={`${baseId}-published`}
          type="checkbox"
          checked={values.published}
          disabled={!canEdit}
          onChange={(e) => setValues({ ...values, published: e.target.checked })}
        />
        <label htmlFor={`${baseId}-published`}>List in the store</label>
      </div>

      <div className="field">
        <label htmlFor={`${baseId}-image`}>Product image</label>
        <div
          className={`drop-zone${dragging ? ' is-dragging' : ''}`}
          data-testid="image-drop-zone"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <img
            src={preview ?? product?.images[0] ?? '/images/placeholder.svg'}
            alt={preview ? 'Preview of the chosen image' : 'Current product image'}
            width={120}
            height={120}
            data-testid="image-preview"
          />
          <div>
            <p>Drag an image here, or choose a file. PNG, JPEG, WebP or GIF, up to 2 MB.</p>
            <input
              ref={fileInput}
              id={`${baseId}-image`}
              type="file"
              accept={IMAGE_TYPES.join(',')}
              disabled={!canEdit}
              aria-describedby={errors.image ? `${baseId}-image-error` : undefined}
              onChange={(e) => chooseImage(e.target.files?.[0])}
            />
            {image && <p data-testid="image-name">Chosen: {image.name}</p>}
          </div>
        </div>
        {errorFor('image')}
      </div>

      <button type="submit" className="button button-large" disabled={!canEdit || busy}>
        {product ? 'Save changes' : 'Create product'}
      </button>
    </form>
  );
}

export function AdminProductNew() {
  useDocumentTitle('New product');
  const navigate = useNavigate();
  const announce = useAnnounce();
  return (
    <>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/admin/products">Products</Link>
          </li>
          <li aria-current="page">New product</li>
        </ol>
      </nav>
      <h1>New product</h1>
      <ProductForm
        product={null}
        onSaved={(saved) => {
          announce(`Created ${saved.name}`);
          navigate(`/admin/products/${saved.id}`);
        }}
      />
    </>
  );
}

export function AdminProductEdit() {
  const { id = '' } = useParams();
  const canEdit = useCanEdit();
  const navigate = useNavigate();
  const announce = useAnnounce();
  const product = useResource<Product>(`/api/admin/products/${encodeURIComponent(id)}`);
  const [deleting, setDeleting] = useState<Product | null>(null);
  useDocumentTitle(product.data ? `Edit ${product.data.name}` : 'Edit product');

  if (product.state === 'loading') return <p>Loading product…</p>;
  if (product.state === 'error') {
    if (product.error.status === 404) return <NotFound />;
    return (
      <div className="notice notice-error" role="alert">
        <p>This product could not be loaded.</p>
        <button type="button" className="button" onClick={product.reload}>
          Try again
        </button>
      </div>
    );
  }

  const p = product.data;
  return (
    <>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/admin/products">Products</Link>
          </li>
          <li aria-current="page">{p.name}</li>
        </ol>
      </nav>
      <div className="title-row">
        <h1>Edit {p.name}</h1>
        <Link to={`/products/${p.slug}`}>View in store</Link>
      </div>
      {/* Keyed by the saved copy, so the form starts again from what was stored. */}
      <ProductForm
        key={JSON.stringify(p)}
        product={p}
        onSaved={(saved) => {
          product.set(saved);
          announce(`Saved ${saved.name}`);
        }}
      />
      <section className="danger-zone" aria-labelledby="danger-title">
        <h2 id="danger-title">Delete this product</h2>
        <p>A product that appears on an order cannot be deleted.</p>
        <button type="button" className="button button-danger" disabled={!canEdit} onClick={() => setDeleting(p)}>
          Delete product
        </button>
      </section>
      <DeleteDialog
        product={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(deleted) => {
          announce(`Deleted ${deleted.name}`);
          navigate('/admin/products');
        }}
      />
    </>
  );
}

// ---------- Orders ----------

export function AdminOrders() {
  useDocumentTitle('Orders');
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const valid = status === '' || ORDER_STATUSES.includes(status as OrderStatus);
  const orders = useResource<Order[]>(valid ? `/api/admin/orders${status ? `?status=${status}` : ''}` : null);
  const selectId = useId();

  return (
    <>
      <h1>Orders</h1>
      <div className="field field-inline">
        <label htmlFor={selectId}>Status</label>
        <select
          id={selectId}
          value={valid ? status : ''}
          onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})}
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      {!valid && (
        <p className="notice notice-error" role="alert">
          “{status}” is not an order status. Choose one from the list.
        </p>
      )}
      {valid && orders.state === 'loading' && <p>Loading orders…</p>}
      {orders.state === 'error' && (
        <div className="notice notice-error" role="alert">
          <p>Orders could not be loaded.</p>
          <button type="button" className="button" onClick={orders.reload}>
            Try again
          </button>
        </div>
      )}
      {orders.state === 'ready' && orders.data.length === 0 && <p className="empty">No orders match.</p>}
      {orders.state === 'ready' && orders.data.length > 0 && (
        <div className="table-scroll">
          <table className="table">
            <caption className="visually-hidden">Orders, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Customer</th>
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
                    <Link to={`/admin/orders/${order.id}`}>{order.id}</Link>
                  </th>
                  <td>{order.customerEmail}</td>
                  <td>
                    <time dateTime={order.createdAt}>{formatDate(order.createdAt)}</time>
                  </td>
                  <td>{STATUS_LABELS[order.status]}</td>
                  <td className="numeric">{formatMoney(order.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function AdminOrderDetail() {
  const { id = '' } = useParams();
  const canEdit = useCanEdit();
  const announce = useAnnounce();
  const order = useResource<Order>(`/api/admin/orders/${encodeURIComponent(id)}`);
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const selectId = useId();
  useDocumentTitle(`Order ${id}`);

  if (order.state === 'loading') return <p>Loading order…</p>;
  if (order.state === 'error') {
    if (order.error.status === 404) return <NotFound />;
    return (
      <div className="notice notice-error" role="alert">
        <p>This order could not be loaded.</p>
        <button type="button" className="button" onClick={order.reload}>
          Try again
        </button>
      </div>
    );
  }

  const o = order.data;
  const allowed = ORDER_TRANSITIONS[o.status];

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!next) {
      setError('Choose the new status.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const updated = await api.patch<Order>(`/api/admin/orders/${o.id}/status`, { status: next });
      order.set(updated);
      setNext('');
      announce(`Status updated to ${STATUS_LABELS[updated.status]}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'The status could not be changed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/admin/orders">Orders</Link>
          </li>
          <li aria-current="page">{o.id}</li>
        </ol>
      </nav>
      <h1>Order {o.id}</h1>
      <p className="order-meta">
        {o.customerEmail}. Placed <time dateTime={o.createdAt}>{formatDate(o.createdAt)}</time>.
      </p>
      <p className="order-status-line">
        Status:{' '}
        <strong className={`status-badge status-${o.status}`} data-testid="order-status">
          {STATUS_LABELS[o.status]}
        </strong>
      </p>

      <form className="status-form" onSubmit={onSubmit} noValidate>
        <div className="field field-inline">
          <label htmlFor={selectId}>New status</label>
          <select
            id={selectId}
            value={next}
            disabled={!canEdit || allowed.length === 0}
            aria-describedby={error ? `${selectId}-error` : undefined}
            onChange={(e) => setNext(e.target.value)}
          >
            <option value="">{allowed.length === 0 ? 'No further changes' : 'Choose a status'}</option>
            {allowed.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <button type="submit" className="button" disabled={!canEdit || allowed.length === 0 || busy}>
            Update status
          </button>
        </div>
        {error && (
          <p className="field-error" id={`${selectId}-error`} role="alert">
            {error}
          </p>
        )}
      </form>

      <div className="table-scroll">
        <table className="table">
          <caption className="visually-hidden">Items on this order</caption>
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
          <tfoot>
            <tr>
              <th scope="row" colSpan={3}>
                Shipping
              </th>
              <td className="numeric">{o.shipping.amount === 0 ? 'Free' : formatMoney(o.shipping)}</td>
            </tr>
            <tr>
              <th scope="row" colSpan={3}>
                Total
              </th>
              <td className="numeric" data-testid="order-total">
                {formatMoney(o.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <h2>Ship to</h2>
      <address>
        {o.shippingAddress.fullName}
        <br />
        {o.shippingAddress.line1}
        <br />
        {o.shippingAddress.city} {o.shippingAddress.postalCode}
        <br />
        {o.shippingAddress.country}
      </address>
    </>
  );
}
