const { randomUUID } = require('node:crypto');
const { CheckoutError } = require('./checkout-error');

const selections = new Map();
const selectionLifetime = 30 * 60 * 1000;
const selectionLimit = 1000;

function pruneSelections() {
  const now = Date.now();
  for (const [id, entry] of selections) {
    if (entry.expires <= now) selections.delete(id);
  }
}

setInterval(pruneSelections, 60 * 1000).unref();

async function lookupAddresses({ query, key, fetcher = fetch }) {
  if (typeof query !== 'string' || query.trim().length < 4 || query.trim().length > 200) {
    throw new CheckoutError('Enter at least 4 characters to search for an address.');
  }
  if (!key) throw new CheckoutError('Address search is not configured. Please contact us.', 503);
  const params = new URLSearchParams({
    text: query.trim(), filter: 'countrycode:us', limit: '10', format: 'json', apiKey: key
  });
  let response;
  try {
    response = await fetcher(`https://api.geoapify.com/v1/geocode/autocomplete?${params}`, {
      signal: AbortSignal.timeout(10000)
    });
  } catch {
    console.error('Address search request failed.');
    throw new CheckoutError('Address search is unavailable. Please try again.', 502);
  }
  if (!response.ok) {
    console.error(`Address search failed (HTTP ${response.status}).`);
    throw new CheckoutError('Address search is unavailable. Please try again.', 502);
  }
  const data = await response.json();
  if (!Array.isArray(data.results)) throw new CheckoutError('Address search returned an invalid response.', 502);
  pruneSelections();
  const suggestions = [];
  for (const result of data.results) {
    if (!result || typeof result !== 'object') continue;
    const { housenumber, street, city, postcode, state_code: state, country_code: country } = result;
    if (typeof housenumber !== 'string' || !housenumber.trim() ||
        typeof street !== 'string' || !street.trim() ||
        typeof city !== 'string' || !city.trim() ||
        typeof state !== 'string' || !/^[A-Za-z]{2}$/.test(state) ||
        typeof postcode !== 'string' || !/^\d{5}(?:-\d{4})?$/.test(postcode) ||
        typeof country !== 'string' || country.toLowerCase() !== 'us') continue;
    const address = { street1: `${housenumber.trim()} ${street.trim()}`, city: city.trim(), state: state.toUpperCase(), zip: postcode };
    if (address.street1.length > 100 || address.city.length > 100) continue;
    const label = `${address.street1}, ${address.city}, ${address.state} ${address.zip}`;
    if (suggestions.some((entry) => entry.label === label)) continue;
    const id = randomUUID();
    if (selections.size >= selectionLimit) selections.delete(selections.keys().next().value);
    selections.set(id, { address, expires: Date.now() + selectionLifetime });
    suggestions.push({ id, label, ...address });
  }
  return suggestions;
}

function selectedAddress(id) {
  pruneSelections();
  const entry = typeof id === 'string' ? selections.get(id) : undefined;
  if (!entry) throw new CheckoutError('Select your address again from the suggestions.');
  return entry.address;
}

module.exports = { lookupAddresses, selectedAddress };
