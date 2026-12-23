# Decisions

Each file records one decision about the suite: what was decided, why, what it costs and where the
book makes it. A decision changes by a new record that supersedes the old one, never by editing it:
the old record's status becomes "Superseded by NNNN". Start a record from `template.md` and number it
after the last one. Records 0001 to 0015 were written in Chapter 24 for decisions made earlier: their date
is the decision's, and "Recorded" is when the record was written.

| Record | Decision | Chapter | Status |
| --- | --- | --- | --- |
| [0001](0001-fixtures-file.md) | Specs import test and expect from the fixtures file and nothing else from Playwright | 8 | Accepted |
| [0002](0002-saved-sessions.md) | Staff log in once a run; customers are made per test | 9 | Accepted |
| [0003](0003-page-layer.md) | A page layer that acts and never checks | 10 | Accepted |
| [0004](0004-test-data.md) | Each test owns the data it changes, and a leak check proves it | 11 | Accepted |
| [0005](0005-api-client.md) | Calls go through FernhillApi; a spec writes no /api/ path | 12 | Accepted |
| [0006](0006-mocks.md) | A mock stands in for the server only when the claim is about the page | 13 | Accepted |
| [0007](0007-projects.md) | Projects named by the risk they cover | 15 | Accepted |
| [0008](0008-baselines.md) | Pictures of regions, drawn in Playwright's image, named -linux everywhere | 16 and 22 | Accepted |
| [0009](0009-known-findings.md) | An accessibility scan fails on anything not in a reviewed list | 17 | Accepted |
| [0010](0010-environments.md) | One copy of Fernhill per run, chosen by FERNHILL_ENV | 18 | Accepted |
| [0011](0011-parallel.md) | Every test may run beside any other; a shared view takes a lock | 19 | Accepted |
| [0012](0012-flake-policy.md) | One isolated retry on CI, a flaky test fails the run, a dated quarantine | 20 | Accepted |
| [0013](0013-pipeline.md) | A smoke gate, 2 shards, one merged report, values made up per run | 21 | Accepted |
| [0014](0014-image.md) | Every CI job runs in Playwright's image, and a check holds its version | 22 | Accepted |
| [0015](0015-reporters.md) | Reporters chosen by reader; a summary on every run's page | 23 | Accepted |
| [0016](0016-lint-rules.md) | The decisions a tool can check are lint rules, errors only, each naming its chapter | 24 | Accepted |
| [0017](0017-two-typescripts.md) | TypeScript 7 type-checks the suite; TypeScript 6 reads it for the lint | 24 | Accepted |
| [0018](0018-fixtures-by-concern.md) | Fixtures live by concern in fixtures/, joined in index.ts | 24 | Accepted |
| [0019](0019-migrate-claims.md) | A migrated test replaces an old one when it fails for the same defect | 25 | Accepted |
| [0020](0020-agents-propose.md) | An agent may change how a test finds things, never what it expects or does | 26 | Accepted |
| [0021](0021-one-upgrade-at-a-time.md) | One tool per upgrade, often, and the suite is broken on purpose afterwards | 27 | Accepted |
