import { ProductCard } from '../components/product-card';
import type { Locator, Page } from '../fixtures';
import { inPhoneLayout } from '../components/layout';

// /search, by query or by category: the heading, the result count, the filters and the cards.
export class SearchResults {
  readonly heading: Locator;
  readonly summary: Locator;
  readonly sort: Locator;
  readonly filters: Locator;
  readonly category: Locator;
  readonly minimumPrice: Locator;
  readonly maximumPrice: Locator;
  readonly applyFilters: Locator;
  // Below 768 px the filters form is a drawer that this button opens.
  readonly openFilters: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1 });
    this.summary = page.getByTestId('result-summary');
    this.sort = page.getByRole('combobox', { name: 'Sort by' });
    this.filters = page.getByRole('form', { name: 'Filters' });
    this.category = this.filters.getByRole('combobox', { name: 'Category' });
    this.minimumPrice = this.filters.getByLabel('Minimum price ($)');
    this.maximumPrice = this.filters.getByLabel('Maximum price ($)');
    this.applyFilters = this.filters.getByRole('button', { name: 'Apply filters' });
    this.openFilters = page.getByRole('button', { name: 'Filters', exact: true });
  }

  async open(search: { q?: string; category?: string } = {}) {
    const query = new URLSearchParams(search).toString();
    await this.page.goto(query ? `/search?${query}` : '/search');
  }

  // In the phone layout, opens the filters drawer, which applying the filters closes. Call it
  // once, and never before filterByCategory() or filterByPrice(), which call it: the open
  // drawer covers "Filters". In the wide layout the filters always show.
  async showFilters() {
    if (inPhoneLayout(this.page)) await this.openFilters.click();
  }

  // Chooses a category and applies the filters.
  async filterByCategory(label: string) {
    await this.showFilters();
    await this.category.selectOption({ label });
    await this.applyFilters.click();
  }

  // Fills both price fields and applies the filters. What the page does next is the test's to check.
  async filterByPrice(minimum: string, maximum: string) {
    await this.showFilters();
    await this.minimumPrice.fill(minimum);
    await this.maximumPrice.fill(maximum);
    await this.applyFilters.click();
  }

  card(name: string): ProductCard {
    return new ProductCard(this.page, name);
  }
}
