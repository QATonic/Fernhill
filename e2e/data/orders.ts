// What a test can say about an order. When it was placed is part of the data: a list
// sorted by time is certain only when the test sets the times.
export interface OrderData {
  lines: { variantId: string; quantity: number }[];
  status?: 'paid' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  // An ISO 8601 time with Z or an offset, such as 2026-10-02T10:00:00Z.
  createdAt?: string;
}

// An order as Fernhill's test controls return it. Only the fields the suite reads.
export interface TestOrder {
  id: string;
  status: string;
  total: { amount: number };
  createdAt: string;
}

// The body for POST /api/test/orders. Without createdAt, Fernhill uses its own clock.
export function anOrder(customerId: string, data: OrderData) {
  return {
    customerId,
    items: data.lines,
    status: data.status ?? 'paid',
    createdAt: data.createdAt,
  };
}
