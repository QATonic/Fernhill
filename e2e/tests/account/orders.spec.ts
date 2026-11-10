import { test, expect } from '../../fixtures';
import { FernhillApi } from '../../api/fernhill-api';
import { line } from '../../data/products';

test('a customer sees their orders, newest first', { tag: '@smoke' }, async ({ customerPage, ownCustomer, makeProduct, makeOrder }) => {
  const lantern = await makeProduct({ price: 4200 });
  // The test sets both times: two orders placed together can share a millisecond.
  const older = await makeOrder(ownCustomer, { lines: [line(lantern)], status: 'shipped', createdAt: '2026-10-02T10:00:00Z' });
  const newer = await makeOrder(ownCustomer, { lines: [line(lantern, 2)], createdAt: '2026-10-20T10:00:00Z' });

  await customerPage.goto('/account/orders');

  // 2 lanterns at $42.00 plus $9.00 shipping; then 1 lantern plus $9.00.
  await expect(customerPage.getByTestId('order-row')).toHaveText([
    new RegExp(`${newer.id}.*Paid.*\\$93\\.00`),
    new RegExp(`${older.id}.*Shipped.*\\$51\\.00`),
  ]);
});

test('an open order page shows a status change as it happens', async ({ customerPage, ownCustomer, makeProduct, makeOrder, requestAs }) => {
  const lantern = await makeProduct({ price: 4200 });
  const order = await makeOrder(ownCustomer, { lines: [line(lantern)] });
  await customerPage.goto(`/account/orders/${order.id}`);
  const status = customerPage.getByTestId('order-status');
  await expect(status).toHaveText('Paid');

  const admin = new FernhillApi(await requestAs('admin'));
  const packed = await admin.updateOrderStatus(order.id, 'packed');
  expect(packed.status(), await packed.text()).toBe(200);

  // No reload: the change arrives over the page's WebSocket.
  await expect(status).toHaveText('Packed');
  await expect(customerPage.getByRole('status').filter({ hasText: 'Order status: Packed' })).toBeAttached();
});
