import type { Page } from '../fixtures';

// Fernhill has two layouts, and width alone picks one (styles.css): below 768 px the main
// navigation sits behind "Menu" and the filters are a drawer. A phone turned sideways is
// wider than that, and a narrow desktop window is not, so isMobile cannot say which.
export function inPhoneLayout(page: Page): boolean {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('The layout follows the viewport, and this page has none (viewport: null)');
  return viewport.width < 768;
}
