import { By, type WebDriver } from 'selenium-webdriver';

export class SearchPage {
  private driver: WebDriver;
  constructor(driver: WebDriver) {
    this.driver = driver;
  }

  async search(words: string) {
    const box = await this.driver.findElement(By.css('input[type="search"]'));
    await box.clear();
    await box.sendKeys(words, '\n');
    await this.driver.sleep(1_000);
  }

  async sortBy(label: string) {
    await this.driver.findElement(By.xpath(`//select/option[text()="${label}"]`)).click();
    await this.driver.sleep(1_000);
  }

  async names(): Promise<string[]> {
    const headings = await this.driver.findElements(By.css('.product-card-name'));
    return Promise.all(headings.map((h) => h.getText()));
  }

  async prices(): Promise<number[]> {
    const prices = await this.driver.findElements(By.css('.product-card .price'));
    return Promise.all(prices.map(async (p) => Number((await p.getText()).replace(/[$,]/g, ''))));
  }
}
