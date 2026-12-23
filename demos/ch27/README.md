# Chapter 27: an upgrade, and what each test catches

- `upgrade-1.66.1.diff` moves the suite from Playwright 1.64.1 to 1.66.1: 6 files, 22 lines. On 23 December 2026 the
  suite passed with it on GitHub, in all 5 projects. `main` stays on 1.64.1, the version the book prints. From the
  repository's root, on a branch of its own: `git apply demos/ch27/upgrade-1.66.1.diff`, then `npm ci` in `e2e/`
  and `npx playwright install chromium webkit`.
- `catches.mjs` runs the suite against every defect of `demos/ch25/defects/break.mjs` and prints which tests fail.
  Name spec files to make it shorter: `node demos/ch27/catches.mjs storefront/cart.spec.ts`. It undoes each defect
  with `git checkout app`, so `app/` must have no changes of yours. Ctrl+C undoes the
  defect too; after a run that was killed in another way, run `git checkout app` yourself.
