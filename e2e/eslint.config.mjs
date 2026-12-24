// The suite's lint rules (Chapter 24): the decisions of earlier chapters that a tool can check.
// typescript-eslint reads the files with TypeScript 6, installed as "typescript"; the type check
// runs TypeScript 7, installed as "@typescript/native" (TypeScript's own side-by-side setup).
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import playwright from 'eslint-plugin-playwright';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import importX from 'eslint-plugin-import-x';

const tests = ['tests/**/*.ts', 'seed/**/*.ts'];
const specs = ['tests/**/*.ts', 'seed/**/*.ts', 'setup/**/*.ts'];
const pageLayer = ['components/**/*.ts', 'pages/**/*.ts'];

// A call to name: `name(` or `x.name(`.
const call = (name) => `CallExpression:matches([callee.name=${name}], [callee.property.name=${name}])`;

// Chapter 18: a test asks what a copy can do (environment.testMode, suiteCopy), never its name.
// Chapter 4: dispatchEvent() and trial skip what a customer does.
const everywhere = [
  { selector: "BinaryExpression > MemberExpression[object.name='environment'][property.name='name']",
    message: 'Ask what the copy can do (testMode, suiteCopy), not its name (Chapter 18).' },
  { selector: call('dispatchEvent'),
    message: 'dispatchEvent() skips what a customer does; give the reason in an eslint-disable comment (Chapter 4).' },
  { selector: "Property[key.name='trial'][value.value=true]",
    message: 'trial: true acts on nothing; give the reason in an eslint-disable comment (Chapter 4).' },
  { selector: ':matches(Literal[value=/api\\/test\\/reset/], TemplateElement[value.raw=/api\\/test\\/reset/])',
    message: 'Resetting Fernhill is run-level; no test or fixture does it (Chapter 19).' },
];
// Chapter 10: a class named ...Page is a page object, and page objects live in pages/.
const pageClassOutsidePages = [
  { selector: 'ClassDeclaration[id.name=/Page$/]', message: 'Page objects live in pages/ (Chapter 10).' },
];
// Chapters 7, 12, 15, 16, 17 and 19: what a spec may say about the app and the run.
const inTests = [
  { selector: `${call('/^(get|post|put|patch|delete|fetch)$/')} > Literal.arguments:first-child[value=/^\\/api\\//]`,
    message: 'Calls go through FernhillApi or a fixture; a spec writes no /api/ path (Chapter 12).' },
  { selector: `${call('/^(get|post|put|patch|delete|fetch)$/')} > TemplateLiteral.arguments:first-child > TemplateElement.quasis:first-child[value.raw=/^\\/api\\//]`,
    message: 'Calls go through FernhillApi or a fixture; a spec writes no /api/ path (Chapter 12).' },
  { selector: "CallExpression[callee.property.name='configure'] Property[key.name='mode'][value.value='serial']",
    message: 'Every test runs beside any other; take a lock instead (Chapters 7 and 19).' },
  { selector: "CallExpression[callee.property.name='toHaveScreenshot'][arguments.length=0]",
    message: 'Name the picture, so a renamed test keeps its baseline (Chapter 16).' },
  { selector: "Property[key.name='fullPage'][value.value=true]",
    message: 'Picture a region, not the page (Chapter 16).' },
  { selector: "MemberExpression[object.name='devices']",
    message: 'Devices belong to projects in playwright.config.ts (Chapter 15).' },
  { selector: 'ObjectPattern > Property[key.name=/^(browserName|isMobile)$/]',
    message: 'A test asks the layout (inPhoneLayout), not the engine or isMobile (Chapter 15).' },
  { selector: call('/^(disableRules|withRules|options|exclude)$/'),
    message: 'Scan settings live in the makeAxeBuilder fixture (Chapter 17).' },
  { selector: "CallExpression[callee.property.name='use'] ObjectExpression > Property[key.name='environment']",
    message: 'The config chooses the copy of Fernhill for the whole run (Chapter 18).' },
];
// Chapter 13: routes and waits live in tests and fixtures.
const inPageLayer = [
  { selector: call('/^(route|unroute|waitForResponse|waitForRequest|waitForEvent)$/'),
    message: 'Routes and waits live in tests and fixtures (Chapter 13).' },
];

export default defineConfig(
  // What tsconfig.json leaves out, the lint leaves out: a file outside the project has no types.
  { ignores: ['node_modules/**', 'recordings/**', 'playwright-report/**', 'test-results/**', 'blob-report/**'] },

  // Every file: TypeScript's own rules, a reason on every exception, no promise left floating.
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, comments.recommended],
    plugins: { 'import-x': importX },
    // Without these the plugin cannot follow an import to a .ts file, and no-cycle finds nothing.
    settings: {
      'import-x/resolver': { node: { extensions: ['.ts', '.js'] } },
      'import-x/parsers': { '@typescript-eslint/parser': ['.ts'] },
    },
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      // Chapters 13 and 23: a wait, an action or an async matcher is awaited where it starts.
      '@typescript-eslint/no-floating-promises': 'error',
      // Chapter 4: an exception names its reason, after "--", where it is made.
      '@eslint-community/eslint-comments/require-description': ['error', { ignore: [] }],
      // Chapter 10: no value import cycle between layers; a type-only import is erased and not counted.
      'import-x/no-cycle': 'error',
    },
  },

  // Specs and setup: Playwright's own rules.
  {
    files: specs,
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/missing-playwright-await': ['error', { customMatchers: ['toHaveNoViolations', 'toAddUp'] }],
      'playwright/no-skipped-test': ['error', { allowConditional: true, disallowFixme: true }],
      'playwright/no-page-pause': 'error',
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-force-option': 'error',
      'playwright/no-nth-methods': 'error',
      'playwright/no-raw-locators': 'error',
      'playwright/require-to-pass-timeout': 'error',
      'playwright/no-conditional-in-test': 'error',
      // Setup tests act and save; the next test checks.
      'playwright/expect-expect': ['error', { assertFunctionNames: [] }],
    },
  },
  {
    files: ['setup/auth.setup.ts'],
    rules: { 'playwright/expect-expect': 'off' },
  },
  // Locators and actions live in the page layer and the fixtures too: the same rules, as errors.
  {
    files: [...pageLayer, 'fixtures/**/*.ts'],
    plugins: playwright.configs['flat/recommended'].plugins,
    rules: {
      'playwright/no-page-pause': 'error',
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-force-option': 'error',
      'playwright/no-nth-methods': 'error',
      'playwright/no-raw-locators': 'error',
      'playwright/no-networkidle': 'error',
    },
  },

  // Specs: import from the fixtures file only, never from Playwright (Chapter 8).
  {
    files: specs,
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', {
        paths: [
          { name: '@playwright/test', message: 'Import test and expect from fixtures/index.ts (Chapter 8).' },
          { name: '@axe-core/playwright', message: 'Scan with the makeAxeBuilder fixture (Chapter 17).' },
        ],
        patterns: [
          { group: ['**/fixtures/*'], message: 'Import from fixtures/index.ts, which joins every fixture (Chapter 24).' },
          { group: ['**/environments'], message: 'Only the config and the fixtures read environments.ts (Chapter 18).' },
        ],
      }],
    },
  },

  // Syntax the suite does not write, by folder: no-restricted-syntax takes one list a file, so each
  // folder gets the shared entries and its own.
  { files: tests, rules: { 'no-restricted-syntax': ['error', ...everywhere, ...pageClassOutsidePages, ...inTests] } },
  { files: ['setup/**/*.ts'], rules: { 'no-restricted-syntax': ['error', ...everywhere, ...pageClassOutsidePages] } },
  { files: ['components/**/*.ts'], rules: { 'no-restricted-syntax': ['error', ...everywhere, ...pageClassOutsidePages, ...inPageLayer] } },
  { files: ['pages/**/*.ts'], rules: { 'no-restricted-syntax': ['error', ...everywhere, ...inPageLayer] } },
  { files: ['**/*.ts'], ignores: [...specs, ...pageLayer], rules: { 'no-restricted-syntax': ['error', ...everywhere, ...pageClassOutsidePages] } },

  // The page layer: locators and actions, no checks, no routes, no API client (Chapters 10, 12, 13).
  {
    files: pageLayer,
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', {
        paths: [
          { name: '../fixtures', importNames: ['expect'], message: 'The page layer acts; the test checks (Chapter 10).' },
          { name: '@playwright/test', message: 'Import from fixtures/index.ts (Chapter 10).' },
          { name: '@axe-core/playwright', message: 'Scan with the makeAxeBuilder fixture (Chapter 17).' },
        ],
        patterns: [
          { group: ['../fixtures/*'], message: 'Import from ../fixtures, which joins every fixture (Chapter 24).' },
          { group: ['../api', '../api/*'], message: 'The page layer never calls the API (Chapter 12).' },
          { group: ['**/environments'], message: 'Only the config and the fixtures read environments.ts (Chapter 18).' },
        ],
      }],
    },
  },

  // The API client and the data builders: types only from the fixtures file; builders import nothing
  // from Playwright (Chapters 11 and 12).
  {
    files: ['api/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', {
        patterns: [
          { group: ['@playwright/*', '../fixtures', '../fixtures/*'], allowTypeImports: true, message: 'api/ imports types only (Chapter 12).' },
          { group: ['**/environments'], message: 'Only the config and the fixtures read environments.ts (Chapter 18).' },
        ],
      }],
    },
  },
  {
    files: ['data/**/*.ts', 'environments.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', {
        patterns: [
          { group: ['@playwright/*', '../fixtures', '../fixtures/*', './fixtures', './fixtures/*'],
            message: 'Builders and environments import nothing from Playwright or the fixtures (Chapters 11 and 18).' },
          { group: ['**/environments'], message: 'Only the config and the fixtures read environments.ts (Chapter 18).' },
        ],
      }],
    },
  },

  // Fixtures destructure what they use, an empty pattern included.
  { files: ['fixtures/**/*.ts'], rules: { 'no-empty-pattern': 'off' } },
);
