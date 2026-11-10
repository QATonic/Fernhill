import { test, expect } from '../../fixtures';

test('support sees the products but cannot change them', async ({ supportPage, ownProduct }) => {
  await supportPage.goto('/admin/products');
  await expect(supportPage.getByText('You have read-only access.')).toBeVisible();
  await expect(supportPage.getByRole('button', { name: 'Edit Folding Spork', exact: true })).toBeDisabled();

  // A disabled button is not a permission check. The server refuses too.
  const response = await supportPage.request.patch(`/api/admin/products/${ownProduct.id}`, {
    data: { price: { amount: 100, currency: 'USD' } },
  });
  expect(response.status()).toBe(403);
});

test('a customer is kept out of the admin', { tag: '@smoke' }, async ({ customerPage }) => {
  await customerPage.goto('/admin');
  await expect(customerPage.getByRole('heading', { name: 'You do not have access to this page' })).toBeVisible();
});

test('support sees the price the admin saves', async ({ adminPage, ownProduct, secondRole }) => {
  await adminPage.goto(`/admin/products/${ownProduct.id}`);
  await adminPage.getByLabel('Price (USD)').fill('31.00');
  await adminPage.getByRole('button', { name: 'Save changes' }).click();
  await expect(adminPage.getByRole('status').getByText(`Saved ${ownProduct.name}`)).toBeVisible();

  // Support, in a browser context of its own, sees the new price and cannot change it.
  const support = await secondRole('support');
  await support.goto(`/admin/products/${ownProduct.id}`);
  await expect(support.getByLabel('Price (USD)')).toHaveValue('31.00');
  await expect(support.getByLabel('Price (USD)')).toBeDisabled();
});
