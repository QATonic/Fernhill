// Demo for Chapter 24: wrong on purpose.
import type { Page } from '@playwright/test';
import { TotalPage } from '../components/broken';

export const stub = (page: Page) => page.route('**/api/cart', (route) => route.abort());
export const total = (page: Page) => new TotalPage(page);
