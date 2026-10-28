import { test, expect } from '@playwright/test';

test('a cart line can be changed from the keyboard and removed', async ({ page }) => {
  await page.goto('/products/folding-spork');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('link', { name: 'Cart, 1 item' })).toBeVisible();

  await page.goto('/products/titanium-mug-450');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Cart, 2 items' }).click();

  // A customer using the keyboard raises the spork's quantity with the arrow key.
  await page.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
  await page.getByRole('button', { name: 'Remove Titanium Mug 450' }).click();

  await expect(page.getByTestId('cart-line')).toHaveCount(1);
  // 2 sporks at $12.00, plus $9.00 shipping.
  await expect(page.getByTestId('cart-total')).toHaveText('$33.00');
});
