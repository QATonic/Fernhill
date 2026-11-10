import { test, expect } from '../../fixtures';
import { FernhillApi } from '../../api/fernhill-api';
import { line } from '../../data/products';
import { aCard, anAddress } from '../../data/payments';

test('a customer can place an order through the API', { tag: '@smoke' }, async ({ requestAs, makeProduct, makeCustomer }) => {
  const lantern = await makeProduct({ price: 4200, stock: 3 });
  const customer = await makeCustomer({ cart: [line(lantern, 2)] });
  const api = new FernhillApi(await requestAs(customer));

  const card = await api.tokenize(aCard());
  await expect(card).toBeOK();
  const placed = await api.placeOrder({ shippingAddress: anAddress(), paymentToken: (await card.json()).token });

  await expect(placed).toBeOK();
  const order = await placed.json();
  // 2 lanterns at $42.00 plus $9.00 shipping.
  expect(order).toMatchObject({ status: 'paid', total: { amount: 9300 } });
  // The order took 2 of the 3 in stock, and emptied the cart.
  expect((await (await api.product(lantern.slug)).json()).variants[0].stock).toBe(1);
  expect((await (await api.cart()).json()).items).toEqual([]);
});

test('a declined card places no order', async ({ requestAs, makeProduct, makeCustomer }) => {
  const lantern = await makeProduct({ price: 4200, stock: 3 });
  const customer = await makeCustomer({ cart: [line(lantern, 2)] });
  const api = new FernhillApi(await requestAs(customer));

  // A card ending 0002 is tokenized; the decline comes with the order.
  const card = await api.tokenize(aCard('0002'));
  await expect(card).toBeOK();
  const placed = await api.placeOrder({ shippingAddress: anAddress(), paymentToken: (await card.json()).token });

  expect(placed.status()).toBe(402);
  expect(await placed.json()).toMatchObject({ error: { code: 'PAYMENT_DECLINED' } });
  // Nothing was taken: the stock and the cart are as they were.
  expect((await (await api.product(lantern.slug)).json()).variants[0].stock).toBe(3);
  expect((await (await api.cart()).json()).items).toHaveLength(1);
});

test("a customer cannot see another customer's order", async ({ requestAs, makeProduct, makeCustomer, makeOrder }) => {
  const lantern = await makeProduct({ price: 4200 });
  const owner = await makeCustomer();
  const order = await makeOrder(owner, { lines: [line(lantern)] });
  const other = new FernhillApi(await requestAs(await makeCustomer()));

  const response = await other.order(order.id);

  // Answered as if the order did not exist, so its existence is not revealed.
  expect(response.status()).toBe(404);
  expect(await response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
});
