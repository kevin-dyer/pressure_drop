const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { SquareCatalogError, fetchSquareCatalog } = require('./square-catalog');
const { createCheckout } = require('./square-checkout');
const { CheckoutError } = require('./checkout-error');
const { lookupAddresses, selectedAddress } = require('./address-lookup');
const { createLimiter } = require('./rate-limit');

if (require.main === module) {
  const result = require('dotenv').config({ quiet: true });
  if (result.error && result.error.code !== 'ENOENT') throw result.error;
}

const port = Number(process.env.PORT || 4242);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port.');
const baseUrl = `http://127.0.0.1:${port}`;
// Cloud Run sets K_SERVICE and needs the server reachable from outside the container.
const onCloudRun = Boolean(process.env.K_SERVICE);
const listenHost = onCloudRun ? '0.0.0.0' : '127.0.0.1';
const addressLimit = createLimiter({ perMinute: 60, perDay: 2500 });
const checkoutLimit = createLimiter({ perMinute: 10, perDay: 500 });
// Old Square Online addresses that customers may have bookmarked.
const redirects = [
  [/^\/contact-us\/?$/, '/contact.html'],
  [/^\/(?:s\/shop|s\/order|shop)\/?$/, '/#shop'],
  [/^\/product\//, '/#shop']
];
const publicFiles = new Set([
  '/index.html', '/faq.html', '/manuals.html', '/product.html', '/cart.html', '/contact.html',
  '/styles.css', '/site.js', '/catalog-client.js', '/script.js', '/cart-store.js',
  '/product.js', '/cart.js', '/address-autocomplete.js'
]);
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

function reply(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10000) throw new CheckoutError('Request is too large.', 413);
  }
  try { return JSON.parse(body); }
  catch { throw new CheckoutError('Invalid request.'); }
}

// Behind Firebase Hosting the Host header is the Cloud Run address, so public domains are listed separately.
function allowedOrigin({ origin, host }) {
  if (!origin || origin === `http://${host}` || origin === `https://${host}`) return true;
  return (process.env.ALLOWED_ORIGINS || '').split(',').includes(origin);
}

// Forwarded headers can be forged, so the daily limit does not depend on them.
function clientAddress(req) {
  const forwarded = onCloudRun &&
    (req.headers['fastly-client-ip'] || req.headers['x-forwarded-for']?.split(',')[0].trim());
  return forwarded || req.socket.remoteAddress;
}

async function checkout(req, res) {
  if (!allowedOrigin(req.headers)) return reply(res, 403, { error: 'Cross-site requests are not allowed.' });
  if (!checkoutLimit(clientAddress(req))) return reply(res, 429, { error: 'Too many checkout requests. Please try again later.' });
  if (!req.headers['content-type']?.startsWith('application/json')) return reply(res, 415, { error: 'Send the cart as JSON.' });
  try {
    const body = await readJson(req);
    const address = { ...selectedAddress(body?.addressSelection), name: body?.address?.name, street2: body?.address?.street2 };
    const token = process.env.SQUARE_ACCESS_TOKEN;
    const location = process.env.SQUARE_LOCATION_ID;
    if (!token || !location) throw new CheckoutError('Square checkout is not configured.', 503);
    const products = await fetchSquareCatalog({ token, location });
    let from;
    try { from = JSON.parse(process.env.SHIP_FROM); }
    catch { throw new CheckoutError('The ship-from address is not configured.', 503); }
    const result = await createCheckout({
      items: body?.items, address, preview: body?.preview === true, expectedTotal: body?.expectedTotal,
      products, from, token, location,
      shippoToken: process.env.SHIPPO_API_KEY, taxToken: process.env.APIVERVE_API_KEY
    });
    return reply(res, 200, result);
  } catch (error) {
    if (error instanceof CheckoutError) return reply(res, error.status, { error: error.message });
    if (error instanceof SquareCatalogError) return reply(res, 503, { error: error.message });
    console.error('Checkout request failed:', error.message);
    return reply(res, 502, { error: 'Square checkout is unavailable. Please try again later.' });
  }
}

async function addressSuggestions(req, res) {
  if (!allowedOrigin(req.headers)) return reply(res, 403, { error: 'Cross-site requests are not allowed.' });
  if (!addressLimit(clientAddress(req))) return reply(res, 429, { error: 'Too many address searches. Please try again later.' });
  if (!req.headers['content-type']?.startsWith('application/json')) return reply(res, 415, { error: 'Send the address search as JSON.' });
  try {
    const body = await readJson(req);
    const suggestions = await lookupAddresses({ query: body?.query, key: process.env.GEOAPIFY_API_KEY });
    return reply(res, 200, { suggestions });
  } catch (error) {
    if (error instanceof CheckoutError) return reply(res, error.status, { error: error.message });
    console.error('Address search returned an invalid response.');
    return reply(res, 502, { error: 'Address search is unavailable. Please try again.' });
  }
}

async function handle(req, res) {
  const url = new URL(req.url, baseUrl);
  if (req.method === 'GET' && url.pathname === '/api/catalog') {
    try {
      const catalog = await fetchSquareCatalog({ token: process.env.SQUARE_ACCESS_TOKEN, location: process.env.SQUARE_LOCATION_ID });
      return reply(res, 200, { products: catalog });
    } catch (error) {
      if (error instanceof SquareCatalogError) return reply(res, 503, { error: error.message });
      console.error('Square catalog request failed.');
      return reply(res, 502, { error: 'Square catalog is unavailable. Please try again later.' });
    }
  }
  if (req.method === 'POST' && url.pathname === '/api/address-suggestions') return addressSuggestions(req, res);
  if (req.method === 'POST' && url.pathname === '/api/checkout') return checkout(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 405, { error: 'Method not allowed.' });
  const redirect = redirects.find(([pattern]) => pattern.test(url.pathname));
  if (redirect) {
    res.writeHead(302, { Location: redirect[1] });
    return res.end();
  }
  let name;
  try { name = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname); }
  catch { return reply(res, 400, { error: 'Invalid path.' }); }
  const asset = /^\/assets\/[a-zA-Z0-9_./-]+\.(?:png|jpe?g|webp)$/i.test(name) && !name.split('/').includes('..');
  if (!publicFiles.has(name) && !asset) return reply(res, 404, { error: 'Not found.' });
  try {
    const file = await fs.realpath(path.join(__dirname, name));
    const root = await fs.realpath(__dirname);
    if (!file.startsWith(`${root}${path.sep}`)) return reply(res, 404, { error: 'Not found.' });
    if (asset) {
      const assetRoot = await fs.realpath(path.join(__dirname, 'assets'));
      if (!file.startsWith(`${assetRoot}${path.sep}`)) return reply(res, 404, { error: 'Not found.' });
    }
    const content = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': mime[path.extname(file).toLowerCase()], 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch (error) {
    if (error.code === 'ENOENT') return reply(res, 404, { error: 'Not found.' });
    console.error('Static file error:', error.message);
    return reply(res, 500, { error: 'Unable to load the requested page.' });
  }
}

if (require.main === module) {
  http.createServer((req, res) => {
    handle(req, res).catch((error) => {
      console.error('Request failed:', error.message);
      if (!res.headersSent) reply(res, 500, { error: 'Unexpected server error.' });
      else res.end();
    });
  }).listen(port, listenHost, () => console.log(`Storefront: ${onCloudRun ? `port ${port}` : baseUrl}`));
}

module.exports = { handle };
