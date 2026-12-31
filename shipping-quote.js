const packages = require('./shipping-packages');
const { CheckoutError } = require('./checkout-error');

function validateAddress(address) {
  const incomplete = 'Enter a complete US shipping address.';
  if (!address || typeof address !== 'object') throw new CheckoutError(incomplete);
  const result = {};
  for (const field of ['name', 'street1', 'city', 'state', 'zip']) {
    const value = address[field];
    if (typeof value !== 'string' || !value.trim() || value.length > 100) throw new CheckoutError(incomplete);
    result[field] = value.trim();
  }
  result.state = result.state.toUpperCase();
  if (!/^[A-Z]{2}$/.test(result.state) || !/^\d{5}(?:-\d{4})?$/.test(result.zip)) {
    throw new CheckoutError('Enter a two-letter state and valid US ZIP code.');
  }
  if (typeof address.street2 === 'string' && address.street2.trim()) result.street2 = address.street2.trim().slice(0, 100);
  result.country = 'US';
  return result;
}

async function postJson(fetcher, url, authorization, body, failure) {
  const response = await fetcher(url, {
    method: 'POST',
    headers: { Authorization: authorization, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    console.error(`${new URL(url).host} request failed (HTTP ${response.status}).`);
    throw new CheckoutError(failure, 502);
  }
  return response.json();
}

async function quoteShipping({ lineItems, to, from, token, fetcher }) {
  if (!token?.startsWith('shippo_live_')) throw new CheckoutError('Shippo live credentials are not configured.', 503);
  const amounts = await Promise.all(lineItems.map(async (line) => {
    const parcel = packages[line.name];
    const weight = parcel?.weights[line.variation_name];
    if (!weight) throw new CheckoutError(`Shipping is unavailable for ${line.name}; its package details are not configured.`);
    const [length, width, height] = parcel.dimensions.map(String);
    const shipment = await postJson(fetcher, 'https://api.goshippo.com/shipments/', `ShippoToken ${token}`, {
      address_from: from, address_to: to,
      parcels: [{ length, width, height, distance_unit: 'in', weight: String(weight), mass_unit: 'lb' }],
      async: false
    }, 'Unable to get a shipping rate. Check the address and try again.');
    const rates = (shipment.rates || []).filter((rate) => rate.currency === 'USD' &&
      typeof rate.amount === 'string' && /^\d+(?:\.\d{1,2})?$/.test(rate.amount))
      .map((rate) => ({ provider: rate.provider, amount: Math.round(Number(rate.amount) * 100) }))
      .filter((rate) => Number.isSafeInteger(rate.amount) && rate.amount >= 0);
    if (!rates.length) throw new CheckoutError('No shipping rates were returned for that address.');
    const fedex = rates.filter((rate) => typeof rate.provider === 'string' && rate.provider.trim().toLowerCase() === 'fedex');
    return Math.min(...(fedex.length ? fedex : rates).map((rate) => rate.amount)) * Number(line.quantity);
  }));
  return amounts.reduce((sum, amount) => sum + amount, 0);
}

// APIVerve only returns a ZIP's rate. It knows nothing about nexus or shipping taxability, so tax is
// charged only for the ship-from state and never on shipping.
async function quoteTax({ to, from, token, fetcher }) {
  if (!token) throw new CheckoutError('APIVerve credentials are not configured (APIVERVE_API_KEY).', 503);
  const failure = 'Unable to calculate tax. Please try again later.';
  const response = await fetcher(`https://api.apiverve.com/v1/salestax?zip=${encodeURIComponent(to.zip.slice(0, 5))}`, {
    headers: { 'x-api-key': token },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    console.error(`APIVerve request failed (HTTP ${response.status}).`);
    throw new CheckoutError(failure, 502);
  }
  const { data } = await response.json();
  if (!data || !Number.isFinite(data.rate) || data.rate < 0 || data.rate >= 1) throw new CheckoutError(failure, 502);
  if (data.state !== to.state) throw new CheckoutError('The ZIP code does not match the state.');
  return {
    percentage: to.state === from.state ? String(Number((data.rate * 100).toFixed(5))) : '0',
    shippingTaxable: false
  };
}

module.exports = { validateAddress, quoteShipping, quoteTax };
