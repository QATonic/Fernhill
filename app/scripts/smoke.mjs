// A smoke check for the Fernhill API. It needs the app running in test mode:
//
//   BASE_URL=http://localhost:3000 PAYMENTS_URL=http://localhost:3001 \
//   FERNHILL_TEST_KEY=... ADMIN_PASSWORD=... SUPPORT_PASSWORD=... node scripts/smoke.mjs
//
// It creates its own customers and products and deletes them afterwards.
// It does not call /api/test/reset unless SMOKE_RESET=1 is set.

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const PAYMENTS = process.env.PAYMENTS_URL ?? 'http://localhost:3001';
const TEST_KEY = process.env.FERNHILL_TEST_KEY ?? '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? '';
const SUPPORT_PASSWORD = process.env.SUPPORT_PASSWORD ?? '';

let passed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
  } else {
    failures.push(`${name}${detail ? ` -> ${detail}` : ''}`);
    console.log(`  FAIL ${name} ${detail}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

/** A minimal client that remembers cookies, like one browser context. */
class Client {
  constructor(label) {
    this.label = label;
    this.cookies = new Map();
  }

  async request(method, path, { body, headers = {}, base = BASE, raw = false } = {}) {
    const init = { method, headers: { ...headers }, redirect: 'manual' };
    if (this.cookies.size > 0) {
      init.headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    if (body instanceof FormData) {
      init.body = body;
    } else if (body !== undefined) {
      init.headers['content-type'] = 'application/json';
      init.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    const response = await fetch(base + path, init);
    for (const line of response.headers.getSetCookie()) {
      const [pair, ...attributes] = line.split(';');
      const index = pair.indexOf('=');
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      const expired = attributes.some((a) => /expires=thu, 01 jan 1970/i.test(a) || /max-age=0/i.test(a));
      if (value === '' || expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    if (raw) return response;
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, json, text, headers: response.headers };
  }

  get(path, options) {
    return this.request('GET', path, options);
  }
  post(path, body, options) {
    return this.request('POST', path, { ...options, body });
  }
  patch(path, body, options) {
    return this.request('PATCH', path, { ...options, body });
  }
  delete(path, options) {
    return this.request('DELETE', path, options);
  }
}

const control = new Client('control');
const key = { headers: { 'x-fernhill-test-key': TEST_KEY } };
const errorCode = (r) => r.json?.error?.code;

async function token(client, number) {
  const r = await client.post(
    '/tokenize',
    { name: 'Test Customer', number, expiry: '12/30', cvc: '123' },
    { base: PAYMENTS },
  );
  return r.json?.token;
}

const address = {
  fullName: 'Test Customer',
  line1: '1 Trailhead Road',
  city: 'Fernhill',
  postalCode: '00000',
  country: 'United States',
};

const created = { customers: [], products: [] };

async function newCustomer(extra = {}) {
  const r = await control.post('/api/test/customers', extra, key);
  if (r.status === 201) created.customers.push(r.json.id);
  return r;
}

async function loggedIn(extra = {}) {
  const made = await newCustomer(extra);
  const client = new Client(made.json.email);
  const login = await client.post('/api/auth/login', { email: made.json.email, password: made.json.password });
  return { client, customer: made.json, login };
}

async function main() {
  if (process.env.SMOKE_RESET === '1') {
    const r = await control.post('/api/test/reset', undefined, key);
    check('reset answers 204', r.status === 204, `got ${r.status}`);
  }

  section('Health and catalogue');
  {
    const health = await control.get('/api/health');
    check('health is ok', health.status === 200 && health.json.status === 'ok');

    const all = await control.get('/api/products');
    check('24 published seed products', all.json.total === 24, `total ${all.json.total}`);
    check('page size is 12', all.json.items.length === 12 && all.json.pageSize === 12);
    check('default sort is by id', all.json.items[0].id === 'prod_0001' && all.json.items[11].id === 'prod_0012');
    const page2 = await control.get('/api/products?page=2');
    check('page 2 holds the other 12', page2.json.items.length === 12 && page2.json.items[0].id === 'prod_0013');

    const tents = await control.get('/api/products?category=tents');
    check('6 tents', tents.json.total === 6);
    const ridge = await control.get('/api/products?q=ridgeline%202%20tent');
    check('near-identical names both match', ridge.json.total === 2);
    const cheap = await control.get('/api/products?maxPrice=20&sort=price-asc');
    check(
      'price filter and sort',
      cheap.json.total === 2 && cheap.json.items[0].name === 'Folding Spork' && cheap.json.items[0].price.amount === 1200,
    );
    const dear = await control.get('/api/products?sort=price-desc&pageSize=1');
    check('most expensive is $649.00', dear.json.items[0].price.amount === 64900);
    const badSort = await control.get('/api/products?sort=sideways');
    check('unknown sort is 400', badSort.status === 400 && errorCode(badSort) === 'BAD_REQUEST');

    const runner = await control.get('/api/products/cinder-trail-runner');
    check('trail runner has 12 variants', runner.json.variants.length === 12);
    check('ember size 9 is sold out', runner.json.variants.find((v) => v.label === 'Ember, size 9').stock === 0);
    const tarn = await control.get('/api/products/tarn-45-pack');
    check('Tarn 45 Pack has no stock', tarn.json.stock === 0);
    const missing = await control.get('/api/products/no-such-product');
    check('unknown product is 404 with the error shape', missing.status === 404 && errorCode(missing) === 'NOT_FOUND');
    const categories = await control.get('/api/categories');
    check('4 categories', categories.json.length === 4);
    const nowhere = await control.get('/api/nowhere');
    check('unknown API path is a JSON 404', nowhere.status === 404 && errorCode(nowhere) === 'NOT_FOUND');
    const badJson = await control.post('/api/auth/login', '{not json');
    check('malformed JSON is 400', badJson.status === 400 && errorCode(badJson) === 'BAD_REQUEST');
  }

  section('Guest cart');
  const guest = new Client('guest');
  {
    const empty = await guest.get('/api/cart');
    check('a new guest has an empty cart', empty.json.itemCount === 0 && guest.cookies.size === 0);
    const added = await guest.post('/api/cart/items', { variantId: 'var_2201', quantity: 2 });
    check('adding creates a session cookie', added.status === 201 && guest.cookies.has('fernhill_session'));
    check('cart totals: 2 sporks plus shipping', added.json.subtotal.amount === 2400 && added.json.shipping.amount === 900 && added.json.total.amount === 3300);
    const line = added.json.items[0];
    const more = await guest.patch(`/api/cart/items/${line.id}`, { quantity: 5 });
    check('quantity change', more.json.items[0].quantity === 5 && more.json.subtotal.amount === 6000);
    const soldOut = await guest.post('/api/cart/items', { variantId: 'var_0701', quantity: 1 });
    check('out of stock is 409', soldOut.status === 409 && errorCode(soldOut) === 'OUT_OF_STOCK' && soldOut.json.error.details.available === 0);
    const tooMany = await guest.post('/api/cart/items', { variantId: 'var_1901', quantity: 2 });
    check('more than stock is 409', tooMany.status === 409 && tooMany.json.error.details.available === 1);
    const bad = await guest.post('/api/cart/items', { variantId: 'var_2201', quantity: 0 });
    check('quantity 0 is 422', bad.status === 422 && bad.json.error.details.fields.quantity);
    const me = await guest.get('/api/auth/me');
    check('a guest is not logged in', me.status === 401 && errorCode(me) === 'UNAUTHENTICATED');
    const order = await guest.post('/api/orders', {});
    check('a guest cannot order', order.status === 401);
    const other = new Client('other guest');
    const foreign = await other.patch(`/api/cart/items/${line.id}`, { quantity: 1 });
    check("another visitor cannot touch the line", foreign.status === 404);
  }

  section('Sign-up, login and cart merge');
  const unique = Date.now().toString(36);
  {
    const weak = await guest.post('/api/auth/signup', { name: '', email: 'nope', password: 'short' });
    const f = weak.json?.error?.details?.fields ?? {};
    check('sign-up validation lists each field', weak.status === 422 && f.name && f.email && f.password);

    const email = `smoke-${unique}@fernhill.test`;
    const signup = await guest.post('/api/auth/signup', { name: 'Smoke Signup', email, password: 'correct-horse-9' });
    check('sign-up logs in', signup.status === 201 && signup.json.account.role === 'customer');
    created.customers.push(signup.json.account.id);
    check('expiry header is sent', Number(signup.headers.get('x-fernhill-session-expires-in')) === 1800 || Number(signup.headers.get('x-fernhill-session-expires-in')) > 0);
    const cart = await guest.get('/api/cart');
    check('guest cart moved to the account', cart.json.itemCount === 5);
    const dup = await new Client('dup').post('/api/auth/signup', { name: 'Again', email, password: 'correct-horse-9' });
    check('duplicate email is 409', dup.status === 409 && errorCode(dup) === 'EMAIL_TAKEN');

    const oldCookie = guest.cookies.get('fernhill_session');
    const logout = await guest.post('/api/auth/logout');
    check('logout clears the cookie', logout.status === 204 && !guest.cookies.has('fernhill_session'));
    const stale = new Client('stale');
    stale.cookies.set('fernhill_session', oldCookie);
    check('the old session id is dead', (await stale.get('/api/auth/me')).status === 401);

    const wrong = await guest.post('/api/auth/login', { email, password: 'wrong-password' });
    check('wrong password is 401', wrong.status === 401 && errorCode(wrong) === 'INVALID_CREDENTIALS');

    // Build a guest cart again, then log in: quantities add up, capped by stock.
    await guest.post('/api/cart/items', { variantId: 'var_2201', quantity: 1 });
    const guestId = guest.cookies.get('fernhill_session');
    const login = await guest.post('/api/auth/login', { email, password: 'correct-horse-9' });
    check('login rotates the session id', login.status === 200 && guest.cookies.get('fernhill_session') !== guestId);
    const merged = await guest.get('/api/cart');
    check('merge adds quantities', merged.json.items[0].quantity === 6);
  }

  section('Test controls');
  {
    const noKey = await control.post('/api/test/customers', {});
    check('no key is 401', noKey.status === 401 && errorCode(noKey) === 'TEST_KEY_REQUIRED');
    const wrongKey = await control.post('/api/test/customers', {}, { headers: { 'x-fernhill-test-key': 'nope' } });
    check('wrong key is 401', wrongKey.status === 401);

    const product = await control.post('/api/test/products', { name: `Smoke Lantern ${unique}`, price: { amount: 3100, currency: 'USD' }, stock: 3 }, key);
    check('test product created', product.status === 201 && product.json.id.startsWith('prod_') && product.json.stock === 3);
    created.products.push(product.json.id);
    const listed = await control.get(`/api/products?q=${encodeURIComponent(`Smoke Lantern ${unique}`)}`);
    check('test products stay out of listings by default', listed.json.total === 0);
    const direct = await control.get(`/api/products/${product.json.slug}`);
    check('but open by their own URL', direct.status === 200 && direct.json.published === false);
    const count = await control.get('/api/products');
    check('seed count is undisturbed', count.json.total === 24);

    const withState = await newCustomer({
      cart: [{ variantId: 'var_2101', quantity: 2 }],
      orders: [{ items: [{ variantId: 'var_2301', quantity: 1 }], status: 'shipped' }],
    });
    check('customer with cart and order', withState.status === 201 && withState.json.orderIds.length === 1);
    const c = new Client('seeded');
    await c.post('/api/auth/login', { email: withState.json.email, password: withState.json.password });
    check('seeded cart is there', (await c.get('/api/cart')).json.itemCount === 2);
    const orders = await c.get('/api/orders');
    check('seeded order is there, shipped', orders.json.length === 1 && orders.json[0].status === 'shipped');
    const stock = await control.get('/api/products/larch-water-filter');
    check('test-control orders leave stock alone', stock.json.stock === 33);

    const expire = await control.post('/api/test/sessions/expire', { customerId: withState.json.id }, key);
    check('expire reports one session', expire.status === 200 && expire.json.expired === 1);
    check('the session is gone', (await c.get('/api/auth/me')).status === 401);

    const badFault = await control.post('/api/test/faults', { customerId: withState.json.id, fault: 'nope' }, key);
    check('unknown fault is 422', badFault.status === 422);
    const ghost = await control.post('/api/test/faults', { customerId: 'cus_missing', fault: 'search-slow' }, key);
    check('fault for an unknown customer is 404', ghost.status === 404);
  }

  section('Checkout and orders');
  let orderId;
  const buyer = await loggedIn({ cart: [{ variantId: 'var_2201', quantity: 2 }, { variantId: 'var_0102', quantity: 1 }] });
  {
    const before = (await control.get('/api/products/folding-spork')).json.stock;
    const noToken = await buyer.client.post('/api/orders', { shippingAddress: address });
    check('missing payment token is 422', noToken.status === 422 && noToken.json.error.details.fields.paymentToken);
    const noAddress = await buyer.client.post('/api/orders', { paymentToken: await token(buyer.client, '4242424242424242') });
    check('missing address is 422 per field', noAddress.status === 422 && noAddress.json.error.details.fields['shippingAddress.city']);

    const badCard = await buyer.client.post('/tokenize', { name: '', number: '123', expiry: '13/99', cvc: '1' }, { base: PAYMENTS });
    const bf = badCard.json?.error?.details?.fields ?? {};
    check('card validation lists each field', badCard.status === 422 && bf.name && bf.number && bf.expiry && bf.cvc);

    const declined = await buyer.client.post('/api/orders', { shippingAddress: address, paymentToken: await token(buyer.client, '4000000000000002') });
    check('card ending 0002 is declined with 402', declined.status === 402 && errorCode(declined) === 'PAYMENT_DECLINED');
    check('a declined order leaves the cart', (await buyer.client.get('/api/cart')).json.itemCount === 3);

    const good = await token(buyer.client, '4242424242424242');
    const placed = await buyer.client.post('/api/orders', { shippingAddress: address, paymentToken: good });
    check('order placed', placed.status === 201 && placed.json.status === 'paid' && placed.json.id.startsWith('ord_'));
    orderId = placed.json.id;
    check('order total: $329 tent + 2 sporks, free shipping', placed.json.total.amount === 32900 + 2400 && placed.json.shipping.amount === 0);
    check('card last four recorded', placed.json.cardLast4 === '4242');
    check('cart is empty afterwards', (await buyer.client.get('/api/cart')).json.itemCount === 0);
    const after = (await control.get('/api/products/folding-spork')).json.stock;
    check('stock went down by 2', after === before - 2, `${before} -> ${after}`);
    const reuse = await buyer.client.post('/api/orders', { shippingAddress: address, paymentToken: good });
    check('a token works once', reuse.status === 422);

    const mine = await buyer.client.get(`/api/orders/${orderId}`);
    check('owner can read the order', mine.status === 200 && mine.json.items.length === 2);
    const stranger = await loggedIn();
    const theirs = await stranger.client.get(`/api/orders/${orderId}`);
    check("another customer gets 404, not 403", theirs.status === 404);
    const theirInvoice = await stranger.client.get(`/api/orders/${orderId}/invoice`);
    check("and no invoice", theirInvoice.status === 404);

    const invoice = await buyer.client.get(`/api/orders/${orderId}/invoice`, { raw: true });
    const bytes = Buffer.from(await invoice.arrayBuffer());
    check('invoice is a PDF download', invoice.status === 200 && invoice.headers.get('content-type') === 'application/pdf' && /attachment; filename="fernhill-invoice-ord_/.test(invoice.headers.get('content-disposition')));
    check('invoice starts and ends like a PDF', bytes.subarray(0, 5).toString() === '%PDF-' && bytes.toString('latin1').trimEnd().endsWith('%%EOF'));
    check('invoice names the order', bytes.toString('latin1').includes(orderId));
  }

  section('Faults');
  {
    // Bought and not cancelled, so use a product of our own and leave seed stock alone.
    const supply = await control.post('/api/test/products', { name: `Smoke Supply ${unique}`, stock: 50 }, key);
    created.products.push(supply.json.id);
    const supplyVariant = supply.json.variants[0].id;
    const shopper = await loggedIn({ cart: [{ variantId: supplyVariant, quantity: 1 }] });
    await control.post('/api/test/faults', { customerId: shopper.customer.id, fault: 'order-submit-500' }, key);
    const t = await token(shopper.client, '4242424242424242');
    const first = await shopper.client.post('/api/orders', { shippingAddress: address, paymentToken: t });
    check('armed fault answers 500', first.status === 500 && errorCode(first) === 'INTERNAL_ERROR');
    const second = await shopper.client.post('/api/orders', { shippingAddress: address, paymentToken: t });
    check('the second attempt succeeds with the same token', second.status === 201);

    await control.post('/api/test/faults', { customerId: shopper.customer.id, fault: 'search-slow', delayMs: 600 }, key);
    let started = Date.now();
    await shopper.client.get('/api/products');
    const slow = Date.now() - started;
    check('search-slow delays this customer', slow >= 550, `${slow} ms`);
    started = Date.now();
    await control.get('/api/products');
    const fast = Date.now() - started;
    check('and nobody else', fast < 400, `${fast} ms`);
    const cleared = await control.delete(`/api/test/faults?customerId=${shopper.customer.id}`, key);
    started = Date.now();
    await shopper.client.get('/api/products');
    check('clearing the fault restores speed', cleared.status === 204 && Date.now() - started < 400);

    await shopper.client.post('/api/cart/items', { variantId: supplyVariant, quantity: 1 });
    started = Date.now();
    const slowCard = await shopper.client.post('/api/orders', { shippingAddress: address, paymentToken: await token(shopper.client, '4000000000000003') });
    const took = Date.now() - started;
    check('card ending 0003 approves after 5 seconds', slowCard.status === 201 && took >= 4900 && took < 7000, `${took} ms`);
  }

  section('Last item race');
  {
    const lastOne = await control.post('/api/test/products', { name: `Smoke Last One ${unique}`, stock: 1 }, key);
    created.products.push(lastOne.json.id);
    const variantId = lastOne.json.variants[0].id;
    const a = await loggedIn({ cart: [{ variantId, quantity: 1 }] });
    const b = await loggedIn({ cart: [{ variantId, quantity: 1 }] });
    const [ta, tb] = [await token(a.client, '4242424242424242'), await token(b.client, '4242424242424242')];
    const results = await Promise.all([
      a.client.post('/api/orders', { shippingAddress: address, paymentToken: ta }),
      b.client.post('/api/orders', { shippingAddress: address, paymentToken: tb }),
    ]);
    const statuses = results.map((r) => r.status).sort();
    check('two buyers, one item: exactly one order', statuses[0] === 201 && statuses[1] === 409, statuses.join(','));
  }

  section('Roles and admin');
  {
    const admin = new Client('admin');
    const support = new Client('support');
    const adminLogin = await admin.post('/api/auth/login', { email: 'admin@fernhill.test', password: ADMIN_PASSWORD });
    const supportLogin = await support.post('/api/auth/login', { email: 'support@fernhill.test', password: SUPPORT_PASSWORD });
    check('admin logs in', adminLogin.status === 200 && adminLogin.json.account.role === 'admin');
    check('support logs in', supportLogin.status === 200 && supportLogin.json.account.role === 'support');

    check('guest gets 401 from admin', (await new Client('g').get('/api/admin/products')).status === 401);
    check('customer gets 403 from admin', (await buyer.client.get('/api/admin/products')).status === 403);
    check('staff cannot place orders', (await admin.post('/api/orders', {})).status === 403);

    const list = await support.get('/api/admin/products');
    check('support can read products, unpublished included', list.status === 200 && list.json.total >= 26);
    const supportWrite = await support.post('/api/admin/products', { name: 'Nope' });
    check('support cannot create', supportWrite.status === 403 && errorCode(supportWrite) === 'FORBIDDEN');
    const supportStatus = await support.patch(`/api/admin/orders/${orderId}/status`, { status: 'packed' });
    check('support cannot change status', supportStatus.status === 403);
    const supportOrders = await support.get('/api/admin/orders?status=paid');
    check('support can read orders by status', supportOrders.status === 200 && supportOrders.json.every((o) => o.status === 'paid'));

    const invalid = await admin.post('/api/admin/products', { name: '', price: { amount: -1 } });
    check('product validation', invalid.status === 422 && invalid.json.error.details.fields.name && invalid.json.error.details.fields.price);
    const made = await admin.post('/api/admin/products', {
      name: `Smoke Headlamp ${unique}`,
      description: 'Made by the smoke check.',
      categoryId: 'cat_cookware',
      price: { amount: 4200, currency: 'USD' },
      stock: 7,
      published: false,
    });
    check('admin creates a product', made.status === 201 && made.json.stock === 7 && made.json.published === false);
    const productId = made.json.id;
    const edited = await admin.patch(`/api/admin/products/${productId}`, {
      price: { amount: 3900, currency: 'USD' },
      variants: [{ id: made.json.variants[0].id, stock: 2 }],
    });
    check('admin edits price and stock', edited.status === 200 && edited.json.price.amount === 3900 && edited.json.stock === 2);

    // A 1x1 PNG.
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const form = new FormData();
    form.append('image', new Blob([png], { type: 'image/png' }), 'pixel.png');
    const uploaded = await admin.post(`/api/admin/products/${productId}/image`, form);
    check('image upload', uploaded.status === 200 && uploaded.json.images[0].startsWith('/uploads/'));
    const served = await admin.get(uploaded.json.images[0], { raw: true });
    check('uploaded image is served', served.status === 200 && served.headers.get('content-type') === 'image/png');
    const textForm = new FormData();
    textForm.append('image', new Blob(['hello'], { type: 'text/plain' }), 'note.txt');
    const rejected = await admin.post(`/api/admin/products/${productId}/image`, textForm);
    check('a non-image upload is 422', rejected.status === 422 && rejected.json.error.details.fields.image);

    const removed = await admin.delete(`/api/admin/products/${productId}`);
    check('admin deletes an unused product', removed.status === 204);
    const inUse = await admin.delete('/api/admin/products/prod_0022');
    check('a product on an order cannot be deleted', inUse.status === 409 && errorCode(inUse) === 'PRODUCT_IN_USE');

    // Live status over the WebSocket.
    const events = [];
    const cookie = `fernhill_session=${buyer.client.cookies.get('fernhill_session')}`;
    const wsUrl = BASE.replace(/^http/, 'ws') + `/ws/orders/${orderId}`;
    const socket = new WebSocket(wsUrl, { headers: { cookie } });
    const opened = await new Promise((resolve) => {
      socket.addEventListener('open', () => resolve(true));
      socket.addEventListener('error', () => resolve(false));
    });
    check('owner can open the order socket', opened);
    socket.addEventListener('message', (m) => events.push(JSON.parse(m.data)));

    const packed = await admin.patch(`/api/admin/orders/${orderId}/status`, { status: 'packed' });
    check('admin moves the order to packed', packed.status === 200 && packed.json.status === 'packed');
    await new Promise((r) => setTimeout(r, 300));
    check('the customer hears about it', events.length === 1 && events[0].status === 'packed' && events[0].orderId === orderId);
    socket.close();
    const backwards = await admin.patch(`/api/admin/orders/${orderId}/status`, { status: 'paid' });
    check('status cannot go backwards', backwards.status === 409 && errorCode(backwards) === 'INVALID_TRANSITION');

    const beforeCancel = (await control.get('/api/products/folding-spork')).json.stock;
    const cancelled = await admin.patch(`/api/admin/orders/${orderId}/status`, { status: 'cancelled' });
    const afterCancel = (await control.get('/api/products/folding-spork')).json.stock;
    check('cancelling returns the stock', cancelled.status === 200 && afterCancel === beforeCancel + 2, `${beforeCancel} -> ${afterCancel}`);

    const stranger = await loggedIn();
    const strangerSocket = new WebSocket(wsUrl, { headers: { cookie: `fernhill_session=${stranger.client.cookies.get('fernhill_session')}` } });
    const refused = await new Promise((resolve) => {
      strangerSocket.addEventListener('open', () => resolve(false));
      strangerSocket.addEventListener('error', () => resolve(true));
    });
    check('another customer cannot open the socket', refused);
  }

  section('Cleanup');
  {
    for (const id of created.customers) {
      const r = await control.delete(`/api/test/customers/${id}`, key);
      check(`customer ${id} deleted`, r.status === 204, `got ${r.status}`);
    }
    for (const id of created.products) {
      const r = await control.delete(`/api/test/products/${id}`, key);
      check(`product ${id} deleted`, r.status === 204, `got ${r.status}`);
    }
    const orders = await (async () => {
      const admin = new Client('admin');
      await admin.post('/api/auth/login', { email: 'admin@fernhill.test', password: ADMIN_PASSWORD });
      return admin.get('/api/admin/orders');
    })();
    check('no orders left behind', orders.json.length === 0, `${orders.json.length} left`);
    check('catalogue is back to 24', (await control.get('/api/products')).json.total === 24);
    const spork = await control.get('/api/products/folding-spork');
    const tent = await control.get('/api/products/ridgeline-2-tent');
    check('seed stock is as it was', spork.json.stock === 80 && tent.json.stock === 23, `spork ${spork.json.stock}, tent ${tent.json.stock}`);
  }

  console.log(`\n${passed} checks passed, ${failures.length} failed.`);
  if (failures.length > 0) {
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
