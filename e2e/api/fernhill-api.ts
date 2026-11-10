import type { APIRequestContext, TestOrder, TestProduct } from '../fixtures';
import type { CardData, ShippingAddress } from '../data/payments';

// Fernhill's cart as GET /api/cart returns it. Only the fields the suite reads.
export interface Cart {
  items: { id: string; variantId: string; quantity: number }[];
  subtotal: { amount: number };
  shipping: { amount: number };
  total: { amount: number };
}

// Fernhill's REST API, one method per call a test makes. It holds no session of its own:
// who it speaks for is the request context it was given. Like the page layer, it acts
// and leaves every check to the test, so each method returns the response.
export class FernhillApi {
  constructor(private readonly request: APIRequestContext) {}

  // Catalog
  product(slug: string) {
    return this.request.get<TestProduct>(`/api/products/${slug}`);
  }

  // Admin
  updateProduct(id: string, data: { price?: { amount: number; currency: 'USD' }; variants?: { id: string; stock: number }[] }) {
    return this.request.patch<TestProduct>(`/api/admin/products/${id}`, { data });
  }
  updateOrderStatus(id: string, status: 'packed' | 'shipped' | 'delivered' | 'cancelled') {
    return this.request.patch<TestOrder>(`/api/admin/orders/${id}/status`, { data: { status } });
  }

  // Cart, for whoever the context speaks for
  cart() {
    return this.request.get<Cart>('/api/cart');
  }
  addToCart(item: { variantId: string; quantity: number }) {
    return this.request.post<Cart>('/api/cart/items', { data: item });
  }

  // Orders, for the customer the context is logged in as
  placeOrder(body: { shippingAddress: ShippingAddress; paymentToken: string }) {
    return this.request.post<TestOrder>('/api/orders', { data: body });
  }
  orders() {
    return this.request.get<TestOrder[]>('/api/orders');
  }
  order(id: string) {
    return this.request.get<TestOrder>(`/api/orders/${id}`);
  }

  // The payment frame's tokenize call, on the payments origin that GET /api/config names.
  async tokenize(card: CardData) {
    const config = await (await this.request.get<{ paymentsOrigin: string }>('/api/config')).json();
    return this.request.post<{ token: string; last4: string }>(`${config.paymentsOrigin}/tokenize`, { data: card });
  }
}
