const test = require('node:test');
const assert = require('node:assert/strict');
const { createLimiter } = require('./rate-limit');

test('limits each client per minute and everyone per day', () => {
  let time = 0;
  const allow = createLimiter({ perMinute: 2, perDay: 4, now: () => time });
  assert.deepEqual([allow('a'), allow('a'), allow('a'), allow('b')], [true, true, false, true]);
  time = 60 * 1000;
  assert.deepEqual([allow('a'), allow('c')], [true, false]);
  time = 24 * 60 * 60 * 1000;
  assert.equal(allow('c'), true);
});
