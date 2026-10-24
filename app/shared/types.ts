// Types shared by the API and the front end. This file holds types only.

export interface Money {
  /** Integer amount in minor units (cents). */
  amount: number;
  currency: 'USD';
}

export type Role = 'customer' | 'support' | 'admin';

export interface Account {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface SessionInfo {
  account: Account;
  session: { expiresAt: string };
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Variant {
  id: string;
  label: string;
  color: string | null;
  size: string | null;
  stock: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: Category;
  price: Money;
  /** Main image first, then gallery images. */
  images: string[];
  published: boolean;
  featured: boolean;
  dailyDeal: boolean;
  /** Total stock across all variants. */
  stock: number;
  variants: Variant[];
  createdAt: string;
}

export interface ProductPage {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CartLine {
  id: string;
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  variantLabel: string;
  image: string;
  unitPrice: Money;
  quantity: number;
  lineTotal: Money;
  stock: number;
}

export interface Cart {
  items: CartLine[];
  itemCount: number;
  subtotal: Money;
  shipping: Money;
  total: Money;
}

export interface ShippingAddress {
  fullName: string;
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export type OrderStatus = 'paid' | 'packed' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderLine {
  productId: string;
  variantId: string;
  name: string;
  variantLabel: string;
  unitPrice: Money;
  quantity: number;
  lineTotal: Money;
}

export interface Order {
  id: string;
  customerId: string;
  customerEmail: string;
  status: OrderStatus;
  items: OrderLine[];
  subtotal: Money;
  shipping: Money;
  total: Money;
  shippingAddress: ShippingAddress;
  cardLast4: string;
  createdAt: string;
}

export interface OrderStatusEvent {
  orderId: string;
  status: OrderStatus;
  at: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export interface AppConfig {
  paymentsOrigin: string;
  sessionTtlMinutes: number;
  testMode: boolean;
}

export const ORDER_STATUSES: OrderStatus[] = ['paid', 'packed', 'shipped', 'delivered', 'cancelled'];

/** Allowed forward moves for an order. */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  paid: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const FREE_SHIPPING_THRESHOLD = 15000;
export const FLAT_SHIPPING = 900;
export const PAGE_SIZE = 12;
