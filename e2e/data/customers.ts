import { unique } from './unique';

// A customer as Fernhill's test controls return one. Only the fields the suite reads.
export interface TestCustomer {
  id: string;
  name: string;
  email: string;
  password: string;
}

// What a test can say about a customer it needs.
export interface CustomerData {
  name?: string;
  cart?: { variantId: string; quantity: number }[];
}

// A name, an email no other test uses and a password, for the test controls or the
// sign-up form. The reserved .test domain never reaches a real mailbox.
export function aCustomer(data: CustomerData = {}) {
  return {
    name: data.name ?? 'Test Customer',
    email: `customer-${unique()}@fernhill.test`,
    password: `pw-${unique()}-${unique()}`,
    ...(data.cart ? { cart: data.cart } : {}),
  };
}
