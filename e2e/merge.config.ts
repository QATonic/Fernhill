import { defineConfig } from '@playwright/test';

// The report job's config (Chapter 23): the reporters for a merge of the shards' blob reports and
// nothing else, so the job needs no passwords, which playwright.config.ts asks for.
export default defineConfig({
  testDir: './tests',
  reporter: [
    ['html', { open: 'never' }],
    ['./reporters/run-summary.ts', { outputFile: 'playwright-report/summary.md' }],
  ],
});
