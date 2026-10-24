import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { Router, type Request, type RequestHandler } from 'express';
import multer from 'multer';
import { ORDER_STATUSES, ORDER_TRANSITIONS, type OrderStatus } from '../../shared/types.js';
import { uploadsDir } from '../config.js';
import { db } from '../db.js';
import {
  ApiError,
  badRequest,
  bodyOf,
  isNonNegativeInteger,
  notFound,
  validationError,
} from '../http.js';
import { requireRole } from '../sessions.js';
import {
  allCategories,
  allOrders,
  createProduct,
  orderById,
  orderTookStock,
  productById,
  searchProducts,
  type NewVariant,
} from '../store.js';
import { publishOrderStatus } from '../ws.js';

export const adminRouter = Router();

// Support staff may read everything here. Only admins may change anything.
const canRead: RequestHandler = (req, _res, next) => {
  requireRole(req, 'admin', 'support');
  next();
};
const canWrite: RequestHandler = (req, _res, next) => {
  requireRole(req, 'admin');
  next();
};

const IMAGE_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } });

/** Reads a price given as { amount, currency }. */
function readPrice(value: unknown): number | null {
  if (typeof value !== 'object' || value === null) return null;
  const { amount, currency } = value as { amount?: unknown; currency?: unknown };
  if (!isNonNegativeInteger(amount) || (currency !== undefined && currency !== 'USD')) return null;
  return amount;
}

function readVariants(value: unknown, fields: Record<string, string>): NewVariant[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length === 0) {
    fields.variants = 'Give at least one option.';
    return undefined;
  }
  const variants: NewVariant[] = [];
  for (const raw of value as Array<Record<string, unknown>>) {
    const label = typeof raw?.label === 'string' ? raw.label.trim() : '';
    if (!label || !isNonNegativeInteger(raw.stock)) {
      fields.variants = 'Each option needs a label and a stock of 0 or more.';
      return undefined;
    }
    variants.push({
      label,
      color: typeof raw.color === 'string' ? raw.color : null,
      size: typeof raw.size === 'string' ? raw.size : null,
      stock: raw.stock,
    });
  }
  return variants;
}

function existingProduct(req: Request) {
  const id = req.params.id;
  const product = typeof id === 'string' ? productById(id) : null;
  if (!product) throw notFound('That product does not exist.');
  return product;
}

// ---------- Products ----------

adminRouter.get('/admin/products', canRead, (_req, res) => {
  const { items, total } = searchProducts({
    sort: 'featured',
    page: 1,
    pageSize: 1000,
    includeUnpublished: true,
  });
  res.json({ items, total });
});

adminRouter.get('/admin/products/:id', canRead, (req, res) => {
  res.json(existingProduct(req));
});

adminRouter.post('/admin/products', canWrite, (req, res) => {
  const body = bodyOf(req);
  const fields: Record<string, string> = {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const price = readPrice(body.price);
  const categoryId = typeof body.categoryId === 'string' ? body.categoryId : '';
  if (!name) fields.name = 'Enter a product name.';
  if (!description) fields.description = 'Enter a description.';
  if (price === null) fields.price = 'Enter a price of 0 or more.';
  if (!allCategories().some((c) => c.id === categoryId)) fields.categoryId = 'Choose a category.';
  if (body.stock !== undefined && !isNonNegativeInteger(body.stock)) {
    fields.stock = 'Stock must be a whole number of 0 or more.';
  }
  const variants = readVariants(body.variants, fields);
  if (Object.keys(fields).length > 0 || price === null) throw validationError(fields);

  const product = createProduct({
    name,
    description,
    categoryId,
    price,
    published: body.published !== false,
    variants: variants ?? [{ label: 'One size', stock: (body.stock as number | undefined) ?? 0 }],
  });
  res.status(201).json(product);
});

adminRouter.patch('/admin/products/:id', canWrite, (req, res) => {
  const product = existingProduct(req);
  const body = bodyOf(req);
  const fields: Record<string, string> = {};
  const sets: string[] = [];
  const params: Array<string | number> = [];

  if (body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) fields.name = 'Enter a product name.';
    sets.push('name = ?');
    params.push(name);
  }
  if (body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (!description) fields.description = 'Enter a description.';
    sets.push('description = ?');
    params.push(description);
  }
  if (body.price !== undefined) {
    const price = readPrice(body.price);
    if (price === null) fields.price = 'Enter a price of 0 or more.';
    sets.push('price = ?');
    params.push(price ?? 0);
  }
  if (body.categoryId !== undefined) {
    if (!allCategories().some((c) => c.id === body.categoryId)) fields.categoryId = 'Choose a category.';
    sets.push('category_id = ?');
    params.push(String(body.categoryId));
  }
  if (body.published !== undefined) {
    if (typeof body.published !== 'boolean') fields.published = 'Published must be true or false.';
    sets.push('published = ?');
    params.push(body.published ? 1 : 0);
  }

  // Stock is edited per variant: [{ id, stock }].
  const stockEdits: Array<{ id: string; stock: number }> = [];
  if (body.variants !== undefined) {
    const list = Array.isArray(body.variants) ? (body.variants as Array<Record<string, unknown>>) : null;
    const ownIds = new Set(product.variants.map((v) => v.id));
    if (!list) fields.variants = 'Variants must be a list of { id, stock }.';
    for (const raw of list ?? []) {
      if (typeof raw?.id !== 'string' || !ownIds.has(raw.id) || !isNonNegativeInteger(raw.stock)) {
        fields.variants = 'Each variant needs its id and a stock of 0 or more.';
        break;
      }
      stockEdits.push({ id: raw.id, stock: raw.stock });
    }
  }
  if (Object.keys(fields).length > 0) throw validationError(fields);

  db.transaction(() => {
    if (sets.length > 0) {
      db.prepare(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`).run(...params, product.id);
    }
    const setStock = db.prepare('UPDATE variants SET stock = ? WHERE id = ?');
    for (const edit of stockEdits) setStock.run(edit.stock, edit.id);
  })();
  res.json(productById(product.id));
});

adminRouter.delete('/admin/products/:id', canWrite, (req, res) => {
  const product = existingProduct(req);
  const { count } = db
    .prepare('SELECT COUNT(*) AS count FROM order_items WHERE product_id = ?')
    .get(product.id) as { count: number };
  if (count > 0) {
    throw new ApiError(409, 'PRODUCT_IN_USE', 'This product is on an order and cannot be deleted.', {
      productId: product.id,
    });
  }
  db.prepare('DELETE FROM products WHERE id = ?').run(product.id);
  res.status(204).end();
});

adminRouter.post(
  '/admin/products/:id/image',
  canWrite,
  (req, res, next) => {
    upload.single('image')(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        const message =
          err.code === 'LIMIT_FILE_SIZE' ? 'The image must be 2 MB or smaller.' : 'Upload one image file.';
        next(validationError({ image: message }));
        return;
      }
      next(err);
    });
  },
  (req, res) => {
    const product = existingProduct(req);
    const file = req.file;
    const extension = file ? IMAGE_TYPES[file.mimetype] : undefined;
    if (!file || !extension) {
      throw validationError({ image: 'Upload a PNG, JPEG, WebP or GIF image.' });
    }
    const fileName = `${product.id}-${randomBytes(4).toString('hex')}.${extension}`;
    writeFileSync(path.join(uploadsDir, fileName), file.buffer);
    db.prepare('UPDATE products SET images = ? WHERE id = ?').run(
      JSON.stringify([`/uploads/${fileName}`]),
      product.id,
    );
    res.json(productById(product.id));
  },
);

// ---------- Orders ----------

adminRouter.get('/admin/orders', canRead, (req, res) => {
  const status = req.query.status;
  if (status !== undefined && !ORDER_STATUSES.includes(status as OrderStatus)) {
    throw badRequest(`"status" must be one of: ${ORDER_STATUSES.join(', ')}.`, { parameter: 'status' });
  }
  res.json(allOrders(status as OrderStatus | undefined));
});

adminRouter.get('/admin/orders/:id', canRead, (req, res) => {
  const order = orderById(String(req.params.id));
  if (!order) throw notFound('That order does not exist.');
  res.json(order);
});

adminRouter.patch('/admin/orders/:id/status', canWrite, (req, res) => {
  const order = orderById(String(req.params.id));
  if (!order) throw notFound('That order does not exist.');
  const next = bodyOf(req).status;
  if (!ORDER_STATUSES.includes(next as OrderStatus)) {
    throw validationError({ status: `Status must be one of: ${ORDER_STATUSES.join(', ')}.` });
  }
  const status = next as OrderStatus;
  if (!ORDER_TRANSITIONS[order.status].includes(status)) {
    throw new ApiError(409, 'INVALID_TRANSITION', `An order that is ${order.status} cannot become ${status}.`, {
      from: order.status,
      to: status,
      allowed: ORDER_TRANSITIONS[order.status],
    });
  }
  db.transaction(() => {
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, order.id);
    if (status === 'cancelled' && orderTookStock(order.id)) {
      // A cancelled order gives its stock back, for variants that still exist.
      const restore = db.prepare('UPDATE variants SET stock = stock + ? WHERE id = ?');
      for (const item of order.items) restore.run(item.quantity, item.variantId);
    }
  })();
  publishOrderStatus(order.id, status);
  res.json(orderById(order.id));
});
