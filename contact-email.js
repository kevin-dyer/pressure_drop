const recipient = 'kevin@pressuredropfiltration.com';

class ContactError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'ContactError';
    this.status = status;
  }
}

function isEmail(value) {
  return value.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
}

function validateContact(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ContactError('Please complete the required fields.');
  const result = {};
  for (const [field, limit] of [['name', 100], ['email', 254], ['company', 100], ['message', 5000]]) {
    const value = input[field];
    if (field === 'company' && (value === undefined || (typeof value === 'string' && value.length <= limit && !value.trim()))) {
      result[field] = '';
      continue;
    }
    if (typeof value !== 'string' || value.length > limit || !value.trim()) {
      throw new ContactError(`Please enter a valid ${field}.`);
    }
    const forbidden = field === 'message' ? /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/ : /[\x00-\x1f\x7f]/;
    if (forbidden.test(value)) throw new ContactError(`Please enter a valid ${field}.`);
    result[field] = value.trim();
  }
  if (!isEmail(result.email)) throw new ContactError('Please enter a valid email address.');
  return result;
}

async function sendContactEmail(input, { apiKey, from, fetcher = fetch }) {
  const contact = validateContact(input);
  if (!apiKey || !from || !isEmail(from)) {
    throw new ContactError('Contact email is not configured. Please try again later.', 503);
  }
  const lines = [
    `Name: ${contact.name}`,
    `Email: ${contact.email}`,
    `Winery or business: ${contact.company || 'Not provided'}`,
    '',
    'Message:',
    contact.message
  ];
  const response = await fetcher('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [recipient],
      reply_to: contact.email,
      subject: 'New Pressure Drop website inquiry',
      text: lines.join('\n')
    }),
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    console.error(`Resend rejected the contact email (HTTP ${response.status}).`);
    throw new ContactError('The email service could not accept your message. Please try again later.', 502);
  }
  const result = await response.json();
  if (!result.id || typeof result.id !== 'string') {
    throw new ContactError('The email service did not confirm your message. Please try again later.', 502);
  }
}

module.exports = { ContactError, validateContact, sendContactEmail };
