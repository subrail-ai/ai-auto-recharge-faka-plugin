import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { executeMappedFulfillment } from '../../../src/core/fulfillment-engine.mjs';
import {
  computeOrderIdempotencyKey,
  timingSafeTokenEqual,
  verifySha256CallbackSign,
  verifySubRailSignature
} from '../../../src/core/hmac.mjs';
import { FileOrderLockStore } from '../../../src/core/idempotency-store.mjs';
import { SubRailClient } from '../../../src/core/subrail-client.mjs';
import { normalizeStorefrontPayload, parseWebhookBody, resolveSkuMapping } from './adapters.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_BODY_BYTES = 512 * 1024;

function readRawBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Request payload exceeds 512KB limit'), { statusCode: 413, code: 'PAYLOAD_TOO_LARGE' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function verifyStorefrontInbound(
  req,
  parsedPayload,
  { storefrontToken = '', storefrontSecret = '', allowInsecureDev = false, requireBodySign = true }
) {
  if (!storefrontToken && !storefrontSecret) {
    if (allowInsecureDev) {
      return { ok: true };
    }
    return {
      ok: false,
      code: 'AUTH_NOT_CONFIGURED',
      message: 'Storefront authentication is not configured (set STOREFRONT_WEBHOOK_TOKEN and/or STOREFRONT_HMAC_SECRET).'
    };
  }
  if (storefrontToken) {
    const token = String(
      req.headers['x-storefront-token'] || req.headers.authorization?.replace(/^Bearer\s+/i, '') || ''
    ).trim();
    if (!timingSafeTokenEqual(token, storefrontToken)) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Invalid storefront token' };
    }
  }
  if (storefrontSecret && (requireBodySign || parsedPayload?.sign)) {
    const fields =
      parsedPayload && typeof parsedPayload === 'object' && !parsedPayload.order_sn && !parsedPayload.goods_id && parsedPayload.orderNo !== undefined
        ? [parsedPayload.siteId || '', parsedPayload.orderNo || '']
        : [
            parsedPayload?.order_sn || parsedPayload?.order_no || parsedPayload?.out_trade_no || '',
            parsedPayload?.goods_id || parsedPayload?.sku_code || ''
          ];
    return verifySha256CallbackSign({
      fields,
      secret: storefrontSecret,
      providedSign: String(parsedPayload?.sign || '')
    });
  }
  return { ok: true };
}

/**
 * Create Dujiao-Next / 独角数卡 / ACG / 异次元 unified webhook gateway compatible with SubRail Sidecar protocol.
 */
export function createDujiaoGatewayServer({
  client,
  store,
  skuMap,
  siteId = process.env.SITE_ID || 'store_main',
  webhookSecret = process.env.SUBRAIL_WEBHOOK_SECRET || '',
  storefrontToken = process.env.STOREFRONT_WEBHOOK_TOKEN || '',
  storefrontSecret = process.env.STOREFRONT_HMAC_SECRET || '',
  allowInsecureDev = process.env.ALLOW_INSECURE_DEV === 'true',
  nowSecondsFn = () => Math.floor(Date.now() / 1000)
} = {}) {
  const subrailClient = client || new SubRailClient();
  const orderStore = store || new FileOrderLockStore(process.env.ORDER_STORE_FILE || null);
  const resolvedSkuMap = skuMap || {};

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = reqUrl.pathname;

    try {
      if (req.method === 'GET' && pathname === '/healthz') {
        const orders = await orderStore.listOrders();
        sendJson(res, 200, {
          ok: true,
          service: 'subrail-dujiao-next-gateway',
          protocol: 'subrail-sidecar-19',
          site_id: siteId,
          sandbox_mode: subrailClient.baseUrl.includes('sandbox'),
          tracked_orders: orders.length
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/orders') {
        const qSite = reqUrl.searchParams.get('siteId') || siteId;
        const qOrder = reqUrl.searchParams.get('orderNo');
        const qSign = reqUrl.searchParams.get('sign') || '';
        const authCheck = verifyStorefrontInbound(
          req,
          { siteId: qSite, orderNo: qOrder || '', sign: qSign },
          { storefrontToken, storefrontSecret, allowInsecureDev, requireBodySign: Boolean(storefrontSecret) }
        );
        if (!authCheck.ok) {
          sendJson(res, 401, { ok: false, ...authCheck });
          return;
        }
        if (!qOrder) {
          sendJson(res, 400, { ok: false, code: 'VALIDATION_ERROR', message: 'orderNo query parameter is required' });
          return;
        }
        const orderKey = `${qSite}:${qOrder}`;
        const record = await orderStore.getOrder(orderKey);
        if (!record) {
          sendJson(res, 404, { ok: false, code: 'NOT_FOUND', message: 'Order not found' });
          return;
        }
        sendJson(res, 200, { ok: true, order: record });
        return;
      }

      if (req.method === 'POST' && pathname === '/hook/prepayment') {
        const rawBuf = await readRawBody(req);
        const rawPayload = parseWebhookBody(rawBuf, String(req.headers['content-type'] || ''));
        const authCheck = verifyStorefrontInbound(req, rawPayload, { storefrontToken, storefrontSecret, allowInsecureDev });
        if (!authCheck.ok) {
          sendJson(res, 401, { ok: false, ...authCheck });
          return;
        }

        const normalized = normalizeStorefrontPayload(rawPayload, { defaultSiteId: siteId });
        const mapping = resolveSkuMapping(resolvedSkuMap, normalized.goodsKey);
        if (!mapping) {
          sendJson(res, 422, {
            ok: false,
            approved: false,
            code: 'SKU_UNMAPPED_UPSTREAM',
            balance_deducted_minor: 0,
            message: `Unmapped store product key: ${normalized.goodsKey || '(empty)'}`
          });
          return;
        }

        const catalogCheck = await subrailClient.verifySkuOperational(mapping.sku_code, { forceRefresh: false });
        if (!catalogCheck.operational) {
          sendJson(res, 422, {
            ok: false,
            approved: false,
            code: 'CHANNEL_UNAVAILABLE',
            reason: catalogCheck.reason,
            sku_code: mapping.sku_code,
            balance_deducted_minor: 0,
            message: `SKU ${mapping.sku_code} is currently unavailable (${catalogCheck.reason})`
          });
          return;
        }

        if (mapping.mode === 'direct_topup' && !normalized.credentialPayload) {
          sendJson(res, 422, {
            ok: false,
            approved: false,
            code: 'PREFLIGHT_CREDENTIAL_INVALID',
            credential_hint: catalogCheck.sku?.credential_hint || 'Required credential',
            balance_deducted_minor: 0,
            message: `Direct top-up requires buyer credential (${catalogCheck.sku?.credential_hint || 'session'}) before payment.`
          });
          return;
        }

        sendJson(res, 200, {
          ok: true,
          approved: true,
          platform: normalized.platform,
          sku_code: mapping.sku_code,
          fulfillment_mode: mapping.mode || 'redemption',
          wholesale_minor: catalogCheck.sku?.wholesale_minor ?? null,
          auto_cancel_renewal_supported: catalogCheck.sku?.auto_cancel_renewal_supported ?? null,
          balance_deducted_minor: 0
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/hook/paid') {
        const rawBuf = await readRawBody(req);
        const rawPayload = parseWebhookBody(rawBuf, String(req.headers['content-type'] || ''));
        const authCheck = verifyStorefrontInbound(req, rawPayload, { storefrontToken, storefrontSecret, allowInsecureDev });
        if (!authCheck.ok) {
          sendJson(res, 401, { ok: false, ...authCheck });
          return;
        }

        const normalized = normalizeStorefrontPayload(rawPayload, { defaultSiteId: siteId });
        if (!normalized.orderNo) {
          sendJson(res, 400, { ok: false, code: 'VALIDATION_ERROR', message: 'Missing order number in storefront payload' });
          return;
        }

        const mapping = resolveSkuMapping(resolvedSkuMap, normalized.goodsKey);
        if (!mapping) {
          sendJson(res, 422, {
            ok: false,
            code: 'SKU_UNMAPPED_UPSTREAM',
            balance_deducted_minor: 0,
            message: `Unmapped product key: ${normalized.goodsKey}`
          });
          return;
        }

        const orderKey = `${normalized.siteId}:${normalized.orderNo}`;
        const idempotencyKey = computeOrderIdempotencyKey(normalized.siteId, normalized.orderNo);

        const result = await executeMappedFulfillment({
          store: orderStore,
          client: subrailClient,
          orderKey,
          idempotencyKey,
          mapping,
          credentialPayload: normalized.credentialPayload,
          lang: normalized.lang,
          metadata: {
            platform: normalized.platform,
            siteId: normalized.siteId,
            orderNo: normalized.orderNo,
            goodsKey: normalized.goodsKey,
            quantity: normalized.quantity,
            contact: normalized.contact
          }
        });

        const statusCode = result.error ? result.error.status || 502 : result.rejected ? 422 : result.order.state === 'awaiting_async_reconcile' || result.order.state === 'reconciling_uncertain' ? 202 : 200;

        sendJson(res, statusCode, {
          ok: !result.error && !result.rejected,
          deduped: Boolean(result.deduped),
          idempotency_key: idempotencyKey,
          state: result.order.state,
          subrail_order_id: result.order.subrailOrderId || null,
          card_id: result.order.cardId || null,
          redemption_url: result.order.redemptionUrl || null,
          delivery_item: result.order.deliveryItem || null,
          error_code: result.order.errorCode || null,
          balance_deducted_minor: result.order.balanceDeductedMinor ?? null
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/hook/subrail-webhook') {
        const rawBuf = await readRawBody(req);
        const signatureHeader = String(req.headers['x-subrail-signature'] || '');
        const verified = verifySubRailSignature({
          rawBodyBuffer: rawBuf,
          signatureHeader,
          secret: webhookSecret,
          nowSeconds: nowSecondsFn(),
          toleranceSeconds: 300
        });

        if (!verified.ok) {
          sendJson(res, 401, { ok: false, code: verified.code, message: verified.message });
          return;
        }

        const event = JSON.parse(rawBuf.toString('utf8'));
        const targetId = event?.data?.order_id || event?.data?.card_id || event?.order_id || event?.card_id || null;
        const eventType = event?.type || event?.event || 'unknown';
        const match = await orderStore.findOrderBySubrailId(targetId);

        if (match) {
          await orderStore.withOrderLock(match.key, async () => {
            const patch = {
              lastWebhookEvent: eventType,
              lastWebhookAt: new Date().toISOString()
            };
            const nextState = event?.data?.state || event?.data?.status;
            if (eventType.endsWith('.succeeded') || nextState === 'succeeded') {
              patch.state = 'succeeded';
            } else if (eventType.endsWith('.failed') || eventType.endsWith('.declined') || nextState === 'declined_zero_deduct' || nextState === 'failed_refunded') {
              patch.state = nextState || 'failed_refunded';
            } else if (eventType === 'card.recharged') {
              patch.state = 'succeeded';
            }
            await orderStore.upsertOrder(match.key, patch);
          });
        }

        sendJson(res, 200, { ok: true, received: true, event: eventType, matched_order: Boolean(match) });
        return;
      }

      sendJson(res, 404, { ok: false, code: 'NOT_FOUND', message: 'Route not found' });
    } catch (err) {
      const status = err?.statusCode || 500;
      sendJson(res, status, {
        ok: false,
        code: err?.code || 'INTERNAL_ERROR',
        message: err?.message || 'Unexpected gateway error'
      });
    }
  });

  return server;
}

async function loadSkuMapFromDisk(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const defaultMapPath = process.env.SKU_MAP_PATH || path.join(__dirname, '..', 'config', 'sku-map.example.json');
  const skuMap = await loadSkuMapFromDisk(defaultMapPath);
  const storePath = process.env.ORDER_STORE_FILE || path.join(__dirname, '..', 'data', 'orders.json');
  const store = new FileOrderLockStore(storePath);
  await store.init();

  const port = Number.parseInt(process.env.PORT || '8787', 10);
  const host = process.env.HOST || undefined;
  const server = createDujiaoGatewayServer({ client: new SubRailClient(), store, skuMap });
  server.listen(port, host, () => {
    console.log(`[subrail-dujiao-next-gateway] listening on port ${port} (${Object.keys(skuMap).length} SKU mappings loaded)`);
  });
}
