import { test, expect } from '../../fixtures';
import { FernhillApi } from '../../api/fernhill-api';
import { Checkout } from '../../pages/checkout.page';
import { line } from '../../data/products';
import { aCard, anAddress } from '../../data/payments';

test('an order can be paid through the payment frame', { tag: '@smoke' }, async ({ customerPage, makeProduct }) => {
  const lantern = await makeProduct({ price: 4200, stock: 3 });
  const api = new FernhillApi(customerPage.request);
  const added = await api.addToCart(line(lantern));
  expect(added.status(), await added.text()).toBe(201);

  const checkout = new Checkout(customerPage);
  await checkout.open();
  await checkout.enterAddress(anAddress());
  // Nothing can be placed until the frame has handed the page a card.
  await expect(checkout.placeOrder).toBeDisabled();
  await checkout.paymentFrame.pay(aCard());
  await expect(checkout.cardSummary).toHaveText('Card ending 4242');

  await checkout.placeOrder.click();
  await expect(customerPage).toHaveURL(/\/orders\/[^/]+\/confirmation$/);
  expect(await (await api.orders()).json()).toHaveLength(1);
});

test('a declined card can be replaced with another', async ({ customerPage, makeProduct }) => {
  const lantern = await makeProduct({ price: 4200, stock: 3 });
  const api = new FernhillApi(customerPage.request);
  const added = await api.addToCart(line(lantern));
  expect(added.status(), await added.text()).toBe(201);

  const checkout = new Checkout(customerPage);
  await checkout.open();
  await checkout.enterAddress(anAddress());
  // A card ending 0002 is accepted by the frame and declined with the order.
  await checkout.paymentFrame.pay(aCard('0002'));
  await expect(checkout.cardSummary).toHaveText('Card ending 0002');
  await checkout.placeOrder.click();
  await expect(checkout.message).toHaveText('Your card was declined. Enter a different card.');
  expect(await (await api.orders()).json()).toEqual([]);

  // The page has loaded a fresh frame for the next card; the same locator finds it.
  await checkout.paymentFrame.pay(aCard());
  await expect(checkout.cardSummary).toHaveText('Card ending 4242');
  await checkout.placeOrder.click();
  await expect(customerPage).toHaveURL(/\/orders\/[^/]+\/confirmation$/);
  expect(await (await api.orders()).json()).toHaveLength(1);
  expect((await (await api.product(lantern.slug)).json()).variants[0].stock).toBe(2);
});
