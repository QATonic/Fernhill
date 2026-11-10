import { test, expect } from '../../fixtures';

test('the products table shows the stock of named products', { tag: '@smoke' }, async ({ adminPage }) => {
  await adminPage.goto('/admin/products');

  // The stock column: the third data cell of a row.
  const stock = adminPage.getByRole('cell').nth(2);
  await expect(stock.within(adminPage.getByRole('row', { name: 'Kestrel Stove' }))).toHaveText('1');
  await expect(stock.within(adminPage.getByRole('row', { name: 'Tarn 45 Pack' }))).toHaveText('0');

  await expect(adminPage.getByRole('button', { name: 'Edit Ridgeline 2 Tent', exact: true })).toBeEnabled();
});

test('the product address cannot be edited', async ({ adminPage }) => {
  await adminPage.goto('/admin/products');
  await adminPage.getByRole('button', { name: 'Edit Folding Spork', exact: true }).click();

  const address = adminPage.getByLabel('Product address');
  await expect(address).toHaveValue('/products/folding-spork');
  await expect(address).not.toBeEditable();
});

test('a price change shows in the store', async ({ adminPage, ownProduct }) => {
  // A product this test owns, so changing it cannot disturb another test.
  await adminPage.goto(`/admin/products/${ownProduct.id}`);
  await adminPage.getByLabel('Price (USD)').fill('31.00');
  await adminPage.getByRole('button', { name: 'Save changes' }).click();
  await expect(adminPage.getByRole('status').getByText(`Saved ${ownProduct.name}`)).toBeVisible();

  await adminPage.goto(`/products/${ownProduct.slug}`);
  await expect(adminPage.getByTestId('price')).toHaveText('$31.00');
});

test.describe('on the new product form', () => {
  // Runs after adminPage has logged in, for each test in this group.
  test.beforeEach(async ({ adminPage }) => {
    await adminPage.goto('/admin/products/new');
  });

  // A 1 by 1 pixel PNG, so the spec needs no file on disk.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  );

  test('a chosen image is previewed before saving', async ({ adminPage }) => {
    await adminPage.getByLabel('Product image').setInputFiles({ name: 'tarn-45.png', mimeType: 'image/png', buffer: png });

    await expect(adminPage.getByText('Chosen: tarn-45.png')).toBeVisible();
    await expect(adminPage.getByRole('img', { name: 'Preview of the chosen image' })).toBeVisible();
  });

  test('an image can be dropped on the form', async ({ adminPage }) => {
    // The zone has no role or name of its own; its instructions are a paragraph
    // inside it. Fernhill gives the zone a test id.
    await adminPage.getByTestId('image-drop-zone').drop({ files: { name: 'tarn-45.png', mimeType: 'image/png', buffer: png } });

    await expect(adminPage.getByText('Chosen: tarn-45.png')).toBeVisible();
  });

  test('a file that is not an image is refused', async ({ adminPage }) => {
    await adminPage.getByLabel('Product image').setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not an image'),
    });

    await expect(adminPage.getByText('Upload a PNG, JPEG, WebP or GIF image.')).toBeVisible();
    await expect(adminPage.getByText(/^Chosen:/)).toBeHidden();
  });
});
