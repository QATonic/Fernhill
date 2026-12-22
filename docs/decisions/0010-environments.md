# 0010: One copy of Fernhill per run, chosen by FERNHILL_ENV

- Status: Accepted
- Date: 2026-11-11
- Chapter: 18
- Recorded: 2026-12-04, in Chapter 24

## Context

The same suite runs against the suite's own copy and against a staging copy with no test controls.

## Decision

`e2e/environments.ts` holds one record per copy; a target check stops a run that reached the wrong copy. Tests ask what the copy allows (`testMode`, `suiteCopy`), never its name.

## Consequences

The lint rejects a comparison with `environment.name` (Chapter 24).

## Alternatives

A config per environment: settings drift apart.
