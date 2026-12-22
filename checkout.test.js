const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const vm = require('node:vm');
const catalog = require('./catalog');
const { validateItems, validateAddress, createCheckout } = require('./checkout');
const { handle } = require('./server');

const address = { name: 'Test Winery', street1: '123 Main St', city: 'Napa', state: 'CA', zip: '94559' };
const membrane = { name: 'BW 4040 RO Membrane - High Selectivity', variant: '2 pack', quantity: 2 };
const config = { address, from: address, shippoToken: 'shippo_test_example', baseUrl: 'http://127.0.0.1:4242' };

test('checkout prices come from the catalog and shipping quotes use the assigned box', async () => {
  let shipment;
  let request;
  const fetcher = async (_url, options) => {
    shipment = JSON.parse(options.body);
    return { ok: true, json: async () => ({ rates: [
      { currency: 'USD', amount: '20.25' }, { currency: 'USD', amount: '12.30' }, { currency: 'EUR', amount: '1.00' }
    ] }) };
  };
  const stripe = { checkout: { sessions: { create: async (value) => {
    request = value;
    return { id: 'cs_test_123', client_secret: 'cs_test_123_secret_test' };
  } } } };
  const secret = await createCheckout({ ...config, items: [{ ...membrane, price: 1 }], stripe, fetcher });
  assert.equal(secret, 'cs_test_123_secret_test');
  assert.equal(request.line_items[0].price_data.unit_amount, 50000);
  assert.equal(request.line_items[0].quantity, 2);
  assert.equal(request.shipping_options[0].shipping_rate_data.fixed_amount.amount, 2460);
  assert.equal(request.ui_mode, 'form');
  assert.deepEqual(request.automatic_tax, { enabled: true });
  assert.deepEqual(request.shipping_address_collection, { allowed_countries: ['US'] });
  assert.equal(request.return_url, 'http://127.0.0.1:4242/success.html?session_id={CHECKOUT_SESSION_ID}');
  assert.equal(request.success_url, undefined);
  assert.equal(request.cancel_url, undefined);
  assert.deepEqual(shipment.parcels[0], { length: '6', width: '6', height: '46', distance_unit: 'in', weight: '24', mass_unit: 'lb' });
});

test('invalid, duplicate, unavailable, excessive and unboxed items are rejected', () => {
  assert.throws(() => validateItems([]));
  assert.throws(() => validateItems([{ ...membrane, variant: 'unknown' }]), /no longer available/);
  assert.throws(() => validateItems([{ ...membrane, quantity: -1 }]), /invalid item/);
  assert.throws(() => validateItems([membrane, membrane]), /duplicate/);
  assert.throws(() => validateItems([{ ...membrane, quantity: 10 }, { ...membrane, variant: 'Single', quantity: 1 }]), /at most 10/);
  assert.throws(() => validateItems([{ name: 'NF 4040 Nanofiltration Membrane', variant: 'Single', quantity: 1 }]), /package details/);
  assert.throws(() => validateItems([{ name: 'MF Microfiltration Membrane', variant: 'Single', quantity: 1 }]), /Contact us for pricing/);
  assert.throws(() => validateItems([{ name: 'Volatile Acidity Ion Exchange Filter - 4.5" x 20"', variant: 'Cartridge Only', quantity: 1 }]), /no longer available/);
  assert.throws(() => validateItems([{ name: 'Granular Activated Carbon Filter - 4.5 x 20"', variant: 'Regular', quantity: 1 }]), /no longer available/);
});

test('catalog follows the requested product order', () => {
  assert.deepEqual(catalog.map((item) => item.name), [
    'King Tubby - 3/4 HP Wine and Beverage RO Unit',
    'Volatile Acidity Filtration Kit - 1.0 cu.ft.',
    'Volatile Acidity Filtration Kit - 0.5 cu.ft.',
    'BW 4040 RO Membrane - High Selectivity',
    'XLP 4040 RO Membrane - High Throughput',
    'NF 4040 Nanofiltration Membrane',
    'MF Microfiltration Membrane',
    'Weak Base Anion Exchange Tank - 1.0 cu.ft.',
    'Weak Base Anion Exchange Tank - 0.5 cu.ft.',
    'Granular Activated Carbon Filter - 0.5 cu.ft',
    'Acidity Adjustment Kit - 0.5 cu.ft.',
    'Weak Acid Cation Resin Tank - 0.5 cu.ft.'
  ]);
});

test('requires a valid address, a Shippo test key, rates and a test Stripe session', async () => {
  assert.throws(() => validateAddress({ ...address, zip: 'invalid' }), /ZIP/);
  const stripe = { checkout: { sessions: { create: async () => ({ id: 'cs_live_123', client_secret: 'cs_live_123_secret_test' }) } } };
  const fetcher = async () => ({ ok: true, json: async () => ({ rates: [{ currency: 'USD', amount: '10.00' }] }) });
  await assert.rejects(createCheckout({ ...config, items: [membrane], stripe, fetcher, shippoToken: 'shippo_live_example' }), /test credentials/);
  await assert.rejects(createCheckout({ ...config, items: [membrane], stripe, fetcher: async () => ({ ok: true, json: async () => ({ rates: [] }) }) }), /No Shippo/);
  await assert.rejects(createCheckout({ ...config, items: [membrane], stripe, fetcher }), /test checkout session/);
  const missingSecret = { checkout: { sessions: { create: async () => ({ id: 'cs_test_123' }) } } };
  await assert.rejects(createCheckout({ ...config, items: [membrane], stripe: missingSecret, fetcher }), /test checkout session/);
});

test('HTTP server serves only approved public files and blocks live keys', async (t) => {
  const oldKey = process.env.STRIPE_SECRET_KEY;
  const oldOrigin = process.env.SHIP_FROM;
  const oldPublishable = process.env.STRIPE_PUBLISHABLE_KEY;
  process.env.STRIPE_SECRET_KEY = 'sk_live_not_allowed';
  process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_example';
  process.env.SHIP_FROM = JSON.stringify(address);
  const server = http.createServer((req, res) => { handle(req, res).catch(() => { res.writeHead(500).end(); }); });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.close();
    if (oldKey === undefined) delete process.env.STRIPE_SECRET_KEY; else process.env.STRIPE_SECRET_KEY = oldKey;
    if (oldOrigin === undefined) delete process.env.SHIP_FROM; else process.env.SHIP_FROM = oldOrigin;
    if (oldPublishable === undefined) delete process.env.STRIPE_PUBLISHABLE_KEY; else process.env.STRIPE_PUBLISHABLE_KEY = oldPublishable;
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(`${base}/`)).status, 200);
  const manuals = await fetch(`${base}/manuals.html`);
  assert.equal(manuals.status, 200);
  assert.equal(((await manuals.text()).match(/<iframe title="[^"]+ manual"/g) || []).length, 5);
  assert.equal((await fetch(`${base}/assets/logo.png`)).status, 200);
  assert.equal((await fetch(`${base}/square-messages.txt`)).status, 404);
  assert.equal((await fetch(`${base}/server.js`)).status, 404);
  assert.equal((await fetch(`${base}/.env`)).status, 404);
  const response = await fetch(`${base}/api/checkout`, { method: 'POST',
    headers: { origin: 'http://127.0.0.1:4242', 'content-type': 'application/json' },
    body: JSON.stringify({ items: [membrane], address }) });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /live keys are not accepted/);
  process.env.STRIPE_PUBLISHABLE_KEY = 'pk_live_not_allowed';
  const invalidPublishable = await fetch(`${base}/api/checkout`, { method: 'POST',
    headers: { origin: 'http://127.0.0.1:4242', 'content-type': 'application/json' },
    body: JSON.stringify({ items: [membrane], address }) });
  assert.equal(invalidPublishable.status, 400);
  assert.match((await invalidPublishable.json()).error, /test publishable key/);
  assert.equal((await fetch(`${base}/api/checkout-status?session_id=cs_live_abc`)).status, 400);
});

test('checkout endpoint returns the embedded session secret and test publishable key', async (t) => {
  const { CheckoutError } = require('./checkout');
  const moduleObject = { exports: {} };
  const sandbox = {
    module: moduleObject,
    require: (name) => {
      if (name === 'stripe') return class Stripe {};
      if (name === './checkout') return { CheckoutError, createCheckout: async () => 'cs_test_123_secret_test' };
      return require(name);
    },
    process: { env: {
      STRIPE_SECRET_KEY: 'sk_test_example', STRIPE_PUBLISHABLE_KEY: 'pk_test_example',
      SHIP_FROM: JSON.stringify(address), SHIPPO_API_KEY: 'shippo_test_example'
    } },
    URL, Buffer, console, __dirname
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('./server.js'), 'utf8'), sandbox);
  const server = http.createServer((req, res) => {
    moduleObject.exports.handle(req, res).catch(() => { res.writeHead(500).end(); });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/checkout`, {
    method: 'POST', headers: { origin: 'http://127.0.0.1:4242', 'content-type': 'application/json' },
    body: JSON.stringify({ items: [membrane], address })
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    client_secret: 'cs_test_123_secret_test', publishable_key: 'pk_test_example'
  });
});

test('starting the server loads checkout configuration from a local .env file', async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pressure-drop-env-test-'));
  const probe = http.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  fs.writeFileSync(path.join(directory, '.env'), [
    'STRIPE_PUBLISHABLE_KEY=pk_test_example',
    'STRIPE_SECRET_KEY=sk_live_rejected',
    `SHIP_FROM='${JSON.stringify(address)}'`
  ].join('\n'));
  const child = spawn(process.execPath, [require.resolve('./server.js')], {
    cwd: directory, env: { PORT: String(port), PATH: process.env.PATH }, stdio: ['ignore', 'pipe', 'pipe']
  });
  t.after(() => {
    child.kill();
    fs.unlinkSync(path.join(directory, '.env'));
    fs.rmdirSync(directory);
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server did not start')), 5000);
    child.stdout.once('data', () => { clearTimeout(timer); resolve(); });
    child.once('error', (error) => { clearTimeout(timer); reject(error); });
    child.once('exit', (code) => { clearTimeout(timer); reject(new Error(`Server exited with code ${code}`)); });
  });
  const response = await fetch(`http://127.0.0.1:${port}/api/checkout`, {
    method: 'POST', headers: { origin: `http://127.0.0.1:${port}`, 'content-type': 'application/json' },
    body: JSON.stringify({ items: [membrane], address })
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /test secret key/);
});

test('cart shows catalog thumbnails and placeholders without hiding unavailable items', () => {
  function element(tagName) {
    return {
      tagName, children: [], listeners: {},
      addEventListener(name, handler) { this.listeners[name] = handler; },
      replaceChildren() { this.children = []; },
      append(...children) { this.children.push(...children); },
      setAttribute() {}
    };
  }
  const nodes = Object.fromEntries([
    '#cart-items', '#cart-message', '#checkout-message', '#subtotal', '#checkout-button',
    '#checkout-form', '#stripe-checkout-form', '#clear-cart'
  ].map((id) => [id, element('div')]));
  const items = [
    membrane,
    { name: 'Volatile Acidity Filtration Kit - 1.0 cu.ft.', variant: 'Regular', quantity: 1 },
    { name: 'MF Microfiltration Membrane', variant: 'Single', quantity: 1 },
    { name: 'Removed product', variant: 'Regular', quantity: 1 }
  ];
  const context = vm.createContext({
    document: { querySelector: (id) => nodes[id], createElement: element },
    window: { addEventListener() {} },
    readCart: () => items, saveCart() {}
  });
  vm.runInContext(fs.readFileSync(require.resolve('./catalog.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(require.resolve('./cart.js'), 'utf8'), context);
  const rows = nodes['#cart-items'].children;
  assert.equal(rows.length, 4);
  for (const [index, expected] of [[0, 'assets/products/4040-ro-membrane.png'], [1, 'assets/products/NQF3YO63T5CNW5YAIQXEUPPM.webp']]) {
    const image = rows[index].children[0].children[0];
    assert.equal(image.src, expected);
    assert.equal(image.alt, '');
    assert.ok(fs.existsSync(path.join(__dirname, image.src)));
  }
  assert.equal(rows[2].children[0].textContent, 'PHOTO COMING SOON');
  assert.equal(rows[3].children[0].textContent, 'PHOTO COMING SOON');
  assert.equal(rows[3].children[1].children[0].textContent, 'Removed product');
  assert.match(nodes['#cart-message'].textContent, /unavailable items/);
  assert.equal(nodes['#checkout-button'].disabled, true);
});

test('embedded checkout confirms payments and invalidates a stale quote when the address changes', async () => {
  function element() {
    return {
      listeners: {},
      addEventListener(name, handler) { this.listeners[name] = handler; },
      replaceChildren() {}, append() {}, setAttribute() {}
    };
  }
  const nodes = Object.fromEntries([
    '#cart-items', '#cart-message', '#checkout-message', '#subtotal', '#checkout-button',
    '#checkout-form', '#stripe-checkout-form', '#clear-cart'
  ].map((id) => [id, element()]));
  const handlers = {};
  let destroyed = false;
  let confirmed = false;
  const form = {
    on(name, handler) { handlers[name] = handler; },
    mount(target) { assert.equal(target, nodes['#stripe-checkout-form']); },
    destroy() { destroyed = true; }
  };
  const context = {
    document: { querySelector: (id) => nodes[id], createElement: element },
    window: { addEventListener() {} },
    catalog, productImagePath: (image) => `assets/products/${image}`, readCart: () => [membrane], saveCart() {},
    FormData: class { *[Symbol.iterator]() { yield ['name', 'Test Winery']; } },
    fetch: async () => ({ ok: true, json: async () => ({
      client_secret: 'cs_test_123_secret_test', publishable_key: 'pk_test_example'
    }) }),
    Stripe: () => ({ initCheckoutFormSdk: () => ({
      createForm: () => form,
      loadActions: async () => ({ type: 'success', actions: {
        confirm: async ({ formConfirmEvent }) => { confirmed = formConfirmEvent === 'test-event'; }
      } })
    }) })
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('./cart.js'), 'utf8'), context);
  await nodes['#checkout-form'].listeners.submit({ preventDefault() {} });
  assert.match(nodes['#checkout-message'].textContent, /Complete your test payment/);
  await handlers.confirm('test-event');
  assert.equal(confirmed, true);
  nodes['#checkout-form'].listeners.input();
  assert.equal(destroyed, true);
  assert.equal(nodes['#checkout-button'].disabled, false);
});

test('a checkout response arriving after the quote address changes is not mounted', async () => {
  function element() {
    return {
      listeners: {},
      addEventListener(name, handler) { this.listeners[name] = handler; },
      replaceChildren() {}, append() {}, setAttribute() {}
    };
  }
  const nodes = Object.fromEntries([
    '#cart-items', '#cart-message', '#checkout-message', '#subtotal', '#checkout-button',
    '#checkout-form', '#stripe-checkout-form', '#clear-cart'
  ].map((id) => [id, element()]));
  let resolveResponse;
  let initialized = false;
  const context = {
    document: { querySelector: (id) => nodes[id], createElement: element },
    window: { addEventListener() {} },
    catalog, productImagePath: (image) => `assets/products/${image}`, readCart: () => [membrane], saveCart() {},
    FormData: class { *[Symbol.iterator]() { yield ['name', 'Test Winery']; } },
    fetch: () => new Promise((resolve) => { resolveResponse = resolve; }),
    Stripe: () => { initialized = true; }
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('./cart.js'), 'utf8'), context);
  const pending = nodes['#checkout-form'].listeners.submit({ preventDefault() {} });
  nodes['#checkout-form'].listeners.input();
  resolveResponse({ ok: true, json: async () => ({
    client_secret: 'cs_test_123_secret_test', publishable_key: 'pk_test_example'
  }) });
  await pending;
  assert.equal(initialized, false);
  assert.equal(nodes['#checkout-button'].disabled, false);
});
