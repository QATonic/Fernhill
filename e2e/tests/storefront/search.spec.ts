import { test, expect } from '@playwright/test';

test('search from the header lists matching products', async ({ page }) => {
  await page.goto('/');

  const search = page.getByRole('searchbox', { name: 'Search products' });
  await search.fill('spork');
  await search.press('Enter');

  await expect(page).toHaveURL(/\/search\?q=spork/);
  await expect(page.getByRole('heading', { name: 'Folding Spork' })).toBeVisible();
});
