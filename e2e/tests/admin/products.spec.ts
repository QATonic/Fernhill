import { test, expect } from '@playwright/test';

// A stopgap until Chapter 9 replaces it with a saved session.
test.beforeEach(async ({ page }) => {
  await test.step('Log in as the admin', async () => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('admin@fernhill.test');
    await page.getByLabel('Password').fill(process.env.ADMIN_PASSWORD!);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
  });
});

test('the products table shows the stock of named products', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/admin/products');

  // The stock column: the third data cell of a row.
  const stock = page.getByRole('cell').nth(2);
  await expect(stock.within(page.getByRole('row', { name: 'Kestrel Stove' }))).toHaveText('1');
  await expect(stock.within(page.getByRole('row', { name: 'Tarn 45 Pack' }))).toHaveText('0');

  await expect(page.getByRole('button', { name: 'Edit Ridgeline 2 Tent', exact: true })).toBeEnabled();
});

test('the product address cannot be edited', async ({ page }) => {
  await page.goto('/admin/products');
  await page.getByRole('button', { name: 'Edit Folding Spork', exact: true }).click();

  const address = page.getByLabel('Product address');
  await expect(address).toHaveValue('/products/folding-spork');
  await expect(address).not.toBeEditable();
});

test.describe('on the new product form', () => {
  // Runs after the file's login hook, for each test in this group.
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/products/new');
  });

  // A 1 by 1 pixel PNG, so the spec needs no file on disk.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  );

  test('a chosen image is previewed before saving', async ({ page }) => {
    await page.getByLabel('Product image').setInputFiles({ name: 'tarn-45.png', mimeType: 'image/png', buffer: png });

    await expect(page.getByText('Chosen: tarn-45.png')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Preview of the chosen image' })).toBeVisible();
  });

  test('an image can be dropped on the form', async ({ page }) => {
    // The zone has no role or name of its own; its instructions are a paragraph
    // inside it. Fernhill gives the zone a test id.
    await page.getByTestId('image-drop-zone').drop({ files: { name: 'tarn-45.png', mimeType: 'image/png', buffer: png } });

    await expect(page.getByText('Chosen: tarn-45.png')).toBeVisible();
  });

  test('a file that is not an image is refused', async ({ page }) => {
    await page.getByLabel('Product image').setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not an image'),
    });

    await expect(page.getByText('Upload a PNG, JPEG, WebP or GIF image.')).toBeVisible();
    await expect(page.getByText(/^Chosen:/)).toBeHidden();
  });
});
