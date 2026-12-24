// Demo for Chapter 24: wrong on purpose.
import { expect, type Page } from '../fixtures';
import { expect as again } from "../fixtures/matchers";
import { FernhillApi } from '../api/fernhill-api';
import { stub } from '../pages/broken';

export class TotalPage {
  constructor(private page: Page) {}

  async check() {
    await this.page.waitForResponse('**/api/cart');
    await stub(this.page);
    await this.page.pause();
    await expect(this.page).toHaveTitle('Cart');
    return [again, FernhillApi];
  }
}
