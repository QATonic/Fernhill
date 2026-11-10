import type { Locator, Page } from '../fixtures';
import { inPhoneLayout } from './layout';

// The storefront header on every page: search, the cart link and the main navigation.
export class Header {
  readonly search: Locator;
  readonly mainNav: Locator;
  // Below 768 px the navigation and the cart link sit behind this button.
  readonly menu: Locator;

  constructor(private readonly page: Page) {
    this.search = page.getByRole('searchbox', { name: 'Search products' });
    this.mainNav = page.getByRole('navigation', { name: 'Main' });
    this.menu = page.getByRole('button', { name: 'Menu' });
  }

  // The cart link's name holds its count, singular for 1.
  cartLink(count: number): Locator {
    return this.page.getByRole('link', { name: `Cart, ${count} item${count === 1 ? '' : 's'}` });
  }

  // In the phone layout, opens "Menu". Fernhill closes the menu whenever the page changes,
  // so call it on the page the test checks, and once: a second click closes it. In the
  // wide layout the navigation always shows.
  async showNavigation() {
    if (inPhoneLayout(this.page)) await this.menu.click();
  }

  async searchFor(term: string) {
    await this.search.fill(term);
    await this.search.press('Enter');
  }
}
