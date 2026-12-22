import { By, Key, type WebDriver, type WebElement } from 'selenium-webdriver';

export class CartPage {
  private driver: WebDriver;
  constructor(driver: WebDriver) {
    this.driver = driver;
  }

  quantityBox(): Promise<WebElement> {
    return this.driver.findElement(By.css('.cart-line-quantity input'));
  }

  async setQuantity(quantity: number) {
    const box = await this.quantityBox();
    await box.sendKeys(Key.chord(Key.CONTROL, 'a'), String(quantity));
    // The total is recalculated a moment later.
    await this.driver.sleep(2_000);
  }

  async total(): Promise<string> {
    return (await this.driver.findElement(By.css('[data-testid="cart-total"]'))).getText();
  }
}
