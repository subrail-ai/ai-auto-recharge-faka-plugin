import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { normalizeStorefrontPayload } from '../connectors/dujiao-next-webhook/src/adapters.mjs';
import { createDujiaoGatewayServer } from '../connectors/dujiao-next-webhook/src/server.mjs';
import { createDigisellerHandler, createDigisellerServer } from '../connectors/digiseller-plati/src/digiseller-handler.mjs';
import { runDemoProfitCheck } from '../scripts/demo-profit-check.mjs';
import {
  computeOrderIdempotencyKey,
  signSubRailPayload,
  verifySubRailSignature
} from '../src/core/hmac.mjs';
import { FileOrderLockStore } from '../src/core/idempotency-store.mjs';
import { SubRailClient } from '../src/core/subrail-client.mjs';
import { createTelegramShopBot } from '../starters/telegram-auto-shop-bot/src/bot.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createMockSubrailFetch() {
  const calls = [];
  const orders = new Map();
  let cardSeq = 0;

  const catalogPayload = {
    total: 5,
    skus: [
      {
        sku_code: 'GPT_PLUS_1M',
        fulfillment_type: 'direct_topup',
        protocol: 'chatgpt',
        name: 'ChatGPT Plus 1M',
        wholesale_minor: 1820,
        auto_cancel_renewal_supported: true,
        credential_hint: 'Session JSON',
        status: 'operational'
      },
      {
        sku_code: 'CLD_PRO_1M',
        fulfillment_type: 'direct_topup',
        protocol: 'claude',
        name: 'Claude Pro 1M',
        wholesale_minor: 2550,
        auto_cancel_renewal_supported: false,
        credential_hint: 'sk-ant-sid',
        status: 'operational'
      },
      {
        sku_code: 'XPM_PREM_PLUS_1M',
        fulfillment_type: 'direct_topup',
        protocol: 'xprem',
        name: 'X Premium+ 1M',
        wholesale_minor: 1580,
        auto_cancel_renewal_supported: false,
        credential_hint: 'auth_token + Ticket',
        status: 'maintenance'
      },
      {
        sku_code: 'AI_VCARD_CURSOR_20',
        fulfillment_type: 'disposable_card',
        protocol: 'cursor',
        name: 'Cursor Pro 72h Card ($20)',
        wholesale_minor: 2000,
        auto_cancel_renewal_supported: true,
        status: 'operational'
      },
      {
        sku_code: 'INV_GPT_PLUS_ACC_1M',
        fulfillment_type: 'inventory',
        protocol: 'chatgpt',
        name: 'ChatGPT Plus Instant Account',
        wholesale_minor: 1490,
        auto_cancel_renewal_supported: true,
        status: 'operational'
      }
    ]
  };

  async function mockFetch(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const parsedUrl = new URL(url);
    const pathname = parsedUrl.pathname.replace(/^\/v1/, '');
    const headers = Object.fromEntries(
      Object.entries(options.headers || {}).map(([k, v]) => [k.toLowerCase(), v])
    );
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({ method, pathname, headers, body });

    const jsonResp = (status, data) => ({
      ok: status >= 200 && status < 300,
      status,
      text: async () => JSON.stringify(data),
      json: async () => data
    });

    if (method === 'GET' && pathname === '/catalog') {
      return jsonResp(200, catalogPayload);
    }

    if (method === 'POST' && pathname === '/public/showcase-dry-run') {
      if (body?.action === 'vcard_charge') {
        return jsonResp(200, {
          ok: true,
          action: 'vcard_charge',
          status: 'active_scene_locked',
          masked_pan: '4865-••••-••••-7402',
          strict_merchant_domain: 'cursor.com',
          fx_buffer_pct: 10,
          balance_deducted_minor: 0
        });
      }
      return jsonResp(200, {
        ok: true,
        http_status: 202,
        action: 'direct_preflight',
        state: 'processing',
        preflight: 'passed',
        auto_cancel_renewal_supported: true,
        balance_deducted_minor: 0
      });
    }

    if (method === 'POST' && pathname === '/redemptions') {
      const token = `rdm_${headers['idempotency-key'].slice(0, 10)}`;
      const orderId = `ord_rdm_${headers['idempotency-key'].slice(0, 8)}`;
      orders.set(orderId, { order_id: orderId, state: 'succeeded', token });
      return jsonResp(201, {
        order_id: orderId,
        token,
        redemption_url: `https://subrailapi.com/r/${token}`,
        sku_code: body.sku_code
      });
    }

    if (method === 'POST' && pathname === '/fulfillments/direct') {
      const orderId = `ord_dir_${headers['idempotency-key'].slice(0, 8)}`;
      orders.set(orderId, { order_id: orderId, state: 'processing', status: 'processing' });
      return jsonResp(202, {
        order_id: orderId,
        state: 'processing',
        status: 'processing',
        auto_cancel_renewal_supported: body.protocol === 'chatgpt'
      });
    }

    if (method === 'POST' && pathname === '/cards/disposable') {
      cardSeq += 1;
      const cardId = `crd_test_${cardSeq}`;
      return jsonResp(201, {
        card_id: cardId,
        order_id: `ord_vc_${cardSeq}`,
        status: 'active_scene_locked',
        limit_minor: Math.round(body.amount_minor * 1.1)
      });
    }

    if (method === 'POST' && /^\/cards\/[^/]+\/recharge$/.test(pathname)) {
      if (headers['idempotency-key']?.startsWith('uncertain') || body.amount_minor === 9999) {
        return jsonResp(202, {
          order_id: 'ord_rchg_uncertain_01',
          status: 'reconciling_uncertain',
          retryable: false,
          auto_retried: false
        });
      }
      return jsonResp(200, {
        status: 'active_scene_locked',
        limit_minor: 4400,
        second_open_fee_minor: 0
      });
    }

    if (method === 'GET' && pathname.startsWith('/orders/')) {
      const id = pathname.split('/')[2];
      const existing = orders.get(id);
      if (!existing) return jsonResp(404, { code: 'NOT_FOUND', message: 'Order missing' });
      return jsonResp(200, existing);
    }

    return jsonResp(404, { code: 'NOT_FOUND', message: `Unhandled mock path ${pathname}` });
  }

  return { mockFetch, calls, orders };
}

test('HMAC X-SubRail-Signature verifies raw Buffer bytes and rejects tampering or expired timestamps', () => {
  const secret = 'subrail_test_webhook_secret_001';
  const rawJson = Buffer.from('{\n  "type": "order.succeeded",\n  "data": { "order_id": "ord_123" }\n}', 'utf8');
  const now = 1765390000;
  const header = signSubRailPayload(rawJson, secret, now);

  const okRes = verifySubRailSignature({
    rawBodyBuffer: rawJson,
    signatureHeader: header,
    secret,
    nowSeconds: now + 45
  });
  assert.equal(okRes.ok, true);

  // Re-serializing JSON changes whitespace/bytes and MUST fail raw HMAC check
  const reserialized = Buffer.from(JSON.stringify(JSON.parse(rawJson.toString('utf8'))), 'utf8');
  const tamperedRes = verifySubRailSignature({
    rawBodyBuffer: reserialized,
    signatureHeader: header,
    secret,
    nowSeconds: now + 10
  });
  assert.equal(tamperedRes.ok, false);
  assert.equal(tamperedRes.code, 'WEBHOOK_SIGNATURE_INVALID');

  // Outside ±300s window MUST fail with WEBHOOK_TIMESTAMP_EXPIRED
  const expiredRes = verifySubRailSignature({
    rawBodyBuffer: rawJson,
    signatureHeader: header,
    secret,
    nowSeconds: now + 305
  });
  assert.equal(expiredRes.ok, false);
  assert.equal(expiredRes.code, 'WEBHOOK_TIMESTAMP_EXPIRED');

  const futureExpiredRes = verifySubRailSignature({
    rawBodyBuffer: rawJson,
    signatureHeader: header,
    secret,
    nowSeconds: now - 301
  });
  assert.equal(futureExpiredRes.ok, false);
  assert.equal(futureExpiredRes.code, 'WEBHOOK_TIMESTAMP_EXPIRED');
});

test('SHA-256 Idempotency-Key consistency and Dujiao/ACG/Yiciyuan payload normalization', () => {
  const keyA = computeOrderIdempotencyKey('site_alpha', 'DJ20261210001');
  const expected = crypto.createHash('sha256').update('site_alpha:DJ20261210001').digest('hex');
  assert.equal(keyA, expected);
  assert.equal(keyA.length, 64);

  const dujiaoNext = normalizeStorefrontPayload({
    order_sn: 'DN-100',
    sku_code: 'gpt_plus_1m',
    site_id: 'shop_1',
    quantity: 1
  });
  assert.equal(dujiaoNext.platform, 'dujiao-next');
  assert.equal(dujiaoNext.orderNo, 'DN-100');
  assert.equal(dujiaoNext.goodsKey, 'gpt_plus_1m');

  const acg = normalizeStorefrontPayload({ trade_no: 'ACG-200', good_id: '88', widget: '{"token":"abc"}' });
  assert.equal(acg.platform, 'acg');
  assert.equal(acg.orderNo, 'ACG-200');
  assert.equal(acg.goodsKey, '88');

  const yiciyuan = normalizeStorefrontPayload({ out_trade_no: 'YCY-300', commodity_id: '99' });
  assert.equal(yiciyuan.platform, 'yiciyuan');
  assert.equal(yiciyuan.orderNo, 'YCY-300');
  assert.equal(yiciyuan.goodsKey, '99');
});

test('Dujiao-Next Gateway: prepayment catalog gate, concurrent idempotency lock, active card recharge, 202 non-rotation, and signed webhook', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'subrail-dujiao-test-'));
  try {
    const { mockFetch, calls, orders } = createMockSubrailFetch();
    const client = new SubRailClient({ apiKey: 'sk_test_mock_001', fetchImpl: mockFetch });
    const store = new FileOrderLockStore(path.join(tmpDir, 'orders.json'));
    const webhookSecret = 'subrail_wh_demo_secret';
    let currentTime = 1765390000;

    const skuMap = {
      gpt_plus_1m: { sku_code: 'GPT_PLUS_1M', mode: 'redemption', fulfillment_type: 'direct_topup' },
      gpt_direct_1m: { sku_code: 'GPT_PLUS_1M', mode: 'direct_topup', protocol: 'chatgpt' },
      x_maint_1m: { sku_code: 'XPM_PREM_PLUS_1M', mode: 'redemption', fulfillment_type: 'direct_topup' },
      cursor_pool: { sku_code: 'AI_VCARD_CURSOR_20', mode: 'recharge_pool', scene: 'cursor', amount_minor: 2000, max_accounts_per_card: 5 }
    };

    const server = createDujiaoGatewayServer({
      client,
      store,
      skuMap,
      siteId: 'site_main',
      webhookSecret,
      storefrontToken: 'sf_tok_primary',
      nowSecondsFn: () => currentTime
    });

    await new Promise((resolve) => server.listen(0, 'localhost', resolve));
    const { port } = server.address();
    const base = `http://localhost:${port}`;
    const sfHeaders = { 'Content-Type': 'application/json', 'X-Storefront-Token': 'sf_tok_primary' };

    try {
      // 0. GET /orders MUST fail closed without storefront token
      const unauthOrders = await fetch(`${base}/orders?siteId=site_main&orderNo=ORD-DIR-1`);
      assert.equal(unauthOrders.status, 401);

      // 1. Prepayment rejects maintenance SKU (XPM_PREM_PLUS_1M)
      const prepayBad = await fetch(`${base}/hook/prepayment`, {
        method: 'POST',
        headers: sfHeaders,
        body: JSON.stringify({ order_sn: 'ORD-PRE-1', goods_id: 'x_maint_1m' })
      });
      assert.equal(prepayBad.status, 422);
      const prepayBadJson = await prepayBad.json();
      assert.equal(prepayBadJson.approved, false);
      assert.equal(prepayBadJson.balance_deducted_minor, 0);

      // 2. Prepayment approves operational SKU
      const prepayOk = await fetch(`${base}/hook/prepayment`, {
        method: 'POST',
        headers: sfHeaders,
        body: JSON.stringify({ order_sn: 'ORD-PRE-2', goods_id: 'gpt_plus_1m' })
      });
      assert.equal(prepayOk.status, 200);
      assert.equal((await prepayOk.json()).approved, true);

      // 3. Concurrent duplicate /hook/paid storms trigger ONLY ONE SubRail POST /redemptions
      const paidPayload = JSON.stringify({ order_sn: 'ORD-STORM-1', goods_id: 'gpt_plus_1m', site_id: 'site_main' });
      const stormResponses = await Promise.all(
        Array.from({ length: 5 }, () =>
          fetch(`${base}/hook/paid`, {
            method: 'POST',
            headers: sfHeaders,
            body: paidPayload
          }).then(async (r) => ({ status: r.status, body: await r.json() }))
        )
      );
      const redemptionsCalls = calls.filter((c) => c.method === 'POST' && c.pathname === '/redemptions');
      assert.equal(redemptionsCalls.length, 1);
      assert.equal(redemptionsCalls[0].headers['idempotency-key'], computeOrderIdempotencyKey('site_main', 'ORD-STORM-1'));
      assert.ok(stormResponses.every((r) => r.status === 200 && r.body.redemption_url.startsWith('https://subrailapi.com/r/rdm_')));

      // 4. Recharge pool: 1st order opens card, 2nd order recharges active card with 0 second open fee
      const vc1 = await fetch(`${base}/hook/paid`, {
        method: 'POST',
        headers: sfHeaders,
        body: JSON.stringify({ order_sn: 'ORD-VC-1', goods_id: 'cursor_pool', site_id: 'site_main' })
      }).then((r) => r.json());
      assert.equal(vc1.ok, true);
      assert.equal(vc1.card_id, 'crd_test_1');

      const vc2 = await fetch(`${base}/hook/paid`, {
        method: 'POST',
        headers: sfHeaders,
        body: JSON.stringify({ order_sn: 'ORD-VC-2', goods_id: 'cursor_pool', site_id: 'site_main' })
      }).then((r) => r.json());
      assert.equal(vc2.ok, true);
      assert.equal(vc2.card_id, 'crd_test_1');
      assert.equal(calls.filter((c) => c.pathname === '/cards/disposable').length, 1);
      assert.equal(calls.filter((c) => c.pathname === '/cards/crd_test_1/recharge').length, 1);

      // 5. Async 202 direct top-up stays awaiting_async_reconcile until signed webhook arrives; never rotates Idempotency-Key
      const directRes = await fetch(`${base}/hook/paid`, {
        method: 'POST',
        headers: sfHeaders,
        body: JSON.stringify({
          order_sn: 'ORD-DIR-1',
          goods_id: 'gpt_direct_1m',
          site_id: 'site_main',
          credential_payload: '{"accessToken":"demo"}'
        })
      });
      assert.equal(directRes.status, 202);
      const directJson = await directRes.json();
      assert.equal(directJson.state, 'awaiting_async_reconcile');
      const subrailOrderId = directJson.subrail_order_id;

      // Retry while still processing should NOT call POST /fulfillments/direct a second time
      await fetch(`${base}/hook/paid`, {
        method: 'POST',
        headers: sfHeaders,
        body: JSON.stringify({ order_sn: 'ORD-DIR-1', goods_id: 'gpt_direct_1m', site_id: 'site_main' })
      });
      assert.equal(calls.filter((c) => c.pathname === '/fulfillments/direct').length, 1);

      // Signed webhook completes async order; invalid/expired webhook rejected with 401
      const whBody = Buffer.from(JSON.stringify({ type: 'order.succeeded', data: { order_id: subrailOrderId, state: 'succeeded' } }), 'utf8');
      const badWh = await fetch(`${base}/hook/subrail-webhook`, {
        method: 'POST',
        headers: { 'X-SubRail-Signature': `t=${currentTime},v1=${'0'.repeat(64)}` },
        body: whBody
      });
      assert.equal(badWh.status, 401);

      const goodSig = signSubRailPayload(whBody, webhookSecret, currentTime);
      const goodWh = await fetch(`${base}/hook/subrail-webhook`, {
        method: 'POST',
        headers: { 'X-SubRail-Signature': goodSig },
        body: whBody
      });
      assert.equal(goodWh.status, 200);
      const whJson = await goodWh.json();
      assert.equal(whJson.matched_order, true);

      const finalOrder = await fetch(`${base}/orders?siteId=site_main&orderNo=ORD-DIR-1`, {
        headers: { 'X-Storefront-Token': 'sf_tok_primary' }
      }).then((r) => r.json());
      assert.equal(finalOrder.order.state, 'succeeded');

      // 6. Recharge HTTP 202 reconciling_uncertain MUST NOT rotate Idempotency-Key or fire a second POST
      const uncertainSkuMap = {
        ...skuMap,
        cursor_uncertain: { sku_code: 'AI_VCARD_CURSOR_20', mode: 'recharge_pool', scene: 'cursor', amount_minor: 9999, max_accounts_per_card: 5 }
      };
      const server2 = createDujiaoGatewayServer({
        client,
        store,
        skuMap: uncertainSkuMap,
        siteId: 'site_main',
        webhookSecret,
        storefrontToken: 'sf_tok_demo',
        nowSecondsFn: () => currentTime
      });
      await new Promise((resolve) => server2.listen(0, 'localhost', resolve));
      const base2 = `http://localhost:${server2.address().port}`;
      try {
        const unauthRes = await fetch(`${base2}/hook/paid`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_sn: 'ORD-UNC-1', goods_id: 'cursor_uncertain' })
        });
        assert.equal(unauthRes.status, 401);

        const firstUncertain = await fetch(`${base2}/hook/paid`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Storefront-Token': 'sf_tok_demo' },
          body: new URLSearchParams({ order_sn: 'ORD-UNC-1', goods_id: 'cursor_uncertain', site_id: 'site_main' }).toString()
        });
        assert.equal(firstUncertain.status, 202);
        const uncJson1 = await firstUncertain.json();
        assert.equal(uncJson1.state, 'reconciling_uncertain');
        const countBeforeRetry = calls.filter((c) => c.pathname === '/cards/crd_test_1/recharge').length;

        const retryUncertain = await fetch(`${base2}/hook/paid`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Storefront-Token': 'sf_tok_demo' },
          body: JSON.stringify({ order_sn: 'ORD-UNC-1', goods_id: 'cursor_uncertain', site_id: 'site_main' })
        });
        assert.equal(retryUncertain.status, 202);
        const uncJson2 = await retryUncertain.json();
        assert.equal(uncJson2.deduped, true);
        assert.equal(uncJson2.idempotency_key, uncJson1.idempotency_key);
        assert.equal(calls.filter((c) => c.pathname === '/cards/crd_test_1/recharge').length, countBeforeRetry);
      } finally {
        server2.close();
      }
    } finally {
      server.close();
    }
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('Digiseller / Plati.Market adapter validates SHA-256 sign and delivers ?lang=ru white-label URL', async () => {
  const { mockFetch } = createMockSubrailFetch();
  const client = new SubRailClient({ apiKey: 'sk_test_mock_002', fetchImpl: mockFetch });
  const store = new FileOrderLockStore(null);
  const sellerSecret = 'digi_seller_secret_99';
  const skuMap = {
    '4501001': { sku_code: 'GPT_PLUS_1M', mode: 'redemption', fulfillment_type: 'direct_topup', lang: 'ru' }
  };

  const server = createDigisellerServer({ client, store, skuMap, sellerSecret });
  await new Promise((resolve) => server.listen(0, 'localhost', resolve));
  const { port } = server.address();
  const base = `http://localhost:${port}`;

  try {
  // Fail-closed checks: unset auth & omitted storefront HMAC signature MUST be rejected
  const unconfiguredServer = createDujiaoGatewayServer({
    client: new SubRailClient({ apiKey: 'sk_test_mock_failclosed', fetchImpl: createMockSubrailFetch().mockFetch }),
    store: new FileOrderLockStore(null),
    skuMap: { gpt_plus_1m: { sku_code: 'GPT_PLUS_1M', mode: 'redemption' } },
    storefrontToken: '',
    storefrontSecret: '',
    allowInsecureDev: false
  });
  await new Promise((resolve) => unconfiguredServer.listen(0, 'localhost', resolve));
  const unconfBase = `http://localhost:${unconfiguredServer.address().port}`;
  try {
    const rPaid = await fetch(`${unconfBase}/hook/paid`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_sn: 'ORD-FC-1', goods_id: 'gpt_plus_1m' })
    });
    assert.equal(rPaid.status, 401);
    assert.equal((await rPaid.json()).code, 'AUTH_NOT_CONFIGURED');

    const rOrders = await fetch(`${unconfBase}/orders?orderNo=ORD-FC-1`);
    assert.equal(rOrders.status, 401);
  } finally {
    unconfiguredServer.close();
  }

  const secretOnlyServer = createDujiaoGatewayServer({
    client: new SubRailClient({ apiKey: 'sk_test_mock_secret', fetchImpl: createMockSubrailFetch().mockFetch }),
    store: new FileOrderLockStore(null),
    skuMap: { gpt_plus_1m: { sku_code: 'GPT_PLUS_1M', mode: 'redemption' } },
    storefrontToken: '',
    storefrontSecret: 'sf_hmac_must_sign'
  });
  await new Promise((resolve) => secretOnlyServer.listen(0, 'localhost', resolve));
  const secBase = `http://localhost:${secretOnlyServer.address().port}`;
  try {
    // Omitting `sign` MUST NOT bypass storefrontSecret verification
    const missingSign = await fetch(`${secBase}/hook/paid`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_sn: 'ORD-NOSIG-1', goods_id: 'gpt_plus_1m' })
    });
    assert.equal(missingSign.status, 401);
    assert.equal((await missingSign.json()).code, 'WEBHOOK_SIGNATURE_INVALID');

    const unsignedOrders = await fetch(`${secBase}/orders?orderNo=ORD-NOSIG-1`);
    assert.equal(unsignedOrders.status, 401);
  } finally {
    secretOnlyServer.close();
  }

  const unconfiguredDigi = createDigisellerHandler({
    client: new SubRailClient({ apiKey: 'sk_test_mock_digi_fc', fetchImpl: createMockSubrailFetch().mockFetch }),
    store: new FileOrderLockStore(null),
    skuMap: { '4501001': { sku_code: 'GPT_PLUS_1M', mode: 'redemption' } },
    sellerSecret: '',
    allowInsecureDev: false
  });
  const digiFcOut = await unconfiguredDigi({ id_goods: '4501001', unique_code: 'UC-00' });
  assert.equal(digiFcOut.status, 401);
  assert.equal(digiFcOut.body.code, 'AUTH_NOT_CONFIGURED');

  // Invalid signature rejected
    const badRes = await fetch(`${base}/digiseller/deliver`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_goods: '4501001', unique_code: 'UC-7788', sign: 'f'.repeat(64) })
    });
    assert.equal(badRes.status, 401);

    // Valid SHA-256 signature succeeds with ?lang=ru
    const validSign = crypto.createHash('sha256').update(`4501001:UC-7788:${sellerSecret}`).digest('hex');
    const okRes = await fetch(`${base}/digiseller/deliver`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_goods: '4501001', unique_code: 'UC-7788', sign: validSign })
    });
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.equal(okJson.ok, true);
    assert.match(okJson.redemption_url, /^https:\/\/subrailapi\.com\/r\/rdm_[0-9a-f]+\?lang=ru$/);

    // Duplicate delivery returns idempotent cached result
    const textRes = await fetch(`${base}/digiseller/deliver?format=text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_goods: '4501001', unique_code: 'UC-7788', sign: validSign })
    });
    assert.equal(textRes.status, 200);
    const textOut = await textRes.text();
    assert.match(textOut, /lang=ru/);
  } finally {
    server.close();
  }
});

test('Telegram Auto-Shop Bot filters operational SKUs, applies markup, and fulfills confirmed orders', async () => {
  const { mockFetch } = createMockSubrailFetch();
  const client = new SubRailClient({ apiKey: 'sk_test_mock_003', fetchImpl: mockFetch });
  const store = new FileOrderLockStore(null);
  const sentMessages = [];

  const bot = createTelegramShopBot({
    botToken: '987654321:mock_tg_token',
    adminChatIds: ['9001'],
    allowSandboxSelfConfirm: true,
    markupConfig: { default_markup_pct: 25, overrides: { GPT_PLUS_1M: { retail_minor: 2390 } } },
    client,
    store
  });

  const sendFn = async (method, payload) => {
    sentMessages.push({ method, payload });
    return { ok: true };
  };

  // /start excludes maintenance XPM_PREM_PLUS_1M
  const startRes = await bot.handleUpdate({ message: { chat: { id: 5001 }, text: '/start' } }, { sendFn });
  assert.equal(startRes.handled, 'catalog');
  assert.equal(startRes.count, 4);
  assert.ok(!sentMessages[0].payload.text.includes('XPM_PREM_PLUS_1M'));

  // /buy GPT_PLUS_1M creates awaiting_payment order
  const buyRes = await bot.handleUpdate({ message: { chat: { id: 5001 }, text: '/buy GPT_PLUS_1M' } }, { sendFn });
  assert.equal(buyRes.handled, 'buy_pending');
  const orderId = buyRes.order.orderId;

  // /confirm fulfills and returns /r/<rdm_*>
  const confirmRes = await bot.handleUpdate({ message: { chat: { id: 5001 }, text: `/confirm ${orderId}` } }, { sendFn });
  assert.equal(confirmRes.handled, 'confirm_succeeded');
  assert.match(confirmRes.fulfilled.redemptionUrl, /^https:\/\/subrailapi\.com\/r\/rdm_/);
});

test('CLI demo-profit-check formats margins and showcase dry-run outputs', async () => {
  const { mockFetch } = createMockSubrailFetch();
  const lines = [];
  const res = await runDemoProfitCheck({
    fetchImpl: mockFetch,
    log: (line) => lines.push(line)
  });
  assert.equal(res.operationalCount, 4);
  assert.ok(lines.some((l) => l.includes('GPT_PLUS_1M')));
  assert.ok(lines.some((l) => l.includes('https://subrailapi.com/console?ref=github_faka')));
});

test('Cleanroom hygiene audit: zero secrets, full 6-digit BINs, wallets, or server IPs', async () => {
  async function walk(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files = [];
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name === '.git' || e.name === 'data') continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        files.push(...(await walk(full)));
      } else {
        files.push(full);
      }
    }
    return files;
  }

  const allFiles = await walk(REPO_ROOT);
  assert.ok(allFiles.length >= 15);
  for (const file of allFiles) {
    const content = await fs.readFile(file, 'utf8');
    // Disallow raw IPv4 addresses, full 6-digit BIN fields, live secret prefixes, or EVM/TRON wallet addresses
    assert.equal(/\b(?:25[0-5]|2[0-4]\d|[01]?\d\d?)(?:\.(?:25[0-5]|2[0-4]\d|[01]?\d\d?)){3}\b/.test(content), false, `IPv4 literal found in ${file}`);
    assert.equal(/(?:bin6?|masked_pan|card_prefix)\D{0,16}\b\d{6}\b/i.test(content), false, `6-digit BIN found in ${file}`);
    assert.equal(/\bsk_live_[0-9a-zA-Z]{6,}\b/.test(content), false, `Live API key found in ${file}`);
    assert.equal(/\b0x[0-9a-fA-F]{40}\b/.test(content), false, `EVM wallet found in ${file}`);
    assert.equal(/\bT[1-9A-HJ-NP-Za-km-z]{33}\b/.test(content), false, `TRON wallet found in ${file}`);
  }
});
