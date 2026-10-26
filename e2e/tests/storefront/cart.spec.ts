import { test, expect } from '@playwright/test';

test('cart total follows a quantity change', async ({ page }) => {
  await page.goto('/products/folding-spork');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Cart, 1 item' }).click();

  await page.getByLabel('Quantity of Folding Spork').fill('4');

  // 4 sporks at $12.00, plus $9.00 shipping.
  await expect(page.getByTestId('cart-total')).toHaveText('$57.00');
});
