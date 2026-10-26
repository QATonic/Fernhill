import { test, expect } from '@playwright/test';

test('a product can be added to the cart from the results page', async ({ page }) => {
  await page.goto('/search?category=packs');

  const card = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Wren 12 Hip Pack' }),
  });
  await card.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Cart, 1 item' }).click();

  // $49.00 plus $9.00 shipping.
  await expect(page.getByTestId('cart-total')).toHaveText('$58.00');
});
