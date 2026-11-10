import { test, expect } from '../../fixtures';
import { FernhillApi } from '../../api/fernhill-api';

// Who may change a product's price: only the admin. The UI hides the controls; the API
// must refuse the call itself.

test('a guest is asked to log in to change a product', async ({ requestAs, ownProduct }) => {
  const api = new FernhillApi(await requestAs('guest'));
  const response = await api.updateProduct(ownProduct.id, { price: { amount: 3100, currency: 'USD' } });
  expect(response.status()).toBe(401);
  expect(await response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
});

test('a customer may not change a product', { tag: '@smoke' }, async ({ requestAs, ownProduct, ownCustomer }) => {
  const api = new FernhillApi(await requestAs(ownCustomer));
  const response = await api.updateProduct(ownProduct.id, { price: { amount: 3100, currency: 'USD' } });
  expect(response.status()).toBe(403);
  expect(await response.json()).toMatchObject({ error: { code: 'FORBIDDEN' } });
});

test('support may not change a product', async ({ requestAs, ownProduct }) => {
  const api = new FernhillApi(await requestAs('support'));
  const response = await api.updateProduct(ownProduct.id, { price: { amount: 3100, currency: 'USD' } });
  expect(response.status()).toBe(403);
  expect(await response.json()).toMatchObject({ error: { code: 'FORBIDDEN' } });
});

test('the admin can change a product', async ({ requestAs, ownProduct }) => {
  const api = new FernhillApi(await requestAs('admin'));
  const response = await api.updateProduct(ownProduct.id, { price: { amount: 3100, currency: 'USD' } });
  // Not toBeOK(): its failure would print this context's cookie, the admin session every
  // admin test shares. The status and the body say enough.
  expect(response.status(), await response.text()).toBe(200);
  expect((await response.json()).price.amount).toBe(3100);
});
