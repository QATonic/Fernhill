import { test, expect } from '../../fixtures';

test('the legacy report filters by name and by stock', async ({ adminPage }) => {
  await adminPage.goto('/admin/reports');
  const nameFilter = adminPage.getByPlaceholder('Filter by name');

  await nameFilter.fill('pack');
  await expect(adminPage.getByText('Tarn 45 Pack', { exact: true })).toBeVisible();
  await expect(adminPage.getByText('Kestrel Stove', { exact: true })).toBeHidden();

  // "Max stock" has no label: the field is found from the text beside it.
  // Fernhill issue to raise: give this input a label.
  await nameFilter.fill('');
  await adminPage.getByText('Max stock').locator('xpath=following-sibling::input[1]').fill('1');
  await expect(adminPage.getByText('Kestrel Stove', { exact: true })).toBeVisible();
  await expect(adminPage.getByText('Ridgeline 2 Tent', { exact: true })).toBeHidden();
});
