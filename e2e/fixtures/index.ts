// The one file specs, setup and the page layer import from (Chapter 8). The fixtures live by
// concern in this folder (Chapter 24); mergeTests() joins them into one test.
import { mergeTests } from '@playwright/test';
import { test as sessions } from './sessions';
import { test as pages } from './pages';

export const test = mergeTests(sessions, pages);
export { expect, type KnownFinding } from './matchers';
export { sessionFile, startSavedSession } from './sessions';
export type { FernhillOptions, StaffAccount } from './run';
export type { APIRequestContext, FrameLocator, Locator, Page, WebSocketRoute } from '@playwright/test';
export type { TestCustomer } from '../data/customers';
export type { TestOrder } from '../data/orders';
export type { TestProduct } from '../data/products';
