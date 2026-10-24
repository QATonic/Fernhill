// Settings and helpers shared by the Chapter 1 demos. The demos themselves stay
// short; the plumbing for talking to Fernhill's API lives here.

export const FERNHILL_URL = process.env.FERNHILL_URL ?? 'http://localhost:3000';
export const PAYMENTS_URL = process.env.PAYMENTS_URL ?? 'http://localhost:3001';
const TEST_KEY_HEADER = 'x-fernhill-test-key';

/** The key the app was started with. Only the demos that use test controls need it. */
export function testKey(): string {
  const key = process.env.FERNHILL_TEST_KEY;
  if (!key) {
    console.error('Set FERNHILL_TEST_KEY to the value in the app\'s .env file.');
    process.exit(1);
  }
  return key;
}

/** Playwright's error text without the terminal colour codes. */
export function errorText(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1b\[[0-9;]*m/g, '').trimEnd();
}

// ---------- Talking to the API ----------

export interface Product {
  id: string;
  slug: string;
  variants: Array<{ id: string }>;
}

/** Checks the shape of a product before the demo relies on it. */
function isProduct(value: unknown): value is Product {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.slug === 'string' &&
    Array.isArray(v.variants) &&
    v.variants.length > 0 &&
    v.variants.every((x: unknown) => typeof (x as { id?: unknown })?.id === 'string')
  );
}

async function call(url: string, method: string, body?: unknown, cookie?: string): Promise<unknown> {
  const headers: Record<string, string> = {};
  if (url.includes('/api/test/')) headers[TEST_KEY_HEADER] = testKey();
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${new URL(url).pathname} answered ${response.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

/** Reads string fields from an API answer, or fails with a clear message. */
function strings<K extends string>(value: unknown, keys: K[], what: string): Record<K, string> {
  const record = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  for (const key of keys) {
    if (typeof record[key] !== 'string') throw new Error(`The API did not return ${what}.`);
  }
  return record as Record<K, string>;
}

function asProduct(value: unknown): Product {
  if (!isProduct(value)) throw new Error('The API did not return a product.');
  return value;
}

/** A seed product, read only. */
export async function seedProduct(slug: string): Promise<Product> {
  return asProduct(await call(`${FERNHILL_URL}/api/products/${slug}`, 'GET'));
}

/** A product of the caller's own, through a test control. Not listed in the store. */
export async function createProduct(name: string, stock: number): Promise<Product> {
  return asProduct(await call(`${FERNHILL_URL}/api/test/products`, 'POST', { name, stock }));
}

export async function deleteProduct(product: Product): Promise<void> {
  await call(`${FERNHILL_URL}/api/test/products/${product.id}`, 'DELETE');
}

/**
 * Buys one unit of a product the way a test on another machine might: create a
 * customer with the item already in their cart, log in, pay with a test card, and
 * delete the customer again. Says which step failed if one does.
 */
export async function buyThroughApi(product: Product): Promise<void> {
  const variantId = product.variants[0]?.id;
  let customer: Record<'id' | 'email' | 'password', string>;
  try {
    const answer = await call(`${FERNHILL_URL}/api/test/customers`, 'POST', {
      cart: [{ variantId, quantity: 1 }],
    });
    customer = strings(answer, ['id', 'email', 'password'], 'a customer');
  } catch (error) {
    throw new Error(`setting up a customer with the item in their cart failed: ${errorText(error)}`);
  }
  try {
    const login = await fetch(`${FERNHILL_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: customer.email, password: customer.password }),
    });
    const cookie = login.headers.getSetCookie().find((c) => c.startsWith('fernhill_session='))?.split(';')[0];
    if (!login.ok || !cookie) throw new Error(`logging in failed with status ${login.status}`);
    const card = strings(
      await call(`${PAYMENTS_URL}/tokenize`, 'POST', { name: 'Demo', number: '4242424242424242', expiry: '12/30', cvc: '123' }),
      ['token'],
      'a card token',
    );
    const address = { fullName: 'Demo', line1: '1 Trailhead Road', city: 'Fernhill', postalCode: '00000', country: 'Canada' };
    await call(`${FERNHILL_URL}/api/orders`, 'POST', { shippingAddress: address, paymentToken: card.token }, cookie);
  } finally {
    await call(`${FERNHILL_URL}/api/test/customers/${customer.id}`, 'DELETE');
  }
}
