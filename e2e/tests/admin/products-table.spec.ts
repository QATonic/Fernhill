import { test, expect } from '@playwright/test';

// A stopgap until Chapter 9 replaces it with a saved session.
test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@fernhill.test');
  await page.getByLabel('Password').fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
});

test('the products table shows one stock value per product', async ({ page }) => {
  await page.goto('/admin/products');

  // The third data cell of every row: nth() is resolved inside each row.
  const stock = page.getByRole('cell').nth(2).within(page.getByRole('row'));
  await expect(stock).toHaveCount(24);

  const kestrel = page.getByRole('row', { name: /Kestrel Stove/ });
  await expect(kestrel.getByRole('cell').nth(2)).toHaveText('1');
  await expect(page.getByRole('button', { name: 'Edit Ridgeline 2 Tent', exact: true })).toBeEnabled();
});
