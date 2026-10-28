import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/products/folding-spork');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('link', { name: 'Cart, 1 item' })).toBeVisible();
  await page.goto('/products/titanium-mug-450');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Cart, 2 items' }).click();
});

test('the total settles after a quantity change', async ({ page }) => {
  const summary = page.getByRole('region', { name: 'Order summary' });
  await expect(page.getByTestId('cart-total')).toHaveText('$50.00');

  await page.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
  // 2 sporks at $12.00 and a mug at $29.00, plus $9.00 shipping.
  await expect(page.getByTestId('cart-total')).toHaveText('$62.00');
  // Checked after the new total, so it cannot pass before the edit starts.
  await expect(summary).toHaveAttribute('aria-busy', 'false');
  await expect(summary).toContainText('Add $97.00 more for free shipping.');
});

test('the server holds the same total as the page', async ({ page }) => {
  await page.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
  await expect(page.getByTestId('cart-total')).toHaveText('$62.00');

  // page.request sends the same cookies as the page, so it reads this test's cart.
  await expect
    .poll(
      async () => {
        const response = await page.request.get('/api/cart');
        const cart = await response.json();
        return cart.total.amount;
      },
      { message: 'server-side cart total, in cents' },
    )
    .toBe(6200);
});

test('subtotal and shipping add up to the total', async ({ page }) => {
  await page.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
  const cents = (text: string | null) => Math.round(Number((text ?? '').replace(/[^0-9.]/g, '')) * 100);

  // Three values read together, retried as one until they agree.
  await expect(async () => {
    const subtotal = cents(await page.getByTestId('cart-subtotal').textContent());
    const shipping = cents(await page.getByTestId('cart-shipping').textContent());
    const total = cents(await page.getByTestId('cart-total').textContent());
    expect(subtotal).toBe(5300);
    expect(subtotal + shipping).toBe(total);
  }).toPass({ timeout: 5_000 });
});
