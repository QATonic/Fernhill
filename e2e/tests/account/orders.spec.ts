import { test, expect } from '../../fixtures';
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
