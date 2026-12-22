# 0007: Projects named by the risk they cover

- Status: Accepted
- Date: 2026-11-08
- Chapter: 15
- Recorded: 2026-12-04, in Chapter 24

## Context

Running every test in every browser multiplies the cost without multiplying what is learned.

## Decision

Four default projects, `chromium`, `webkit`, `mobile-chrome` and `mobile-safari`, and `firefox` when chosen; staff tests at desktop sizes; tests ask the layout, never the engine.

## Consequences

Devices live in the config; a test never branches on `browserName` or `isMobile` (lint, Chapter 24).

## Alternatives

Every test in every project: 5 times the cost for the same claims.
