# Chapter 25: two suites to migrate

A Selenium suite and a Cypress suite for Fernhill, written for this chapter the way many suites are:
sleeps, stored elements, a shared browser and checks that check less than they say. Neither is a
model of how to use its tool.

| Test | Its claim | Fate | In the suite |
| --- | --- | --- | --- |
| TC-01 | The page title contains the store's name | Drop | Not checked: not worth a test |
| TC-02 | Search returns what was asked for | Fix the claim, then covered | `search.spec.ts`, "search from the header lists matching products" |
| TC-03 | Results can be sorted by price | New | `search.spec.ts`, "results can be sorted by price, lowest first" |
| TC-04 | A product can be added to the cart | Covered | `cart.spec.ts`, "cart total follows a quantity change" |
| TC-05 | The total follows the quantity | Covered | `cart.spec.ts`, "cart total follows a quantity change" |
| TC-06 | A wrong password is refused | Fix the claim, then new | `sessions.spec.ts`, "a wrong password is refused, and the guest stays logged out" |
| CY-01 | The total follows the quantity | Covered | `cart.spec.ts`, "cart total follows a quantity change" |
| CY-02 | A failed search can be tried again | Covered | `search.spec.ts`, "a search that fails can be tried again" |
| CY-03 | An email can have one account | New | `signup.spec.ts`, "an email that has an account cannot sign up again" |
| CY-04 | Clearing the cart asks first | Fix the claim, then covered | `cart.spec.ts`, "clearing the cart asks first, then empties it" |

Both need Fernhill running on port 3000. In `app/`, with its `.env` in place (Chapter 1):

```bash
npm run build && npm run seed && npm start
```

Then, in another terminal, in `demos/ch25/selenium/` (needs Chrome) or `demos/ch25/cypress/`:

```bash
npm ci
npm test
```

To break one thing in Fernhill, from the repository's root, then build and start it again:

```bash
node demos/ch25/defects/break.mjs search-ignored
git checkout app
```

The second line undoes it, and throws away every other change in `app/`, so the script stops when there
are any. Run without a name, it lists the 12 defects: these 8, 2 that Chapter 26 uses and 2 that Chapter 27 uses. Each breaks what Fernhill does, not only what it says.

CY-03 is flaky: it failed 9 times in 25 runs with nothing broken. Read why it failed before you count it.

`legacy-suites.yml` is a GitHub Actions workflow that runs both suites. It is an example and does not run
from here: copy it to `.github/workflows/` while a repository has both.
