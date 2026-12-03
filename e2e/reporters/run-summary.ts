// A short summary of a run, for people who will not open the HTML report (Chapter 23): the counts,
// every test that failed or needed a retry, the slowest tests and, with a history file, the tests
// that were not clean in the last runs. On GitHub it goes to the run's summary page as well.
// It prints titles and places only, never an error message: an error can quote what a test typed.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';

type Options = { outputFile?: string; slowest?: number; historyFile?: string; historyRuns?: number };
type Run = { date: string; commit: string; outcomes: Record<string, string> };

export default class RunSummary implements Reporter {
  private config!: FullConfig;
  private suite!: Suite;
  private readonly time = new Map<TestCase, number>();

  constructor(private readonly options: Options = {}) {}

  // It writes files only, so the list reporter keeps the terminal.
  printsToStdio() {
    return false;
  }

  onBegin(config: FullConfig, suite: Suite) {
    this.config = config;
    this.suite = suite;
  }

  // Every attempt counts toward the time a test cost the run.
  onTestEnd(test: TestCase, result: TestResult) {
    this.time.set(test, (this.time.get(test) ?? 0) + result.duration);
  }

  async onEnd(result: FullResult) {
    const tests = this.suite.allTests();
    const by = (outcome: string) => tests.filter((t) => t.results.length && t.outcome() === outcome);
    const environment = this.config.metadata.environment;
    const lines = [
      `### Playwright: ${result.status}`,
      '',
      `${by('expected').length} passed, ${by('unexpected').length} failed, ${by('flaky').length} flaky, ` +
        `${by('skipped').length} skipped, ${tests.filter((t) => !t.results.length).length} did not run; ` +
        `${(result.duration / 1000).toFixed(1)} s` +
        (this.config.shard ? `, shard ${this.config.shard.current} of ${this.config.shard.total}` : '') +
        (environment ? `, against ${environment}` : ''),
      '',
    ];
    for (const [heading, outcome] of [['Failed', 'unexpected'], ['Flaky: passed on a retry', 'flaky']]) {
      const list = by(outcome).map((t) => `- ${name(t)} (${place(t)})`);
      if (list.length) lines.push(`**${heading}**`, '', ...list, '');
    }
    const slowest = [...this.time].sort((a, b) => b[1] - a[1]).slice(0, this.options.slowest ?? 5);
    lines.push('**Slowest**', '', '| Test | Time |', '| --- | ---: |');
    lines.push(...slowest.map(([t, ms]) => `| ${name(t)} | ${(ms / 1000).toFixed(1)} s |`), '');
    if (this.options.historyFile) lines.push(...this.history(tests, this.options.historyFile));

    const text = lines.join('\n') + '\n';
    const file = path.resolve(this.options.outputFile ?? 'run-summary.md');
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  }

  // Adds this run's outcomes to the history file, keeps the last runs and lists every test that
  // failed or needed a retry in any of them.
  private history(tests: TestCase[], historyFile: string) {
    const file = path.resolve(historyFile);
    const old: Run[] = existsSync(file)
      ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
      : [];
    const outcomes = Object.fromEntries(tests.filter((t) => t.results.length).map((t) => [name(t), t.outcome()]));
    const commit = process.env.GITHUB_SHA?.slice(0, 7) ?? 'local';
    const runs = [...old, { date: new Date().toISOString(), commit, outcomes }].slice(-(this.options.historyRuns ?? 14));
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, runs.map((run) => JSON.stringify(run)).join('\n') + '\n');

    const rows = new Map<string, { flaky: number; failed: number; ran: number }>();
    for (const [test, outcome] of runs.flatMap((run) => Object.entries(run.outcomes))) {
      const row = rows.get(test) ?? { flaky: 0, failed: 0, ran: 0 };
      row.ran++;
      if (outcome === 'flaky') row.flaky++;
      if (outcome === 'unexpected') row.failed++;
      rows.set(test, row);
    }
    const unclean = [...rows].filter(([, row]) => row.flaky + row.failed > 0);
    return [
      `**Not clean in the last ${runs.length} runs**`,
      '',
      ...(unclean.length
        ? ['| Test | Flaky | Failed | Ran |', '| --- | ---: | ---: | ---: |',
           ...unclean.map(([test, row]) => `| ${test} | ${row.flaky} | ${row.failed} | ${row.ran} |`)]
        : ['None.']),
      '',
    ];
  }
}

// "[chromium] storefront/cart.spec.ts › …": the project, the file under tests/ and the titles.
const name = (t: TestCase) => `[${t.parent.project()?.name}] ${t.titlePath().slice(2).join(' › ')}`;
const place = (t: TestCase) => `${path.relative(process.cwd(), t.location.file)}:${t.location.line}`;
