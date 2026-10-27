import { test, expect } from '@playwright/test';

test('the category filter narrows the results to packs', async ({ page }) => {
  await page.goto('/search');

  // Scoped to the filters form: the fields and buttons below are the ones in it.
  const filters = page.getByRole('form', { name: 'Filters' });
  await filters.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'Packs' });
  await filters.getByRole('button', { name: 'Apply filters' }).click();

  await expect(page).toHaveURL(/category=packs/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Packs');
  await expect(page.getByTestId('result-summary')).toHaveText('Showing 1 to 6 of 6 products');
});

test('a minimum price above the maximum is refused', async ({ page }) => {
  await page.goto('/search');

  const filters = page.getByRole('form', { name: 'Filters' });
  await filters.getByLabel('Minimum price ($)').fill('200');
  await filters.getByLabel('Maximum price ($)').fill('50');
  await filters.getByRole('button', { name: 'Apply filters' }).click();

  await expect(filters.getByRole('alert')).toHaveText('The minimum price is higher than the maximum.');
  await expect(page).toHaveURL('/search');
});
