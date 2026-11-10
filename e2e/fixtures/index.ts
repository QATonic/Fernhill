import path from 'node:path';
import {
  test as base,
  expect as baseExpect,
  type APIRequest,
  type APIRequestContext,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';
import { Header } from '../components/header';
import type { OrderSummary } from '../components/order-summary';

// An amount as the page shows it, such as "$1,234.50", in cents.
function cents(text: string | null): number {
  return Math.round(Number((text ?? '').replace(/[^0-9.]/g, '')) * 100);
}

// Playwright's expect, with the suite's own matchers.
export const expect = baseExpect.extend({
  // An order summary whose subtotal and shipping add up to its total. Fernhill draws the
  // three amounts together, but they are read one at a time and a save can land between
  // two reads, so they are read again until they give the answer expected. The amounts
  // before a change add up too: check first what only the change makes true.
  async toAddUp(summary: OrderSummary, options: { timeout?: number } = {}) {
    const amount = async (field: Locator) => cents(await field.textContent());
    let read: { subtotal: number; shipping: number; total: number } | undefined;
    try {
      await baseExpect(async () => {
        read = {
          subtotal: await amount(summary.subtotal),
          shipping: await amount(summary.shipping),
          total: await amount(summary.total),
        };
        // Under .not, wait for the amounts to disagree instead.
        baseExpect(read.subtotal + read.shipping === read.total).toBe(!this.isNot);
      }).toPass({ timeout: options.timeout ?? this.timeout });
    } catch {
      // Reported below, with the amounts read last.
    }
    if (!read) {
      // Nothing to check fails with and without .not.
      return { name: 'toAddUp', pass: this.isNot, message: () => `Found no amounts to read in ${summary.root}` };
    }
    const { subtotal, shipping, total } = read;
    return {
      name: 'toAddUp',
      pass: subtotal + shipping === total,
      message: () =>
        `Expected subtotal ${subtotal} and shipping ${shipping} ${this.isNot ? 'not ' : ''}to add up to total ${total}, in cents`,
    };
  },
});

// What the test controls return for a product. Only the fields the suite reads.
export interface TestProduct {
  id: string;
  slug: string;
  name: string;
}

// What the test controls return for a customer. Only the fields the suite reads.
export interface TestCustomer {
  id: string;
  email: string;
  password: string;
}

// A seeded staff account. Its password comes from the environment.
export interface StaffAccount {
  email: string;
  password: string;
}

// Values the config, or a group with test.use(), can set. The setup project makes the
// saved sessions from the staff accounts, so set them in the config's top-level use.
export interface FernhillOptions {
  adminAccount: StaffAccount;
  supportAccount: StaffAccount;
  cartProducts: string[];
}

interface FernhillFixtures {
  adminPage: Page;
  supportPage: Page;
  customerPage: Page;
  cartPage: Page;
  secondRole: (role: 'admin' | 'support') => Promise<Page>;
  ownProduct: TestProduct;
  ownCustomer: TestCustomer;
}

interface FernhillWorkerFixtures {
  testControls: APIRequestContext;
}

// Where setup/auth.setup.ts saves each staff session, once per run.
export function sessionFile(role: 'admin' | 'support'): string {
  return path.join(__dirname, '..', '.auth', `${role}.json`);
}

// Loads a saved session into the test's own context and checks that it still logs
// the page in. If it does not, the test stops here and says why, instead of
// failing later on a page it never reached.
export async function startSavedSession(page: Page, role: 'admin' | 'support') {
  await page.context().setStorageState(sessionFile(role));
  const me = await page.request.get('/api/auth/me');
  expect(
    me.status(),
    `The saved ${role} session does not log in. Did a test log out? Is the file from an earlier run, or has its cookie expired?`,
  ).toBe(200);
}

// After a staff test: asks the server, with nothing but the saved cookie, whether the
// session still logs in. A logout, or a login sent with that cookie, ends the session
// for every test that holds it, so the test that did it fails here, by name.
async function checkSavedSession(request: APIRequest, role: 'admin' | 'support') {
  const saved = await request.newContext({ storageState: sessionFile(role) });
  // An expired cookie is dropped on loading, so first rule out the file's own clock.
  const { cookies } = await saved.storageState();
  const me = await saved.get('/api/auth/me');
  await saved.dispose();
  expect(
    cookies.length,
    `The saved ${role} session's cookie expired during this test. Keep the run shorter than the session lifetime.`,
  ).toBeGreaterThan(0);
  expect(
    me.status(),
    `This test ended the saved ${role} session. A test that logs out, or logs in again, needs a session of its own.`,
  ).toBe(200);
}

export const test = base.extend<FernhillOptions & FernhillFixtures, FernhillWorkerFixtures>({
  // playwright.config.ts sets both accounts, with passwords from the environment.
  adminAccount: [{ email: '', password: '' }, { option: true }],
  supportAccount: [{ email: '', password: '' }, { option: true }],
  cartProducts: [[], { option: true }],

  // One request context per worker for the test controls. It holds no state
  // a test could change: just the base URL and the test key header.
  testControls: [
    async ({ playwright }, use, workerInfo) => {
      const controls = await playwright.request.newContext({
        baseURL: workerInfo.project.use.baseURL,
        // No cookies. A request context made during a test takes that test's context
        // options, a saved session among them, unless it says otherwise.
        storageState: { cookies: [], origins: [] },
        // required() in the config has already stopped a run without the key.
        extraHTTPHeaders: { 'x-fernhill-test-key': process.env.FERNHILL_TEST_KEY! },
      });
      await use(controls);
      await controls.dispose();
    },
    { scope: 'worker' },
  ],

  // A product this test owns. Unpublished, so the store's listings and search never
  // show it; the admin products table does, so admin specs name rows, never count them.
  ownProduct: async ({ testControls }, use) => {
    // Fernhill names it "Test Product" and a random suffix, priced at $25.00.
    const response = await testControls.post('/api/test/products', { data: {} });
    expect(response.status()).toBe(201);
    const product = (await response.json()) as TestProduct;
    await use(product);
    // Teardown: runs after the test, passed or failed. A 404 means the test
    // deleted the product itself.
    const deleted = await testControls.delete(`/api/test/products/${product.id}`);
    expect([204, 404]).toContain(deleted.status());
  },

  // A customer this test owns, deleted after it with their cart, orders and sessions.
  ownCustomer: async ({ testControls }, use) => {
    const response = await testControls.post('/api/test/customers', { data: {} });
    expect(response.status()).toBe(201);
    const customer = (await response.json()) as TestCustomer;
    await use(customer);
    const deleted = await testControls.delete(`/api/test/customers/${customer.id}`);
    expect([204, 404]).toContain(deleted.status());
  },

  // The test's own page, starting from the admin session the setup project saved.
  adminPage: async ({ page, playwright }, use) => {
    await startSavedSession(page, 'admin');
    await use(page);
    await checkSavedSession(playwright.request, 'admin');
  },

  // The same for the read-only support account.
  supportPage: async ({ page, playwright }, use) => {
    await startSavedSession(page, 'support');
    await use(page);
    await checkSavedSession(playwright.request, 'support');
  },

  // The test's own page, logged in as the test's own customer through the API.
  // page.request shares the page's cookies, so the page is logged in too.
  customerPage: async ({ page, ownCustomer }, use) => {
    const response = await page.request.post('/api/auth/login', {
      data: { email: ownCustomer.email, password: ownCustomer.password },
    });
    expect(response.status()).toBe(200);
    await use(page);
  },

  // A staff role's page in a browser context of its own, beside the test's own page.
  // Its contexts close after the test, and each saved session it used is checked.
  secondRole: async ({ browser, playwright }, use) => {
    const opened: { role: 'admin' | 'support'; context: BrowserContext }[] = [];
    await use(async (role) => {
      const context = await browser.newContext();
      opened.push({ role, context });
      const page = await context.newPage();
      await startSavedSession(page, role);
      return page;
    });
    for (const { role, context } of opened) {
      await context.close();
      await checkSavedSession(playwright.request, role);
    }
  },

  // The test's own page, on the cart, holding one of each product in cartProducts.
  cartPage: async ({ page, cartProducts }, use) => {
    for (const [index, slug] of cartProducts.entries()) {
      const count = index + 1;
      await page.goto(`/products/${slug}`);
      await page.getByRole('button', { name: 'Add to cart' }).click();
      await expect(new Header(page).cartLink(count)).toBeVisible();
    }
    await page.goto('/cart');
    await use(page);
  },
});

export type { Locator, Page };
