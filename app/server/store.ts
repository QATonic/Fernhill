// Reads and writes shared by several route files: products, carts and orders.

import {
  FLAT_SHIPPING,
  FREE_SHIPPING_THRESHOLD,
  type Cart,
  type CartLine,
  type Category,
  type Order,
  type OrderLine,
  type OrderStatus,
  type Product,
  type ShippingAddress,
  type Variant,
} from '../shared/types.js';
import { db, newId } from './db.js';
import { ApiError, money } from './http.js';

// ---------- Products ----------

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  category_id: string;
  category_name: string;
  category_slug: string;
  price: number;
  images: string;
  published: number;
  featured: number;
  daily_deal: number;
  created_at: string;
}

interface VariantRow {
  id: string;
  product_id: string;
  label: string;
  color: string | null;
  size: string | null;
  stock: number;
}

const PRODUCT_SELECT = `
  SELECT p.id, p.slug, p.name, p.description, p.category_id, c.name AS category_name,
         c.slug AS category_slug, p.price, p.images, p.published, p.featured, p.daily_deal, p.created_at
  FROM products p JOIN categories c ON c.id = p.category_id`;

function toProducts(rows: ProductRow[]): Product[] {
  if (rows.length === 0) return [];
  const placeholders = rows.map(() => '?').join(',');
  const variantRows = db
    .prepare(
      `SELECT id, product_id, label, color, size, stock FROM variants
       WHERE product_id IN (${placeholders}) ORDER BY position`,
    )
    .all(...rows.map((r) => r.id)) as VariantRow[];
  const byProduct = new Map<string, Variant[]>();
  for (const v of variantRows) {
    const list = byProduct.get(v.product_id) ?? [];
    list.push({ id: v.id, label: v.label, color: v.color, size: v.size, stock: v.stock });
    byProduct.set(v.product_id, list);
  }
  return rows.map((r) => {
    const variants = byProduct.get(r.id) ?? [];
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      category: { id: r.category_id, name: r.category_name, slug: r.category_slug },
      price: money(r.price),
      images: JSON.parse(r.images) as string[],
      published: r.published === 1,
      featured: r.featured === 1,
      dailyDeal: r.daily_deal === 1,
      stock: variants.reduce((sum, v) => sum + v.stock, 0),
      variants,
      createdAt: r.created_at,
    };
  });
}

export interface ProductQuery {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  sort: 'featured' | 'price-asc' | 'price-desc' | 'name';
  page: number;
  pageSize: number;
  includeUnpublished?: boolean;
}

const SORTS: Record<ProductQuery['sort'], string> = {
  featured: 'p.id ASC',
  'price-asc': 'p.price ASC, p.id ASC',
  'price-desc': 'p.price DESC, p.id ASC',
  name: 'p.name COLLATE NOCASE ASC, p.id ASC',
};

export function searchProducts(query: ProductQuery): { items: Product[]; total: number } {
  const where: string[] = [];
  const params: Array<string | number> = [];
  if (!query.includeUnpublished) where.push('p.published = 1');
  if (query.q) {
    // Escape LIKE wildcards so a search for "100%" means the literal text.
    where.push("p.name LIKE ? ESCAPE '\\'");
    params.push(`%${query.q.replace(/[\\%_]/g, '\\$&')}%`);
  }
  if (query.category) {
    where.push('c.slug = ?');
    params.push(query.category);
  }
  if (query.minPrice !== undefined) {
    where.push('p.price >= ?');
    params.push(query.minPrice * 100);
  }
  if (query.maxPrice !== undefined) {
    where.push('p.price <= ?');
    params.push(query.maxPrice * 100);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { total } = db
    .prepare(`SELECT COUNT(*) AS total FROM products p JOIN categories c ON c.id = p.category_id ${whereSql}`)
    .get(...params) as { total: number };
  const rows = db
    .prepare(`${PRODUCT_SELECT} ${whereSql} ORDER BY ${SORTS[query.sort]} LIMIT ? OFFSET ?`)
    .all(...params, query.pageSize, (query.page - 1) * query.pageSize) as ProductRow[];
  return { items: toProducts(rows), total };
}

export function productBySlug(slug: string): Product | null {
  const row = db.prepare(`${PRODUCT_SELECT} WHERE p.slug = ?`).get(slug) as ProductRow | undefined;
  return row ? toProducts([row])[0]! : null;
}

export function productById(id: string): Product | null {
  const row = db.prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).get(id) as ProductRow | undefined;
  return row ? toProducts([row])[0]! : null;
}

export function allCategories(): Category[] {
  return db.prepare('SELECT id, name, slug FROM categories ORDER BY rowid').all() as Category[];
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export interface NewVariant {
  label: string;
  color?: string | null;
  size?: string | null;
  stock: number;
}

export interface NewProduct {
  name: string;
  slug?: string;
  description: string;
  categoryId: string;
  price: number;
  published: boolean;
  variants: NewVariant[];
}

export const DEFAULT_IMAGE = '/images/placeholder.svg';

/** Inserts a product and its variants. Ids are random, so they never collide with the seed. */
export function createProduct(input: NewProduct): Product {
  const id = newId('prod');
  const suffix = id.slice(-6);
  let slug = input.slug ?? slugify(input.name);
  if (!slug) slug = id;
  if (db.prepare('SELECT 1 FROM products WHERE slug = ?').get(slug)) slug = `${slug}-${suffix}`;
  db.transaction(() => {
    db.prepare(
      `INSERT INTO products (id, slug, name, description, category_id, price, images, published, featured, daily_deal, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
    ).run(
      id,
      slug,
      input.name,
      input.description,
      input.categoryId,
      input.price,
      JSON.stringify([DEFAULT_IMAGE]),
      input.published ? 1 : 0,
      new Date().toISOString(),
    );
    const insertVariant = db.prepare(
      'INSERT INTO variants (id, product_id, label, color, size, stock, position) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    input.variants.forEach((v, i) => {
      insertVariant.run(newId('var'), id, v.label, v.color ?? null, v.size ?? null, v.stock, i);
    });
  })();
  return productById(id)!;
}

// ---------- Carts ----------

interface CartRow {
  id: string;
  variant_id: string;
  quantity: number;
  product_id: string;
  slug: string;
  name: string;
  images: string;
  price: number;
  label: string;
  stock: number;
}

export function shippingFor(subtotal: number): number {
  return subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING;
}

export function readCart(owner: string | null): Cart {
  const rows = owner
    ? (db
        .prepare(
          `SELECT ci.id, ci.variant_id, ci.quantity, p.id AS product_id, p.slug, p.name, p.images, p.price,
                  v.label, v.stock
           FROM cart_items ci
           JOIN variants v ON v.id = ci.variant_id
           JOIN products p ON p.id = v.product_id
           WHERE ci.owner = ? ORDER BY ci.added_at, ci.id`,
        )
        .all(owner) as CartRow[])
    : [];
  const items: CartLine[] = rows.map((r) => ({
    id: r.id,
    variantId: r.variant_id,
    productId: r.product_id,
    slug: r.slug,
    name: r.name,
    variantLabel: r.label,
    image: (JSON.parse(r.images) as string[])[0] ?? DEFAULT_IMAGE,
    unitPrice: money(r.price),
    quantity: r.quantity,
    lineTotal: money(r.price * r.quantity),
    stock: r.stock,
  }));
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal.amount, 0);
  const shipping = shippingFor(subtotal);
  return {
    items,
    itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
    subtotal: money(subtotal),
    shipping: money(shipping),
    total: money(subtotal + shipping),
  };
}

export function outOfStock(variantId: string, available: number): ApiError {
  const message =
    available === 0 ? 'This item is out of stock.' : `Only ${available} left in stock.`;
  return new ApiError(409, 'OUT_OF_STOCK', message, { variantId, available });
}

/** Adds to a cart line, or creates it. Throws 409 when the total would exceed stock. */
export function addToCart(owner: string, variantId: string, quantity: number): void {
  const variant = db.prepare('SELECT stock FROM variants WHERE id = ?').get(variantId) as
    | { stock: number }
    | undefined;
  if (!variant) throw new ApiError(404, 'NOT_FOUND', 'That product option does not exist.');
  const existing = db
    .prepare('SELECT id, quantity FROM cart_items WHERE owner = ? AND variant_id = ?')
    .get(owner, variantId) as { id: string; quantity: number } | undefined;
  const wanted = (existing?.quantity ?? 0) + quantity;
  if (wanted > variant.stock) throw outOfStock(variantId, variant.stock);
  if (existing) {
    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(wanted, existing.id);
  } else {
    db.prepare(
      'INSERT INTO cart_items (id, owner, variant_id, quantity, added_at) VALUES (?, ?, ?, ?, ?)',
    ).run(newId('item'), owner, variantId, quantity, Date.now());
  }
}

/** Moves a guest cart into a customer's cart at login. Quantities add up, capped by stock. */
export function mergeCarts(fromOwner: string, toOwner: string): void {
  db.transaction(() => {
    const guestLines = db
      .prepare(
        `SELECT ci.variant_id, ci.quantity, ci.added_at, v.stock
         FROM cart_items ci JOIN variants v ON v.id = ci.variant_id WHERE ci.owner = ?`,
      )
      .all(fromOwner) as Array<{ variant_id: string; quantity: number; added_at: number; stock: number }>;
    for (const line of guestLines) {
      const existing = db
        .prepare('SELECT id, quantity FROM cart_items WHERE owner = ? AND variant_id = ?')
        .get(toOwner, line.variant_id) as { id: string; quantity: number } | undefined;
      const quantity = Math.min((existing?.quantity ?? 0) + line.quantity, line.stock);
      if (quantity <= 0) continue;
      if (existing) {
        db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(quantity, existing.id);
      } else {
        db.prepare(
          'INSERT INTO cart_items (id, owner, variant_id, quantity, added_at) VALUES (?, ?, ?, ?, ?)',
        ).run(newId('item'), toOwner, line.variant_id, quantity, line.added_at);
      }
    }
    db.prepare('DELETE FROM cart_items WHERE owner = ?').run(fromOwner);
  })();
}

// ---------- Orders ----------

interface OrderRow {
  id: string;
  customer_id: string;
  customer_email: string;
  status: OrderStatus;
  subtotal: number;
  shipping: number;
  total: number;
  shipping_address: string;
  card_last4: string;
  created_at: string;
}

interface OrderItemRow {
  order_id: string;
  product_id: string;
  variant_id: string;
  name: string;
  variant_label: string;
  unit_price: number;
  quantity: number;
}

const ORDER_SELECT = `
  SELECT o.id, o.customer_id, a.email AS customer_email, o.status, o.subtotal, o.shipping, o.total,
         o.shipping_address, o.card_last4, o.created_at
  FROM orders o JOIN accounts a ON a.id = o.customer_id`;

function toOrders(rows: OrderRow[]): Order[] {
  if (rows.length === 0) return [];
  const placeholders = rows.map(() => '?').join(',');
  const itemRows = db
    .prepare(
      `SELECT order_id, product_id, variant_id, name, variant_label, unit_price, quantity
       FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id`,
    )
    .all(...rows.map((r) => r.id)) as OrderItemRow[];
  const byOrder = new Map<string, OrderLine[]>();
  for (const i of itemRows) {
    const list = byOrder.get(i.order_id) ?? [];
    list.push({
      productId: i.product_id,
      variantId: i.variant_id,
      name: i.name,
      variantLabel: i.variant_label,
      unitPrice: money(i.unit_price),
      quantity: i.quantity,
      lineTotal: money(i.unit_price * i.quantity),
    });
    byOrder.set(i.order_id, list);
  }
  return rows.map((r) => ({
    id: r.id,
    customerId: r.customer_id,
    customerEmail: r.customer_email,
    status: r.status,
    items: byOrder.get(r.id) ?? [],
    subtotal: money(r.subtotal),
    shipping: money(r.shipping),
    total: money(r.total),
    shippingAddress: JSON.parse(r.shipping_address) as ShippingAddress,
    cardLast4: r.card_last4,
    createdAt: r.created_at,
  }));
}

export function orderById(id: string): Order | null {
  const row = db.prepare(`${ORDER_SELECT} WHERE o.id = ?`).get(id) as OrderRow | undefined;
  return row ? toOrders([row])[0]! : null;
}

export function ordersForCustomer(customerId: string): Order[] {
  const rows = db
    .prepare(`${ORDER_SELECT} WHERE o.customer_id = ? ORDER BY o.created_at DESC, o.id`)
    .all(customerId) as OrderRow[];
  return toOrders(rows);
}

export function allOrders(status?: OrderStatus): Order[] {
  const rows = (
    status
      ? db.prepare(`${ORDER_SELECT} WHERE o.status = ? ORDER BY o.created_at DESC, o.id`).all(status)
      : db.prepare(`${ORDER_SELECT} ORDER BY o.created_at DESC, o.id`).all()
  ) as OrderRow[];
  return toOrders(rows);
}

export interface OrderDraftLine {
  productId: string;
  variantId: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
}

/** Writes an order and its lines. Stock and carts are the caller's business. */
export function insertOrder(input: {
  customerId: string;
  status: OrderStatus;
  lines: OrderDraftLine[];
  shippingAddress: ShippingAddress;
  cardLast4: string;
  /** False when the order is written without touching stock. */
  stockTaken?: boolean;
  createdAt?: string;
}): string {
  const id = newId('ord');
  const subtotal = input.lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const shipping = shippingFor(subtotal);
  db.prepare(
    `INSERT INTO orders (id, customer_id, status, subtotal, shipping, total, shipping_address, card_last4, stock_taken, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.customerId,
    input.status,
    subtotal,
    shipping,
    subtotal + shipping,
    JSON.stringify(input.shippingAddress),
    input.cardLast4,
    input.stockTaken === false ? 0 : 1,
    input.createdAt ?? new Date().toISOString(),
  );
  const insertItem = db.prepare(
    `INSERT INTO order_items (order_id, product_id, variant_id, name, variant_label, unit_price, quantity)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const l of input.lines) {
    insertItem.run(id, l.productId, l.variantId, l.name, l.variantLabel, l.unitPrice, l.quantity);
  }
  return id;
}

/** Looks up the product details needed to turn variant ids into order lines. */
export function draftLines(items: Array<{ variantId: string; quantity: number }>): OrderDraftLine[] {
  const select = db.prepare(
    `SELECT p.id AS product_id, p.name, p.price, v.label
     FROM variants v JOIN products p ON p.id = v.product_id WHERE v.id = ?`,
  );
  return items.map((item) => {
    const row = select.get(item.variantId) as
      | { product_id: string; name: string; price: number; label: string }
      | undefined;
    if (!row) {
      throw new ApiError(422, 'VALIDATION_FAILED', 'Some fields need attention.', {
        fields: { items: `Unknown variant ${item.variantId}.` },
      });
    }
    return {
      productId: row.product_id,
      variantId: item.variantId,
      name: row.name,
      variantLabel: row.label,
      unitPrice: row.price,
      quantity: item.quantity,
    };
  });
}

/** Whether placing the order took stock, and so whether cancelling it gives stock back. */
export function orderTookStock(orderId: string): boolean {
  const row = db.prepare('SELECT stock_taken FROM orders WHERE id = ?').get(orderId) as
    | { stock_taken: number }
    | undefined;
  return row?.stock_taken === 1;
}

export const DEFAULT_ADDRESS: ShippingAddress = {
  fullName: 'Test Customer',
  line1: '1 Trailhead Road',
  city: 'Fernhill',
  postalCode: '00000',
  country: 'United States',
};
