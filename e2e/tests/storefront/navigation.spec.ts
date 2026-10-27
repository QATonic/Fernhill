import { test, expect } from '@playwright/test';

test('the main navigation opens a category', async ({ page }) => {
  await page.goto('/');

  // Hold the carousel on its "Shop packs" slide, so two links contain "Packs".
  await page.getByRole('button', { name: 'Pause carousel' }).click();
  await page.getByRole('button', { name: 'Next slide' }).click();

  // Scoped to the header: the customer is choosing from the main navigation.
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Packs' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Packs');
});
