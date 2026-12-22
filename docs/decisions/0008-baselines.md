# 0008: Pictures of regions, drawn in Playwright's image, named -linux everywhere

- Status: Accepted
- Date: 2026-11-08
- Chapter: 16 and 22
- Recorded: 2026-12-04, in Chapter 24

## Context

A picture drawn on one machine fails on another, and a full page changes for reasons no test is about.

## Decision

A picture test names its picture and pictures one region the test controls. `baselines.yml` draws baselines in Playwright's image; every machine compares against the `-linux` files; a person never updates them locally.

## Consequences

The lint rejects an unnamed `toHaveScreenshot()` and `fullPage: true` (Chapter 24). A renamed test orphans its baseline (review standard).

## Alternatives

Baselines per platform: 3 sets to keep true.
