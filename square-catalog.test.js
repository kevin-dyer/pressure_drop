const test = require('node:test');
const assert = require('node:assert/strict');
const { fetchSquareCatalog } = require('./square-catalog');
const catalog = require('./catalog');

const name = 'BW 4040 RO Membrane - High Selectivity';
const variation = (id, fields = {}) => ({
  type: 'ITEM_VARIATION', id,
  item_variation_data: { name: id, price_money: { amount: 30000, currency: 'USD' }, track_inventory: true, ...fields }
});
const item = (id, nameValue = name, fields = {}) => ({
  type: 'ITEM', id,
  item_data: { name: nameValue, variations: [variation('one'), variation('two'), variation('three', { track_inventory: false })], ...fields }
});

test('paginates catalog and inventory, filters scope and location, and preserves unknown stock', async () => {
  const requests = [];
  const fetcher = async (url, options) => {
    requests.push({ url, options });
    const parsed = new URL(url);
    if (parsed.pathname === '/v2/catalog/list') {
      if (!parsed.searchParams.has('cursor')) return { ok: true, json: async () => ({
        objects: [item('one-item', name, { image_ids: ['image'] }), item('outside', 'Private item'),
          { ...item('absent'), present_at_all_locations: false, present_at_location_ids: ['other'] }],
        cursor: 'catalog-next'
      }) };
      return { ok: true, json: async () => ({ objects: [
        { type: 'IMAGE', id: 'image', image_data: { url: 'https://example.com/image.jpg' } },
        item('archived', 'XLP 4040 RO Membrane - High Throughput', { is_archived: true })
      ] }) };
    }
    const body = JSON.parse(options.body);
    assert.deepEqual(body.location_ids, ['location']);
    if (!body.cursor) return { ok: true, json: async () => ({
      counts: [{ catalog_object_id: 'one', location_id: 'location', state: 'IN_STOCK', quantity: '0' }],
      cursor: 'inventory-next'
    }) };
    return { ok: true, json: async () => ({ counts: [] }) };
  };
  const products = await fetchSquareCatalog({ token: 'test-token', location: 'location', fetcher });
  assert.equal(requests.length, 4);
  assert.equal(products.length, 1);
  assert.deepEqual(products[0].images, ['https://example.com/image.jpg']);
  assert.deepEqual(products[0].variants.map(({ stock, stockStatus }) => ({ stock, stockStatus })), [
    { stock: 0, stockStatus: 'tracked' },
    { stock: null, stockStatus: 'unknown' },
    { stock: null, stockStatus: 'untracked' }
  ]);
  assert.equal(products[0].variants[0].price, 300);
});

test('uses location overrides and excludes unavailable and unsellable variations', async () => {
  const product = item('item', name, { variations: [
    variation('one', { location_overrides: [{ location_id: 'location', track_inventory: false, price_money: { amount: 42500, currency: 'USD' } }] }),
    variation('hidden', { sellable: false }),
    { ...variation('other'), present_at_all_locations: false, present_at_location_ids: ['other'] }
  ] });
  const fetcher = async (url) => ({ ok: true, json: async () => url.includes('/catalog/') ? { objects: [product] } : {} });
  const [result] = await fetchSquareCatalog({ token: 'test-token', location: 'location', fetcher });
  assert.equal(result.variants.length, 1);
  assert.equal(result.variants[0].price, 425);
  assert.equal(result.variants[0].stockStatus, 'untracked');
});

test('uses the curated description instead of the Square description', async () => {
  const product = item('item', name, { description_plaintext: 'Long Square description', description: 'Another Square description' });
  const fetcher = async (url) => ({ ok: true, json: async () => url.includes('/catalog/') ? { objects: [product] } : {} });
  const [result] = await fetchSquareCatalog({ token: 'test-token', location: 'location', fetcher });
  assert.equal(result.description, catalog.find((entry) => entry.name === name).description);
});

test('does not present variable prices or another location’s inventory as fixed price or stock', async () => {
  const product = item('item', name, { variations: [variation('one', { pricing_type: 'VARIABLE_PRICING' })] });
  const fetcher = async (url) => ({ ok: true, json: async () => url.includes('/catalog/') ? { objects: [product] } : {
    counts: [{ catalog_object_id: 'one', location_id: 'other', state: 'IN_STOCK', quantity: '5' }]
  } });
  const [result] = await fetchSquareCatalog({ token: 'test-token', location: 'location', fetcher });
  assert.equal(result.variants[0].price, null);
  assert.equal(result.variants[0].stockStatus, 'unknown');
  assert.equal(result.quoteOnly, true);
});

test('fails explicitly for missing configuration, duplicate products, and API errors', async () => {
  await assert.rejects(fetchSquareCatalog({ location: 'location' }), /not configured/);
  await assert.rejects(fetchSquareCatalog({
    token: 'test-token', location: 'location', fetcher: async () => ({ ok: true, json: async () => ({ objects: [item('a'), item('b')] }) })
  }), /duplicate names/);
  const original = console.error;
  console.error = () => {};
  try {
    await assert.rejects(fetchSquareCatalog({ token: 'test-token', location: 'location', fetcher: async () => ({ ok: false, status: 403 }) }), /unavailable/);
  } finally { console.error = original; }
});
