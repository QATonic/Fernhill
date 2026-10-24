import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { plural } from '../format';
import { useAnnounce, useAuth, useCart } from '../state';
import { IdleWarning } from './IdleWarning';

/** How long the search field waits after the last keystroke before searching. */
export const SEARCH_DEBOUNCE_MS = 300;

const CATEGORIES = [
  { slug: 'tents', name: 'Tents' },
  { slug: 'packs', name: 'Packs' },
  { slug: 'footwear', name: 'Footwear' },
  { slug: 'cookware', name: 'Cookware' },
];

function SearchForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const onSearchPage = location.pathname === '/search';
  const urlQuery = onSearchPage ? (params.get('q') ?? '') : '';
  const [text, setText] = useState(urlQuery);
  const timer = useRef<number | undefined>(undefined);
  const inputId = useId();

  // Keep the field in step with the URL, for back and forward and for cleared filters.
  useEffect(() => {
    setText(urlQuery);
  }, [urlQuery]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function goTo(query: string, replace: boolean) {
    const next = new URLSearchParams(onSearchPage ? params : undefined);
    if (query.trim()) next.set('q', query.trim());
    else next.delete('q');
    next.delete('page');
    navigate({ pathname: '/search', search: next.toString() }, { replace });
  }

  function onChange(value: string) {
    setText(value);
    // On the results page the list follows the typing, after a short pause.
    if (!onSearchPage) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => goTo(value, true), SEARCH_DEBOUNCE_MS);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    window.clearTimeout(timer.current);
    goTo(text, false);
  }

  return (
    <form className="site-search" role="search" onSubmit={onSubmit}>
      <label className="visually-hidden" htmlFor={inputId}>
        Search products
      </label>
      <input
        id={inputId}
        type="search"
        name="q"
        placeholder="Search products"
        autoComplete="off"
        value={text}
        onChange={(event) => onChange(event.target.value)}
      />
      <button type="submit" className="button button-quiet">
        Search
      </button>
    </form>
  );
}

export function Layout() {
  const { account, logout } = useAuth();
  const { cart } = useCart();
  const announce = useAnnounce();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const navId = useId();

  // Close the mobile menu and move to the top whenever the page changes.
  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  async function onLogout() {
    await logout();
    announce('You are logged out.');
    navigate('/');
  }

  const isStaff = account?.role === 'admin' || account?.role === 'support';

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <header className="site-header">
        <div className="site-header-inner">
          <Link className="brand" to="/">
            <svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true">
              <rect width="64" height="64" rx="12" fill="currentColor" />
              <path d="M32 14 L52 48 H12 Z" fill="#fff" />
              <path d="M32 28 L39 48 H25 Z" fill="#F0B429" />
            </svg>
            Fernhill Outfitters
          </Link>

          <SearchForm />

          <button
            type="button"
            className="menu-button button button-quiet"
            aria-expanded={menuOpen}
            aria-controls={navId}
            onClick={() => setMenuOpen((open) => !open)}
          >
            Menu
          </button>

          <nav id={navId} className={`site-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main">
            <ul className="site-nav-shop">
              {CATEGORIES.map((c) => (
                <li key={c.slug}>
                  <Link to={`/search?category=${c.slug}`}>{c.name}</Link>
                </li>
              ))}
            </ul>
            <ul className="site-nav-account">
              {isStaff && (
                <li>
                  <NavLink to="/admin">Admin</NavLink>
                </li>
              )}
              {account?.role === 'customer' && (
                <li>
                  <NavLink to="/account/orders">Orders</NavLink>
                </li>
              )}
              {account ? (
                <li>
                  <button type="button" className="link-button" onClick={onLogout}>
                    Log out
                  </button>
                </li>
              ) : (
                <li>
                  <NavLink to="/login">Log in</NavLink>
                </li>
              )}
              <li>
                <NavLink
                  to="/cart"
                  className="cart-link"
                  aria-label={`Cart, ${plural(cart.itemCount, 'item')}`}
                >
                  Cart
                  <span className="cart-count" data-testid="cart-count" aria-hidden="true">
                    {cart.itemCount}
                  </span>
                </NavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <p>Fernhill Outfitters is a practice store for learning test automation. Nothing here is for sale.</p>
          <p>
            <a href="/help" target="_blank" rel="noopener">
              Help
            </a>
            <span className="footer-note"> (opens in a new tab)</span>
          </p>
        </div>
      </footer>

      <IdleWarning />
    </>
  );
}
