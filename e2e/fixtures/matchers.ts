// The suite's own matchers on Playwright's expect (Chapters 10 and 17).
import { test, expect as baseExpect, type Locator } from '@playwright/test';
import type AxeBuilder from '@axe-core/playwright';
import type { OrderSummary } from '../components/order-summary';

// What a scan returns.
type AxeResults = Awaited<ReturnType<AxeBuilder['analyze']>>;

// An amount as the page shows it, such as "$1,234.50", in cents.
function cents(text: string | null): number {
  return Math.round(Number((text ?? '').replace(/[^0-9.]/g, '')) * 100);
}

// Playwright's expect, with the suite's own matchers.
export const expect = baseExpect.extend({
  // An order summary whose subtotal and shipping add up to its total. Fernhill draws the
  // three amounts together, but they are read one at a time and a save can land between
  // two reads, so they are read again until they give the answer expected. The amounts
  // before a change add up too: check first what only the change makes true.
  async toAddUp(summary: OrderSummary, options: { timeout?: number } = {}) {
    const amount = async (field: Locator) => cents(await field.textContent());
    let read: { subtotal: number; shipping: number; total: number } | undefined;
    try {
      await baseExpect(async () => {
        read = {
          subtotal: await amount(summary.subtotal),
          shipping: await amount(summary.shipping),
          total: await amount(summary.total),
        };
        // Under .not, wait for the amounts to disagree instead.
        baseExpect(read.subtotal + read.shipping === read.total).toBe(!this.isNot);
      }).toPass({ timeout: options.timeout ?? this.timeout });
    } catch {
      // Reported below, with the amounts read last.
    }
    if (!read) {
      // Nothing to check fails with and without .not.
      return { name: 'toAddUp', pass: this.isNot, message: () => `Found no amounts to read in ${summary.root}` };
    }
    const { subtotal, shipping, total } = read;
    return {
      name: 'toAddUp',
      pass: subtotal + shipping === total,
      message: () =>
        `Expected subtotal ${subtotal} and shipping ${shipping} ${this.isNot ? 'not ' : ''}to add up to total ${total}, in cents`,
    };
  },

  // A scan with no violations but the known ones. A known finding names the rule and, when it
  // is one element, axe's selector for that element. A known finding that is no longer found
  // fails too, so that the list stays true once the developers fix it. It attaches what axe found,
  // so it is async: await it, as a web-first assertion is awaited.
  async toHaveNoViolations(results: AxeResults, known: KnownFinding[] = []) {
    const covers = (k: KnownFinding, f: { rule: string; target: string }) =>
      k.rule === f.rule && (k.target === undefined || k.target === f.target);
    // One entry per element: the rule, where it is, what it is and why axe failed it.
    const found = results.violations.flatMap((v) =>
      v.nodes.map((n) => {
        const target = n.target.join(' ');
        const why = (n.failureSummary ?? '').replace(/\n\s*/g, ' ');
        return { rule: v.id, target, line: `${v.id} (${v.impact}) at ${target}: ${v.help}\n    ${n.html}\n    ${why}` };
      }),
    );
    const unexpected = found.filter((f) => !known.some((k) => covers(k, f))).map((f) => f.line);
    const gone = known
      .filter((k) => !found.some((f) => covers(k, f)))
      .map((k) => `known finding no longer found, remove it: ${k.rule}${k.target ? ` at ${k.target}` : ''} (${k.issue})`);
    const problems = [...unexpected, ...gone];
    // Every finding axe made, kept beside the test in the report (Chapter 23).
    await test.info().attach('axe violations', {
      body: JSON.stringify(results.violations, null, 2),
      contentType: 'application/json',
    });
    return {
      name: 'toHaveNoViolations',
      pass: problems.length === 0,
      message: () => (this.isNot ? 'Expected violations beyond the known ones, and found none' : problems.join('\n')),
    };
  },
});

// A violation reviewed and raised with Fernhill's developers: the rule, axe's selector for the
// element when the finding is one element, and the issue raised.
export interface KnownFinding {
  rule: string;
  target?: string;
  issue: string;
}
