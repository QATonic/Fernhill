import { Builder, type WebDriver } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';

export const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';

export async function newDriver(): Promise<WebDriver> {
  const options = new chrome.Options();
  options.addArguments('--headless=new', '--window-size=1280,720');
  // Selenium finds Chrome and its driver by itself; these 3 name them where it cannot.
  if (process.env.CHROME_BIN) options.setChromeBinaryPath(process.env.CHROME_BIN);
  if (process.env.CHROME_ARGS) options.addArguments(...process.env.CHROME_ARGS.split(' '));
  const builder = new Builder().forBrowser('chrome').setChromeOptions(options);
  if (process.env.CHROMEDRIVER) builder.setChromeService(new chrome.ServiceBuilder(process.env.CHROMEDRIVER));
  const driver = await builder.build();
  await driver.manage().setTimeouts({ implicit: 5_000 });
  return driver;
}
