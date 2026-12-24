// What the list shows and what it leaves alone. node --test ci/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changedChecks } from './list-changed-checks.mjs';

const old = [
  "test('total', async ({ page }) => {",
  "  await page.goto('/cart');",
  "  await page.getByLabel('Quantity').fill('4');",
  "  await expect(summary.root).toMatchAriaSnapshot(`",
  '    - term: Total',
  '    - definition: $57.00',
  '  `);',
  '});',
].join('\n');
const change = (line, removed, added) => {
  const count = (l) => l.length;
  return `diff --git a/e2e/tests/a.spec.ts b/e2e/tests/a.spec.ts\n--- a/e2e/tests/a.spec.ts\n+++ b/e2e/tests/a.spec.ts\n@@ -${line},${count(removed)} +${line},${count(added)} @@\n${[...removed.map((l) => `-${l}`), ...added.map((l) => `+${l}`)].join('\n')}\n`;
};
const list = (...args) => changedChecks(change(...args), () => old).map(([, what]) => what);

test('a new value deep in a check is listed', () => {
  assert.equal(list(6, ['    - definition: $57.00'], ['    - definition: $48.00']).length, 1);
});
test('steps added to a test are listed', () => {
  assert.equal(list(2, [], ["  await page.goto('/x');", '  await add.click();']).length, 1);
});
test('a value typed is listed when it changes', () => {
  assert.equal(list(3, ["  await page.getByLabel('Quantity').fill('4');"], ["  await page.getByLabel('Quantity').fill('5');"]).length, 1);
});
test('a skip is listed', () => {
  assert.equal(list(1, ["test('total', async ({ page }) => {"], ["test.fixme('total', async ({ page }) => {"]).length, 2);
});
test('a locator that changes alone is not listed', () => {
  assert.deepEqual(list(3, ["  await page.getByLabel('Quantity').fill('4');"], ["  await page.getByLabel('How many').fill('4');"]), []);
});
test('a new test is not listed', () => {
  assert.deepEqual(list(8, [], ['', "test('new', async ({ page }) => {", '  await expect(page).toHaveURL(1);', '});']), []);
});
test('a renamed file is read under its old name', () => {
  const asked = [];
  const renamed = change(6, ['    - definition: $57.00'], ['    - definition: $48.00']).replaceAll('b/e2e/tests/a.spec.ts', 'b/e2e/tests/b.spec.ts');
  const found = changedChecks(renamed, (file) => (asked.push(file), old));
  assert.deepEqual(asked, ['e2e/tests/a.spec.ts']);
  assert.equal(found.length, 1);
  const only = 'diff --git a/e2e/tests/a.spec.ts b/e2e/tests/b.spec.ts\nsimilarity index 100%\nrename from e2e/tests/a.spec.ts\nrename to e2e/tests/b.spec.ts\n';
  assert.deepEqual(changedChecks(only, () => assert.fail('nothing to read')), []);
});
