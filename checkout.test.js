const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const vm = require('node:vm');
const { handle } = require('./server');
const { createCheckout } = require('./square-checkout');
const { quoteShipping } = require('./shipping-quote');

const membrane = { name: 'BW 4040 RO Membrane - High Selectivity', variant: '2 pack', quantity: 2 };

test('production checkout adds shipping and tax, uses catalog prices, and enforces stock', async () => {
  const products = [{ name: membrane.name, variants: [{ name: membrane.variant, price: 500.5, stockStatus: 'tracked', stock: 3 }] }];
  const calls = [];
  const fetcher = async (url, options) => {
    const body = options.body && JSON.parse(options.body);
    calls.push({ url, body });
    const result = url.includes('goshippo') ? { rates: [
      { currency: 'USD', amount: '10.00', provider: 'USPS' },
      { currency: 'USD', amount: '30.00', provider: 'FedEx' },
      { currency: 'USD', amount: '21.50', provider: 'FedEx' }
    ] }
      : url.includes('apiverve') ? { data: { rate: 0.0725, state: 'CA' } }
        : url.includes('calculate') ? { order: { total_tax_money: { amount: 7257 }, total_money: { amount: 111657 } } }
          : { payment_link: { url: 'https://square.link/u/example' } };
    return { ok: true, json: async () => result };
  };
  const address = { name: 'Test', street1: '1 Main St', city: 'Napa', state: 'ca', zip: '94559' };
  const options = { products, address, from: address, token: 'test', location: 'L1', shippoToken: 'shippo_live_example', taxToken: 't', fetcher };
  const items = [{ ...membrane, price: 1 }];

  const { totals } = await createCheckout({ ...options, items, preview: true });
  assert.deepEqual(totals, { subtotal: 100100, shipping: 4300, tax: 7257, total: 111657 });
  assert.ok(!calls.some((call) => call.url.includes('payment-links')));

  await assert.rejects(createCheckout({ ...options, items, expectedTotal: 1 }), /total has changed/);
  const { url } = await createCheckout({ ...options, items, expectedTotal: 111657 });
  assert.equal(url, 'https://square.link/u/example');
  const link = calls.at(-1);
  assert.equal(new URL(link.url).host, 'connect.squareup.com');
  assert.ok(calls.filter((call) => call.url.includes('square')).every((call) => new URL(call.url).host === 'connect.squareup.com'));
  assert.equal(link.body.order.line_items[0].base_price_money.amount, 50050);
  assert.equal(link.body.order.service_charges[0].amount_money.amount, 4300);
  assert.equal(link.body.order.service_charges[0].taxable, false);
  assert.equal(link.body.order.taxes[0].percentage, '7.25');

  await assert.rejects(createCheckout({ ...options, items, address: { ...address, state: 'NY' } }), /does not match/);
  await createCheckout({ ...options, items, preview: true, from: { ...address, state: 'OR' } });
  assert.equal(calls.at(-1).body.order.taxes, undefined);
  await assert.rejects(createCheckout({ ...options, items: [membrane, membrane] }), /Not enough stock/);
  await assert.rejects(createCheckout({ ...options, items: [{ ...membrane, variant: 'Nope' }] }), /unavailable/);
});

test('shipping falls back to another carrier only when no valid FedEx rate exists', async () => {
  const lineItems = [{ name: membrane.name, variation_name: membrane.variant, quantity: '1' }];
  const rates = [
    { provider: 'FedEx', currency: 'USD', amount: '' },
    { provider: 'UPS', currency: 'USD', amount: '15.00' },
    { provider: 'USPS', currency: 'USD', amount: '12.25' }
  ];
  const options = {
    lineItems, to: {}, from: {}, token: 'shippo_live_example',
    fetcher: async () => ({ ok: true, json: async () => ({ rates }) })
  };
  assert.equal(await quoteShipping(options), 1225);
  await assert.rejects(quoteShipping({ ...options, token: 'shippo_test_example' }), /live credentials/);
  await assert.rejects(quoteShipping({ ...options, fetcher: async () => ({ ok: true, json: async () => ({ rates: [] }) }) }), /No shipping rates/);
});

test('server keeps private files unavailable, rejects cross-site checkout, and links contact to email', async (t) => {
  const server = http.createServer((req, res) => { handle(req, res).catch(() => res.writeHead(500).end()); });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(`${base}/`)).status, 200);
  assert.equal((await fetch(`${base}/square-messages.txt`)).status, 404);
  assert.equal((await fetch(`${base}/.env`)).status, 404);
  assert.equal((await fetch(`${base}/server.js`)).status, 404);
  assert.equal((await fetch(`${base}/catalog.js`)).status, 404);
  assert.equal((await fetch(`${base}/api/shipping-quote`, { method: 'POST' })).status, 405);
  const search = await fetch(`${base}/api/address-suggestions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: 'abc' })
  });
  assert.equal(search.status, 400);
  assert.match((await search.json()).error, /at least 4 characters/);
  const checkout = await fetch(`${base}/api/checkout`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://example.com' }, body: '{}'
  });
  assert.equal(checkout.status, 403);
  const unselected = await fetch(`${base}/api/checkout`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address: { name: 'Customer', street1: '1 Main St', city: 'Napa', state: 'CA', zip: '94559' } })
  });
  assert.equal(unselected.status, 400);
  assert.match((await unselected.json()).error, /Select your address/);
  const contact = await (await fetch(`${base}/contact.html`)).text();
  assert.match(contact, /mailto:kevin@pressuredropfiltration\.com/);
  process.env.ALLOWED_ORIGINS = 'https://pressuredropfiltration.com';
  t.after(() => delete process.env.ALLOWED_ORIGINS);
  const publicDomain = await fetch(`${base}/api/checkout`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://pressuredropfiltration.com' }, body: '{}'
  });
  assert.equal(publicDomain.status, 400);
  const oldPage = await fetch(`${base}/s/shop`, { redirect: 'manual' });
  assert.equal(oldPage.headers.get('location'), '/#shop');
  assert.doesNotMatch(contact, /Resend/);
  const cart = await (await fetch(`${base}/cart.html`)).text();
  assert.match(cart, />Checkout<\/button>/);
});

test('untracked cart items show no inventory message or extra separator', async () => {
  function element() {
    return {
      children: [], listeners: {}, validity: { valid: true },
      addEventListener(name, handler) { this.listeners[name] = handler; }, setAttribute() {},
      replaceChildren() { this.children = []; },
      append(...children) { this.children.push(...children); }
    };
  }
  const nodes = Object.fromEntries([
    '#cart-items', '#cart-message', '#subtotal', '#clear-cart', '#checkout',
    '#shipping-form', '#get-quote', '#checkout-message', '#shipping-cost', '#tax-cost', '#order-total'
  ].map((id) => [id, element()]));
  const product = { name: membrane.name, variants: [{ name: membrane.variant, price: 500, stockStatus: 'untracked' }], images: [] };
  const items = [{ ...membrane }];
  const context = vm.createContext({
    document: { querySelector: (id) => nodes[id], createElement: element },
    window: { addEventListener() {} }, readCart: () => items, saveCart() {},
    fetch: async () => ({ ok: true, json: async () => ({ products: [product] }) })
  });
  vm.runInContext(fs.readFileSync(require.resolve('./catalog-client'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(require.resolve('./cart'), 'utf8'), context);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(nodes['#cart-items'].children[0].children[1].children[1].textContent, '2 pack · $500.00 each');
  const quantity = nodes['#cart-items'].children[0].children[1].children[2].children[0].children[0];
  quantity.value = '3';
  quantity.listeners.change();
  assert.equal(nodes['#subtotal'].textContent, '$1,500.00');
  assert.equal(vm.runInContext("availability({ stockStatus: 'tracked', stock: 0 })", context), 'Out of stock');
  assert.equal(vm.runInContext("availability({ stockStatus: 'unknown' })", context), 'Availability unknown; contact us to confirm');
});

test('product hides untracked stock but still displays and enforces out-of-stock variants', async () => {
  function element(tagName) {
    return {
      tagName, children: [], listeners: {},
      addEventListener(name, handler) { this.listeners[name] = handler; },
      setAttribute() {},
      replaceChildren() { this.children = []; },
      append(...children) { this.children.push(...children); }
    };
  }
  const container = element('div');
  const toast = element('div');
  const timers = new Map();
  let nextTimer = 0;
  const items = [];
  const product = {
    name: membrane.name, category: 'membranes', description: 'Short description', details: [], images: [], quoteOnly: false,
    variants: [
      { name: 'Regular', price: 300, stockStatus: 'untracked' },
      { name: 'Sold out', price: 500, stockStatus: 'tracked', stock: 0 }
    ]
  };
  const context = vm.createContext({
    document: { querySelector: (selector) => selector === '#cart-toast' ? toast : container, createElement: element },
    location: { search: `?item=${encodeURIComponent(product.name)}` }, URLSearchParams,
    readCart: () => items, saveCart() {},
    setTimeout: (callback) => { const id = ++nextTimer; timers.set(id, callback); return id; },
    clearTimeout: (id) => timers.delete(id),
    fetch: async () => ({ ok: true, json: async () => ({ products: [product] }) })
  });
  vm.runInContext(fs.readFileSync(require.resolve('./catalog-client'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(require.resolve('./product'), 'utf8'), context);
  await new Promise((resolve) => setImmediate(resolve));
  const info = container.children[0].children[1];
  const stock = info.children.find((child) => child['aria-live'] || child.hidden === true);
  const select = info.children.find((child) => child.tagName === 'select');
  const add = info.children.find((child) => child.tagName === 'button');
  assert.equal(stock.hidden, true);
  assert.equal(add.disabled, false);
  select.value = '1';
  select.listeners.change();
  assert.equal(stock.hidden, false);
  assert.equal(stock.textContent, 'Out of stock');
  assert.equal(add.disabled, true);
  select.value = '0';
  select.listeners.change();
  add.listeners.click();
  assert.match(toast.textContent, /Added to your cart/);
  assert.equal(items[0].quantity, 1);
  add.listeners.click();
  assert.equal(items[0].quantity, 2);
  assert.equal(timers.size, 1);
  [...timers.values()][0]();
  assert.equal(toast.textContent, '');
});
