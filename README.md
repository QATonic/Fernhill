# Playwright in Production: companion project

- `app/` is Fernhill Outfitters, the store the book's tests run against. See `app/README.md`.
- `demos/` holds short scripts that chapters ask you to run but not change. `demos/ch01/` is the first.
- `docs/` holds worksheets for the chapter challenges, starting with `docs/risk-map.md`.
- `e2e/` is the book's Playwright Test suite, built chapter by chapter from Chapter 2. For every run it builds
  Fernhill, writes fresh seed data and starts its own copy on ports 3100 and 3101, with settings from `e2e/.env`
  only (never `app/.env`). To run it: run `npm install` in `app/` once, copy `e2e/.env.example` to `e2e/.env`,
  then run `npm install`, `npx playwright install chromium` and `npx playwright test` in `e2e/`.

## How the suite is organized

One spec file per feature, under `e2e/tests/storefront/`, `e2e/tests/admin/` and `e2e/tests/account/`. A `describe` block names the state
its tests start from, and builds that state again for each test, with a hook or with a fixture option. No test
relies on another test having run, on a page made in `beforeAll` or on a variable another test set. Tags name a
purpose, not a place: `@smoke` marks one fast test in each spec file except the legacy reports page
(`npm run test:smoke`, which runs the setup project too); select a feature by its path. Before you trust a change, run
`npx playwright test --workers=2 --shuffle` and note the seed it prints.

Specs import from `e2e/fixtures/index.ts` and from nowhere else in Playwright. When a spec needs a Playwright type,
`fixtures/index.ts` exports it too; in `e2e/`, `grep -rn "from '@playwright/test'" tests setup components pages` prints nothing. A test
asks for what it needs by name, and asks for one page fixture at most: `cartPage`, `adminPage`, `supportPage` or
`customerPage`.

Before any test, the `setup` project (`e2e/setup/auth.setup.ts`) logs in as the admin and as support through the
form and saves each session in `e2e/.auth/`, which git ignores. Every test that asks for `adminPage` or `supportPage`
shares that role's one session on the server for the whole run. A logout ends that session for all of them, and so
does a login or a sign-up sent with it, so a test that does any of these logs in for itself; the staff fixtures fail
a test that ends the session. A test that needs a second role asks for `secondRole`. Customers are never shared:
`ownCustomer` makes one for the test that asks. Set the staff accounts in the config's top-level `use`: the setup
project makes the saved sessions from them.

The fixtures:

| Fixture | Scope | What the test gets |
| --- | --- | --- |
| `cartPage` | Test | The test's own page on the cart, holding one of each product in the `cartProducts` option |
| `adminPage` | Test | The test's own page, starting from the admin session the setup project saved |
| `supportPage` | Test | The same for the read-only support account |
| `customerPage` | Test | The test's own page, logged in as the test's own customer through the API |
| `secondRole` | Test | A function that opens a staff role's page in a browser context of its own; the contexts close after the test |
| `ownCustomer` | Test | A customer this test owns, deleted after it with their cart, orders and sessions |
| `ownProduct` | Test | An unpublished product made through the test controls and deleted after the test, passed or failed |
| `testControls` | Worker | A request context for `/api/test` with the test key and no cookies; it holds nothing a test can change |

A fixture that creates data deletes it after `use()`. Worker scope is only for what no test can change.

The page layer names the parts of Fernhill's pages that tests share. A component is one part of a page that tests
drive on its own, in `e2e/components/`; a page object is a whole page that several tests open, in
`e2e/pages/*.page.ts`, and it can hand out components. A part goes into the page layer when two or more files act on
it or check it, unless it is a single element that its role and name already describe, or when finding it takes
markup knowledge. Three rules:

1. Hand tests locators, not what the page shows.
2. Act, and leave every check to the test: the page layer holds no `expect`.
3. Never decide who is logged in: a page object works for whoever owns the `Page` it is given.

A test builds a class with `new`, on the page fixture it asked for: `new ProductEditor(adminPage)`. The page layer
imports from `e2e/fixtures/index.ts` too, and imports types only; in `e2e/`,
`grep -rn "from '../fixtures'" components pages | grep -v "import type"` prints nothing.

| Page layer | What it names |
| --- | --- |
| `components/header.ts` | `Header`: the search box, the main navigation, "Menu" and the cart link by its count |
| `components/product-card.ts` | `ProductCard`: one product's card in a list, by the product's exact name |
| `components/login-form.ts` | `LoginForm`: the login form and `logIn()`, which fills and sends it |
| `components/order-summary.ts` | `OrderSummary`: the cart's order summary, its subtotal, shipping and total |
| `pages/search-results.page.ts` | `SearchResults`: `/search`, its filters, `filterByCategory()`, `filterByPrice()` and `card()` |
| `pages/product-editor.page.ts` | `ProductEditor`: the admin form for a product, for any staff page |

`expect` from the fixtures file adds one custom matcher, `toAddUp()`: an `OrderSummary` whose subtotal and shipping
add up to its total.

Chapter 7 merged the 16 spec files of Chapters 2 to 6 into these 6, keeping every test's title. The counts are
those at `ch07-end`; `npx playwright test --list` gives today's.

| File | Tests | Taken from |
| --- | --- | --- |
| `storefront/home.spec.ts` | 2 | `home`, `navigation` |
| `storefront/search.spec.ts` | 7 | `search`, `search-results`, `search-filters`, `add-from-results`, `filters-drawer` |
| `storefront/product.spec.ts` | 5 | `product-detail`, `product-options`, `added-message` |
| `storefront/cart.spec.ts` | 5 | `cart`, `cart-edit`, `cart-totals` |
| `admin/products.spec.ts` | 5 | `product-form`, `products-table` |
| `admin/reports.spec.ts` | 1 | `reports` |
| `account/sessions.spec.ts` | 2 | Chapter 9 |
| `admin/roles.spec.ts` | 3 | Chapter 9 |
| `../setup/auth.setup.ts` | 2 setup tests | Chapter 9 |

## Chapter tags

Each chapter starts and ends on a git tag, so you can begin at any chapter:

```bash
git checkout ch01-start
```

Chapter 1 adds no suite code, so `ch01-start` and `ch01-end` point at the same commit, and `ch02-start` is that
commit too.

## App changes between chapters

Most chapters change only `e2e/`. When a chapter needs a change to Fernhill itself, the change is a commit whose
message starts with `Fernhill:`, placed before that chapter's start tag. If you have been building the suite in your
own working copy, take the app alone from the start tag, for example:

```bash
git checkout ch04-start -- app
```

The suite rebuilds Fernhill on every run. A copy you started by hand needs `npm run build` in `app/` first.

## Known issues at earlier tags

- **The header can still read "Cart, 0 items" after an add (tags `ch01-start` to `ch03-end`).** If the page's first
  cart request is answered after an "Add to cart", its empty cart replaces the one the add returned. With
  `--repeat-each=10`, about 1 run in 190 can fail this way. Fernhill is fixed from `ch04-start`, and Chapter 4 tells
  the story.
