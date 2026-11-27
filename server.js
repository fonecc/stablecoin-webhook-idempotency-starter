const http = require('node:http');
const mysql = require('mysql2/promise');
const { validSignature, parseEvent, applyEvent } = require('./webhook');

const { WEBHOOK_SECRET, DATABASE_URL, PORT = '3000' } = process.env;
if (!WEBHOOK_SECRET || !DATABASE_URL) throw new Error('Set WEBHOOK_SECRET and DATABASE_URL');
const pool = mysql.createPool(DATABASE_URL);

http.createServer(async (req, res) => {
  const reply = (status, result) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ result }));
  };
  if (req.method !== 'POST' || req.url !== '/webhook') return reply(404, 'not_found');
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > 16384) {
        res.setHeader('Connection', 'close');
        return reply(413, 'body_too_large');
      }
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks);
    if (!validSignature(WEBHOOK_SECRET, req.headers['x-webhook-timestamp'], req.headers['x-webhook-signature'], body)) {
      return reply(401, 'invalid_signature');
    }
    let event;
    try {
      event = parseEvent(body);
    } catch {
      return reply(400, 'invalid_event');
    }
    const result = await applyEvent(pool, event, body);
    return reply(result === 'order_mismatch' || result === 'event_conflict' ? 409 : 200, result);
  } catch (error) {
    console.error('Webhook processing failed:', error.code || error.name);
    if (!res.destroyed) return reply(503, 'retry_later');
  }
}).listen(Number(PORT), '127.0.0.1', () => console.log(`Webhook: http://127.0.0.1:${PORT}/webhook`));
