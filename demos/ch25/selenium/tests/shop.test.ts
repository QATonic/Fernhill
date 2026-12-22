import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { By, until, type WebDriver } from 'selenium-webdriver';
import { BASE_URL, newDriver } from '../driver.ts';
import { CartPage } from '../pages/cart.page.ts';
import { SearchPage } from '../pages/search.page.ts';

// One browser for the whole file: starting one per test was too slow.
describe('Fernhill shop', () => {
  let driver: WebDriver;
  before(async () => {
    driver = await newDriver();
  });
  after(async () => {
    await driver?.quit();
  });

  it('TC-01 home page title', async () => {
    await driver.get(BASE_URL);
    assert.match(await driver.getTitle(), /Fernhill/);
  });

  it('TC-02 search finds a tent', async () => {
    const search = new SearchPage(driver);
    await search.search('tent');
    assert.ok((await search.names()).length > 0);
  });

  it('TC-03 results sort by price', async () => {
    await driver.get(`${BASE_URL}/search`);
    const search = new SearchPage(driver);
    await search.sortBy('Price: low to high');
    const prices = await search.prices();
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  });

  it('TC-04 add a spork to the cart', async () => {
    await driver.get(`${BASE_URL}/products/folding-spork`);
    await driver.findElement(By.xpath('//main//button[contains(., "Add to cart")]')).click();
    await driver.sleep(1_000);
    const badge = await driver.findElement(By.css('a[href="/cart"]')).getText();
    assert.match(badge, /1/);
  });

  // Needs the spork TC-04 left in the cart.
  it('TC-05 cart total', async () => {
    await driver.get(`${BASE_URL}/cart`);
    const cart = new CartPage(driver);
    await cart.setQuantity(4);
    assert.equal(await cart.total(), '$57.00');
  });

  it('TC-06 wrong password', async () => {
    await driver.get(`${BASE_URL}/login`);
    await driver.findElement(By.css('input[type="email"]')).sendKeys('nobody@example.com');
    await driver.findElement(By.css('input[type="password"]')).sendKeys('wrong-password');
    await driver.findElement(By.css('main form button[type="submit"]')).click();
    const alert = await driver.wait(until.elementLocated(By.css('[role="alert"]')), 10_000);
    assert.equal(await alert.getText(), 'Email or password is incorrect.');
  });
});
