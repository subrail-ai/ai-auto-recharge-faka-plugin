import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { executeMappedFulfillment } from '../../../src/core/fulfillment-engine.mjs';
import { computeIdempotencyKey, verifySha256CallbackSign } from '../../../src/core/hmac.mjs';
import { FileOrderLockStore } from '../../../src/core/idempotency-store.mjs';
import { SubRailClient } from '../../../src/core/subrail-client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Create a Digiseller / Plati.Market / GGsel webhook fulfillment handler.
 * Verifies SHA-256 callback signatures, maps id_goods -> SubRail SKU, enforces deterministic
 * Idempotency-Key locks, and returns a zero-watermark Russian buyer link (`?lang=ru`).
 */
export function createDigisellerHandler({
  client,
  store,
  skuMap,
  sellerSecret = process.env.DIGISELLER_CALLBACK_SECRET || '',
  defaultLang = process.env.DIGISELLER_LANG || 'ru',
  allowInsecureDev = process.env.ALLOW_INSECURE_DEV === 'true'
} = {}) {
  const subrailClient = client || new SubRailClient();
  const orderStore = store || new FileOrderLockStore(process.env.DIGISELLER_ORDER_STORE_FILE || null);
  const goodsMap = skuMap || {};

  return async function handleDigisellerOrder(payload = {}) {
    if (!sellerSecret && !allowInsecureDev) {
      return {
        status: 401,
        body: {
          ok: false,
          code: 'AUTH_NOT_CONFIGURED',
          message: 'DIGISELLER_CALLBACK_SECRET must be configured before accepting delivery webhooks.'
        }
      };
    }

    const idGoods = String(payload.id_goods ?? payload.goods_id ?? '').trim();
    const uniqueCode = String(payload.unique_code ?? payload.uniquecode ?? payload.order_id ?? '').trim();
    const amount = payload.amount !== undefined && payload.amount !== null ? String(payload.amount).trim() : null;
    const providedSign = String(payload.sign ?? payload.sha256 ?? '').trim();

    if (!idGoods || !uniqueCode) {
      return {
        status: 400,
        body: { ok: false, code: 'VALIDATION_ERROR', message: 'Both id_goods and unique_code are required' }
      };
    }

    if (sellerSecret) {
      // Support both `id_goods:unique_code:secret` and `id_goods:unique_code:amount:secret` Digiseller patterns
      const primaryFields = amount !== null ? [idGoods, uniqueCode, amount] : [idGoods, uniqueCode];
      let sigResult = verifySha256CallbackSign({ fields: primaryFields, secret: sellerSecret, providedSign });
      if (!sigResult.ok && amount !== null) {
        sigResult = verifySha256CallbackSign({ fields: [idGoods, uniqueCode], secret: sellerSecret, providedSign });
      }
      if (!sigResult.ok) {
        return {
          status: 401,
          body: { ok: false, code: sigResult.code, message: sigResult.message }
        };
      }
    }

    const mapping = goodsMap[idGoods] || null;
    if (!mapping) {
      return {
        status: 422,
        body: {
          ok: false,
          code: 'SKU_UNMAPPED_UPSTREAM',
          id_goods: idGoods,
          message: `Digiseller id_goods=${idGoods} is not mapped to any SubRail SKU`
        }
      };
    }

    const orderKey = `digiseller:${idGoods}:${uniqueCode}`;
    const idempotencyKey = computeIdempotencyKey('digiseller', idGoods, uniqueCode);

    const result = await executeMappedFulfillment({
      store: orderStore,
      client: subrailClient,
      orderKey,
      idempotencyKey,
      mapping: {
        mode: 'redemption',
        hosted_skin: 'kinetic_monolith',
        ...mapping
      },
      lang: String(payload.lang || mapping.lang || defaultLang || 'ru'),
      metadata: {
        marketplace: 'digiseller_plati_ggsel',
        id_goods: idGoods,
        unique_code: uniqueCode,
        buyer_email: payload.email || null
      }
    });

    if (result.error || result.rejected) {
      return {
        status: result.error?.status || 422,
        body: {
          ok: false,
          code: result.order.errorCode || 'UPSTREAM_DECLINED',
          idempotency_key: idempotencyKey,
          balance_deducted_minor: result.order.balanceDeductedMinor ?? 0,
          message: result.error?.message || `SKU ${mapping.sku_code} unavailable`
        }
      };
    }

    const redemptionUrl = result.order.redemptionUrl || null;
    const deliveryTextRu = redemptionUrl
      ? `Ссылка активации (SubRail White-Label): ${redemptionUrl}\nКод заказа: ${uniqueCode}`
      : `Заказ принят в обработку (${result.order.state}). ID: ${result.order.subrailOrderId || uniqueCode}`;

    return {
      status: result.order.state === 'awaiting_async_reconcile' || result.order.state === 'reconciling_uncertain' ? 202 : 200,
      body: {
        ok: true,
        deduped: Boolean(result.deduped),
        id_goods: idGoods,
        unique_code: uniqueCode,
        sku_code: mapping.sku_code,
        idempotency_key: idempotencyKey,
        state: result.order.state,
        redemption_url: redemptionUrl,
        delivery_text: deliveryTextRu
      }
    };
  };
}

/**
 * Create an HTTP server wrapping Digiseller / Plati.Market / GGsel delivery webhooks.
 */
export function createDigisellerServer(options = {}) {
  const handler = createDigisellerHandler(options);

  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    if (req.method === 'GET' && reqUrl.pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, service: 'subrail-digiseller-plati-adapter' }));
      return;
    }

    if (req.method === 'POST' && reqUrl.pathname === '/digiseller/deliver') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const rawText = Buffer.concat(chunks).toString('utf8').trim();
      const ct = String(req.headers['content-type'] || '');
      let payload = {};
      try {
        payload = ct.includes('application/x-www-form-urlencoded')
          ? Object.fromEntries(new URLSearchParams(rawText).entries())
          : rawText
            ? JSON.parse(rawText)
            : {};
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, code: 'INVALID_REQUEST', message: 'Malformed request body' }));
        return;
      }

      const out = await handler(payload);
      if (reqUrl.searchParams.get('format') === 'text' && out.body.ok) {
        res.writeHead(out.status, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(out.body.delivery_text);
        return;
      }
      res.writeHead(out.status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(out.body));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, code: 'NOT_FOUND', message: 'Route not found' }));
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const mapPath = process.env.DIGISELLER_SKU_MAP_PATH || path.join(__dirname, '..', 'config', 'digiseller-sku-map.example.json');
  let skuMap = {};
  try {
    skuMap = JSON.parse(await fs.readFile(mapPath, 'utf8'));
  } catch {
    skuMap = {};
  }
  const store = new FileOrderLockStore(process.env.DIGISELLER_ORDER_STORE_FILE || path.join(__dirname, '..', 'data', 'digiseller-orders.json'));
  await store.init();
  const port = Number.parseInt(process.env.DIGISELLER_PORT || '8788', 10);
  const server = createDigisellerServer({ client: new SubRailClient(), store, skuMap });
  server.listen(port, process.env.HOST || undefined, () => {
    console.log(`[subrail-digiseller-plati] listening on port ${port}`);
  });
}
