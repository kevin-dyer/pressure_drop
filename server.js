const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const Stripe = require('stripe');
const { CheckoutError, createCheckout } = require('./checkout');
const { ContactError, sendContactEmail } = require('./contact-email');

if (require.main === module) {
  const result = require('dotenv').config({ quiet: true });
  if (result.error && result.error.code !== 'ENOENT') throw result.error;
}

const port = Number(process.env.PORT || 4242);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port.');
const baseUrl = `http://127.0.0.1:${port}`;
const publicFiles = new Set([
  '/index.html', '/faq.html', '/manuals.html', '/product.html', '/cart.html', '/success.html', '/contact.html',
  '/styles.css', '/site.js', '/catalog.js', '/script.js', '/cart-store.js',
  '/product.js', '/cart.js', '/success.js', '/contact.js'
]);
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const requests = new Map();

function reply(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY || '';
  if (!key.startsWith('sk_test_') && !key.startsWith('rk_test_')) {
    throw new CheckoutError('A Stripe test secret key is required; live keys are not accepted.');
  }
  return new Stripe(key, { apiVersion: '2026-03-25.dahlia' });
}

async function bodyJson(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (Buffer.byteLength(text) > 16384) throw new CheckoutError('Request is too large.');
  }
  try { return JSON.parse(text); } catch { throw new CheckoutError('Invalid request.'); }
}

function rateAllowed(ip, scope, limit) {
  const now = Date.now();
  for (const [key, entry] of requests) if (now - entry.start > 60000) requests.delete(key);
  const key = `${scope}:${ip}`;
  const entry = requests.get(key) || { start: now, count: 0 };
  entry.count += 1;
  requests.set(key, entry);
  return entry.count <= limit;
}

async function handle(req, res) {
  const url = new URL(req.url, baseUrl);
  if (req.method === 'POST' && url.pathname === '/api/contact') {
    if (req.headers.origin !== baseUrl || !(req.headers['content-type'] || '').startsWith('application/json')) {
      return reply(res, 403, { error: 'Invalid contact request origin or content type.' });
    }
    if (!rateAllowed(req.socket.remoteAddress, 'contact', 5)) return reply(res, 429, { error: 'Too many messages. Please try again shortly.' });
    try {
      const body = await bodyJson(req);
      await sendContactEmail(body, { apiKey: process.env.RESEND_API_KEY, from: process.env.CONTACT_FROM_EMAIL });
      return reply(res, 200, { sent: true });
    } catch (error) {
      if (error instanceof ContactError) return reply(res, error.status, { error: error.message });
      if (error instanceof CheckoutError) return reply(res, 400, { error: error.message });
      console.error('Contact email service failed.');
      return reply(res, 502, { error: 'Unable to send your message. Please try again later.' });
    }
  }
  if (req.method === 'POST' && url.pathname === '/api/checkout') {
    if (req.headers.origin !== baseUrl || !(req.headers['content-type'] || '').startsWith('application/json')) {
      return reply(res, 403, { error: 'Invalid checkout request origin or content type.' });
    }
    if (!rateAllowed(req.socket.remoteAddress, 'checkout', 10)) return reply(res, 429, { error: 'Too many checkout attempts. Try again shortly.' });
    try {
      const body = await bodyJson(req);
      const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY || '';
      if (!/^pk_test_[a-zA-Z0-9]+$/.test(publishableKey)) {
        throw new CheckoutError('A Stripe test publishable key is required; live keys are not accepted.');
      }
      let from;
      try { from = JSON.parse(process.env.SHIP_FROM || ''); }
      catch { throw new CheckoutError('Set SHIP_FROM to a complete US origin address before testing.'); }
      const clientSecret = await createCheckout({
        items: body.items, address: body.address, from, stripe: stripeClient(),
        shippoToken: process.env.SHIPPO_API_KEY, baseUrl
      });
      return reply(res, 200, { client_secret: clientSecret, publishable_key: publishableKey });
    } catch (error) {
      if (error instanceof CheckoutError) return reply(res, 400, { error: error.message });
      console.error('Test checkout failed:', error.message);
      return reply(res, 502, { error: 'The test checkout service failed. Check the server logs and Stripe/Shippo test configuration.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/checkout-status') {
    const id = url.searchParams.get('session_id') || '';
    if (!/^cs_test_[a-zA-Z0-9]+$/.test(id)) return reply(res, 400, { error: 'Invalid test checkout session.' });
    try {
      const session = await stripeClient().checkout.sessions.retrieve(id);
      return reply(res, 200, { paid: session.payment_status === 'paid' && session.livemode === false });
    } catch (error) {
      if (error instanceof CheckoutError) return reply(res, 400, { error: error.message });
      console.error('Unable to verify test session:', error.message);
      return reply(res, 502, { error: 'Unable to verify the test payment with Stripe.' });
    }
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 405, { error: 'Method not allowed.' });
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
  }).listen(port, '127.0.0.1', () => console.log(`Test-only storefront: ${baseUrl}`));
}

module.exports = { handle };
