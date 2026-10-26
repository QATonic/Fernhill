# Playwright in Production: companion project

- `app/` is Fernhill Outfitters, the store the book's tests run against. See `app/README.md`.
- `demos/` holds short scripts that chapters ask you to run but not change. `demos/ch01/` is the first.
- `docs/` holds worksheets for the chapter challenges, starting with `docs/risk-map.md`.
- `e2e/` is the book's Playwright Test suite, built chapter by chapter from Chapter 2. It starts its own copy of
  Fernhill on ports 3100 and 3101 with fresh seed data for every run. To run it: copy `e2e/.env.example` to
  `e2e/.env`, build the app once (`npm run build` in `app/`), then `npm install` and `npx playwright test` in `e2e/`.

## Chapter tags

Each chapter starts and ends on a git tag, so you can begin at any chapter:

```bash
git checkout ch01-start
```

Chapter 1 adds no suite code, so `ch01-start` and `ch01-end` point at the same commit, and `ch02-start` is that
commit too.
