import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  computeOrderIdempotencyKey,
  timingSafeTokenEqual,
  verifySha256CallbackSign,
  verifySubRailSignature
} from '../../src/core/hmac.mjs';
import { executeMappedFulfillment } from '../../src/core/fulfillment-engine.mjs';
import { FileOrderLockStore } from '../../src/core/idempotency-store.mjs';
import { SubRailClient } from '../../src/core/subrail-client.mjs';
import {
  normalizeStorefrontPayload,
  parseWebhookBody,
  resolveSkuMapping,
  verifyEpaySignature,
  verifyZCardSignature
} from '../../connectors/dujiao-next-webhook/src/adapters.mjs';
import { validateCredentialOffline } from './preflight.mjs';
import { createProviderRegistry } from './providers.mjs';
import { GatewayStorage } from './storage.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const MAX_BODY_BYTES = 512 * 1024;

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
});

function readRawBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Request body exceeds 512KB limit'), { statusCode: 413, code: 'PAYLOAD_TOO_LARGE' }));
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
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

async function servePublicFile(res, relPath) {
  const safeRel = String(relPath || '').replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, safeRel);
  if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== PUBLIC_DIR) {
    sendJson(res, 403, { ok: false, code: 'FORBIDDEN' });
    return true;
  }
  try {
    const stat = await fs.stat(resolved);
    if (!stat.isFile()) return false;
    const ext = path.extname(resolved).toLowerCase();
    const data = await fs.readFile(resolved);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.webp' || ext === '.svg' ? 'public, max-age=86400' : 'no-cache'
    });
    res.end(data);
    return true;
  } catch (err) {
    if (err?.code === 'ENOENT') return false;
    throw err;
  }
}

/**
 * Create the complete Self-Hosted Zero-Watermark Buyer Redemption & Auto-Fulfillment Gateway server.
 */
export function createSelfHostedGatewayServer({
  storage = null,
  providerName = process.env.FULFILLMENT_PROVIDER || 'manual',
  brandName = process.env.WHITE_LABEL_BRAND || 'Verified Access',
  showcaseTitle = process.env.SHOWCASE_TITLE || 'SUBRAIL',
  supportUrl = process.env.SUPPORT_CONTACT_URL || '',
  supportLabel = process.env.SUPPORT_CONTACT_LABEL || '',
  seedDemo = process.env.SEED_DEMO !== 'false',
  dbPath = process.env.GATEWAY_DB_PATH || null,
  adminToken = process.env.GATEWAY_ADMIN_TOKEN || '',
  webhookSecret = process.env.SUBRAIL_WEBHOOK_SECRET || '',
  storefrontToken = process.env.STOREFRONT_WEBHOOK_TOKEN || '',
  storefrontSecret = process.env.STOREFRONT_HMAC_SECRET || '',
  epayKey = process.env.EPAY_KEY || '',
  zcardSecret = process.env.ZCARD_WEBHOOK_SECRET || '',
  allowInsecureDev = process.env.ALLOW_INSECURE_DEV === 'true',
  skuMap = {},
  subrailClient = null,
  orderStore = null
} = {}) {
  const store = storage || new GatewayStorage({ dbPath, seedDemo, brandName });
  const lockStore = orderStore || new FileOrderLockStore(null);
  const client = subrailClient || new SubRailClient();
  const providers = createProviderRegistry({ storage: store, providerName, subrailClient: client });

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = reqUrl.pathname;

    try {
      if (req.method === 'GET' && pathname === '/healthz') {
        await store.init();
        const health = await providers.active.health();
        sendJson(res, 200, {
          ok: true,
          service: 'self-hosted-redemption-gateway',
          storage_engine: store.engine,
          active_provider: health,
          seed_demo: seedDemo
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/config') {
        const demos = seedDemo ? await store.listDemoVouchers() : [];
        sendJson(res, 200, {
          ok: true,
          brand_name: brandName,
          showcase_title: showcaseTitle,
          support_url: supportUrl,
          support_label: supportLabel,
          active_provider: providers.activeName,
          seed_demo: seedDemo,
          demo_vouchers: demos.map((d) => ({
            token: d.token,
            sku_code: d.sku_code,
            sku_name: d.sku_name,
            sku_name_zh: d.sku_name_zh,
            protocol: d.protocol,
            fulfillment_type: d.fulfillment_type,
            status: d.status
          }))
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/preflight') {
        const rawBuf = await readRawBody(req);
        const body = rawBuf.length ? JSON.parse(rawBuf.toString('utf8')) : {};
        const result = validateCredentialOffline(body.protocol || 'chatgpt', body.credentialPayload ?? body.credential ?? '', {
          simulateAlreadyActive: Boolean(body.simulateAlreadyActive)
        });
        sendJson(res, 200, result);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/vouchers/mint') {
        if (!seedDemo) {
          const auth = String(req.headers['x-admin-token'] || req.headers.authorization?.replace(/^Bearer\s+/i, '') || '').trim();
          if (!adminToken || !timingSafeTokenEqual(auth, adminToken)) {
            sendJson(res, 401, { ok: false, code: 'UNAUTHORIZED', message: 'Valid GATEWAY_ADMIN_TOKEN is required to mint vouchers.' });
            return;
          }
        }
        const rawBuf = await readRawBody(req);
        const body = rawBuf.length ? JSON.parse(rawBuf.toString('utf8')) : {};
        const voucher = await store.mintVoucher(body);
        sendJson(res, 201, {
          ok: true,
          voucher,
          redemption_path: `/r/${voucher.token}`
        });
        return;
      }

      const voucherMatch = pathname.match(/^\/api\/vouchers\/([A-Za-z0-9._-]+)$/);
      if (req.method === 'GET' && voucherMatch) {
        const voucher = await store.getVoucher(decodeURIComponent(voucherMatch[1]));
        if (!voucher) {
          sendJson(res, 404, { ok: false, code: 'VOUCHER_NOT_FOUND', message: 'Redemption token does not exist.' });
          return;
        }
        sendJson(res, 200, { ok: true, voucher: { ...voucher, support_url: supportUrl || voucher.support_url || '', support_label: supportLabel || voucher.support_label || '' } });
        return;
      }

      const redeemMatch = pathname.match(/^\/api\/vouchers\/([A-Za-z0-9._-]+)\/redeem$/);
      if (req.method === 'POST' && redeemMatch) {
        const token = decodeURIComponent(redeemMatch[1]);
        const rawBuf = await readRawBody(req);
        const body = rawBuf.length ? JSON.parse(rawBuf.toString('utf8')) : {};
        const hdrIdem = String(req.headers['idempotency-key'] || '').trim();
        const idemKey = hdrIdem || crypto.createHash('sha256').update(`redeem:${token}:${body.provider || ''}:${JSON.stringify(body.credentialPayload || '')}`).digest('hex');

        const cached = await store.getIdempotency(idemKey);
        if (cached) {
          sendJson(res, cached.statusCode || 200, { ...cached.payload, idempotent_replay: true });
          return;
        }

        const out = await store.withLock(`voucher:${token}`, async () => {
          const voucher = await store.getVoucher(token);
          if (!voucher) {
            return { statusCode: 404, payload: { ok: false, code: 'VOUCHER_NOT_FOUND', message: 'Voucher not found.' } };
          }
          if (voucher.status === 'redeemed' && voucher.result && !String(token).startsWith('rdm_demo_')) {
            return { statusCode: 200, payload: { ok: true, voucher, result: voucher.result, already_redeemed: true } };
          }
          if (voucher.status === 'redeemed' && voucher.result && body.resetDemo !== true && String(token).startsWith('rdm_demo_') && body.forceReissue !== true) {
            // Allow repeated interactive re-runs on rdm_demo_* while remaining idempotent by default for identical key
          }

          const selectedProvider = providers.selectForVoucher(voucher, body.provider || '');
          const result = await selectedProvider.fulfill({
            voucher,
            credentialPayload: body.credentialPayload ?? body.credential ?? '',
            simulateAlreadyActive: Boolean(body.simulateAlreadyActive),
            idempotencyKey: idemKey
          });

          if (!result.ok) {
            return { statusCode: result.status || 422, payload: result };
          }

          const updated = String(token).startsWith('rdm_demo_')
            ? {
                ...voucher,
                status: result.state === 'queued_for_operator' ? 'queued' : 'redeemed',
                provider: selectedProvider.name,
                result
              }
            : await store.putVoucher({
                ...voucher,
                status: result.state === 'queued_for_operator' ? 'queued' : 'redeemed',
                provider: selectedProvider.name,
                result
              });

          const responsePayload = {
            ok: true,
            voucher: updated,
            result
          };
          if (!String(token).startsWith('rdm_demo_')) {
            await store.saveIdempotency(idemKey, { statusCode: 200, payload: responsePayload });
          }
          return { statusCode: 200, payload: responsePayload };
        });

        sendJson(res, out.statusCode, out.payload);
        return;
      }

      if (req.method === 'POST' && (pathname === '/hook/paid' || pathname === '/hook/epay' || pathname === '/hook/zcard')) {
        const rawBuf = await readRawBody(req);
        const contentType = String(req.headers['content-type'] || '');
        const rawPayload = parseWebhookBody(rawBuf, contentType);

        let authOk = { ok: false, code: 'UNAUTHORIZED', message: 'Signature check failed' };
        if (pathname === '/hook/epay') {
          authOk = verifyEpaySignature(rawPayload, epayKey);
        } else if (pathname === '/hook/zcard') {
          authOk = verifyZCardSignature({
            rawBodyBuffer: rawBuf,
            signatureHeader: String(req.headers['x-zcard-signature'] || ''),
            secret: zcardSecret
          });
        } else if (!storefrontToken && !storefrontSecret) {
          authOk = allowInsecureDev ? { ok: true } : { ok: false, code: 'AUTH_NOT_CONFIGURED', message: 'Configure STOREFRONT_WEBHOOK_TOKEN or STOREFRONT_HMAC_SECRET' };
        } else {
          if (storefrontToken) {
            const tok = String(req.headers['x-storefront-token'] || '').trim();
            authOk = timingSafeTokenEqual(tok, storefrontToken) ? { ok: true } : { ok: false, code: 'UNAUTHORIZED', message: 'Invalid storefront token' };
          } else {
            authOk = verifySha256CallbackSign({
              fields: [rawPayload.order_sn || rawPayload.out_trade_no || '', rawPayload.goods_id || rawPayload.sku_code || ''],
              secret: storefrontSecret,
              providedSign: String(rawPayload.sign || '')
            });
          }
        }

        if (!authOk.ok) {
          sendJson(res, 401, { ok: false, ...authOk });
          return;
        }

        const platformHint = pathname === '/hook/epay' ? 'epay' : pathname === '/hook/zcard' ? 'zcard' : '';
        const normalized = normalizeStorefrontPayload(rawPayload, { defaultSiteId: 'self_hosted', platformHint });
        const mapping = resolveSkuMapping(skuMap, normalized.goodsKey);

        if (providers.activeName === 'subrail_cloud' && mapping) {
          const idempotencyKey = computeOrderIdempotencyKey(normalized.siteId, normalized.orderNo);
          const fulfillment = await executeMappedFulfillment({
            store: lockStore,
            client,
            orderKey: `${normalized.siteId}:${normalized.orderNo}`,
            idempotencyKey,
            mapping,
            credentialPayload: normalized.credentialPayload,
            lang: normalized.lang,
            metadata: normalized
          });
          sendJson(res, 200, { ok: true, mode: 'subrail_cloud', ...fulfillment });
          return;
        }

        const voucher = await store.mintVoucher({
          sku_code: mapping?.sku_code || normalized.goodsKey || 'GPT_PLUS_1M',
          sku_name: mapping?.sku_name || normalized.goodsKey || 'AI Subscription Pass',
          protocol: mapping?.protocol || 'chatgpt',
          fulfillment_type: mapping?.fulfillment_type || 'direct_topup'
        });
        sendJson(res, 200, {
          ok: true,
          mode: 'self_hosted_voucher',
          order_no: normalized.orderNo,
          platform: normalized.platform,
          voucher_token: voucher.token,
          redemption_path: `/r/${voucher.token}`
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/hook/subrail-webhook') {
        const rawBuf = await readRawBody(req);
        const check = verifySubRailSignature({
          rawBodyBuffer: rawBuf,
          signatureHeader: String(req.headers['x-subrail-signature'] || ''),
          secret: webhookSecret
        });
        if (!check.ok) {
          sendJson(res, 401, { ok: false, ...check });
          return;
        }
        const event = JSON.parse(rawBuf.toString('utf8'));
        sendJson(res, 200, { ok: true, received: event.id || event.type || 'ok' });
        return;
      }

      // Frontend routes (white-label isolation: when SEED_DEMO=false, root `/` serves neutral buyer lookup)
      if (req.method === 'GET' && pathname === '/') {
        if (await servePublicFile(res, seedDemo ? 'index.html' : 'redeem.html')) return;
      }
      if (req.method === 'GET' && (pathname === '/redeem' || pathname === '/r' || pathname.startsWith('/r/'))) {
        if (await servePublicFile(res, 'redeem.html')) return;
      }
      if (req.method === 'GET') {
        if (await servePublicFile(res, pathname)) return;
      }

      sendJson(res, 404, { ok: false, code: 'NOT_FOUND', message: `Route not found: ${pathname}` });
    } catch (err) {
      const code = err?.statusCode || 500;
      sendJson(res, code, { ok: false, code: err?.code || 'INTERNAL_ERROR', message: err?.message || 'Internal error' });
    }
  });

  server.gatewayStorage = store;
  server.gatewayProviders = providers;
  return server;
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  const port = Number.parseInt(process.env.PORT || '8788', 10);
  const host = process.env.HOST || 'localhost';
  const dbPath = process.env.GATEWAY_DB_PATH || path.resolve(__dirname, '..', 'data', 'gateway.sqlite');
  const server = createSelfHostedGatewayServer({ dbPath });
  server.listen(port, host, () => {
    console.log(
      JSON.stringify({
        ok: true,
        url: `http://${host}:${port}`,
        redeem_demo: `http://${host}:${port}/r/rdm_demo_chatgpt_direct`,
        provider: server.gatewayProviders.activeName,
        db_path: dbPath
      })
    );
  });
}
