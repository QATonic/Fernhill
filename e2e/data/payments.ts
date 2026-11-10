// 0002 is declined, 0003 is approved after 5 s, anything else is approved at once.
export interface CardData {
  name: string;
  number: string;
  expiry: string;
  cvc: string;
}

export function aCard(last4 = '4242'): CardData {
  return { name: 'Test Customer', number: `424242424242${last4}`, expiry: '12/30', cvc: '123' };
}

export interface ShippingAddress {
  fullName: string;
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export function anAddress(): ShippingAddress {
  return { fullName: 'Test Customer', line1: '1 Test Street', city: 'Testville', postalCode: '10001', country: 'United States' };
}
