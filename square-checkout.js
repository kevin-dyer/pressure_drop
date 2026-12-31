const { randomUUID } = require('node:crypto');
const { CheckoutError } = require('./checkout-error');
const { validateAddress, quoteShipping, quoteTax } = require('./shipping-quote');

const SQUARE_API = 'https://connect.squareup.com';

// Prices come from the server's catalog, never from the browser.
function buildLineItems(items, products) {
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new CheckoutError('Your cart is empty or invalid.');
  const quantities = new Map();
  return items.map((item) => {
    const product = products.find((entry) => entry.name === item?.name);
    const variant = product && !product.quoteOnly && product.variants.find((entry) => entry.name === item.variant);
    if (!variant || variant.price === null) throw new CheckoutError('An item in your cart is unavailable.');
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
      throw new CheckoutError('Quantities must be whole numbers from 1 to 10.');
    }
    const total = (quantities.get(variant) || 0) + item.quantity;
    quantities.set(variant, total);
    if (variant.stockStatus === 'tracked' && total > variant.stock) throw new CheckoutError(`Not enough stock for ${product.name}.`);
    return {
      name: product.name,
      variation_name: variant.name,
      quantity: String(item.quantity),
      base_price_money: { amount: Math.round(variant.price * 100), currency: 'USD' }
    };
  });
}

async function squarePost(fetcher, token, path, body) {
  const response = await fetcher(`${SQUARE_API}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Square-Version': '2026-11-18', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000)
  });
  const result = await response.json();
  if (!response.ok) {
    console.error(`Square checkout failed (HTTP ${response.status}).`,
      (result.errors || []).map((error) => `${error.code} ${error.field || ''}`).join(', '));
    throw new CheckoutError('Square checkout is unavailable. Please try again later.', 502);
  }
  return result;
}

// With preview set, Square only calculates totals; otherwise a payment link is created.
async function createCheckout({ items, products, address, from, token, location, shippoToken, taxToken,
  preview, expectedTotal, fetcher = fetch }) {
  if (!token || !location) throw new CheckoutError('Square checkout is not configured.', 503);
  const lineItems = buildLineItems(items, products);
  const to = validateAddress(address);
  const origin = validateAddress(from);
  const shipping = await quoteShipping({ lineItems, to, from: origin, token: shippoToken, fetcher });
  const tax = await quoteTax({ to, from: origin, token: taxToken, fetcher });
  const order = {
    location_id: location,
    line_items: lineItems,
    service_charges: [{ name: 'Shipping', amount_money: { amount: shipping, currency: 'USD' },
      calculation_phase: 'SUBTOTAL_PHASE', taxable: tax.shippingTaxable }],
    ...(tax.percentage === '0' ? {} : { taxes: [{ name: 'Sales tax', percentage: tax.percentage, scope: 'ORDER' }] })
  };
  const { order: calculated } = await squarePost(fetcher, token, '/v2/orders/calculate', { order });
  const totals = {
    subtotal: lineItems.reduce((sum, line) => sum + line.base_price_money.amount * Number(line.quantity), 0),
    shipping,
    tax: calculated.total_tax_money.amount,
    total: calculated.total_money.amount
  };
  if (preview) return { totals };
  if (totals.total !== expectedTotal) throw new CheckoutError('The total has changed. Get shipping and tax again.', 409);
  const result = await squarePost(fetcher, token, '/v2/online-checkout/payment-links', {
    idempotency_key: randomUUID(),
    order: {
      ...order,
      fulfillments: [{ type: 'SHIPMENT', shipment_details: { recipient: {
        display_name: to.name,
        address: { address_line_1: to.street1, address_line_2: to.street2, locality: to.city,
          administrative_district_level_1: to.state, postal_code: to.zip, country: 'US' }
      } } }]
    },
    // The address was quoted here, so Square must not collect a different one.
    checkout_options: { ask_for_shipping_address: false }
  });
  if (!result.payment_link?.url) throw new CheckoutError('Square checkout is unavailable. Please try again later.', 502);
  return { totals, url: result.payment_link.url };
}

module.exports = { createCheckout };
