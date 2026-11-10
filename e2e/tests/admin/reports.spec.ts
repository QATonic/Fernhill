import { test, expect } from '@playwright/test';

// A stopgap until Chapter 9 replaces it with a saved session.
test.beforeEach(async ({ page }) => {
  await test.step('Log in as the admin', async () => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('admin@fernhill.test');
    await page.getByLabel('Password').fill(process.env.ADMIN_PASSWORD!);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
  });
});

test('the legacy report filters by name and by stock', async ({ page }) => {
  await page.goto('/admin/reports');
  const nameFilter = page.getByPlaceholder('Filter by name');

  await nameFilter.fill('pack');
  await expect(page.getByText('Tarn 45 Pack', { exact: true })).toBeVisible();
  await expect(page.getByText('Kestrel Stove', { exact: true })).toBeHidden();

  // "Max stock" has no label: the field is found from the text beside it.
  // Fernhill issue to raise: give this input a label.
  await nameFilter.fill('');
  await page.getByText('Max stock').locator('xpath=following-sibling::input[1]').fill('1');
  await expect(page.getByText('Kestrel Stove', { exact: true })).toBeVisible();
  await expect(page.getByText('Ridgeline 2 Tent', { exact: true })).toBeHidden();
});
