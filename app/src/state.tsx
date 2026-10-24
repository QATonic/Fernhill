// App-wide state: who is logged in, what is in the cart, and short status messages.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Account, Cart, SessionInfo } from '../shared/types';
import { api, onSessionLost, setSessionExpiry } from './api';

// ---------- Status messages ----------

interface StatusMessage {
  id: number;
  text: string;
}

const StatusContext = createContext<(text: string) => void>(() => {});

/** How long a message such as "Added to cart" stays on screen. */
export const STATUS_MESSAGE_MS = 4000;

export function StatusProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<StatusMessage[]>([]);
  const nextId = useRef(1);

  const announce = useCallback((text: string) => {
    const id = nextId.current++;
    setMessages((current) => [...current, { id, text }]);
    window.setTimeout(() => {
      setMessages((current) => current.filter((m) => m.id !== id));
    }, STATUS_MESSAGE_MS);
  }, []);

  return (
    <StatusContext.Provider value={announce}>
      {children}
      {/* The region is always in the page, so screen readers hear what is added to it. */}
      <div className="status-region" role="status" aria-live="polite">
        {messages.map((m) => (
          <p key={m.id} className="status-message">
            {m.text}
          </p>
        ))}
      </div>
    </StatusContext.Provider>
  );
}

export const useAnnounce = () => useContext(StatusContext);

// ---------- Login ----------

interface AuthValue {
  /** False until the first check of the login has come back. */
  ready: boolean;
  account: Account | null;
  /** True when the login ran out rather than being ended by the customer. */
  expired: boolean;
  login: (email: string, password: string) => Promise<Account>;
  signup: (name: string, email: string, password: string) => Promise<Account>;
  logout: () => Promise<void>;
  /** Asks the server who is logged in. Also counts as activity. */
  refresh: () => Promise<Account | null>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [expired, setExpired] = useState(false);

  // The latest known account, readable from callbacks without re-creating them.
  const known = useRef<Account | null>(null);
  useEffect(() => {
    known.current = account;
  }, [account]);

  const refresh = useCallback(async () => {
    const info = await api.get<SessionInfo | { account: null }>('/api/auth/session');
    // Logged in a moment ago and not any more: the login ran out.
    if (known.current && !info.account) setExpired(true);
    setAccount(info.account);
    return info.account;
  }, []);

  useEffect(() => {
    refresh()
      .catch(() => setAccount(null))
      .finally(() => setReady(true));
  }, [refresh]);

  // A request found the login gone. Forget the account; pages that need one redirect.
  useEffect(
    () =>
      onSessionLost(() => {
        if (known.current) setExpired(true);
        setAccount(null);
      }),
    [],
  );

  const value = useMemo<AuthValue>(
    () => ({
      ready,
      account,
      expired,
      refresh,
      async login(email, password) {
        const info = await api.post<SessionInfo>('/api/auth/login', { email, password });
        setExpired(false);
        setAccount(info.account);
        return info.account;
      },
      async signup(name, email, password) {
        const info = await api.post<SessionInfo>('/api/auth/signup', { name, email, password });
        setExpired(false);
        setAccount(info.account);
        return info.account;
      },
      async logout() {
        await api.post('/api/auth/logout');
        setSessionExpiry(null);
        setExpired(false);
        setAccount(null);
      },
    }),
    [ready, account, expired, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

// ---------- Cart ----------

const EMPTY_CART: Cart = {
  items: [],
  itemCount: 0,
  subtotal: { amount: 0, currency: 'USD' },
  shipping: { amount: 0, currency: 'USD' },
  total: { amount: 0, currency: 'USD' },
};

interface CartValue {
  cart: Cart;
  loaded: boolean;
  refresh: () => Promise<void>;
  add: (variantId: string, quantity: number) => Promise<void>;
  setQuantity: (itemId: string, quantity: number) => Promise<void>;
  remove: (itemId: string) => Promise<void>;
  clear: () => Promise<void>;
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { account, ready } = useAuth();
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    setCart(await api.get<Cart>('/api/cart'));
    setLoaded(true);
  }, []);

  // The cart follows the login: a guest cart merges into the account's at login.
  const accountId = account?.id ?? null;
  useEffect(() => {
    if (!ready) return;
    refresh().catch(() => setLoaded(true));
  }, [ready, accountId, refresh]);

  const value = useMemo<CartValue>(
    () => ({
      cart,
      loaded,
      refresh,
      async add(variantId, quantity) {
        setCart(await api.post<Cart>('/api/cart/items', { variantId, quantity }));
      },
      async setQuantity(itemId, quantity) {
        setCart(await api.patch<Cart>(`/api/cart/items/${itemId}`, { quantity }));
      },
      async remove(itemId) {
        setCart(await api.delete<Cart>(`/api/cart/items/${itemId}`));
      },
      async clear() {
        setCart(await api.delete<Cart>('/api/cart'));
      },
    }),
    [cart, loaded, refresh],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside CartProvider');
  return value;
}
