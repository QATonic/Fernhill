import { Router, type Request, type Response } from 'express';
import { db } from '../db.js';
import { bodyOf, isPositiveInteger, notFound, validationError } from '../http.js';
import { cartOwner, startSession } from '../sessions.js';
import { addToCart, outOfStock, readCart } from '../store.js';

export const cartRouter = Router();

/** A guest gets a session the first time they put something in a cart. */
function ownerForWrite(req: Request, res: Response): string {
  return cartOwner(req) ?? startSession(req, res, null).id;
}

function ownLine(req: Request, itemId: string): { id: string; variant_id: string; stock: number } {
  const owner = cartOwner(req);
  const row = owner
    ? (db
        .prepare(
          `SELECT ci.id, ci.variant_id, v.stock FROM cart_items ci
           JOIN variants v ON v.id = ci.variant_id WHERE ci.id = ? AND ci.owner = ?`,
        )
        .get(itemId, owner) as { id: string; variant_id: string; stock: number } | undefined)
    : undefined;
  if (!row) throw notFound('That cart line does not exist.');
  return row;
}

cartRouter.get('/cart', (req, res) => {
  res.json(readCart(cartOwner(req)));
});

cartRouter.post('/cart/items', (req, res) => {
  const body = bodyOf(req);
  const fields: Record<string, string> = {};
  if (typeof body.variantId !== 'string' || !body.variantId) fields.variantId = 'Choose an option.';
  const quantity = body.quantity ?? 1;
  if (!isPositiveInteger(quantity)) fields.quantity = 'Quantity must be a whole number of 1 or more.';
  if (Object.keys(fields).length > 0) throw validationError(fields);

  const owner = ownerForWrite(req, res);
  addToCart(owner, body.variantId as string, quantity as number);
  res.status(201).json(readCart(owner));
});

cartRouter.patch('/cart/items/:itemId', (req, res) => {
  const body = bodyOf(req);
  if (!isPositiveInteger(body.quantity)) {
    throw validationError({ quantity: 'Quantity must be a whole number of 1 or more.' });
  }
  const line = ownLine(req, req.params.itemId);
  if (body.quantity > line.stock) throw outOfStock(line.variant_id, line.stock);
  db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(body.quantity, line.id);
  res.json(readCart(cartOwner(req)));
});

cartRouter.delete('/cart/items/:itemId', (req, res) => {
  const line = ownLine(req, req.params.itemId);
  db.prepare('DELETE FROM cart_items WHERE id = ?').run(line.id);
  res.json(readCart(cartOwner(req)));
});

cartRouter.delete('/cart', (req, res) => {
  const owner = cartOwner(req);
  if (owner) db.prepare('DELETE FROM cart_items WHERE owner = ?').run(owner);
  res.json(readCart(owner));
});
