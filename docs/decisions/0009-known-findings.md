# 0009: An accessibility scan fails on anything not in a reviewed list

- Status: Accepted
- Date: 2026-11-09
- Chapter: 17
- Recorded: 2026-12-04, in Chapter 24

## Context

Fernhill has accessibility findings its developers know about; a scan that fails on them is ignored, and one that skips rules hides new ones.

## Decision

`makeAxeBuilder` sets the rules once; `toHaveNoViolations(known)` fails on a violation not in the list and on a known finding no longer found. Each known finding names the issue raised.

## Consequences

The lint keeps scan settings in the fixture (Chapter 24). The known list is reviewed (review standard).

## Alternatives

Turning rules off: quiet, and blind.
