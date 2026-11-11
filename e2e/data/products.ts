import { unique } from './unique';

// A product as Fernhill's test controls return it. Only the fields the suite reads.
export interface TestProduct {
  id: string;
  slug: string;
  name: string;
  price: { amount: number };
  variants: { id: string; label: string; stock: number }[];
}

// What a test can say about a product it needs. Prices are in cents.
export interface ProductData {
  name?: string;
  price?: number;
  stock?: number;
  // Fernhill's category id, such as 'cat_packs'. Fernhill puts a product without one in
  // cat_cookware.
  categoryId?: string;
}

// The body for POST /api/test/products. The suite's defaults live here, not in the app:
// a test that checks a value sets it, so a change here changes no test's claim.
export function aProduct(data: ProductData = {}) {
  return {
    name: data.name ?? `Test Product ${unique()}`,
    price: { amount: data.price ?? 2500, currency: 'USD' },
    stock: data.stock ?? 10,
    categoryId: data.categoryId,
    // Unpublished, so that no other test's listings or search results change while it
    // exists. A test that needs it listed changes them for every test running beside it,
    // so it takes the 'catalogue' lock, and so does every test that counts a listing.
    published: false,
  };
}

// One cart or order line for a product that has a single variant.
export function line(product: TestProduct, quantity = 1) {
  if (product.variants.length !== 1) {
    throw new Error(`${product.name} has ${product.variants.length} variants; give the line a variantId instead.`);
  }
  return { variantId: product.variants[0].id, quantity };
}
