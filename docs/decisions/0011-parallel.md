# 0011: Every test may run beside any other; a shared view takes a lock

- Status: Accepted
- Date: 2026-11-14
- Chapter: 19
- Recorded: 2026-12-04, in Chapter 24

## Context

A suite that runs in order hides tests that depend on each other and wastes the machine.

## Decision

`fullyParallel: true`. A record a test can copy, the test owns; a view every test reads takes the `catalog` lock.

## Consequences

No serial mode (lint, Chapter 24). A listing read takes the lock (review standard).

## Alternatives

Serial files where tests interfere: slower, and the interference stays.
