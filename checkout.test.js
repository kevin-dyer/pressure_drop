const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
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
    return { id: 'cs_test_123', url: 'https://checkout.stripe.com/c/pay/cs_test_123' };
  } } } };
  const url = await createCheckout({ ...config, items: [{ ...membrane, price: 1 }], stripe, fetcher });
  assert.match(url, /^https:\/\/checkout\.stripe\.com\//);
  assert.equal(request.line_items[0].price_data.unit_amount, 50000);
  assert.equal(request.line_items[0].quantity, 2);
  assert.equal(request.shipping_options[0].shipping_rate_data.fixed_amount.amount, 2460);
  assert.equal(request.automatic_tax.enabled, true);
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
  const stripe = { checkout: { sessions: { create: async () => ({ id: 'cs_live_123', url: 'https://checkout.stripe.com/pay' }) } } };
  const fetcher = async () => ({ ok: true, json: async () => ({ rates: [{ currency: 'USD', amount: '10.00' }] }) });
  await assert.rejects(createCheckout({ ...config, items: [membrane], stripe, fetcher, shippoToken: 'shippo_live_example' }), /test credentials/);
  await assert.rejects(createCheckout({ ...config, items: [membrane], stripe, fetcher: async () => ({ ok: true, json: async () => ({ rates: [] }) }) }), /No Shippo/);
  await assert.rejects(createCheckout({ ...config, items: [membrane], stripe, fetcher }), /test checkout session/);
});

test('HTTP server serves only approved public files and blocks live keys', async (t) => {
  const oldKey = process.env.STRIPE_SECRET_KEY;
  const oldOrigin = process.env.SHIP_FROM;
  process.env.STRIPE_SECRET_KEY = 'sk_live_not_allowed';
  process.env.SHIP_FROM = JSON.stringify(address);
  const server = http.createServer((req, res) => { handle(req, res).catch(() => { res.writeHead(500).end(); }); });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.close();
    if (oldKey === undefined) delete process.env.STRIPE_SECRET_KEY; else process.env.STRIPE_SECRET_KEY = oldKey;
    if (oldOrigin === undefined) delete process.env.SHIP_FROM; else process.env.SHIP_FROM = oldOrigin;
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
  assert.equal((await fetch(`${base}/api/checkout-status?session_id=cs_live_abc`)).status, 400);
});
