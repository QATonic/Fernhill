// Demo 3: environment. The same click in a wide viewport and a narrow one.
// Needs Fernhill running. Test mode is not needed.

import { chromium, errors } from 'playwright';
import { FERNHILL_URL, errorText } from './fernhill.ts';

const browser = await chromium.launch();

try {
  for (const width of [1280, 390]) {
    // The viewport is the page's visible area. Playwright uses 1280 x 720 unless
    // told otherwise, whatever the size of the machine's screen.
    const context = await browser.newContext({ viewport: { width, height: 800 } });
    const page = await context.newPage();
    await page.goto(FERNHILL_URL);

    const started = Date.now();
    try {
      // exact: true, because the home page also has a "Shop tents" link.
      await page.getByRole('link', { name: 'Tents', exact: true }).click({ timeout: 3000 });
      await page.waitForURL('**/search?category=tents');
      console.log(`${width} px: clicked Tents and reached ${new URL(page.url()).pathname}`);
    } catch (error) {
      if (!(error instanceof errors.TimeoutError)) throw error;
      console.log(`${width} px: gave up after ${Date.now() - started} ms`);
      console.log(errorText(error).replace(/^/gm, '        '));
      process.exitCode = 1;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
