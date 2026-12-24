<div align="center">

# Playwright in Production

**The companion code for the book: an online store, and the test suite you build for it**

[![Tests](https://github.com/QATonic/Fernhill/actions/workflows/e2e.yml/badge.svg?branch=main)](https://github.com/QATonic/Fernhill/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-1f4e5f.svg)](LICENSE)
![Playwright 1.64.1](https://img.shields.io/badge/Playwright-1.64.1-2e7d32.svg)
![Node.js 24 or 26](https://img.shields.io/badge/Node.js-24%20or%2026-2e7d32.svg)

[Quick start](#quick-start) · [Follow the book](#follow-the-book) · [Run the tests](#run-the-tests) · [How the suite works](#how-the-suite-works) · [Help](#when-something-goes-wrong)

<img src="docs/images/fernhill-search.png" alt="Fernhill Outfitters, the store the tests run against: a search page with filters on the left and tents in a grid" width="760">

</div>

## What is this?

**Fernhill Outfitters** is a store for outdoor gear, built to be tested. It has a cart, a checkout, accounts and an admin area, and some deliberately awkward pages. Nothing is for sale and no payment leaves your machine.

Around it, the book builds a Playwright Test suite in TypeScript, one chapter at a time. The finished suite is on `main`. Every chapter starts and ends at a git tag, so you can begin anywhere.

| Folder | What is in it |
| --- | --- |
| [`app/`](app/README.md) | Fernhill, the store: React, Express and SQLite |
| [`e2e/`](e2e) | The Playwright Test suite |
| [`demos/`](demos) | Short scripts and examples that single chapters use |
| [`docs/`](docs) | The guide to the suite, its policies and the decisions behind it |

## Quick start

You need **Node.js 24 or 26** and **Git**.

**1. Get the code**

```bash
git clone https://github.com/QATonic/Fernhill.git
cd Fernhill
```

**2. Install the store**

```bash
cd app
npm install
cd ..
```

**3. Install the suite and a browser**

```bash
cd e2e
npm install
npx playwright install chromium
```

**4. Make your settings file**

```bash
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env`. The values in it are throwaway ones; change them if you like.

**5. Run the smoke tests**

```bash
npx playwright test --project=chromium --grep "@smoke"
```

Playwright builds the store, fills it with fresh data, starts it on ports 3100 and 3101, runs the tests and stops it again. You do not start anything yourself.

> [!TIP]
> To look at the store in your own browser, follow [`app/README.md`](app/README.md). It runs at `http://localhost:3000`.

## Follow the book

Go to the tag where your chapter starts, then install, because the tags do not all use the same packages:

```bash
git checkout ch08-start
cd app
npm ci
cd ../e2e
npm ci
cd ..
```

Compare your work with the book's at any time:

```bash
git diff ch08-end -- e2e
```

<details open>
<summary><b>Part I: Foundations</b> (Chapters 1 to 6)</summary>

| | Chapter | Start | End |
| ---: | --- | --- | --- |
| 1 | Why Browser Tests Fail | [`ch01-start`](../../tree/ch01-start) | [`ch01-end`](../../tree/ch01-end) |
| 2 | A First Test You Can Trust | [`ch02-start`](../../tree/ch02-start) | [`ch02-end`](../../tree/ch02-end) |
| 3 | Locators | [`ch03-start`](../../tree/ch03-start) | [`ch03-end`](../../tree/ch03-end) |
| 4 | Actions and Auto-Waiting | [`ch04-start`](../../tree/ch04-start) | [`ch04-end`](../../tree/ch04-end) |
| 5 | Assertions That Wait | [`ch05-start`](../../tree/ch05-start) | [`ch05-end`](../../tree/ch05-end) |
| 6 | Debugging with Traces | [`ch06-start`](../../tree/ch06-start) | [`ch06-end`](../../tree/ch06-end) |

</details>

<details>
<summary><b>Part II: Designing tests</b> (Chapters 7 to 11)</summary>

| | Chapter | Start | End |
| ---: | --- | --- | --- |
| 7 | Structure and Isolation | [`ch07-start`](../../tree/ch07-start) | [`ch07-end`](../../tree/ch07-end) |
| 8 | Fixtures | [`ch08-start`](../../tree/ch08-start) | [`ch08-end`](../../tree/ch08-end) |
| 9 | Authentication and Roles | [`ch09-start`](../../tree/ch09-start) | [`ch09-end`](../../tree/ch09-end) |
| 10 | Page Objects and Their Alternatives | [`ch10-start`](../../tree/ch10-start) | [`ch10-end`](../../tree/ch10-end) |
| 11 | Test Data | [`ch11-start`](../../tree/ch11-start) | [`ch11-end`](../../tree/ch11-end) |

</details>

<details>
<summary><b>Part III: Network and browser</b> (Chapters 12 to 14)</summary>

| | Chapter | Start | End |
| ---: | --- | --- | --- |
| 12 | API Testing | [`ch12-start`](../../tree/ch12-start) | [`ch12-end`](../../tree/ch12-end) |
| 13 | Network Interception and Mocking | [`ch13-start`](../../tree/ch13-start) | [`ch13-end`](../../tree/ch13-end) |
| 14 | Hard-to-Automate UI | [`ch14-start`](../../tree/ch14-start) | [`ch14-end`](../../tree/ch14-end) |

</details>

<details>
<summary><b>Part IV: Beyond functional checks</b> (Chapters 15 to 17)</summary>

| | Chapter | Start | End |
| ---: | --- | --- | --- |
| 15 | Cross-Browser and Responsive | [`ch15-start`](../../tree/ch15-start) | [`ch15-end`](../../tree/ch15-end) |
| 16 | Visual Testing | [`ch16-start`](../../tree/ch16-start) | [`ch16-end`](../../tree/ch16-end) |
| 17 | Accessibility | [`ch17-start`](../../tree/ch17-start) | [`ch17-end`](../../tree/ch17-end) |

</details>

<details>
<summary><b>Part V: Scale</b> (Chapters 18 to 23)</summary>

| | Chapter | Start | End |
| ---: | --- | --- | --- |
| 18 | Configuration and Environments | [`ch18-start`](../../tree/ch18-start) | [`ch18-end`](../../tree/ch18-end) |
| 19 | Parallelism and Sharding | [`ch19-start`](../../tree/ch19-start) | [`ch19-end`](../../tree/ch19-end) |
| 20 | Flakiness | [`ch20-start`](../../tree/ch20-start) | [`ch20-end`](../../tree/ch20-end) |
| 21 | CI/CD Pipelines | [`ch21-start`](../../tree/ch21-start) | [`ch21-end`](../../tree/ch21-end) |
| 22 | Docker and Remote Execution | [`ch22-start`](../../tree/ch22-start) | [`ch22-end`](../../tree/ch22-end) |
| 23 | Reporting and Observability | [`ch23-start`](../../tree/ch23-start) | [`ch23-end`](../../tree/ch23-end) |

</details>

<details>
<summary><b>Part VI: Architecture and judgment</b> (Chapters 24 to 27)</summary>

| | Chapter | Start | End |
| ---: | --- | --- | --- |
| 24 | Framework Architecture | [`ch24-start`](../../tree/ch24-start) | [`ch24-end`](../../tree/ch24-end) |
| 25 | Migrating from Selenium and Cypress | [`ch25-start`](../../tree/ch25-start) | [`ch25-end`](../../tree/ch25-end) |
| 26 | AI-Assisted Testing | [`ch26-start`](../../tree/ch26-start) | [`ch26-end`](../../tree/ch26-end) |
| 27 | Limits and Long-Term Care | [`ch27-start`](../../tree/ch27-start) | [`ch27-end`](../../tree/ch27-end) |

</details>

Appendix F, on component tests, starts from [`appendix-f`](../../tree/appendix-f). Two early bugs in the store, and the tags that have them, are in the [notes on the chapter tags](docs/chapter-notes.md).

> [!NOTE]
> At a chapter's tag, this README is the one that chapter left behind. The book refers to that one, not to the page you are reading now.

## Run the tests

In `e2e/`:

| To do this | Run |
| --- | --- |
| Run everything in desktop Chromium | `npx playwright test --project=chromium` |
| Run one fast test for each feature | `npm run test:smoke -- --project=chromium` |
| Run one file | `npx playwright test cart.spec.ts --project=chromium` |
| Watch and step through the tests | `npm run test:ui` |
| Open the last report | `npm run report` |
| Check the types | `npm run typecheck` |
| Check the suite's rules | `npm run lint` |

Without `--project`, a run also uses WebKit and two phone layouts. Install WebKit first with `npx playwright install webkit`.

> [!IMPORTANT]
> The screenshot tests compare with pictures drawn in Playwright's Docker image, so they can fail on your machine with nothing wrong. To run without comparing them, add `--ignore-snapshots`. To run them as CI does, see [Screenshot tests](docs/suite-guide.md#screenshot-tests).

## How the suite works

Each layer has one job, and the lint checks what it may import:

```mermaid
flowchart TD
    S["<b>Specs</b><br/>What a customer does, and every check"]
    F["<b>Fixtures</b><br/>Pages, logins and data for each test"]
    P["<b>Page layer</b><br/>Names the parts of a page"]
    A["<b>API client</b><br/>One method per call"]
    D["<b>Data builders</b><br/>Default products, customers and orders"]
    S --> F
    S --> P
    S --> A
    F --> P
    F --> A
    F --> D
```

| Read this | To learn |
| --- | --- |
| [Guide to the test suite](docs/suite-guide.md) | How everything works, with every fixture and page object |
| [Decision records](docs/decisions/README.md) | Why each rule exists |
| [Review standard](docs/review.md) | What a person checks before a merge |
| [Flaky-test policy](docs/flake-policy.md) | What to do when a test fails only sometimes |
| [Upgrade checklist](docs/upgrade-checklist.md) | How to move to a new Playwright version |
| [Maintenance calendar](docs/maintenance.md) | What to do weekly, monthly and quarterly |

## When something goes wrong

| What you see | Try this |
| --- | --- |
| `FERNHILL_TEST_KEY is not set`, or another name | Copy `e2e/.env.example` to `e2e/.env` |
| `Executable doesn't exist` | Run `npx playwright install chromium` in `e2e/` |
| A port is already in use | Stop the other run: one run at a time uses 3100 and 3101 |
| Errors after changing to another tag | Run `npm ci` again in `app/` and in `e2e/` |
| Only screenshot tests fail | Your machine draws text differently; see the note above |

Each chapter also has a table called "Common failures and debugging".

Found a mistake in the code? [Open an issue](../../issues/new), and say which tag you are on.

## License

The code is under the [MIT License](LICENSE), © 2026 Santosh Karad. The text of the book is not part of this repository or its license.
