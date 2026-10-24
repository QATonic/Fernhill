import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PAGE_SIZE, type Category, type ProductPage } from '../../shared/types';
import { api, ApiError } from '../api';
import { ProductCard } from '../components/ProductCard';
import { plural } from '../format';
import { useDocumentTitle, useResource } from '../hooks';

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name' },
];

interface FilterProps {
  categories: Category[];
  onDone: () => void;
}

function Filters({ categories, onDone }: FilterProps) {
  const [params, setParams] = useSearchParams();
  const [category, setCategory] = useState(params.get('category') ?? '');
  const [minPrice, setMinPrice] = useState(params.get('minPrice') ?? '');
  const [maxPrice, setMaxPrice] = useState(params.get('maxPrice') ?? '');
  const [error, setError] = useState('');
  const ids = { category: useId(), min: useId(), max: useId(), error: useId() };

  // When the URL changes from elsewhere (a header link, back and forward), follow it.
  const urlCategory = params.get('category') ?? '';
  const urlMin = params.get('minPrice') ?? '';
  const urlMax = params.get('maxPrice') ?? '';
  useEffect(() => {
    setCategory(urlCategory);
    setMinPrice(urlMin);
    setMaxPrice(urlMax);
    setError('');
  }, [urlCategory, urlMin, urlMax]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const whole = /^\d+$/;
    if ((minPrice && !whole.test(minPrice)) || (maxPrice && !whole.test(maxPrice))) {
      setError('Enter prices as whole dollars, such as 50.');
      return;
    }
    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
      setError('The minimum price is higher than the maximum.');
      return;
    }
    setError('');
    const next = new URLSearchParams(params);
    const put = (key: string, value: string) => (value ? next.set(key, value) : next.delete(key));
    put('category', category);
    put('minPrice', minPrice);
    put('maxPrice', maxPrice);
    next.delete('page');
    setParams(next);
    onDone();
  }

  function onClear() {
    const next = new URLSearchParams();
    const sort = params.get('sort');
    if (sort) next.set('sort', sort);
    setParams(next);
    onDone();
  }

  return (
    <form className="filters-form" aria-label="Filters" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor={ids.category}>Category</label>
        <select id={ids.category} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={ids.min}>Minimum price ($)</label>
        <input
          id={ids.min}
          inputMode="numeric"
          value={minPrice}
          onChange={(e) => setMinPrice(e.target.value)}
          aria-describedby={error ? ids.error : undefined}
          aria-invalid={error ? true : undefined}
        />
      </div>
      <div className="field">
        <label htmlFor={ids.max}>Maximum price ($)</label>
        <input
          id={ids.max}
          inputMode="numeric"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          aria-describedby={error ? ids.error : undefined}
          aria-invalid={error ? true : undefined}
        />
      </div>
      {error && (
        <p className="field-error" id={ids.error} role="alert">
          {error}
        </p>
      )}
      <div className="filters-actions">
        <button type="submit" className="button">
          Apply filters
        </button>
        <button type="button" className="button button-quiet" onClick={onClear}>
          Clear filters
        </button>
      </div>
    </form>
  );
}

function Pagination({ page, pageCount }: { page: number; pageCount: number }) {
  const [params] = useSearchParams();
  if (pageCount <= 1) return null;
  const href = (target: number) => {
    const next = new URLSearchParams(params);
    if (target === 1) next.delete('page');
    else next.set('page', String(target));
    return `/search?${next.toString()}`;
  };
  return (
    <nav className="pagination" aria-label="Pagination">
      <ul>
        {page > 1 && (
          <li>
            <Link to={href(page - 1)}>Previous page</Link>
          </li>
        )}
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
          <li key={n}>
            <Link to={href(n)} aria-current={n === page ? 'page' : undefined}>
              Page {n}
            </Link>
          </li>
        ))}
        {page < pageCount && (
          <li>
            <Link to={href(page + 1)}>Next page</Link>
          </li>
        )}
      </ul>
    </nav>
  );
}

export function Search() {
  const [params, setParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const categories = useResource<Category[]>('/api/categories');
  const sortId = useId();
  const drawerId = useId();

  // The URL is the state of this page. The same query string goes to the API.
  const query = params.toString();
  const [result, setResult] = useState<ProductPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .get<ProductPage>(`/api/products${query ? `?${query}` : ''}`)
      .then((page) => {
        if (cancelled) return;
        setResult(page);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN', 'Something went wrong.'));
        setLoading(false);
      });
    // A newer search makes the answer to an older one irrelevant.
    return () => {
      cancelled = true;
    };
  }, [query, attempt]);

  const q = params.get('q') ?? '';
  const categorySlug = params.get('category') ?? '';
  const categoryName = categories.data?.find((c) => c.slug === categorySlug)?.name;
  const heading = q ? `Results for “${q}”` : (categoryName ?? 'All products');
  useDocumentTitle(heading);

  const page = Number(params.get('page') ?? '1') || 1;
  const pageCount = result ? Math.max(1, Math.ceil(result.total / (result.pageSize || PAGE_SIZE))) : 1;
  const first = result ? (result.page - 1) * result.pageSize + 1 : 0;
  const last = result ? first + result.items.length - 1 : 0;

  let summary = '';
  if (error) summary = '';
  else if (loading && !result) summary = 'Loading products…';
  else if (result && result.total === 0) summary = 'No products match.';
  else if (result) summary = `Showing ${first} to ${last} of ${plural(result.total, 'product')}`;

  return (
    <div className="page search-page">
      <h1>{heading}</h1>

      <div className="search-toolbar">
        <button
          type="button"
          className="button button-quiet filters-toggle"
          aria-expanded={drawerOpen}
          aria-controls={drawerId}
          onClick={() => setDrawerOpen(true)}
        >
          Filters
        </button>
        <p className="result-summary" role="status" data-testid="result-summary">
          {summary}
        </p>
        <div className="field field-inline">
          <label htmlFor={sortId}>Sort by</label>
          <select
            id={sortId}
            value={params.get('sort') ?? 'featured'}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              if (e.target.value === 'featured') next.delete('sort');
              else next.set('sort', e.target.value);
              next.delete('page');
              setParams(next);
            }}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="search-layout">
        {/* Always visible on wide screens. Below 768px it is a drawer that slides in. */}
        <aside id={drawerId} className={`filters${drawerOpen ? ' is-open' : ''}`} aria-label="Filter products">
          <div className="filters-head">
            <h2>Filters</h2>
            <button type="button" className="button button-quiet filters-close" onClick={() => setDrawerOpen(false)}>
              Close filters
            </button>
          </div>
          <Filters categories={categories.data ?? []} onDone={() => setDrawerOpen(false)} />
        </aside>
        {drawerOpen && <div className="filters-backdrop" onClick={() => setDrawerOpen(false)} />}

        <section className="results" aria-label="Products" aria-busy={loading}>
          {error ? (
            <div className="notice notice-error" role="alert">
              <p>Products could not be loaded.</p>
              <button type="button" className="button" onClick={() => setAttempt((a) => a + 1)}>
                Try again
              </button>
            </div>
          ) : result && result.items.length === 0 && !loading ? (
            <div className="empty">
              <p>No products match your search.</p>
              <Link className="button button-quiet" to="/search">
                Show all products
              </Link>
            </div>
          ) : (
            <>
              {loading && result && <p className="loading-note">Loading products…</p>}
              <div className={`product-grid${loading ? ' is-stale' : ''}`}>
                {(result?.items ?? []).map((p) => (
                  <ProductCard key={p.id} product={p} headingLevel={2} />
                ))}
              </div>
              {result && !loading && <Pagination page={page} pageCount={pageCount} />}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
