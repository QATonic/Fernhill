// Test controls: extra endpoints that let a test create exactly the state it needs.
// index.ts mounts this router only when FERNHILL_TEST_MODE=1. Without test mode,
// these paths do not exist.

import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { ORDER_STATUSES, type OrderStatus } from '../../shared/types.js';
import { config } from '../config.js';
import { db, resetDatabase } from '../db.js';
import { armFault, clearAllFaults, clearFaults, FAULT_NAMES, type FaultName } from '../faults.js';
import {
  ApiError,
  bodyOf,
  isNonNegativeInteger,
  isPositiveInteger,
  notFound,
  optionalString,
  validationError,
} from '../http.js';
import { clearTokens } from '../payments.js';
import { expireSessionsFor } from '../sessions.js';
import {
  addToCart,
  allCategories,
  createProduct,
  DEFAULT_ADDRESS,
  draftLines,
  insertOrder,
  orderById,
  productById,
  type NewVariant,
} from '../store.js';
import { closeOrderSockets } from '../ws.js';
import { createCustomer, MIN_PASSWORD_LENGTH } from './auth.js';

export const TEST_KEY_HEADER = 'x-fernhill-test-key';

const requireTestKey: RequestHandler = (req, _res, next) => {
  const given = Buffer.from(String(req.headers[TEST_KEY_HEADER] ?? ''));
  const expected = Buffer.from(config.testKey ?? '');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw new ApiError(401, 'TEST_KEY_REQUIRED', `Send the test key in the ${TEST_KEY_HEADER} header.`);
  }
  next();
};

export const testControlsRouter = Router();
testControlsRouter.use(requireTestKey);

interface ItemInput {
  variantId: string;
  quantity: number;
}

/** Reads [{ variantId, quantity }] or records a field error. */
function readItems(value: unknown, field: string, fields: Record<string, string>): ItemInput[] {
  if (!Array.isArray(value) || value.length === 0) {
    fields[field] = 'Give a list of { variantId, quantity }.';
    return [];
  }
  const items: ItemInput[] = [];
  for (const raw of value as Array<Record<string, unknown>>) {
    const quantity = raw?.quantity ?? 1;
    if (typeof raw?.variantId !== 'string' || !isPositiveInteger(quantity)) {
      fields[field] = 'Each item needs a variantId and a quantity of 1 or more.';
      return [];
    }
    items.push({ variantId: raw.variantId, quantity });
  }
  return items;
}

function readStatus(value: unknown, field: string, fields: Record<string, string>): OrderStatus {
  if (value === undefined) return 'paid';
  if (!ORDER_STATUSES.includes(value as OrderStatus)) {
    fields[field] = `Status must be one of: ${ORDER_STATUSES.join(', ')}.`;
    return 'paid';
  }
  return value as OrderStatus;
}

// An ISO 8601 time with Z or an offset, such as 2026-10-02T10:00:00Z, stored as UTC.
// A time without an offset would be read in the server's time zone, so it is refused.
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

function readCreatedAt(value: unknown, field: string, fields: Record<string, string>): string | undefined {
  if (value === undefined) return undefined;
  const time = typeof value === 'string' && ISO_TIME.test(value) ? new Date(value) : undefined;
  if (!time || Number.isNaN(time.getTime())) {
    fields[field] = 'Give the time as an ISO 8601 string with Z or an offset, such as 2026-10-02T10:00:00Z.';
    return undefined;
  }
  return time.toISOString();
}

function existingCustomer(id: unknown): { id: string } {
  const row =
    typeof id === 'string'
      ? (db.prepare("SELECT id FROM accounts WHERE id = ? AND role = 'customer'").get(id) as
          | { id: string }
          | undefined)
      : undefined;
  if (!row) throw notFound('That customer does not exist.');
  return row;
}

/** An order written straight into the database. It does not take stock or charge a card. */
function writeOrder(customerId: string, items: ItemInput[], status: OrderStatus, createdAt?: string): string {
  return insertOrder({
    customerId,
    status,
    lines: draftLines(items),
    shippingAddress: DEFAULT_ADDRESS,
    cardLast4: '4242',
    stockTaken: false,
    createdAt,
  });
}

// ---------- Customers ----------

testControlsRouter.post('/customers', (req, res) => {
  const body = bodyOf(req);
  const fields: Record<string, string> = {};
  const unique = randomBytes(5).toString('hex');
  const name = optionalString(body.name) ?? 'Test Customer';
  const email = (optionalString(body.email) ?? `customer-${unique}@fernhill.test`).toLowerCase();
  const password = optionalString(body.password) ?? `pw-${randomBytes(9).toString('base64url')}`;
  if (password.length < MIN_PASSWORD_LENGTH) {
    fields.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  const cart = body.cart === undefined ? [] : readItems(body.cart, 'cart', fields);
  const orderInputs: Array<{ items: ItemInput[]; status: OrderStatus; createdAt?: string }> = [];
  if (body.orders !== undefined) {
    if (!Array.isArray(body.orders)) fields.orders = 'Give a list of { items, status, createdAt }.';
    for (const raw of (Array.isArray(body.orders) ? body.orders : []) as Array<Record<string, unknown>>) {
      orderInputs.push({
        items: readItems(raw?.items, 'orders', fields),
        status: readStatus(raw?.status, 'orders', fields),
        createdAt: readCreatedAt(raw?.createdAt, 'orders', fields),
      });
    }
  }
  if (Object.keys(fields).length > 0) throw validationError(fields);

  const result = db.transaction(() => {
    const account = createCustomer({ name, email, password });
    for (const item of cart) addToCart(account.id, item.variantId, item.quantity);
    const orderIds = orderInputs.map((o) => writeOrder(account.id, o.items, o.status, o.createdAt));
    return { account, orderIds };
  })();

  res.status(201).json({
    id: result.account.id,
    email: result.account.email,
    name: result.account.name,
    password,
    orderIds: result.orderIds,
  });
});

testControlsRouter.delete('/customers/:id', (req, res) => {
  const customer = existingCustomer(req.params.id);
  const orderIds = db.prepare('SELECT id FROM orders WHERE customer_id = ?').all(customer.id) as Array<{
    id: string;
  }>;
  db.transaction(() => {
    db.prepare('DELETE FROM cart_items WHERE owner = ?').run(customer.id);
    // Orders, order lines and sessions go with the account (ON DELETE CASCADE).
    db.prepare('DELETE FROM accounts WHERE id = ?').run(customer.id);
  })();
  clearFaults(customer.id);
  for (const { id } of orderIds) closeOrderSockets(id);
  res.status(204).end();
});

// ---------- Products ----------

testControlsRouter.post('/products', (req, res) => {
  const body = bodyOf(req);
  const fields: Record<string, string> = {};
  const unique = randomBytes(4).toString('hex');
  const name = optionalString(body.name) ?? `Test Product ${unique}`;
  const categoryId = optionalString(body.categoryId) ?? 'cat_cookware';
  if (!allCategories().some((c) => c.id === categoryId)) fields.categoryId = 'Unknown category.';

  let price = 2500;
  if (body.price !== undefined) {
    const amount = (body.price as { amount?: unknown } | null)?.amount;
    if (isNonNegativeInteger(amount)) price = amount;
    else fields.price = 'Give the price as { amount, currency } with a whole amount in cents.';
  }
  if (body.stock !== undefined && !isNonNegativeInteger(body.stock)) {
    fields.stock = 'Stock must be a whole number of 0 or more.';
  }
  let variants: NewVariant[] = [{ label: 'One size', stock: (body.stock as number | undefined) ?? 10 }];
  if (body.variants !== undefined) {
    const list = Array.isArray(body.variants) ? (body.variants as Array<Record<string, unknown>>) : [];
    variants = [];
    for (const raw of list) {
      const label = optionalString(raw?.label);
      if (!label || !isNonNegativeInteger(raw.stock)) {
        fields.variants = 'Each variant needs a label and a stock of 0 or more.';
        break;
      }
      variants.push({
        label,
        color: optionalString(raw.color) ?? null,
        size: optionalString(raw.size) ?? null,
        stock: raw.stock,
      });
    }
    if (variants.length === 0) fields.variants ??= 'Give at least one variant.';
  }
  if (Object.keys(fields).length > 0) throw validationError(fields);

  const product = createProduct({
    name,
    slug: optionalString(body.slug),
    description: optionalString(body.description) ?? 'Created by a test.',
    categoryId,
    price,
    // Left out of storefront listings unless asked for, so that other tests which
    // count search results are not disturbed. The product page still opens by its URL.
    published: body.published === true,
    variants,
  });
  res.status(201).json(product);
});

testControlsRouter.delete('/products/:id', (req, res) => {
  const product = productById(String(req.params.id));
  if (!product) throw notFound('That product does not exist.');
  // Unlike the admin API, this deletes even when the product is on an order.
  // Order lines keep their own copy of the name and price.
  db.prepare('DELETE FROM products WHERE id = ?').run(product.id);
  res.status(204).end();
});

// ---------- Orders ----------

testControlsRouter.post('/orders', (req, res) => {
  const body = bodyOf(req);
  const fields: Record<string, string> = {};
  const items = readItems(body.items, 'items', fields);
  const status = readStatus(body.status, 'status', fields);
  const createdAt = readCreatedAt(body.createdAt, 'createdAt', fields);
  if (typeof body.customerId !== 'string') fields.customerId = 'Give the customer id.';
  if (Object.keys(fields).length > 0) throw validationError(fields);
  const customer = existingCustomer(body.customerId);
  const orderId = db.transaction(() => writeOrder(customer.id, items, status, createdAt))();
  res.status(201).json(orderById(orderId));
});

// ---------- Sessions ----------

testControlsRouter.post('/sessions/expire', (req, res) => {
  const customer = existingCustomer(bodyOf(req).customerId);
  res.json({ expired: expireSessionsFor(customer.id) });
});

// ---------- Faults ----------

testControlsRouter.post('/faults', (req, res) => {
  const body = bodyOf(req);
  const fields: Record<string, string> = {};
  if (!FAULT_NAMES.includes(body.fault as FaultName)) {
    fields.fault = `Fault must be one of: ${FAULT_NAMES.join(', ')}.`;
  }
  if (body.delayMs !== undefined && !isNonNegativeInteger(body.delayMs)) {
    fields.delayMs = 'delayMs must be a whole number of 0 or more.';
  }
  if (body.times !== undefined && !isPositiveInteger(body.times)) {
    fields.times = 'times must be a whole number of 1 or more.';
  }
  if (typeof body.customerId !== 'string') fields.customerId = 'Give the customer id.';
  if (Object.keys(fields).length > 0) throw validationError(fields);

  const customer = existingCustomer(body.customerId);
  const fault = body.fault as FaultName;
  armFault(customer.id, fault, {
    delayMs: body.delayMs as number | undefined,
    times: body.times as number | undefined,
  });
  res.status(201).json({ customerId: customer.id, fault });
});

testControlsRouter.delete('/faults', (req, res) => {
  const fromQuery = req.query.customerId;
  const fromBody = (req.body as { customerId?: unknown } | undefined)?.customerId;
  const customerId = typeof fromQuery === 'string' ? fromQuery : fromBody;
  if (typeof customerId !== 'string') throw validationError({ customerId: 'Give the customer id.' });
  clearFaults(customerId);
  res.status(204).end();
});

// ---------- Reset ----------

// Run-level: this wipes every test's data, not only the caller's.
testControlsRouter.post('/reset', (_req, res) => {
  closeOrderSockets();
  clearAllFaults();
  clearTokens();
  resetDatabase();
  res.status(204).end();
});
