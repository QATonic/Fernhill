import { test, expect } from '../../fixtures';
import { ProductEditor } from '../../pages/product-editor.page';
import { SearchResults } from '../../pages/search-results.page';

test('the products table shows the stock of named products', { tag: '@smoke' }, async ({ adminPage }) => {
  await adminPage.goto('/admin/products');

  // The stock column: the third data cell of a row.
  // eslint-disable-next-line playwright/no-nth-methods -- the table's cells have no names; the column is its place
  const stock = adminPage.getByRole('cell').nth(2);
  await expect(stock.within(adminPage.getByRole('row', { name: 'Kestrel Stove' }))).toHaveText('1');
  await expect(stock.within(adminPage.getByRole('row', { name: 'Tarn 45 Pack' }))).toHaveText('0');

  await expect(adminPage.getByRole('button', { name: 'Edit Ridgeline 2 Tent', exact: true })).toBeEnabled();
});

test('the product address cannot be edited', async ({ adminPage }) => {
  await adminPage.goto('/admin/products');
  await adminPage.getByRole('button', { name: 'Edit Folding Spork', exact: true }).click();

  const { address } = new ProductEditor(adminPage);
  await expect(address).toHaveValue('/products/folding-spork');
  await expect(address).not.toBeEditable();
});

test('a price change shows in the store', async ({ adminPage, ownProduct }) => {
  // A product this test owns, so changing it cannot disturb another test.
  const editor = new ProductEditor(adminPage);
  await editor.open(ownProduct.id);
  await editor.price.fill('31.00');
  await editor.save.click();
  await expect(editor.savedMessage(ownProduct.name)).toBeVisible();

  await adminPage.goto(`/products/${ownProduct.slug}`);
  await expect(adminPage.getByTestId('price')).toHaveText('$31.00');
});

// Publishing changes the listings every test reads. This test, and every test that counts a
// listing, takes the catalog lock, so Playwright Test never runs two of them at once.
test('a product the admin publishes is found by search', { lock: 'catalog' }, async ({ adminPage, makeProduct }) => {
  const pack = await makeProduct({ categoryId: 'cat_packs' });
  const editor = new ProductEditor(adminPage);
  await editor.open(pack.id);
  await editor.listed.check();
  await editor.save.click();
  await expect(editor.savedMessage(pack.name)).toBeVisible();

  const results = new SearchResults(adminPage);
  await results.open({ category: 'packs' });
  await expect(results.card(pack.name).root).toBeVisible();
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
