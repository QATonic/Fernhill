import type { Locator, Page } from '../fixtures';

// One product's card in a list of results, found by the product's exact name, so
// "Ridgeline 2 Tent" never matches "Ridgeline 2 Tent Footprint".
export class ProductCard {
  readonly root: Locator;
  readonly price: Locator;
  readonly addToCart: Locator;
  readonly chooseOptions: Locator;

  constructor(page: Page, name: string) {
    this.root = page.getByRole('article').filter({
      has: page.getByRole('heading', { name, exact: true }),
    });
    this.price = this.root.getByTestId('price');
    this.addToCart = this.root.getByRole('button', { name: 'Add to cart' });
    this.chooseOptions = this.root.getByRole('link', { name: 'Choose options' });
  }
}
