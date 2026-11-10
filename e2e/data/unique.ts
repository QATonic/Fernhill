import { randomBytes } from 'node:crypto';

// A short random tag that keeps one test's records apart from every other test's,
// in this run and the next. No test checks it; tests check the values they set.
export function unique(): string {
  return randomBytes(4).toString('hex');
}
