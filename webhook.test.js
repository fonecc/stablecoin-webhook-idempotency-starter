const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { validSignature, parseEvent } = require('./webhook');

const timestamp = '1700000000';
const event = {
  type: 'payment.confirmed', eventId: 'evt-1', orderId: 'demo-order',
  network: 'eip155:8453', asset: '0x' + 'a'.repeat(40), amountMinor: '2500000',
  paidAt: Number(timestamp),
};
const encode = (value) => Buffer.from(JSON.stringify(value));

test('checks raw body bytes and signature timestamp', () => {
  const body = encode(event);
  const signature = createHmac('sha256', 'demo').update(timestamp + '.').update(body).digest('hex');
  assert.equal(validSignature('demo', timestamp, signature, body, event.paidAt), true);
  const changed = Buffer.concat([body, Buffer.from(' ')]);
  assert.equal(validSignature('demo', timestamp, signature, changed, event.paidAt), false);
  assert.equal(validSignature('demo', timestamp, signature, body, event.paidAt + 301), false);
  assert.equal(validSignature('demo', timestamp, 'bad', body, event.paidAt), false);
});

test('requires amount in minor units as a decimal string', () => {
  assert.deepEqual(parseEvent(encode(event)), event);
  assert.throws(() => parseEvent(encode({ ...event, amountMinor: 2500000 })));
});
