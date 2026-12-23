# Playwright in Production: companion project

- `app/` is Fernhill Outfitters, the store the book's tests run against. See `app/README.md`. `app/Dockerfile`
  builds it as an image, the stand-in for staging ("Environments" below).
- `demos/` holds short scripts that chapters ask you to run but not change. `demos/ch01/` is the first. `demos/ch24/` holds
  files that break the lint rules on purpose. `demos/ch25/`
  holds a Selenium and a Cypress suite to migrate, and the script that breaks Fernhill on purpose.
  `demos/ch26/` holds a generated test as it came, and 3 repairs that hide a bug.
  `demos/ch27/` holds an upgrade of Playwright as a diff, and a script that shows which tests catch which defects.
  `demos/appF/` holds component tests as a diff (Appendix F).
- `.github/workflows/` holds the CI workflows ("Continuous integration" below).
- `docs/` holds worksheets for the chapter challenges, starting with `docs/risk-map.md`, and the suite's
  policies: `docs/flake-policy.md`, `docs/review.md`, `docs/upgrade-checklist.md`, `docs/maintenance.md` and the
  decision records in `docs/decisions/`.
- `e2e/` is the book's Playwright Test suite, built chapter by chapter from Chapter 2. For every run it builds
  Fernhill, writes fresh seed data and starts its own copy on ports 3100 and 3101, with settings from `e2e/.env`
  only (never `app/.env`). To run it: run `npm install` in `app/` once, copy `e2e/.env.example` to `e2e/.env`,
  then run `npm install`, `npx playwright install chromium webkit` and `npx playwright test` in `e2e/`. To run it
  against another copy of Fernhill, such as staging, see "Environments" below.

## How the suite is organized

Architecture. The suite has 5 layers, and the lint holds each to the imports it may make (Chapter 24): specs and setup
(`e2e/tests/`, `e2e/setup/`) import `test` and `expect` from `e2e/fixtures/index.ts`; the fixtures, kept by concern in
`e2e/fixtures/` (`run.ts`, `data.ts`, `sessions.ts`, `pages.ts`, `matchers.ts`) and joined in `index.ts` with
`mergeTests()`, use the page layer (`e2e/components/`, `e2e/pages/`), the API client (`e2e/api/`) and the data builders
(`e2e/data/`). The rules a tool can check are in `e2e/eslint.config.mjs`, every one an error whose message names the
chapter that decided it; `npm run lint` in `e2e/` runs them, and the smoke job runs them before any test. An exception
is an `eslint-disable-next-line <rule> -- <reason>` comment. What a tool cannot judge is in `docs/review.md`, and why
each rule exists is in `docs/decisions/`, one record per decision. The lint reads TypeScript with TypeScript 6,
installed as `typescript`, while `npm run typecheck` runs TypeScript 7, installed as `@typescript/native`
(`docs/decisions/0017-two-typescripts.md`).

One spec file per feature. `e2e/tests/storefront/`, `e2e/tests/account/` and `e2e/tests/admin/` group specs by who
uses the page; `e2e/tests/api/`, `e2e/tests/visual/` and `e2e/tests/a11y/` group them by the kind of check. A `describe` block names the state
its tests start from, and builds that state again for each test, with a hook or with a fixture option. No test
relies on another test having run, on a page made in `beforeAll` or on a variable another test set. Tags name a
purpose, not a place: `@smoke` marks one fast test in each spec file except the legacy reports page, the screenshot tests and the accessibility checks
(`npm run test:smoke`, which runs the setup project too), and `@quarantine` marks a test in quarantine (below); select
a feature by its path. Before you trust a change, run
`npx playwright test --workers=2 --shuffle` and note the seed it prints.

Specs import from `e2e/fixtures/index.ts` and from nowhere else in Playwright or axe. When a spec needs a Playwright
type, `fixtures/index.ts` exports it too; the lint checks it. A test
asks for what it needs by name, and asks for one page fixture at most: `cartPage`, `adminPage`, `supportPage` or
`customerPage`.

Before any test, the `setup` project (`e2e/setup/auth.setup.ts`) logs in as the admin and as support through the
form and saves each session in `e2e/.auth/`, which git ignores. Every test that asks for `adminPage` or `supportPage`
shares that role's one session on the server for the whole run. A logout ends that session for all of them, and so
does a login or a sign-up sent with it, so a test that does any of these logs in for itself; the staff fixtures fail
a test that ends the session, and a route on every staff page stops a test that tries to log out, log in or sign up
over the shared session. A test that needs a second role asks for `secondRole`. Customers are never shared:
`ownCustomer` makes one for the test that asks. Set the staff accounts in the config's top-level `use`: the setup
project makes the saved sessions from them.

The fixtures:

| Fixture | Scope | What the test gets |
| --- | --- | --- |
| `cartPage` | Test | The test's own page on the cart, holding one of each product in the `cartProducts` option, added through the API |
| `adminPage` | Test | The test's own page, starting from the admin session the setup project saved |
| `supportPage` | Test | The same for the read-only support account |
| `customerPage` | Test | The test's own page, logged in as the test's own customer through the API |
| `secondRole` | Test | A function that opens a staff role's page in a browser context of its own; the contexts close after the test |
| `ownCustomer` | Test | A customer from `makeCustomer`, with no cart and no orders |
| `ownProduct` | Test | A product from `makeProduct`: unpublished, $25.00, 10 in stock |
| `makeProduct` | Test | A function that makes a product through the test controls; each one is deleted after the test, passed or failed |
| `makeCustomer` | Test | The same for customers, optionally with a cart; deleting one takes their cart, orders and sessions |
| `makeOrder` | Test | A function that places an order, with a status and a time, for a customer the test owns |
| `requestAs` | Test | A function that returns a request context for a guest, a staff role from its saved session, or a customer the test owns; each is disposed of after the test |
| `newAccount` | Test | Details for an account the test makes through the sign-up form; the account is deleted after the test |
| `armFault` | Test | A function that arms one of Fernhill's faults, `search-slow` or `order-submit-500`, for `ownCustomer`; deleting the customer clears it |
| `stubPaymentFrame` | Test | A function that replaces the payment frame on the test's page with a stub that hands the page a new real token for a card each time the frame loads |
| `quarantine` | Test, automatic | Nothing: it skips a test tagged `@quarantine` until its date and fails it after (below) |
| `makeAxeBuilder` | Test | A function that returns an axe scan of the test's own page, limited to WCAG 2.2 A and AA; it makes no data |
| `environment` | Worker | The copy of Fernhill this run tests, from `e2e/environments.ts` and `FERNHILL_ENV`; not an option |
| `testControls` | Worker | A request context for `/api/test` with no cookies, and the test key where the environment has test controls; it holds nothing a test can change |

A fixture that creates data deletes it after `use()`. Worker scope is only for what no test can change.

Every record has one owner: the seed (24 products in 4 categories and the 2 staff accounts, read by every test and
changed by none), the run (the staff sessions and the leak check) or a test. A test makes its products, customers
and orders with the factory fixtures, which take their defaults from the builders in `e2e/data/` and delete each
record after the test; an account made through the sign-up form comes from `newAccount`. A test sets every value it
checks, and a test that checks the order of a list sets the times. The builders import nothing from Playwright or the
fixtures file, and the lint checks it. After every run, the `teardown`
project's leak check (`e2e/setup/leaks.teardown.ts`) fails if the suite's copy of Fernhill still holds a customer,
an order or a test product. Where the environment has no test controls, the factories skip the test that asks, with
the reason in the report. The leak check counts only on the suite's copy, and skips elsewhere.

Parallel runs. Every test may run beside any other: Playwright Test runs files, and the tests in a file, in parallel
on 50% of the machine's cores, and `--workers` changes the number. A record a test can copy, the test owns. A view
every test reads cannot be copied, so a test that publishes a product takes the `catalog` lock
(`{ lock: 'catalog' }`), and so does every test that counts a listing: Playwright Test never runs two of them at once.
Before you add a test that counts a listing or takes a picture of one, find the others with
`grep -rnE "Showing|toHaveCount|toHaveScreenshot|toMatchAriaSnapshot" tests`. A lock holds within one run, never
across shards or machines. No test resets Fernhill, which is run-level, and the lint checks it. To split a run, give each
machine one shard, `npx playwright test --shard=1/2` and `--shard=2/2`; every shard runs the target check, the logins
and the teardowns. The suite's copy of Fernhill always listens on port 3100, so run one run of it at a time per
machine, shards included. A shuffled run prints its seed on its `Running` line, and `--shuffle=<seed>` repeats that
order. The setup project saves the staff sessions without a cookie expiry, so a session lasts while tests use it, up
to 30 minutes after the last one; a run whose last 30 minutes use no staff session fails its session teardowns,
because the sessions have already ended.

Flaky tests. A test that fails some of the time is handled by `docs/flake-policy.md`. On CI (`CI` set) a failed test
runs once more, alone, after the first attempts of the tests beside it, and a test that needed that retry still fails
the run; the traces of the failed attempt and of its retry are both kept. A retry that passes is a lead, not a
verdict. Locally there are no retries. Before calling a failure flaky, read its first attempt and measure its rate
with `--repeat-each` at the worker count where it failed. A test that cannot be fixed at once is tagged `@quarantine`
with an `issue` and a `quarantined until` date (`YYYY-MM-DD`, at most 14 days ahead); the `quarantine` fixture skips
it, with the reason in the report, and fails it once the date has passed. `FERNHILL_QUARANTINE=1 npx playwright test
--grep "@quarantine" --pass-with-no-tests` runs the quarantine on its own (the policy gives the Windows forms). At
every chapter tag the quarantine is empty: in `e2e/`, `npx playwright test --list --grep "@quarantine"
--pass-with-no-tests` prints `Total: 0 tests in 0 files`.

Continuous integration. `.github/workflows/e2e.yml` runs on every pull request and every push to `main`: the image
check, actionlint, the type check, the lint and the `@smoke` tests first, then the 2 Chromium projects in 2 shards, one machine each, then a job that merges
the shards' blob reports into one HTML report, the artifact `e2e-report-attempt-<n>`, kept 7 days. The quarantine
runs beside them, never blocks and keeps its own report. `.github/workflows/nightly.yml` runs every project,
shuffled, Sunday to Thursday at 20:23 UTC. Every CI test command names `--workers=2`. Every job runs in Playwright's
image, `mcr.microsoft.com/playwright:v1.64.1-noble`, which carries the browsers, their system packages, the fonts
and Node.js; the tag names the version `e2e/package-lock.json` installs. The smoke job's first step,
`node ci/check-image-tags.mjs`, reads the workflows, `e2e/package.json`, this README and every Dockerfile, and fails
on any Playwright image that is not `:v<that version>-noble` (a digest may follow it) and on any `playwright@` of
another version. Change them all in one commit. `.github/workflows/baselines.yml`, started by hand from the branch
whose change moves the pictures, compares them in the same image and keeps that report, draws the ones that
changed, and pushes them to a branch of their own for a pull request. Its push job is the only job that writes; it
runs nothing from the repository. Nothing on GitHub stops a job with `contents: write` from pushing to `main`: a
branch rule on `main` would. On CI the staff passwords and the test key are made up for each
run and masked in the log: the suite's copy of Fernhill lives only on its CI machine, so what a report holds opens
nothing once the job ends, and the workflows need no repository secret. Every artifact and log can be read by
anyone with read access to the repository. Rerunning a failed job without reading it is a retry by hand
(`docs/flake-policy.md`).

Reports. Locally a run prints the list, writes an HTML report to `e2e/playwright-report/` and, inside it,
`summary.md` from `e2e/reporters/run-summary.ts`: the counts, every test that failed or needed a retry, the 5
slowest tests and the environment. Run from `e2e/`: the summary's paths start from the current folder. On CI each job
prints the list, writes a blob report and `e2e/run-summary.md`, and puts the summary on the run's page unless it is a
shard; smoke and the shards add `--add-reporter=github`, so a failure also shows on the pull request's lines. The
report job merges the shards' blobs with `e2e/merge.config.ts`, which names the reporters and `testDir`, the root of
the report's paths, and asks for no passwords; `summary.md` is in the merged report. The nightly run keeps
`e2e/history/runs.jsonl`, the outcomes of its last 14 runs (a run started by hand counts), in GitHub's cache, and its
summary lists every test that failed or needed a retry in them; how often a test fails is still a count with
`--repeat-each` (`docs/flake-policy.md`). The summary prints titles and places, never an error message. Reports carry
what tests typed: the HTML report's step titles hold the staff passwords, and the traces it keeps for a failed test
that made data hold the test key; the JSON report holds the passwords in its config, the Perfetto file in its step
names, and every blob in its events. On CI they are made up for the run; no report from a run with real passwords
leaves the machine. The config's `metadata` names the environment in every report. For a timeline of the workers, run
once with `--add-reporter=perfetto` and open the file at ui.perfetto.dev.

The API layer, `e2e/api/fernhill-api.ts`, holds `FernhillApi`: one method per call a test makes, built with `new` on
a request context, as the page layer is built on a page. It returns the response and leaves every check to the test,
and who it speaks for is the context it was given: `requestAs(who)` in an API test, `page.request` in a UI test that
also checks the server. API tests live in `e2e/tests/api/`, one claim per test. Check a response with `toBeOK()` only
when the context belongs to the test (a guest, a customer it made, the payment frame); check a test-control or staff
response by its status, `expect(response.status(), await response.text())`, since a failed `toBeOK()` prints the
context's cookie. The card and address builders are in `e2e/data/payments.ts`. No spec writes an `/api/` path by
hand.

Network routes and waits live in tests and fixtures, never in the page layer, and they are the one place a spec
writes an `/api/` path. A mock may stand in for the server only when the claim is about the page; a claim about the
server, such as "nothing was charged", is tested against the server, with a fault armed by `armFault` and the effect
read back through `FernhillApi`. A route is added before the action that sends its request, and a mock starts from
`route.fetch()` and changes only the fields the test is about. A wait starts before the action. HAR files recorded to
see what a server sends go in `e2e/recordings/`, which git ignores; they hold session cookies, so treat them as
traces.

The suite runs in four projects by default, each named for the risk it covers: `chromium` (every test, on desktop
Chromium; the API tests run here alone), `webkit` (the engine Safari is built on, at a desktop size), and
`mobile-chrome` (Pixel 7) and `mobile-safari` (iPhone 15), which run the customer's tests in Fernhill's phone layout;
staff pages are tested at desktop sizes. `firefox` runs only when chosen, with `--project=firefox` after
`npx playwright install firefox`. The setup project runs in desktop Chromium whichever projects are chosen. Fernhill
picks its layout by width alone, so a test asks `inPhoneLayout(page)`, never `isMobile`; a test that exists in one
layout skips in the other with a reason. A difference in one engine is marked with `test.fail(browserName === …)` and
an `issue` annotation, never branched on. `npm run test:smoke` runs in every default project, so it needs WebKit
unless you give it a `--project`.

Environments. A run tests one copy of Fernhill, named by `FERNHILL_ENV`: `local` (the default, the suite's own copy,
which Playwright Test builds, seeds and starts on ports 3100 and 3101) or `staging` (a copy that is already running,
keeps its data and has no test controls). Each environment's entry in `e2e/environments.ts` says where the copy
answers and what it allows; its passwords and test key come from its own settings file (`e2e/.env`,
`e2e/.env.staging`), which git ignores, or from real environment variables. Tests ask what the environment allows:
the factories skip without test controls, and pictures, scans and the leak check skip unless the suite started the
copy itself. Before anything else, the `target` project (`e2e/setup/target.setup.ts`) checks that the copy answers and that its
test controls are on or off as the environment says; the logins depend on it, so none reaches a copy it rejects.
After the run, `e2e/setup/sessions.teardown.ts` logs out of the staff sessions the run saved. Only
`playwright.config.ts` and the fixtures read `environments.ts`, and no spec sets `environment`; the lint checks both.
The book's staging is a stand-in: Fernhill's image, run with `e2e/.env.staging` holding its two passwords. From
the repository's root:

```bash
docker build -t fernhill app
docker run -d --name fernhill-staging -p 127.0.0.1:3200:3200 -p 127.0.0.1:3201:3201 -e PORT=3200 -e PAYMENTS_PORT=3201 \
  --env-file e2e/.env.staging fernhill
```

The ports inside the container are the ports outside, since Fernhill builds the payment frame's address from them,
and they are published on this machine's loopback only: the stand-in holds staff logins.
It seeds itself on its first start and keeps its data across `docker restart`; `docker rm -f fernhill-staging`
removes it with its data. Then run `FERNHILL_ENV=staging npx playwright test` in `e2e/`.

Pictures. A screenshot test in `e2e/tests/visual/` pictures one part of a page that the test controls, found by the
page layer or by role and name, and compares it with a baseline in the `-snapshots` folder beside its spec, one per
project. Pictures run in `chromium` and `mobile-chrome` only. A picture holds still by the page's clock, installed
and paused before `goto()`, and by data the test sets; it shows only seed data and values the test set, since
baselines are published with the repository. Baselines are drawn only by `baselines.yml`, in Playwright's image, never
by a laptop: every machine names them `-linux`, so a local `--update-snapshots` would overwrite them. To compare on
your machine as CI does, borrow the image's browser: run `npm run browsers` in
`e2e/` (Docker), and in another shell set `FERNHILL_BROWSERS=ws://127.0.0.1:3333/` before
`npx playwright test tests/visual`; the config then borrows that browser and lets it reach Fernhill on your
`localhost`. Every baseline file name ends in `-linux`, whatever machine runs Playwright Test (the config's
`expect.toHaveScreenshot.pathTemplate`), because the image is Linux. No run that compares writes to the repository: a
picture reaches `main` only through a pull request, in the same pull request as the change that moved it, after
someone has read its diff in the report.

Accessibility. A scan is axe through `makeAxeBuilder`, run on a page in a named state: wait for the content the scan
is for, and open the navigation in the phone layout, before `analyze()`. `expect(results).toHaveNoViolations(known)`
fails on a violation not in the list and on a known finding no longer found. A known finding names the rule, axe's
selector for the element when it is one, and the issue raised with Fernhill's developers; never switch a rule off in
a test. An aria snapshot holds the tree of one page-layer part; a keyboard check walks one path through
`page.keyboard`. Scans run in `chromium` and `mobile-chrome`, in `e2e/tests/a11y/`; a staff page's scan goes with its
spec in `e2e/tests/admin/`. `@axe-core/playwright` and `axe-core` are pinned to exact versions and upgraded in a
commit of their own that reads every new finding.

Some parts of the app are not the page: the payment frame, a browser dialog, a download, a new tab, the page's clock
and the tab's storage. Each has its own handle, and two rules cover them. Listen before the action: register a dialog
handler with `once`, and start a wait for a download or a popup, before the click that causes it. The page's clock is
the page's alone: install it before `goto()`, move it only once the answers that set a deadline have arrived, and only
on a customer's page; Fernhill's own clock runs on. `stubPaymentFrame` stays in the tests whose claims are about the
order; `storefront/payment.spec.ts` pays through the real frame and is the stub's guard. A downloaded file is saved
with `testInfo.outputPath()` and read for what it says. A test that shows a time sets `timezoneId`.

The page layer names the parts of Fernhill's pages that tests share. A component is one part of a page that tests
drive on its own, in `e2e/components/`; a page object is a whole page that several tests open, in
`e2e/pages/*.page.ts`, and it can hand out components. A part goes into the page layer when two or more files act on
it or check it, unless it is a single element that its role and name already describe, or when finding it takes
markup knowledge. Three rules:

1. Hand tests locators, not what the page shows.
2. Act, and leave every check to the test: the page layer holds no `expect`.
3. Never decide who is logged in: a page object works for whoever owns the `Page` it is given.

A test builds a class with `new`, on the page fixture it asked for: `new ProductEditor(adminPage)`. The page layer
imports from `e2e/fixtures/index.ts` too: types, and in `components/` and `pages/` `test` for a step
(`test.step(…, { box: true })`) where one method does several actions; `api/` imports types only. The lint checks
both, and that no class named `…Page` lives outside `pages/`.

| Page layer | What it names |
| --- | --- |
| `components/header.ts` | `Header`: the search box, the main navigation, "Menu", `showNavigation()` and the cart link by its count |
| `components/layout.ts` | `inPhoneLayout()`: whether Fernhill shows its phone layout, which width alone decides (below 768 px) |
| `components/product-card.ts` | `ProductCard`: one product's card in a list, by the product's exact name |
| `components/login-form.ts` | `LoginForm`: the login form and `logIn()`, which fills and sends it |
| `components/order-summary.ts` | `OrderSummary`: the cart's order summary, its subtotal, shipping and total |
| `components/payment-frame.ts` | `PaymentFrame`: the card form inside the payment frame, from another origin, its first field and `pay()`, which fills and sends it |
| `pages/search-results.page.ts` | `SearchResults`: `/search`, its filters, `showFilters()`, `filterByCategory()`, `filterByPrice()` and `card()` |
| `pages/product-editor.page.ts` | `ProductEditor`: the admin form for a product, for any staff page |
| `pages/checkout.page.ts` | `Checkout`: `/checkout`, `enterAddress()`, the payment frame, the card summary, "Place order" and the page's message |

`expect` from the fixtures file adds two custom matchers: `toAddUp()`, an `OrderSummary` whose subtotal and shipping
add up to its total, and `toHaveNoViolations(known)`, a scan with no violations but the known ones.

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
| `account/orders.spec.ts` | 1 | Chapter 11 |
| `account/signup.spec.ts` | 1 | Chapter 11 |
| `../setup/leaks.teardown.ts` | 1 teardown test | Chapter 11 |
| `api/roles.spec.ts` | 4 | Chapter 12 |
| `api/orders.spec.ts` | 3 | Chapter 12 |
| `storefront/checkout.spec.ts` | 2 | Chapter 13 |
| `storefront/payment.spec.ts` | 2 | Chapter 14 |
| `visual/storefront.spec.ts` | 2 | Chapter 16 |
| `visual/account.spec.ts` | 1 | Chapter 16 |
| `a11y/storefront.spec.ts` | 8 | Chapter 17 |
| `../setup/target.setup.ts` | 1 setup test | Chapter 18 |
| `../setup/sessions.teardown.ts` | 2 teardown tests | Chapter 18 |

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
- **A status change can miss the order page, and checkout can call a placed order unpaid (tags `ch01-start` to
  `ch12-end`).** A status changed while the order page was connecting its socket reached no one, and when the answer
  to "Place order" was lost, checkout said nothing was charged while the server held the order. Fernhill is fixed
  from `ch13-start`, and Chapter 13 tells the story.
