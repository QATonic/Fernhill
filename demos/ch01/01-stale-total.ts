// Demo 1: timing. Reads the cart total once, too early, then retries by hand.
// Needs Fernhill running. Test mode is not needed.

import { chromium } from 'playwright';
import { FERNHILL_URL } from './fernhill.ts';

const browser = await chromium.launch();
const page = await browser.newPage();

try {
  // Put one spork in the cart, as a guest.
  await page.goto(`${FERNHILL_URL}/products/folding-spork`);
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Cart, 1 item' }).click();

  const total = page.getByTestId('cart-total');
  console.log('Total with 1 spork:        ', await total.textContent());

  // Change the quantity to 4. The page recalculates the total a moment later.
  await page.getByLabel('Quantity of Folding Spork').fill('4');
  console.log('Total read straight away:  ', await total.textContent());

  // A hand-written retry loop: read again until the expected value appears,
  // and fail if it has not appeared after 5 seconds.
  const expected = '$57.00';
  const started = Date.now();
  let seen = await total.textContent();
  while (seen !== expected && Date.now() - started < 5000) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    seen = await total.textContent();
  }
  console.log(`Total after ${Date.now() - started} ms of retrying:`, seen);
  if (seen !== expected) {
    console.log(`FAIL: expected ${expected}`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
