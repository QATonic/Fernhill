import { test, expect } from '@playwright/test';

test('home page shows the store tagline', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gear for the long way round');
});
