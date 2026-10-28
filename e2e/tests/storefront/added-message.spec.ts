import { test, expect } from '@playwright/test';

test('adding a product announces it, then the message goes', async ({ page }) => {
  await page.goto('/products/folding-spork');
  await page.getByRole('button', { name: 'Add to cart' }).click();

  const message = page.getByRole('status').getByText('Added Folding Spork to cart');
  await expect(message).toBeVisible();
  // Fernhill keeps the message for 4 s (STATUS_MESSAGE_MS); 5 s leaves too little margin.
  await expect(message).toBeHidden({ timeout: 8_000 });
});
