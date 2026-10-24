# Chapter 1 demos

Three short scripts that each make a browser test fail in a different way. You run
them; you do not need to change them. They use the Playwright library directly, not
Playwright Test, which Chapter 2 introduces.

## Before you start

- Node.js 24 (`node --version` should print `v24.` something). Node.js 24 runs these
  `.ts` files directly; older versions cannot.
- Fernhill running in test mode, as `app/README.md` describes. Demo 2 needs test
  mode; the other two do not.
- In this folder:

  ```bash
  npm install
  npx playwright install chromium
  ```

  On Linux, if Chromium will not start, use `npx playwright install --with-deps chromium`.

Then put the test key from the app's `.env` into this terminal, and check everything:

| Shell | Set the key |
| --- | --- |
| macOS or Linux | `export FERNHILL_TEST_KEY=your-key` |
| Windows PowerShell | `$env:FERNHILL_TEST_KEY = "your-key"` |
| Windows Command Prompt | `set FERNHILL_TEST_KEY=your-key` |

```bash
npm run health
```

```text
Fernhill:  up at http://localhost:3000
Test mode: on
Test key:  accepted
```

If test mode is off or the key is rejected, the same command says what to change.

## Run them

| Command | Shows |
| --- | --- |
| `node 01-stale-total.ts` | Timing: a value read once, too early |
| `node 02-shared-stock.ts` | State: two tests sharing the last item in stock |
| `node 02-shared-stock.ts --own-product` | The same tests, each with data of its own |
| `node 03-narrow-window.ts` | Environment: a link that exists at one viewport width and not another |

The browser runs headless, so no window opens. To watch it, change
`chromium.launch()` to `chromium.launch({ headless: false })` in a demo.

If Fernhill is not at `http://localhost:3000`, set `FERNHILL_URL` (and `PAYMENTS_URL`
for Demo 2) the same way as the key.

## Putting the seed back after Demo 2

Without `--own-product`, Demo 2 buys the store's only Kestrel Stove. That breaks a
rule the rest of the book keeps: tests never change the seed data. Restore it with:

```bash
npm run reset
```

`npm run typecheck` checks the scripts with TypeScript, for editors and CI. Running
them never needs it. Because Node.js runs them without compiling, they use only
TypeScript that can be erased: type annotations, `as` and `interface`, but no `enum`
or `namespace`. Local imports keep the `.ts` extension.
