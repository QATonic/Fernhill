import { Router, type Request } from 'express';
import type { Order, ShippingAddress } from '../../shared/types.js';
import { db } from '../db.js';
import { takeFault } from '../faults.js';
import { ApiError, bodyOf, notFound, sleep, validationError } from '../http.js';
import { buildInvoicePdf, invoiceFileName } from '../invoice.js';
import { consumeToken, peekToken } from '../payments.js';
import { requireRole } from '../sessions.js';
import { insertOrder, orderById, ordersForCustomer, outOfStock, readCart } from '../store.js';

export const ordersRouter = Router();

/** How long the card ending 0003 takes to approve. */
export const SLOW_CARD_DELAY_MS = 5000;

const ADDRESS_FIELDS: Array<[keyof ShippingAddress, string]> = [
  ['fullName', 'Enter the full name for delivery.'],
  ['line1', 'Enter the street address.'],
  ['city', 'Enter the city.'],
  ['postalCode', 'Enter the postal code.'],
  ['country', 'Choose a country.'],
];

function ownOrder(req: Request, customerId: string): Order {
  const id = req.params.id;
  const order = typeof id === 'string' ? orderById(id) : null;
  // Another customer's order answers exactly like a missing one.
  if (!order || order.customerId !== customerId) throw notFound('That order does not exist.');
  return order;
}

ordersRouter.post('/orders', async (req, res) => {
  const customer = requireRole(req, 'customer');
  const body = bodyOf(req);

  // The injected fault fires before anything is used up, so a second attempt can succeed.
  if (takeFault(customer.id, 'order-submit-500')) {
    throw new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side.');
  }

  const fields: Record<string, string> = {};
  const rawAddress = (typeof body.shippingAddress === 'object' && body.shippingAddress !== null
    ? body.shippingAddress
    : {}) as Record<string, unknown>;
  const address = {} as ShippingAddress;
  for (const [key, message] of ADDRESS_FIELDS) {
    const value = rawAddress[key];
    if (typeof value === 'string' && value.trim()) address[key] = value.trim();
    else fields[`shippingAddress.${key}`] = message;
  }
  const tokenId = typeof body.paymentToken === 'string' ? body.paymentToken : '';
  const token = tokenId ? peekToken(tokenId) : null;
  if (!token) fields.paymentToken = 'Enter your card details again.';
  if (Object.keys(fields).length > 0 || !token) throw validationError(fields);

  const cart = readCart(customer.id);
  if (cart.items.length === 0) {
    throw new ApiError(409, 'CART_EMPTY', 'Your cart is empty.');
  }
  for (const line of cart.items) {
    if (line.quantity > line.stock) throw outOfStock(line.variantId, line.stock);
  }

  if (token.outcome === 'slow') await sleep(SLOW_CARD_DELAY_MS);
  consumeToken(tokenId);
  if (token.outcome === 'declined') {
    throw new ApiError(402, 'PAYMENT_DECLINED', 'Your card was declined. Try a different card.');
  }

  // Stock is checked again and taken inside one transaction. If two customers race
  // for the last item, exactly one of them gets it.
  const orderId = db.transaction(() => {
    const current = readCart(customer.id);
    const takeStock = db.prepare('UPDATE variants SET stock = stock - ? WHERE id = ? AND stock >= ?');
    for (const line of current.items) {
      const taken = takeStock.run(line.quantity, line.variantId, line.quantity).changes;
      if (taken === 0) throw outOfStock(line.variantId, line.stock);
    }
    const id = insertOrder({
      customerId: customer.id,
      status: 'paid',
      lines: current.items.map((line) => ({
        productId: line.productId,
        variantId: line.variantId,
        name: line.name,
        variantLabel: line.variantLabel,
        unitPrice: line.unitPrice.amount,
        quantity: line.quantity,
      })),
      shippingAddress: address,
      cardLast4: token.last4,
    });
    db.prepare('DELETE FROM cart_items WHERE owner = ?').run(customer.id);
    return id;
  })();

  res.status(201).json(orderById(orderId));
});

ordersRouter.get('/orders', (req, res) => {
  const customer = requireRole(req, 'customer');
  res.json(ordersForCustomer(customer.id));
});

ordersRouter.get('/orders/:id', (req, res) => {
  const customer = requireRole(req, 'customer');
  res.json(ownOrder(req, customer.id));
});

ordersRouter.get('/orders/:id/invoice', (req, res) => {
  const customer = requireRole(req, 'customer');
  const order = ownOrder(req, customer.id);
  const pdf = buildInvoicePdf(order);
  res
    .status(200)
    .set({
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${invoiceFileName(order)}"`,
      'content-length': String(pdf.length),
    })
    .end(pdf);
});
