import { test, expect } from '@playwright/test';

test('the main navigation opens a category', async ({ page }) => {
  await page.goto('/');

  // Scoped to the header: the carousel's "Shop packs" link also contains "Packs".
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Packs' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Packs');
});
