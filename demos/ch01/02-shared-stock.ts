// Demo 2: state. Two small "tests" that share the store's data.
//
//   node 02-shared-stock.ts                both tests use the seed's Kestrel Stove (stock 1)
//   node 02-shared-stock.ts --own-product  each test creates a stove of its own
//
// Needs Fernhill in test mode and FERNHILL_TEST_KEY set. Without --own-product this
// demo uses up seed stock on purpose; put it back afterwards with: npm run reset

import { chromium, type Browser } from 'playwright';
import {
  FERNHILL_URL,
  buyThroughApi,
  createProduct,
  deleteProduct,
  errorText,
  seedProduct,
  type Product,
} from './fernhill.ts';

const ownProduct = process.argv.includes('--own-product');

/** The stove a test uses: the shared seed product, or a fresh one of its own. */
async function stoveFor(testName: string): Promise<Product> {
  return ownProduct ? createProduct(`Demo Stove for ${testName}`, 1) : seedProduct('kestrel-stove');
}

/** Test A: a shopper can put the stove in their cart. Runs in a fresh browser context. */
async function addToCart(browser: Browser): Promise<void> {
  const stove = await stoveFor('A');
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto(`${FERNHILL_URL}/products/${stove.slug}`);
    console.log('    page says:', await page.getByTestId('stock-status').textContent());
    await page.getByRole('button', { name: 'Add to cart' }).click({ timeout: 3000 });
    await page.getByRole('link', { name: 'Cart, 1 item' }).waitFor({ timeout: 3000 });
  } finally {
    await context.close();
    if (ownProduct) await deleteProduct(stove);
  }
}

/** Test B: a customer can buy the stove. Uses the API, as a test on another machine might. */
async function buy(): Promise<void> {
  const stove = await stoveFor('B');
  try {
    await buyThroughApi(stove);
  } finally {
    if (ownProduct) await deleteProduct(stove);
  }
}

const browser = await chromium.launch();
try {
  console.log(ownProduct ? 'Each test uses its own stove.' : "Both tests use the seed's Kestrel Stove.");
  const tests: Array<[string, () => Promise<void>]> = [
    ['A: add the stove to the cart', () => addToCart(browser)],
    ['B: buy the stove', () => buy()],
  ];
  for (const [name, test] of tests) {
    try {
      await test();
      console.log(`  PASS  ${name}`);
    } catch (error) {
      console.log(`  FAIL  ${name}`);
      console.log(errorText(error).replace(/^/gm, '        '));
      process.exitCode = 1;
    }
  }
} finally {
  await browser.close();
}
