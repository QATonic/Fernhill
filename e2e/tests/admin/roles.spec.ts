import { test, expect } from '../../fixtures';
import { FernhillApi } from '../../api/fernhill-api';
import { ProductEditor } from '../../pages/product-editor.page';

test('support sees the products but cannot change them', async ({ supportPage, ownProduct }) => {
  await supportPage.goto('/admin/products');
  await expect(supportPage.getByText('You have read-only access.')).toBeVisible();
  await expect(supportPage.getByRole('button', { name: 'Edit Folding Spork', exact: true })).toBeDisabled();

  // A disabled button is not a permission check. The server refuses too.
  const api = new FernhillApi(supportPage.request);
  const response = await api.updateProduct(ownProduct.id, { price: { amount: 100, currency: 'USD' } });
  expect(response.status()).toBe(403);
});

test('a customer is kept out of the admin', { tag: '@smoke' }, async ({ customerPage }) => {
  await customerPage.goto('/admin');
  await expect(customerPage.getByRole('heading', { name: 'You do not have access to this page' })).toBeVisible();
});

test('support sees the price the admin saves', async ({ adminPage, ownProduct, secondRole }) => {
  const editor = new ProductEditor(adminPage);
  await editor.open(ownProduct.id);
  await editor.price.fill('31.00');
  await editor.save.click();
  await expect(editor.savedMessage(ownProduct.name)).toBeVisible();

  // Support, in a browser context of its own, sees the new price and cannot change it.
  const asSupport = new ProductEditor(await secondRole('support'));
  await asSupport.open(ownProduct.id);
  await expect(asSupport.price).toHaveValue('31.00');
  await expect(asSupport.price).toBeDisabled();
});
