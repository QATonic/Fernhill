import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
// SQLite ships with Node.js, so the app has no native module to compile at install.
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { config, uploadsDir } from './config.js';
import { SEED_EPOCH, seedCategories, seedProducts, seedStaff } from './seed-data.js';

mkdirSync(path.dirname(config.databaseFile), { recursive: true });
mkdirSync(uploadsDir, { recursive: true });

type SqlValue = string | number | null;

/** A prepared statement. Rows come back untyped; each caller says what it selected. */
export interface Statement {
  get(...params: SqlValue[]): unknown;
  all(...params: SqlValue[]): unknown[];
  run(...params: SqlValue[]): { changes: number };
}

/**
 * A thin layer over node:sqlite. Everything else in the server talks to the
 * database through this class, so the driver is named in one place only.
 */
class Db {
  private readonly connection: DatabaseSync;
  private depth = 0;

  constructor(file: string) {
    this.connection = new DatabaseSync(file);
  }

  exec(sql: string): void {
    this.connection.exec(sql);
  }

  prepare(sql: string): Statement {
    const statement: StatementSync = this.connection.prepare(sql);
    return {
      get: (...params) => statement.get(...params),
      all: (...params) => statement.all(...params),
      run: (...params) => ({ changes: Number(statement.run(...params).changes) }),
    };
  }

  /**
   * Wraps a function so that everything it does is committed together, or not at
   * all if it throws. A transaction started inside another becomes a savepoint.
   * The function must be synchronous: nothing else can run in between.
   */
  transaction<Args extends unknown[], Result>(fn: (...args: Args) => Result): (...args: Args) => Result {
    return (...args: Args): Result => {
      const outermost = this.depth === 0;
      const savepoint = `sp_${this.depth}`;
      this.connection.exec(outermost ? 'BEGIN IMMEDIATE' : `SAVEPOINT ${savepoint}`);
      this.depth += 1;
      try {
        const result = fn(...args);
        this.connection.exec(outermost ? 'COMMIT' : `RELEASE ${savepoint}`);
        return result;
      } catch (error) {
        this.connection.exec(outermost ? 'ROLLBACK' : `ROLLBACK TO ${savepoint}; RELEASE ${savepoint}`);
        throw error;
      } finally {
        this.depth -= 1;
      }
    };
  }
}

export const db = new Db(config.databaseFile);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'support', 'admin')),
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  price INTEGER NOT NULL CHECK (price >= 0),
  images TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 1,
  featured INTEGER NOT NULL DEFAULT 0,
  daily_deal INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  color TEXT,
  size TEXT,
  stock INTEGER NOT NULL CHECK (stock >= 0),
  position INTEGER NOT NULL
);
-- A cart belongs to an owner: a customer id once logged in, a session id before that.
CREATE TABLE IF NOT EXISTS cart_items (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  added_at INTEGER NOT NULL,
  UNIQUE (owner, variant_id)
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  shipping INTEGER NOT NULL,
  total INTEGER NOT NULL,
  shipping_address TEXT NOT NULL,
  card_last4 TEXT NOT NULL,
  -- 0 for orders written by the test controls, which leave stock alone.
  stock_taken INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
-- Order lines keep a copy of the name and price, so they survive product edits.
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  variant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  variant_label TEXT NOT NULL,
  unit_price INTEGER NOT NULL,
  quantity INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_variants_product ON variants(product_id);
CREATE INDEX IF NOT EXISTS idx_cart_owner ON cart_items(owner);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
`;

// The schema is applied as soon as the file opens, so other modules can prepare statements at load.
db.exec(SCHEMA);

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

export function newId(prefix: string): string {
  return `${prefix}_${randomBytes(6).toString('hex')}`;
}

const pad = (n: number, width: number) => String(n).padStart(width, '0');

function insertSeed(): void {
  const insertCategory = db.prepare('INSERT INTO categories (id, name, slug) VALUES (?, ?, ?)');
  for (const c of seedCategories) insertCategory.run(c.id, c.name, c.slug);

  const insertProduct = db.prepare(
    `INSERT INTO products (id, slug, name, description, category_id, price, images, published, featured, daily_deal, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
  );
  const insertVariant = db.prepare(
    'INSERT INTO variants (id, product_id, label, color, size, stock, position) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  seedProducts.forEach((p, index) => {
    const n = index + 1;
    const id = `prod_${pad(n, 4)}`;
    const images = [1, 2, 3].map((view) => `/images/${id}-${view}.svg`);
    // One product per hour after the seed epoch: fixed, and in id order.
    const createdAt = new Date(SEED_EPOCH + index * 3_600_000).toISOString();
    insertProduct.run(
      id,
      p.slug,
      p.name,
      p.description,
      `cat_${p.category}`,
      p.price,
      JSON.stringify(images),
      p.featured ? 1 : 0,
      p.dailyDeal ? 1 : 0,
      createdAt,
    );
    p.variants.forEach((v, vi) => {
      insertVariant.run(
        `var_${pad(n, 2)}${pad(vi + 1, 2)}`,
        id,
        v.label,
        v.color ?? null,
        v.size ?? null,
        v.stock,
        vi,
      );
    });
  });

  const insertAccount = db.prepare(
    'INSERT INTO accounts (id, email, name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const staffCreatedAt = new Date(SEED_EPOCH).toISOString();
  for (const s of seedStaff) {
    const password = s.role === 'admin' ? config.adminPassword : config.supportPassword;
    insertAccount.run(s.id, s.email, s.name, s.role, hashPassword(password), staffCreatedAt);
  }
}

const TABLES = [
  'order_items',
  'orders',
  'cart_items',
  'sessions',
  'variants',
  'products',
  'categories',
  'accounts',
];

/** Empties every table, removes uploaded images and writes the seed again. */
export const resetDatabase = db.transaction(() => {
  for (const table of TABLES) db.prepare(`DELETE FROM ${table}`).run();
  db.prepare("DELETE FROM sqlite_sequence WHERE name = 'order_items'").run();
  rmSync(uploadsDir, { recursive: true, force: true });
  mkdirSync(uploadsDir, { recursive: true });
  insertSeed();
});

export function initDatabase(): void {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM categories').get() as { count: number };
  if (count === 0) {
    db.transaction(insertSeed)();
    return;
  }
  // The database already exists. Keep staff passwords in step with the environment.
  const update = db.prepare('UPDATE accounts SET password_hash = ? WHERE id = ?');
  const current = db.prepare('SELECT password_hash AS hash FROM accounts WHERE id = ?');
  for (const s of seedStaff) {
    const password = s.role === 'admin' ? config.adminPassword : config.supportPassword;
    const row = current.get(s.id) as { hash: string } | undefined;
    if (row && !verifyPassword(password, row.hash)) update.run(hashPassword(password), s.id);
  }
}
