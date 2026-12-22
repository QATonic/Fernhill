# 0004: Each test owns the data it changes, and a leak check proves it

- Status: Accepted
- Date: 2026-11-06
- Chapter: 11
- Recorded: 2026-12-04, in Chapter 24

## Context

Tests that share records fail together and in each other's order.

## Decision

Builders in `data/` describe records; factory fixtures make them through the test controls and delete them after the test, passed or failed. A teardown project counts what a run left and fails a run that left anything.

## Consequences

Builders import nothing from Playwright (lint). A view every test reads is not copied but locked (0011).

## Alternatives

Seeded fixtures shared by all tests: fast, and every test depends on every other.
