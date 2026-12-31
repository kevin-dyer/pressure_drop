const test = require('node:test');
const assert = require('node:assert/strict');
const { lookupAddresses, selectedAddress } = require('./address-lookup');

test('returns selectable complete US addresses and keeps the selected address on the server', async () => {
  const fetcher = async (url) => {
    const request = new URL(url);
    assert.equal(request.hostname, 'api.geoapify.com');
    assert.equal(request.searchParams.get('filter'), 'countrycode:us');
    assert.equal(request.searchParams.get('text'), '1600 Amphitheatre');
    return {
      ok: true,
      json: async () => ({ results: [
        { housenumber: '1600', street: 'Amphitheatre Pkwy', city: 'Mountain View', state_code: 'CA', postcode: '94043', country_code: 'us' },
        { housenumber: '1600', street: 'Amphitheatre Pkwy', city: 'Mountain View', state_code: 'CA', postcode: '94043', country_code: 'us' },
        { street: 'Amphitheatre Pkwy', city: 'Mountain View', state_code: 'CA', postcode: '94043', country_code: 'us' },
        { housenumber: '1', street: 'Main', city: 'Toronto', state_code: 'ON', postcode: '12345', country_code: 'ca' }
      ] })
    };
  };
  const results = await lookupAddresses({ query: ' 1600 Amphitheatre ', key: 'example', fetcher });
  assert.equal(results.length, 1);
  assert.equal(results[0].label, '1600 Amphitheatre Pkwy, Mountain View, CA 94043');
  assert.deepEqual(selectedAddress(results[0].id), {
    street1: '1600 Amphitheatre Pkwy', city: 'Mountain View', state: 'CA', zip: '94043'
  });
  assert.throws(() => selectedAddress('not-a-selection'), /Select your address again/);
});

test('address lookup fails explicitly for missing configuration and invalid provider responses', async () => {
  await assert.rejects(lookupAddresses({ query: 'abc', key: 'example' }), /at least 4 characters/);
  await assert.rejects(lookupAddresses({ query: '123 Main', key: '' }), /not configured/);
  await assert.rejects(lookupAddresses({
    query: '123 Main', key: 'example', fetcher: async () => ({ ok: true, json: async () => ({}) })
  }), /invalid response/);
});
