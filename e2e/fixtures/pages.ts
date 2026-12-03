// The test's own page, set up: the cart filled, the payment frame stubbed, a scan ready
// (Chapters 8, 13 and 17).
import AxeBuilder from '@axe-core/playwright';
import { test as base } from '@playwright/test';
import { FernhillApi } from '../api/fernhill-api';
import { aCard, type CardData } from '../data/payments';
import { line, type TestProduct } from '../data/products';
import { expect } from './matchers';
import { test as run } from './run';

interface PageFixtures {
  cartPage: import('@playwright/test').Page;
  stubPaymentFrame: (card?: CardData) => Promise<void>;
  makeAxeBuilder: () => AxeBuilder;
}

export const test = run.extend<PageFixtures>({
  // Replaces the payment frame on the test's page with a stub that hands the page a new
  // real token for the card each time the frame loads, in the message the frame sends.
  // The tokens come from the payments server, so the order the page places is real.
  // Chapter 14 tests the frame itself.
  stubPaymentFrame: async ({ page }, use) => {
    await use(async (card = aCard()) => {
      await page.route('**/frame?*', async (route) => {
        const tokenized = await new FernhillApi(page.request).tokenize(card);
        if (tokenized.status() !== 201) {
          await route.abort();
          base.abort(`The payments server refused the card: ${await tokenized.text()}`);
        }
        const message = { type: 'fernhill:payment-token', ...(await tokenized.json()) };
        await route.fulfill({
          contentType: 'text/html',
          body: `<script>parent.postMessage(${JSON.stringify(message)}, new URLSearchParams(location.search).get('parentOrigin'));</script>`,
        });
      });
    });
  },

  // A scan of the test's own page, limited to WCAG 2.2 A and AA. Scan the page in the state
  // under test: axe checks only what is in the page when it runs. The name is the one
  // Playwright's accessibility guide uses; unlike makeProduct, it makes nothing to delete.
  // options() replaces every earlier choice, these tags included, and each disableRules()
  // replaces the last: a test that calls either undoes what the fixture chose.
  makeAxeBuilder: async ({ page }, use) => {
    await use(() => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']));
  },

  // The test's own page, on the cart, holding one of each product in cartProducts.
  // page.request shares the page's cookies, so the cart it fills is the page's own.
  cartPage: async ({ page, cartProducts }, use) => {
    for (const slug of cartProducts) {
      const found = await page.request.get<TestProduct>(`/api/products/${slug}`);
      expect(found.status(), `No product ${slug} in cartProducts: ${await found.text()}`).toBe(200);
      const product = await found.json();
      const added = await page.request.post('/api/cart/items', { data: line(product) });
      expect(added.status(), await added.text()).toBe(201);
    }
    await page.goto('/cart');
    await use(page);
  },
});
