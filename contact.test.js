const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { validateContact, sendContactEmail } = require('./contact-email');
const { handle } = require('./server');

const inquiry = { name: 'Test Winemaker', email: 'winemaker@example.com', company: 'Test Winery', message: 'Please tell me about King Tubby.' };

test('contact email sends the form to the owner with a reply-to address', async () => {
  let request;
  await sendContactEmail(inquiry, {
    apiKey: 'test-key',
    from: 'sender@example.com',
    fetcher: async (url, options) => {
      request = { url, headers: options.headers, body: JSON.parse(options.body) };
      return { ok: true, json: async () => ({ id: 'test-message-id' }) };
    }
  });
  assert.equal(request.url, 'https://api.resend.com/emails');
  assert.equal(request.headers.Authorization, 'Bearer test-key');
  assert.deepEqual(request.body.to, ['kevin@pressuredropfiltration.com']);
  assert.equal(request.body.from, 'sender@example.com');
  assert.equal(request.body.reply_to, inquiry.email);
  for (const value of Object.values(inquiry)) assert.ok(request.body.text.includes(value));
});

test('contact validation rejects invalid fields and header injection', () => {
  assert.equal(validateContact({ ...inquiry, company: '  ' }).company, '');
  assert.throws(() => validateContact({ ...inquiry, email: 'not-an-email' }), /valid email/);
  assert.throws(() => validateContact({ ...inquiry, email: 'a@example.com\r\nBcc: other@example.com' }), /valid email/);
  assert.throws(() => validateContact({ ...inquiry, name: 'A\nB' }), /valid name/);
  assert.throws(() => validateContact({ ...inquiry, message: ' ' }), /valid message/);
  assert.throws(() => validateContact({ ...inquiry, message: 'a'.repeat(5001) }), /valid message/);
});

test('missing configuration and email-service failures never report success', async () => {
  const noSend = () => { throw new Error('Email must not be sent'); };
  await assert.rejects(sendContactEmail(inquiry, { apiKey: '', from: 'sender@example.com', fetcher: noSend }), /not configured/);
  await assert.rejects(sendContactEmail(inquiry, { apiKey: 'test', from: 'invalid', fetcher: noSend }), /not configured/);
  const originalError = console.error;
  const logs = [];
  console.error = (...args) => logs.push(args.join(' '));
  try {
    await assert.rejects(sendContactEmail(inquiry, { apiKey: 'test-secret', from: 'sender@example.com', fetcher: async () => ({ ok: false, status: 403 }) }), /could not accept/);
    assert.deepEqual(logs, ['Resend rejected the contact email (HTTP 403).']);
  } finally {
    console.error = originalError;
  }
  await assert.rejects(sendContactEmail(inquiry, { apiKey: 'test', from: 'sender@example.com', fetcher: async () => ({ ok: true, json: async () => ({}) }) }), /did not confirm/);
});

test('contact endpoint serves the form and reports validation and configuration failures', async (t) => {
  const oldKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.CONTACT_FROM_EMAIL;
  const originalFetch = global.fetch;
  delete process.env.RESEND_API_KEY;
  delete process.env.CONTACT_FROM_EMAIL;
  const server = http.createServer((req, res) => { handle(req, res).catch(() => { res.writeHead(500).end(); }); });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.close();
    global.fetch = originalFetch;
    if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    if (oldFrom === undefined) delete process.env.CONTACT_FROM_EMAIL; else process.env.CONTACT_FROM_EMAIL = oldFrom;
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(`${base}/contact.html`)).status, 200);
  assert.equal((await fetch(`${base}/contact.js`)).status, 200);
  assert.equal((await fetch(`${base}/contact-email.js`)).status, 404);
  const post = (body, origin = `http://127.0.0.1:${process.env.PORT || 4242}`) => originalFetch(`${base}/api/contact`, {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body)
  });
  assert.equal((await post(inquiry, 'https://example.com')).status, 403);
  assert.equal((await post({ ...inquiry, email: 'invalid' })).status, 400);
  const response = await post(inquiry);
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /not configured/);
  process.env.RESEND_API_KEY = 'test-key';
  process.env.CONTACT_FROM_EMAIL = 'sender@example.com';
  let sent;
  global.fetch = async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    sent = JSON.parse(options.body);
    return { ok: true, json: async () => ({ id: 'test-message-id' }) };
  };
  const success = await post(inquiry);
  assert.equal(success.status, 200);
  assert.equal((await success.json()).sent, true);
  assert.equal(sent.reply_to, inquiry.email);
  global.fetch = async () => ({ ok: false, status: 403 });
  assert.equal((await post(inquiry)).status, 502);
});
