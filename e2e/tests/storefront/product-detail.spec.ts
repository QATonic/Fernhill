import { test, expect } from '@playwright/test';

test('a product page shows what a customer needs before buying', async ({ page }) => {
  await page.goto('/products/kestrel-stove');

  // Independent facts: a wrong price should not hide a wrong stock badge.
  await expect.soft(page.getByRole('heading', { level: 1 }), 'name').toHaveText('Kestrel Stove');
  await expect.soft(page.getByTestId('price'), 'price').toHaveText('$64.00');
  await expect.soft(page.getByTestId('stock-status'), 'stock badge').toHaveText('Only 1 left');
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
});

test('the out-of-stock pack cannot be added from its page', async ({ page }) => {
  await page.goto('/products/tarn-45-pack');
  await expect(page.getByTestId('stock-status')).toHaveText('Out of stock');
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
});
