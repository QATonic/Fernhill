import type { Locator, Page } from '../fixtures';
import type { ShippingAddress } from '../data/payments';
import { PaymentFrame } from '../components/payment-frame';

// /checkout: the shipping form, the payment frame, the card summary, "Place order" and the
// page's message.
export class Checkout {
  readonly message: Locator;
  readonly cardSummary: Locator;
  readonly placeOrder: Locator;
  readonly paymentFrame: PaymentFrame;

  constructor(private readonly page: Page) {
    this.message = page.getByRole('alert');
    this.cardSummary = page.getByTestId('card-summary');
    this.placeOrder = page.getByRole('button', { name: 'Place order' });
    // The frame is found by its title, which is not on screen: markup knowledge (Chapter 10).
    this.paymentFrame = new PaymentFrame(page.getByTitle('Card payment').contentFrame());
  }

  async open() {
    await this.page.goto('/checkout');
  }

  // Fills the shipping form and moves on to the payment step.
  async enterAddress(address: ShippingAddress) {
    await this.page.getByLabel('Full name').fill(address.fullName);
    await this.page.getByLabel('Street address').fill(address.line1);
    await this.page.getByLabel('City').fill(address.city);
    await this.page.getByLabel('Postal code').fill(address.postalCode);
    await this.page.getByLabel('Country').selectOption(address.country);
    await this.page.getByRole('button', { name: 'Continue to payment' }).click();
  }
}
