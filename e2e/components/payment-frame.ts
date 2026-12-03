import { test, type FrameLocator, type Locator } from '../fixtures';
import type { CardData } from '../data/payments';

// Fernhill's payment frame: a page from the payments origin, inside checkout. The page
// cannot see into it, so every locator starts from the frame.
export class PaymentFrame {
  // The frame's first field: once it shows, the frame has loaded.
  readonly nameOnCard: Locator;

  constructor(private readonly frame: FrameLocator) {
    this.nameOnCard = frame.getByLabel('Name on card');
  }

  // Enters the card and sends it, as one step in the report. The frame answers the page with a
  // token, or shows why not.
  async pay(card: CardData) {
    await test.step(`Pay with the card ending ${card.number.slice(-4)}`, async () => {
      await this.nameOnCard.fill(card.name);
      await this.frame.getByLabel('Card number').fill(card.number);
      await this.frame.getByLabel('Expiry date').fill(card.expiry);
      await this.frame.getByLabel('Security code').fill(card.cvc);
      await this.frame.getByRole('button', { name: 'Use this card' }).click();
    }, { box: true });
  }
}
