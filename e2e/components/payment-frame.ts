import type { FrameLocator, Locator } from '../fixtures';
import type { CardData } from '../data/payments';

// Fernhill's payment frame: a page from the payments origin, inside checkout. The page
// cannot see into it, so every locator starts from the frame.
export class PaymentFrame {
  // The frame's first field: once it shows, the frame has loaded.
  readonly nameOnCard: Locator;

  constructor(private readonly frame: FrameLocator) {
    this.nameOnCard = frame.getByLabel('Name on card');
  }

  // Enters the card and sends it. The frame answers the page with a token, or shows why not.
  async pay(card: CardData) {
    await this.nameOnCard.fill(card.name);
    await this.frame.getByLabel('Card number').fill(card.number);
    await this.frame.getByLabel('Expiry date').fill(card.expiry);
    await this.frame.getByLabel('Security code').fill(card.cvc);
    await this.frame.getByRole('button', { name: 'Use this card' }).click();
  }
}
