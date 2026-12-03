# 0018: Fixtures live by concern in fixtures/, joined in index.ts

- Status: Accepted
- Date: 2026-12-04
- Chapter: 24

## Context

`fixtures/index.ts` reached 474 lines with 22 fixtures, 2 matchers and 7 helpers: past what one reader holds.

## Decision

`run.ts` (options, quarantine, environment, test controls), `data.ts` (factories), `sessions.ts` (staff and customer pages), `pages.ts` (prepared pages), `matchers.ts` (`expect`); `index.ts` joins them with `mergeTests()` and stays the only import.

## Consequences

A new fixture goes in the module of its concern; a new concern gets a module and a line in `index.ts`. The lint rejects an import of a module in `fixtures/` from outside it, since such a test lacks the other modules' fixtures. Supersedes nothing: 0001 still holds.

## Alternatives

One file: every change touches every reader's file; a file per fixture: 22 files for one idea each.
