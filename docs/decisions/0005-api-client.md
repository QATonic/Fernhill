# 0005: Calls go through FernhillApi; a spec writes no /api/ path

- Status: Accepted
- Date: 2026-11-06
- Chapter: 12
- Recorded: 2026-12-04, in Chapter 24

## Context

A path written into 20 specs changes in 20 places, and a call that checks its own response hides the claim.

## Decision

`api/fernhill-api.ts` holds one method per call a test makes and returns the response; the test checks it. Test-control calls live in fixtures. The page layer never calls the API.

## Consequences

The lint rejects an `/api/` path as a call's first argument in `tests/` and an `api/` import in the page layer (Chapter 24). `toBeOK()` only on the test's own contexts (review standard).

## Alternatives

Raw `request.get()` in specs: shorter, and the paths drift.
