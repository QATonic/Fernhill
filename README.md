# Playwright in Production: companion project

- `app/` is Fernhill Outfitters, the store the book's tests run against. See `app/README.md`.
- `demos/` holds short scripts that chapters ask you to run but not change. `demos/ch01/` is the first.
- `docs/` holds worksheets for the chapter challenges, starting with `docs/risk-map.md`.
- `e2e/` will hold the Playwright suite. It does not exist yet: the book builds it chapter by chapter, starting in Chapter 2.

## Chapter tags

Each chapter starts and ends on a git tag, so you can begin at any chapter:

```bash
git checkout ch01-start
```

Chapter 1 adds no suite code, so `ch01-start` and `ch01-end` point at the same commit.
