# 0012: One isolated retry on CI, a flaky test fails the run, a dated quarantine

- Status: Accepted
- Date: 2026-12-02
- Chapter: 20
- Recorded: 2026-12-04, in Chapter 24

## Context

Retries hide defects; no retries make a team ignore red runs.

## Decision

`docs/flake-policy.md`: one retry on CI, alone; a test that needed it fails the run; a quarantine names its issue, its owner and an end date at most 14 days ahead, enforced by a fixture. The owner of a quarantine is the person named in its issue.

## Consequences

A quarantine names its owner (review standard).

## Alternatives

Retries until green: the suite stops reporting flaky tests.
