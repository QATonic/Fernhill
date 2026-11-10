import type { Locator, Page } from '../fixtures';

// The cart's order summary: subtotal, shipping and total, as the page shows them.
// Checkout's "Order summary" gives a test id only to its total, so this class is the cart's.
export class OrderSummary {
  readonly root: Locator;
  readonly subtotal: Locator;
  readonly shipping: Locator;
  readonly total: Locator;

  constructor(page: Page) {
    this.root = page.getByRole('region', { name: 'Order summary' });
    this.subtotal = this.root.getByTestId('cart-subtotal');
    this.shipping = this.root.getByTestId('cart-shipping');
    this.total = this.root.getByTestId('cart-total');
  }
}
