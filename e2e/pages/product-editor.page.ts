import type { Locator, Page } from '../fixtures';

// The admin form for a product that exists. Support sees the same form with every
// control disabled, so this object serves any staff page.
export class ProductEditor {
  readonly address: Locator;
  readonly price: Locator;
  readonly listed: Locator;
  readonly save: Locator;

  constructor(private readonly page: Page) {
    this.address = page.getByLabel('Product address');
    this.price = page.getByLabel('Price (USD)');
    this.listed = page.getByLabel('List in the store');
    this.save = page.getByRole('button', { name: 'Save changes' });
  }

  async open(productId: string) {
    await this.page.goto(`/admin/products/${productId}`);
  }

  // The message Fernhill announces after a save: "Saved <product name>".
  savedMessage(productName: string): Locator {
    return this.page.getByRole('status').getByText(`Saved ${productName}`);
  }
}
