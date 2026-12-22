const catalog = require('./catalog');
const packages = require('./shipping-packages');

class CheckoutError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CheckoutError';
  }
}

function validateAddress(address) {
  if (!address || typeof address !== 'object' || Array.isArray(address)) throw new CheckoutError('Enter a complete US shipping address.');
  const result = {};
  for (const field of ['name', 'street1', 'city', 'state', 'zip']) {
    const value = address[field];
    if (typeof value !== 'string' || !value.trim() || value.length > 100) throw new CheckoutError('Enter a complete US shipping address.');
    result[field] = value.trim();
  }
  if (!/^[A-Za-z]{2}$/.test(result.state) || !/^\d{5}(?:-\d{4})?$/.test(result.zip)) {
    throw new CheckoutError('Enter a two-letter state and valid US ZIP code.');
  }
  if (address.street2 !== undefined && (typeof address.street2 !== 'string' || address.street2.length > 100)) {
    throw new CheckoutError('Invalid address line 2.');
  }
  if (address.street2 && address.street2.trim()) result.street2 = address.street2.trim();
  result.country = 'US';
  return result;
}

function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 10) throw new CheckoutError('Add at least one valid item to the cart.');
  let total = 0;
  const seen = new Set();
  return items.map((item) => {
    if (!item || typeof item.name !== 'string' || typeof item.variant !== 'string' ||
        !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
      throw new CheckoutError('The cart contains an invalid item or quantity.');
    }
    const key = JSON.stringify([item.name, item.variant]);
    if (seen.has(key)) throw new CheckoutError('The cart contains a duplicate item.');
    seen.add(key);
    total += item.quantity;
    if (total > 10) throw new CheckoutError('The sandbox supports at most 10 packages per checkout.');
    const product = catalog.find((entry) => entry.name === item.name);
    if (product && product.quoteOnly) throw new CheckoutError('Contact us for pricing on this item.');
    const variant = product && product.variants.find((entry) => entry.name === item.variant);
    if (!product || !variant) throw new CheckoutError('A cart item is no longer available.');
    const parcel = packages[product.name];
    if (!parcel || !parcel.weights[variant.name]) {
      throw new CheckoutError(`Sandbox shipping is unavailable for ${product.name}; its package details are not configured.`);
    }
    return { product, variant, quantity: item.quantity, parcel };
  });
}

function cents(value) {
  if (typeof value !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(amount) ? amount : null;
}

async function shippoQuote(fetcher, token, from, to, item) {
  const [length, width, height] = item.parcel.dimensions;
  const response = await fetcher('https://api.goshippo.com/shipments/', {
    method: 'POST',
    headers: { Authorization: `ShippoToken ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      address_from: from, address_to: to,
      parcels: [{ length: String(length), width: String(width), height: String(height),
        distance_unit: 'in', weight: String(item.parcel.weights[item.variant.name]), mass_unit: 'lb' }],
      async: false
    }),
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new CheckoutError('Shippo could not create a sandbox shipping quote. Check the addresses and Shippo test setup.');
  const shipment = await response.json();
  const rates = Array.isArray(shipment.rates) ? shipment.rates : [];
  const amounts = rates.filter((rate) => rate.currency === 'USD').map((rate) => cents(rate.amount)).filter((amount) => amount !== null);
  if (!amounts.length) throw new CheckoutError(`No Shippo sandbox shipping rates were returned for ${item.product.name}.`);
  return Math.min(...amounts);
}

async function createCheckout({ items, address, from, stripe, shippoToken, baseUrl, fetcher = fetch }) {
  if (!shippoToken || !shippoToken.startsWith('shippo_test_')) throw new CheckoutError('Shippo test credentials are not configured.');
  const destination = validateAddress(address);
  const origin = validateAddress(from);
  const lines = validateItems(items);
  let shipping = 0;
  for (const line of lines) {
    const amount = await shippoQuote(fetcher, shippoToken, origin, destination, line);
    shipping += amount * line.quantity;
  }
  if (!Number.isSafeInteger(shipping)) throw new CheckoutError('The sandbox shipping total is invalid.');
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    ui_mode: 'form',
    billing_address_collection: 'auto',
    phone_number_collection: { enabled: false },
    submit_type: 'auto',
    integration_identifier: 'custom_embedded_web_0001',
    line_items: lines.map((line) => ({
      price_data: { currency: 'usd', unit_amount: Math.round(line.variant.price * 100),
        tax_behavior: 'exclusive', product_data: { name: line.product.name, description: line.variant.name } },
      quantity: line.quantity
    })),
    automatic_tax: { enabled: true },
    shipping_address_collection: { allowed_countries: ['US'] },
    shipping_options: [{ shipping_rate_data: {
      type: 'fixed_amount', fixed_amount: { amount: shipping, currency: 'usd' },
      display_name: 'Shippo sandbox shipping estimate'
    } }],
    return_url: `${baseUrl}/success.html?session_id={CHECKOUT_SESSION_ID}`
  });
  if (typeof session.id !== 'string' || !/^cs_test_[a-zA-Z0-9]+$/.test(session.id) ||
      typeof session.client_secret !== 'string' || !session.client_secret.startsWith(`${session.id}_secret_`)) {
    throw new CheckoutError('Stripe did not return a valid test checkout session.');
  }
  return session.client_secret;
}

module.exports = { CheckoutError, validateAddress, validateItems, createCheckout };
