const DEFAULT_BASE_URL = 'https://sandbox.subrailapi.com/v1';

/**
 * Custom error encapsulating SubRail machine-readable ErrorEnvelope fields.
 */
export class SubRailApiError extends Error {
  constructor({ status, code, message, requestId = null, retryable = false, balanceDeductedMinor = 0, raw = null }) {
    super(message || code || 'SubRail API Error');
    this.name = 'SubRailApiError';
    this.status = status;
    this.code = code || 'INTERNAL_ERROR';
    this.requestId = requestId;
    this.retryable = Boolean(retryable);
    this.balanceDeductedMinor = Number.isFinite(balanceDeductedMinor) ? balanceDeductedMinor : 0;
    this.raw = raw;
  }
}

/**
 * Zero-dependency server-side SubRail HTTP client.
 * Enforces server-only execution, dynamic operational catalog checks, and Idempotency-Key headers.
 */
export class SubRailClient {
  constructor({
    apiKey = process.env.SUBRAIL_API_KEY || '',
    baseUrl = process.env.SUBRAIL_BASE_URL || DEFAULT_BASE_URL,
    fetchImpl = globalThis.fetch,
    timeoutMs = 15000,
    catalogTtlMs = 60000
  } = {}) {
    if (typeof window !== 'undefined') {
      throw new Error('SECURITY_GUARD: Never instantiate SubRailClient with sk_* keys inside browser bundles.');
    }
    if (typeof fetchImpl !== 'function') {
      throw new Error('fetch implementation is required (Node 20+ native fetch)');
    }
    this.apiKey = apiKey;
    this.baseUrl = String(baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
    this.catalogTtlMs = catalogTtlMs;
    this.catalogCache = { fetchedAt: 0, data: null };
  }

  assertApiKey() {
    if (!this.apiKey || !String(this.apiKey).startsWith('sk_')) {
      throw new SubRailApiError({
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'SUBRAIL_API_KEY (sk_*) must be configured on the server.',
        retryable: false
      });
    }
  }

  async request(method, apiPath, { body = undefined, idempotencyKey = null, auth = true } = {}) {
    const headers = {
      Accept: 'application/json',
      'User-Agent': 'subrail-faka-plugin/1.0.0'
    };

    if (auth) {
      this.assertApiKey();
      headers.Authorization = `Bearer ${this.apiKey}`;
    }

    if (method === 'POST' && auth) {
      if (!idempotencyKey || typeof idempotencyKey !== 'string') {
        throw new SubRailApiError({
          status: 400,
          code: 'IDEMPOTENCY_KEY_REQUIRED',
          message: 'Every authenticated POST write operation requires a deterministic Idempotency-Key.',
          retryable: false
        });
      }
      headers['Idempotency-Key'] = idempotencyKey;
    }

    let serializedBody;
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      serializedBody = JSON.stringify(body);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('Request timeout')), this.timeoutMs);

    try {
      const url = `${this.baseUrl}${apiPath.startsWith('/') ? apiPath : `/${apiPath}`}`;
      const res = await this.fetchImpl(url, {
        method,
        headers,
        body: serializedBody,
        signal: controller.signal
      });

      const text = await res.text();
      let json = null;
      try {
        json = text ? JSON.parse(text) : {};
      } catch {
        json = { message: text };
      }

      if (!res.ok) {
        const errorCode = json?.code || json?.error_code || (res.status >= 500 ? 'INTERNAL_ERROR' : 'INVALID_REQUEST');
        throw new SubRailApiError({
          status: res.status,
          code: errorCode,
          message: json?.message || `HTTP ${res.status}`,
          requestId: json?.request_id || null,
          retryable: Boolean(json?.retryable || res.status === 429 || res.status >= 500),
          balanceDeductedMinor: json?.balance_deducted_minor ?? 0,
          raw: json
        });
      }

      return { status: res.status, data: json };
    } finally {
      clearTimeout(timer);
    }
  }

  async getCatalog({ forceRefresh = false } = {}) {
    const now = Date.now();
    if (!forceRefresh && this.catalogCache.data && now - this.catalogCache.fetchedAt < this.catalogTtlMs) {
      return this.catalogCache.data;
    }
    const { data } = await this.request('GET', '/catalog', { auth: false });
    this.catalogCache = { fetchedAt: now, data };
    return data;
  }

  async verifySkuOperational(skuCode, { forceRefresh = false } = {}) {
    const catalog = await this.getCatalog({ forceRefresh });
    const skus = Array.isArray(catalog?.skus) ? catalog.skus : [];
    const entry = skus.find((item) => item.sku_code === skuCode) || null;
    if (!entry) {
      return { operational: false, reason: 'SKU_NOT_FOUND', sku: null };
    }
    if (entry.status !== 'operational') {
      return { operational: false, reason: `SKU_STATUS_${String(entry.status || 'unknown').toUpperCase()}`, sku: entry };
    }
    return { operational: true, reason: 'OPERATIONAL', sku: entry };
  }

  async getTelemetryChannels() {
    const { data } = await this.request('GET', '/telemetry/channels', { auth: false });
    return data;
  }

  async getTelemetryBins(scene) {
    const { data } = await this.request('GET', `/telemetry/bins?scene=${encodeURIComponent(scene)}`, { auth: false });
    return data;
  }

  async showcaseDryRun(payload) {
    const { data } = await this.request('POST', '/public/showcase-dry-run', { body: payload, auth: false });
    return data;
  }

  async mintRedemption({ fulfillmentType, skuCode, hostedSkin = 'kinetic_monolith', expiresInSeconds = 86400 }, idempotencyKey) {
    const payload = {
      fulfillment_type: fulfillmentType,
      sku_code: skuCode,
      hosted_skin: hostedSkin,
      expires_in_seconds: expiresInSeconds
    };
    return this.request('POST', '/redemptions', { body: payload, idempotencyKey });
  }

  async submitDirectFulfillment({ protocol, skuCode, credentialPayload }, idempotencyKey) {
    const payload = {
      protocol,
      sku_code: skuCode,
      credential_payload:
        typeof credentialPayload === 'string' ? credentialPayload : JSON.stringify(credentialPayload || {})
    };
    return this.request('POST', '/fulfillments/direct', { body: payload, idempotencyKey });
  }

  async claimInventoryOrder({ skuCode }, idempotencyKey) {
    return this.request('POST', '/inventory/orders', { body: { sku_code: skuCode }, idempotencyKey });
  }

  async issueDisposableCard({ scene, amountMinor, currency = 'USD', autoReclaimHours = 72 }, idempotencyKey) {
    const payload = {
      scene,
      amount_minor: amountMinor,
      currency,
      auto_reclaim_hours: autoReclaimHours
    };
    return this.request('POST', '/cards/disposable', { body: payload, idempotencyKey });
  }

  async rechargeCard(cardId, { amountMinor }, idempotencyKey) {
    return this.request('POST', `/cards/${encodeURIComponent(cardId)}/recharge`, {
      body: { amount_minor: amountMinor },
      idempotencyKey
    });
  }

  async getOrder(orderId) {
    return this.request('GET', `/orders/${encodeURIComponent(orderId)}`, { auth: true });
  }
}

export const TERMINAL_ORDER_STATES = new Set([
  'succeeded',
  'declined_zero_deduct',
  'failed_refunded',
  'refunded'
]);

export const NON_TERMINAL_ORDER_STATES = new Set([
  'pending_preflight',
  'processing',
  'reconciling_uncertain'
]);

/**
 * Build white-label zero-watermark buyer delivery URL with optional language query (?lang=zh-CN|en|ru|es).
 */
export function buildRedemptionUrl(tokenOrUrl, lang = '') {
  if (!tokenOrUrl) return null;
  const raw = String(tokenOrUrl).startsWith('http')
    ? String(tokenOrUrl)
    : `https://subrailapi.com/r/${encodeURIComponent(String(tokenOrUrl))}`;
  if (!lang) return raw;
  const url = new URL(raw);
  url.searchParams.set('lang', lang);
  return url.toString();
}
