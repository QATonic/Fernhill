import { test, expect } from '@playwright/test';

// A stopgap until Chapter 9 replaces it with a saved session.
test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@fernhill.test');
  await page.getByLabel('Password').fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
});

test('the legacy report filters by name and by stock', async ({ page }) => {
  await page.goto('/admin/reports');
  const total = page.getByText(/^\d+ products$/);

  await page.getByPlaceholder('Filter by name').fill('pack');
  await expect(total).toHaveText('5 products');

  // "Max stock" has no label: the field is found from the text beside it.
  // Fernhill issue to raise: give this input a label.
  await page.getByPlaceholder('Filter by name').fill('');
  await page.getByText('Max stock').locator('xpath=following-sibling::input[1]').fill('1');
  await expect(total).toHaveText('2 products');
  await expect(page.getByText('Kestrel Stove', { exact: true })).toBeVisible();
});
