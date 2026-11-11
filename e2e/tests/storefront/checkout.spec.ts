import { test, expect } from '../../fixtures';
import { FernhillApi } from '../../api/fernhill-api';
import { Checkout } from '../../pages/checkout.page';
import { line } from '../../data/products';
import { anAddress } from '../../data/payments';

test('an order that fails can be placed again, and is paid once', { tag: '@smoke' }, async ({ customerPage, makeProduct, armFault, stubPaymentFrame }) => {
  const lantern = await makeProduct({ price: 4200, stock: 3 });
  const api = new FernhillApi(customerPage.request);
  const added = await api.addToCart(line(lantern));
  expect(added.status(), await added.text()).toBe(201);
  await stubPaymentFrame();
  // Fernhill answers this customer's next order with a 500, before it takes anything.
  await armFault('order-submit-500');

  const checkout = new Checkout(customerPage);
  await checkout.open();
  await checkout.enterAddress(anAddress());
  await expect(checkout.cardSummary).toHaveText('Card ending 4242');
  await checkout.placeOrder.click();
  await expect(checkout.message).toHaveText('Your order could not be placed and nothing was charged. Try again.');
  // The server agrees: no order was placed.
  expect(await (await api.orders()).json()).toEqual([]);

  await checkout.placeOrder.click();
  await expect(customerPage).toHaveURL(/\/orders\/[^/]+\/confirmation$/);
  expect(await (await api.orders()).json()).toHaveLength(1);
  expect((await (await api.product(lantern.slug)).json()).variants[0].stock).toBe(2);
});

test('an order whose answer is lost is not called unpaid', async ({ customerPage, makeProduct, stubPaymentFrame }) => {
  const lantern = await makeProduct({ price: 4200, stock: 3 });
  const api = new FernhillApi(customerPage.request);
  const added = await api.addToCart(line(lantern));
  expect(added.status(), await added.text()).toBe(201);
  await stubPaymentFrame();
  // The order reaches Fernhill; its answer never reaches the page.
  await customerPage.route('**/api/orders', async (route) => {
    await route.fetch();
    await route.abort();
  }, { times: 1 });

  const checkout = new Checkout(customerPage);
  await checkout.open();
  await checkout.enterAddress(anAddress());
  await expect(checkout.cardSummary).toHaveText('Card ending 4242');
  await checkout.placeOrder.click();

  await expect(checkout.message).toContainText('We could not confirm your order. Check your orders before you try again.');
  await expect(checkout.message.getByRole('link', { name: 'Go to your orders' })).toBeVisible();
  expect(await (await api.orders()).json()).toHaveLength(1);
});

test('the confirmation shows once, and a reload opens the order', async ({ customerPage, makeProduct, stubPaymentFrame }) => {
  const lantern = await makeProduct({ price: 4200 });
  const api = new FernhillApi(customerPage.request);
  const added = await api.addToCart(line(lantern));
  expect(added.status(), await added.text()).toBe(201);
  await stubPaymentFrame();

  const checkout = new Checkout(customerPage);
  await checkout.open();
  await checkout.enterAddress(anAddress());
  await expect(checkout.cardSummary).toHaveText('Card ending 4242');
  await checkout.placeOrder.click();
  await expect(customerPage.getByRole('heading', { level: 1 })).toHaveText('Thank you for your order');

  // The page keeps "just ordered" in this tab's sessionStorage and forgets it once shown.
  await customerPage.reload();
  const [order] = await (await api.orders()).json();
  await expect(customerPage).toHaveURL(`/account/orders/${order.id}`);
});

// The last item in stock is this test's own product, so no other test can buy it first.
test('a customer can buy the last one in stock', async ({ customerPage, makeProduct, stubPaymentFrame }) => {
  const lastOne = await makeProduct({ price: 6400, stock: 1 });
  const api = new FernhillApi(customerPage.request);
  const added = await api.addToCart(line(lastOne));
  expect(added.status(), await added.text()).toBe(201);
  await stubPaymentFrame();

  const checkout = new Checkout(customerPage);
  await checkout.open();
  await checkout.enterAddress(anAddress());
  await expect(checkout.cardSummary).toHaveText('Card ending 4242');
  await checkout.placeOrder.click();
  await expect(customerPage).toHaveURL(/\/orders\/[^/]+\/confirmation$/);
  expect((await (await api.product(lastOne.slug)).json()).variants[0].stock).toBe(0);
});
