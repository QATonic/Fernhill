// Demo for Chapter 24: wrong on purpose.
import type { Page } from '@playwright/test';

export const stub = (page: Page) => page.route('**/api/cart', (route) => route.abort());
