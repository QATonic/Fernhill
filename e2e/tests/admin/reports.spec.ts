import { test, expect } from '../../fixtures';

test('the legacy report filters by name and by stock', async ({ adminPage }) => {
  await adminPage.goto('/admin/reports');
  const nameFilter = adminPage.getByPlaceholder('Filter by name');

  await nameFilter.fill('pack');
  await expect(adminPage.getByText('Tarn 45 Pack', { exact: true })).toBeVisible();
  await expect(adminPage.getByText('Kestrel Stove', { exact: true })).toBeHidden();

  // "Max stock" has no label: the field is found from the text beside it.
  // Fernhill issue to raise: give this input a label.
  await nameFilter.fill('');
  // eslint-disable-next-line playwright/no-raw-locators -- the legacy report's field has no label (Chapter 3)
  await adminPage.getByText('Max stock').locator('xpath=following-sibling::input[1]').fill('1');
  await expect(adminPage.getByText('Kestrel Stove', { exact: true })).toBeVisible();
  await expect(adminPage.getByText('Ridgeline 2 Tent', { exact: true })).toBeHidden();
});

// The legacy report fails the scan on purpose (Fernhill's spec). The contrast findings are
// known by rule, since their number grows with the data; the unlabeled field too, since axe
// names it by a generated class the suite never writes. A rule-only entry switches that rule
// off for this page. Chapter 3 raised the label; the contrast and the chart are raised now.
test('the legacy report fails the scan in the known ways only', async ({ adminPage, makeAxeBuilder }) => {
  await adminPage.goto('/admin/reports');
  await expect(adminPage.getByText('Tarn 45 Pack', { exact: true })).toBeVisible();
  await expect(await makeAxeBuilder().analyze()).toHaveNoViolations([
    { rule: 'color-contrast', issue: 'Fernhill: the report text is too light to read' },
    { rule: 'image-alt', target: 'img', issue: 'Fernhill: the stock chart has no text alternative' },
    { rule: 'label', issue: 'Fernhill: give "Max stock" a label' },
    // The cart link's finding, as in tests/a11y/storefront.spec.ts: axe's label, not a locator.
    { rule: 'label-content-name-mismatch', target: '.cart-link', issue: 'Fernhill: no space between "Cart" and the count in the cart link' },
  ]);
});
