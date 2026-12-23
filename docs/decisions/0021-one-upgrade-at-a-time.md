# 0021: One tool per upgrade, often, and the suite is broken on purpose afterwards

- Status: Accepted
- Date: 2026-12-23
- Chapter: 27

## Context

Playwright's package, image, browsers and pictures belong to one version. A green run after an upgrade shows that nothing complains, which is also what a suite that stopped checking shows.

## Decision

One tool is upgraded per pull request, at least monthly, by `docs/upgrade-checklist.md`. For Playwright the package, the image tags and the README move in one commit; pictures are redrawn only when they differ and the differences have been read. The suite is then run against 3 defects of `demos/ch25/defects/break.mjs`, and must fail for each.

## Consequences

A failure after an upgrade has one possible cause. The move from 1.64.1 to 1.66.1, tried on 23 December 2026, changed 22 lines and no picture. `main` stays on 1.64.1, the version the book prints; the diff is in `demos/ch27/`.

## Alternatives

A yearly upgrade of everything: many causes at once, and a year of notes to read; a bot that merges on green: the same pull request without the reading, so it may open them and not merge them.
