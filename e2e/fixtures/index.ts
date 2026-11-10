import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';

// What the test controls return for a product. Only the fields the suite reads.
export interface TestProduct {
  id: string;
  slug: string;
  name: string;
}

// Values a project in the config, or a group with test.use(), can set.
export interface FernhillOptions {
  adminAccount: { email: string; password: string };
  cartProducts: string[];
}

interface FernhillFixtures {
  adminPage: Page;
  cartPage: Page;
  ownProduct: TestProduct;
}

interface FernhillWorkerFixtures {
  testControls: APIRequestContext;
}

export const test = base.extend<FernhillOptions & FernhillFixtures, FernhillWorkerFixtures>({
  // playwright.config.ts sets the account, with the password from ADMIN_PASSWORD.
  adminAccount: [{ email: '', password: '' }, { option: true }],
  cartProducts: [[], { option: true }],

  // One request context per worker for the test controls. It holds no state
  // a test could change: just the base URL and the test key header.
  testControls: [
    async ({ playwright }, use, workerInfo) => {
      const controls = await playwright.request.newContext({
        baseURL: workerInfo.project.use.baseURL,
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

  // The test's own page, logged in as the admin through the form.
  // Chapter 9 replaces the form with a saved session; the tests do not change.
  adminPage: async ({ page, adminAccount }, use) => {
    if (!adminAccount.password) {
      throw new Error('adminAccount has no password. Set it in playwright.config.ts from ADMIN_PASSWORD.');
    }
    await page.goto('/login');
    await page.getByLabel('Email').fill(adminAccount.email);
    await page.getByLabel('Password').fill(adminAccount.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
    await use(page);
  },

  // The test's own page, on the cart, holding one of each product in cartProducts.
  cartPage: async ({ page, cartProducts }, use) => {
    for (const [index, slug] of cartProducts.entries()) {
      const count = index + 1;
      await page.goto(`/products/${slug}`);
      await page.getByRole('button', { name: 'Add to cart' }).click();
      await expect(page.getByRole('link', { name: `Cart, ${count} item${count === 1 ? '' : 's'}` })).toBeVisible();
    }
    await page.goto('/cart');
    await use(page);
  },
});

export { expect };
