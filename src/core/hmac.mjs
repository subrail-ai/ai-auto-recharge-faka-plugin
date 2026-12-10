import crypto from 'node:crypto';

/**
 * Compute deterministic SHA-256 hex idempotency key from normalized segments.
 * Ensures duplicate webhooks or retries reuse the exact same Idempotency-Key.
 */
export function computeIdempotencyKey(...segments) {
  const normalized = segments.map((part) => String(part ?? '').trim()).join(':');
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

/**
 * Compute deterministic Idempotency-Key for storefront orders: sha256(siteId + ":" + orderNo).
 */
export function computeOrderIdempotencyKey(siteId, orderNo) {
  const site = String(siteId ?? '').trim();
  const order = String(orderNo ?? '').trim();
  if (!site || !order) {
    throw new Error('Both siteId and orderNo are required to compute Idempotency-Key');
  }
  return computeIdempotencyKey(site, order);
}

/**
 * Parse X-SubRail-Signature header (`t=<unix_ts>,v1=<hex_hmac>`).
 */
export function parseSubRailSignature(headerValue) {
  if (typeof headerValue !== 'string' || !headerValue.trim()) {
    return null;
  }
  let timestamp = null;
  const signatures = [];
  for (const part of headerValue.split(',')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key === 't' && /^\d{9,13}$/.test(val)) {
      timestamp = Number(val);
    } else if (key === 'v1' && /^[0-9a-fA-F]{64}$/.test(val)) {
      signatures.push(val.toLowerCase());
    }
  }
  if (!Number.isSafeInteger(timestamp) || signatures.length === 0) {
    return null;
  }
  return { timestamp, signatures };
}

/**
 * Generate a valid X-SubRail-Signature header over raw payload bytes.
 */
export function signSubRailPayload(rawBodyBuffer, secret, timestampSeconds = Math.floor(Date.now() / 1000)) {
  if (!Buffer.isBuffer(rawBodyBuffer)) {
    throw new TypeError('rawBodyBuffer must be a Node.js Buffer');
  }
  if (typeof secret !== 'string' || !secret) {
    throw new Error('Webhook secret must be a non-empty string');
  }
  const ts = Math.trunc(Number(timestampSeconds));
  const prefix = Buffer.from(`${ts}.`, 'utf8');
  const mac = crypto.createHmac('sha256', secret).update(Buffer.concat([prefix, rawBodyBuffer])).digest('hex');
  return `t=${ts},v1=${mac}`;
}

/**
 * Verify X-SubRail-Signature using raw Buffer bytes, ±300s replay tolerance, and crypto.timingSafeEqual.
 */
export function verifySubRailSignature({
  rawBodyBuffer,
  signatureHeader,
  secret,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300
}) {
  if (!Buffer.isBuffer(rawBodyBuffer)) {
    return { ok: false, code: 'INVALID_REQUEST', message: 'Raw body buffer is required' };
  }
  if (typeof secret !== 'string' || !secret) {
    return { ok: false, code: 'WEBHOOK_SECRET_MISSING', message: 'Server webhook secret is not configured' };
  }
  const parsed = parseSubRailSignature(signatureHeader);
  if (!parsed) {
    return { ok: false, code: 'WEBHOOK_SIGNATURE_INVALID', message: 'Malformed X-SubRail-Signature header' };
  }
  if (Math.abs(nowSeconds - parsed.timestamp) > toleranceSeconds) {
    return {
      ok: false,
      code: 'WEBHOOK_TIMESTAMP_EXPIRED',
      message: `Signature timestamp outside ±${toleranceSeconds}s replay window`
    };
  }

  const prefix = Buffer.from(`${parsed.timestamp}.`, 'utf8');
  const expectedDigest = crypto
    .createHmac('sha256', secret)
    .update(Buffer.concat([prefix, rawBodyBuffer]))
    .digest();

  const matched = parsed.signatures.some((hexSig) => {
    const candidateDigest = Buffer.from(hexSig, 'hex');
    return candidateDigest.length === expectedDigest.length && crypto.timingSafeEqual(candidateDigest, expectedDigest);
  });

  if (!matched) {
    return { ok: false, code: 'WEBHOOK_SIGNATURE_INVALID', message: 'HMAC-SHA256 digest mismatch' };
  }
  return { ok: true, timestamp: parsed.timestamp };
}

/**
 * Verify SHA-256 callback signature for Digiseller / Plati / storefront webhooks.
 * Supports canonical colon-joined fields (`id_goods:unique_code:secret`) or (`id_goods:unique_code:amount:secret`).
 */
export function verifySha256CallbackSign({ fields, secret, providedSign }) {
  if (typeof secret !== 'string' || !secret) {
    return { ok: false, code: 'WEBHOOK_SECRET_MISSING', message: 'Callback secret is not configured' };
  }
  if (typeof providedSign !== 'string' || !/^[0-9a-fA-F]{64}$/.test(providedSign.trim())) {
    return { ok: false, code: 'WEBHOOK_SIGNATURE_INVALID', message: 'Missing or invalid SHA-256 signature' };
  }
  const payload = [...fields.map((v) => String(v ?? '')), secret].join(':');
  const expected = crypto.createHash('sha256').update(payload, 'utf8').digest();
  const actual = Buffer.from(providedSign.trim().toLowerCase(), 'hex');
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    return { ok: false, code: 'WEBHOOK_SIGNATURE_INVALID', message: 'Callback SHA-256 verification failed' };
  }
  return { ok: true };
}

/**
 * Constant-time token comparison over fixed-length SHA-256 digests (prevents length side channels).
 */
export function timingSafeTokenEqual(providedToken, expectedToken) {
  if (typeof providedToken !== 'string' || typeof expectedToken !== 'string' || !providedToken || !expectedToken) {
    return false;
  }
  const digestA = crypto.createHash('sha256').update(providedToken, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(expectedToken, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}
