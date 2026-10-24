import { Router, type Request } from 'express';
import { PAGE_SIZE, type ProductPage } from '../../shared/types.js';
import { takeFault } from '../faults.js';
import { badRequest, notFound, sleep } from '../http.js';
import { allCategories, productBySlug, searchProducts, type ProductQuery } from '../store.js';

const SORTS = ['featured', 'price-asc', 'price-desc', 'name'] as const;
const MAX_PAGE_SIZE = 48;

function single(req: Request, name: string): string | undefined {
  const value = req.query[name];
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function wholeNumber(req: Request, name: string, min: number): number | undefined {
  const raw = single(req, name);
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) {
    throw badRequest(`"${name}" must be a whole number of at least ${min}.`, { parameter: name });
  }
  return value;
}

/** Turns the query string of /api/products (and of the /search page) into a query. */
export function parseProductQuery(req: Request): ProductQuery {
  const sortRaw = single(req, 'sort') ?? 'featured';
  if (!SORTS.includes(sortRaw as ProductQuery['sort'])) {
    throw badRequest(`"sort" must be one of: ${SORTS.join(', ')}.`, { parameter: 'sort' });
  }
  const pageSize = wholeNumber(req, 'pageSize', 1) ?? PAGE_SIZE;
  if (pageSize > MAX_PAGE_SIZE) {
    throw badRequest(`"pageSize" must be at most ${MAX_PAGE_SIZE}.`, { parameter: 'pageSize' });
  }
  return {
    q: single(req, 'q'),
    category: single(req, 'category'),
    // Price filters are whole dollars, as a shopper would type them.
    minPrice: wholeNumber(req, 'minPrice', 0),
    maxPrice: wholeNumber(req, 'maxPrice', 0),
    sort: sortRaw as ProductQuery['sort'],
    page: wholeNumber(req, 'page', 1) ?? 1,
    pageSize,
  };
}

export const catalogueRouter = Router();

catalogueRouter.get('/products', async (req, res) => {
  const query = parseProductQuery(req);
  const fault = takeFault(req.session?.account?.id, 'search-slow');
  if (fault) await sleep(fault.delayMs);
  const { items, total } = searchProducts(query);
  const page: ProductPage = { items, total, page: query.page, pageSize: query.pageSize };
  res.json(page);
});

catalogueRouter.get('/products/:slug', (req, res) => {
  const product = productBySlug(req.params.slug);
  if (!product) throw notFound('That product does not exist.');
  res.json(product);
});

catalogueRouter.get('/categories', (_req, res) => {
  res.json(allCategories());
});
