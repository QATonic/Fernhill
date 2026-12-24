# Fernhill Outfitters

A small outdoor-gear store built to be tested. It is the companion application for
the book *Browser Tests You Can Trust*: every behaviour the book teaches has a
deterministic trigger here.

Nothing is for sale, no card is charged, and no real card number should ever be entered.

## What is in it

- **Storefront:** search with filters, sorting and pagination; product pages with
  colour and size pickers; a cart; a three-step checkout whose card form sits in a
  cross-origin iframe.
- **Accounts:** sign-up, login, sessions that expire, order history, live order
  status over a WebSocket, PDF invoices.
- **Admin:** product and stock management with image upload, order status changes,
  and one deliberately awkward legacy page (`/admin/reports`).
- **Roles:** guest, customer, support (read-only) and admin.
- **API:** REST under `/api`, with one error shape throughout.
- **Test controls:** `/api/test/*`, available only in test mode.

The stack is TypeScript throughout: React and Vite for the front end, Express for
the API, and the SQLite module that ships with Node.js for storage. There is no
native module to compile.

## Requirements

- Node.js 24, the version the book uses. Node.js 22.13 or later also works, and
  prints one "SQLite is an experimental feature" warning at start-up.
- npm.

The database uses `node:sqlite`, which is built into Node.js. Node.js labels that
module a release candidate from version 25.7 and experimental before it. All use of
it is confined to `server/db.ts`.

## Run it

```bash
cd app
npm install
cp .env.example .env      # then set ADMIN_PASSWORD and SUPPORT_PASSWORD
npm run dev
```

Open <http://localhost:3000>. The app refuses to start until both passwords are set.

For a production-style run, which is what tests should target:

```bash
npm run build
npm start
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app with hot reload |
| `npm run build` | Type-checks, then builds the front end and the server into `dist/` |
| `npm start` | Runs the built app |
| `npm run seed` | Puts the database back to the seed. Stop the app first |
| `npm run typecheck` | Type-checks without building |

## Configuration

Everything is set through environment variables, or a `.env` file beside `package.json`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | 3000 | Storefront, admin and API |
| `PAYMENTS_PORT` | 3001 | The payment frame's separate origin |
| `PAYMENTS_ORIGIN` | Same host, payments port | Set this if the payment frame is reached at a different address |
| `DATABASE_FILE` | `./data/fernhill.sqlite` | The SQLite file. Created from the seed when absent |
| `SESSION_TTL_MINUTES` | 30 | Minutes without activity before a login expires |
| `ADMIN_PASSWORD` | none, required | Password for `admin@fernhill.test` |
| `SUPPORT_PASSWORD` | none, required | Password for `support@fernhill.test` |
| `FERNHILL_TEST_MODE` | unset | Set to `1` to enable the test controls |
| `FERNHILL_TEST_KEY` | none, required in test mode | Value expected in the `x-fernhill-test-key` header |

Uploaded product images are stored in an `uploads` folder next to the database file.

## Accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@fernhill.test` | `ADMIN_PASSWORD` |
| Support (read-only) | `support@fernhill.test` | `SUPPORT_PASSWORD` |
| Customer | Sign up at `/signup`, or create one with a test control | Your choice |

## Test cards

Any 16-digit number works. The last four digits decide what happens.

| Card number ends in | Result |
| --- | --- |
| `0002` | Declined |
| `0003` | Approved after 5 seconds |
| Anything else | Approved at once |

Use any name, an expiry date in the form `MM/YY`, and any 3-digit security code.

## Seed data

A new database holds 24 products in 4 categories (6 each), 2 staff accounts, and no
customers or orders. Ids run from `prod_0001` to `prod_0024`; variant ids are
`var_PPNN` (product number, then variant number). Prices, stock and timestamps are
fixed in `server/seed-data.ts`.

Products chosen to teach something:

| Product | Property |
| --- | --- |
| Ridgeline 2 Tent, Ridgeline 2 Tent Footprint | Near-identical names |
| Cinder Trail Runner | 2 colours by 6 sizes; Ember in size 9 is sold out |
| Tarn 45 Pack | Stock 0 |
| Kestrel Stove | Stock 1. Tests should not buy it |
| Summit Expedition Four-Season Mountaineering Tent with Vestibule | A very long name |
| Ember Cook Set | The daily deal, with a countdown |

## Test controls

Start the app with `FERNHILL_TEST_MODE=1` and `FERNHILL_TEST_KEY=<a value>`, and send
that value in the `x-fernhill-test-key` header. Without test mode these paths answer 404.

| Method | Path | Does |
| --- | --- | --- |
| POST | `/api/test/customers` | Creates a customer with a unique email. Optional `name`, `email`, `password`, `cart`, `orders` (each with `items`, optional `status` and `createdAt`). Returns `id`, `email`, `password`, `orderIds` |
| DELETE | `/api/test/customers/:id` | Deletes the customer with their cart, orders, sessions and faults |
| POST | `/api/test/products` | Creates a product. Optional `name`, `slug`, `price`, `stock`, `variants`, `categoryId`, `published` |
| DELETE | `/api/test/products/:id` | Deletes it, even if it is on an order |
| POST | `/api/test/orders` | Creates an order: `customerId`, `items`, optional `status` and `createdAt`, an ISO 8601 time with `Z` or an offset, such as `2026-10-02T10:00:00Z`; any other value answers 422 |
| POST | `/api/test/sessions/expire` | Ends a customer's sessions: `customerId` |
| POST | `/api/test/faults` | Arms a fault: `customerId`, `fault`, optional `delayMs`, `times` |
| DELETE | `/api/test/faults?customerId=` | Clears a customer's faults |
| POST | `/api/test/reset` | Restores the whole database to the seed |

Things worth knowing:

- Products made by a test control are **not listed** in the store unless `published`
  is `true`. Their page still opens at `/products/<slug>`. This keeps one test's
  product out of another test's search results.
- Orders made by a test control do not take stock and do not charge a card.
- Faults are `search-slow` (delays `GET /api/products` by `delayMs`) and
  `order-submit-500` (fails `POST /api/orders`, once by default). A fault applies to
  one customer only.
- `reset` wipes every test's data. Call it before a run, never inside a test that
  shares the app with others.

## Checking the app itself

`scripts/smoke.mjs` exercises the API end to end: catalogue, carts, sign-up, roles,
checkout, faults, the WebSocket and the test controls. It needs the app running in
test mode and cleans up after itself.

```bash
BASE_URL=http://localhost:3000 PAYMENTS_URL=http://localhost:3001 \
FERNHILL_TEST_KEY=<key> ADMIN_PASSWORD=<admin> SUPPORT_PASSWORD=<support> \
node scripts/smoke.mjs
```

This script checks the application. It is not part of the book's Playwright suite,
which lives in `e2e/` and is built chapter by chapter.

## Layout

```text
app/
  server/          API, sessions, database, payment stand-in, WebSocket
    routes/        one file per group of endpoints
    seed-data.ts   the fixed catalogue
  shared/types.ts  types used by both the API and the front end
  src/             the React front end
    pages/         one file per area of the site
    components/    header, product card, idle warning
  public/images/   product artwork (generated by scripts/make-images.mjs)
  scripts/         smoke check and artwork generator
  Dockerfile       Fernhill as an image, for a stand-in (Chapter 22)
  .dockerignore    keeps node_modules, dist, data and .env out of the image
```

## Deliberate imperfections

These are in the app on purpose, and the list is complete. Anything else that is
hard to locate or behaves oddly is a defect.

- Search result cards carry identical "Add to cart" buttons.
- Two products have near-identical names.
- `/admin/reports` is built from divs with no roles, generated class names,
  unlabelled inputs, low-contrast text, a clickable div and an image with no alt text.
- The home page has a carousel that moves by itself and a countdown; order pages show
  relative times such as "3 minutes ago".
- "Place order" stays disabled until the shipping address and card are complete, and
  the filter drawer slides in on narrow screens.
- Cart totals update a moment after a quantity changes.
