# Playwright in Production: companion project

- `app/` is Fernhill Outfitters, the store the book's tests run against. See `app/README.md`.
- `demos/` holds short scripts that chapters ask you to run but not change. `demos/ch01/` is the first.
- `docs/` holds worksheets for the chapter challenges, starting with `docs/risk-map.md`.
- `e2e/` is the book's Playwright Test suite, built chapter by chapter from Chapter 2. For every run it builds
  Fernhill, writes fresh seed data and starts its own copy on ports 3100 and 3101, with settings from `e2e/.env`
  only (never `app/.env`). To run it: run `npm install` in `app/` once, copy `e2e/.env.example` to `e2e/.env`,
  then run `npm install`, `npx playwright install chromium` and `npx playwright test` in `e2e/`.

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
