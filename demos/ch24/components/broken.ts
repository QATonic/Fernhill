// Demo for Chapter 24: wrong on purpose.
import { expect, type Page } from '../fixtures';
import { expect as again } from "../fixtures/matchers";
import { FernhillApi } from '../api/fernhill-api';

export class TotalPage {
  constructor(private page: Page) {}

  async check() {
    await this.page.waitForResponse('**/api/cart');
    await expect(this.page).toHaveTitle('Cart');
    return [again, FernhillApi];
  }
}
