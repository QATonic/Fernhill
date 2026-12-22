# 0013: A smoke gate, 2 shards, one merged report, values made up per run

- Status: Accepted
- Date: 2026-12-02
- Chapter: 21
- Recorded: 2026-12-04, in Chapter 24

## Context

Every pull request needs an answer in minutes, and a secret in a repository outlives the people who know it.

## Decision

`.github/workflows/e2e.yml`: smoke first, then the 2 Chromium projects in 2 shards, merged into one report; the quarantine beside them; every job makes its own passwords and test key.

## Consequences

No repository secret exists. A ruleset on `main` makes the gate binding (Chapter 24, applied by the repository's owner).

## Alternatives

One long job: slower answers.
