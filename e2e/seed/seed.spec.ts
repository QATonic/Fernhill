import { test, expect } from '../fixtures';

// Where an agent starts, and the pattern its tests follow: the suite's fixtures, one claim, one check.
test('a guest opens the store', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
