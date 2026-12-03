import { defineConfig } from '@playwright/test';

// The report job's config (Chapter 23): the reporters for a merge of the shards' blob reports, and
// testDir, which the merge takes as the root of every file path in the report. Nothing in it asks
// for the passwords that playwright.config.ts requires.
export default defineConfig({
  testDir: './tests',
  reporter: [
    ['html', { open: 'never' }],
    ['./reporters/run-summary.ts', { outputFile: 'playwright-report/summary.md' }],
  ],
});
