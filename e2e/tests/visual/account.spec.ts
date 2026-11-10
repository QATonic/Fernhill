import { test, expect } from '../../fixtures';
import { line } from '../../data/products';

// The picture holds a product the test makes, drawn as a fresh copy of Fernhill draws it.
test.skip(({ environment }) => !environment.suiteCopy, 'Pictures need the suite\'s copy of Fernhill, with fresh seed data');

test('an order\'s items, as the customer sees them', async ({ customerPage, ownCustomer, makeProduct, makeOrder }) => {
  // A fixed name, because the name is in the picture. The order's number is the server's
  // and changes every run, so the picture leaves it out: only the Items table.
  const lantern = await makeProduct({ name: 'Brightwater Lantern', price: 4200 });
  const order = await makeOrder(ownCustomer, { lines: [line(lantern, 2)] });
  await customerPage.goto(`/account/orders/${order.id}`);
  await expect(customerPage.getByRole('region', { name: 'Items' })).toHaveScreenshot('order-items.png');
});
