const { createHash, createHmac, timingSafeEqual } = require('node:crypto');

function validSignature(secret, timestamp, signature, body, now = Math.floor(Date.now() / 1000)) {
  if (typeof timestamp !== 'string' || !/^[0-9]{10}$/.test(timestamp) ||
      Math.abs(now - Number(timestamp)) > 300 ||
      typeof signature !== 'string' || !/^[0-9a-f]{64}$/.test(signature)) return false;

  const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

function parseEvent(body) {
  const e = JSON.parse(body.toString('utf8'));
  const matches = (value, pattern) => typeof value === 'string' && pattern.test(value);
  const id = /^[A-Za-z0-9_-]{1,64}$/;
  if (e?.type !== 'payment.confirmed' || !matches(e.eventId, id) || !matches(e.orderId, id) ||
      !matches(e.network, /^eip155:[1-9][0-9]{0,23}$/) ||
      !matches(e.asset, /^0x[0-9a-f]{40}$/) ||
      !matches(e.amountMinor, /^[1-9][0-9]{0,77}$/) ||
      !Number.isSafeInteger(e.paidAt) || e.paidAt <= 0) throw new Error('invalid event');
  return e;
}

async function applyEvent(pool, event, body) {
  const hash = createHash('sha256').update(body).digest();
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const [[order]] = await db.execute('SELECT * FROM orders WHERE id = ? FOR UPDATE', [event.orderId]);
    if (!order || order.network.toString() !== event.network || order.asset.toString() !== event.asset ||
        order.amount_minor.toString() !== event.amountMinor || event.paidAt > Number(order.expires_at)) {
      await db.rollback();
      return 'order_mismatch';
    }

    try {
      await db.execute('INSERT INTO webhook_events (id, body_hash) VALUES (?, ?)', [event.eventId, hash]);
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY') throw error;
      const [[existing]] = await db.execute('SELECT body_hash FROM webhook_events WHERE id = ?', [event.eventId]);
      await db.rollback();
      return existing.body_hash.equals(hash) ? 'duplicate' : 'event_conflict';
    }

    // For this demo, the fulfillment receipt is the order row itself.
    const [result] = await db.execute(
      "UPDATE orders SET status = 'fulfilled', fulfilled_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'",
      [event.orderId]
    );
    await db.commit();
    return result.affectedRows ? 'fulfilled' : 'already_fulfilled';
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}

module.exports = { validSignature, parseEvent, applyEvent };
