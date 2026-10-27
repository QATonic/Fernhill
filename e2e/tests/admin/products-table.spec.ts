import { test, expect } from '@playwright/test';

// A stopgap until Chapter 9 replaces it with a saved session.
test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@fernhill.test');
  await page.getByLabel('Password').fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
});

test('the products table shows the stock of named products', async ({ page }) => {
  await page.goto('/admin/products');

  // The stock column: the third data cell of a row.
  const stock = page.getByRole('cell').nth(2);
  await expect(stock.within(page.getByRole('row', { name: 'Kestrel Stove' }))).toHaveText('1');
  await expect(stock.within(page.getByRole('row', { name: 'Tarn 45 Pack' }))).toHaveText('0');

  await expect(page.getByRole('button', { name: 'Edit Ridgeline 2 Tent', exact: true })).toBeEnabled();
});
