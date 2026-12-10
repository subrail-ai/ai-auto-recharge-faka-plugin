import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { executeMappedFulfillment } from '../../../src/core/fulfillment-engine.mjs';
import { computeIdempotencyKey } from '../../../src/core/hmac.mjs';
import { FileOrderLockStore } from '../../../src/core/idempotency-store.mjs';
import { SubRailClient } from '../../../src/core/subrail-client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Compute buyer retail price (minor USD cents) and gross profit from wholesale_minor + markup config.
 */
export function calculateRetailPricing(sku, markupConfig = {}) {
  const wholesaleMinor = Number(sku?.wholesale_minor || 0);
  const override = markupConfig?.overrides?.[sku?.sku_code] || null;
  const defaultMarkupPct = Number(markupConfig?.default_markup_pct ?? 25);

  let retailMinor;
  if (override && Number.isFinite(Number(override.retail_minor))) {
    retailMinor = Math.round(Number(override.retail_minor));
  } else {
    const pct = override && Number.isFinite(Number(override.markup_pct)) ? Number(override.markup_pct) : defaultMarkupPct;
    retailMinor = Math.round(wholesaleMinor * (1 + pct / 100));
  }

  const cardOpenFeeMinor =
    sku?.fulfillment_type === 'disposable_card'
      ? Number(markupConfig?.amortized_card_open_fee_minor ?? 52) // e.g. $2.60 / 5 accounts = $0.52
      : 0;
  const grossMarginMinor = retailMinor - wholesaleMinor - cardOpenFeeMinor;
  const marginPct = retailMinor > 0 ? Number(((grossMarginMinor / retailMinor) * 100).toFixed(1)) : 0;

  return {
    sku_code: sku.sku_code,
    name: sku.name,
    fulfillment_type: sku.fulfillment_type,
    wholesale_minor: wholesaleMinor,
    retail_minor: retailMinor,
    card_open_fee_minor: cardOpenFeeMinor,
    gross_margin_minor: grossMarginMinor,
    margin_pct: marginPct
  };
}

function formatUsd(minor) {
  return `$${(Number(minor || 0) / 100).toFixed(2)}`;
}

/**
 * Create a zero-dependency Telegram Auto-Shop Bot powered by SubRail.
 */
export function createTelegramShopBot({
  botToken = process.env.TELEGRAM_BOT_TOKEN || '',
  botId = process.env.BOT_ID || 'tg_shop_main',
  adminChatIds = (process.env.ADMIN_CHAT_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  providerToken = process.env.TELEGRAM_PROVIDER_TOKEN || '',
  allowSandboxSelfConfirm = process.env.ALLOW_SANDBOX_SELF_CONFIRM === 'true',
  markupConfig = { default_markup_pct: 25, overrides: {} },
  hostedSkin = process.env.HOSTED_SKIN || 'kinetic_monolith',
  client,
  store,
  fetchImpl = globalThis.fetch
} = {}) {
  const subrailClient = client || new SubRailClient();
  const orderStore = store || new FileOrderLockStore(process.env.BOT_ORDER_STORE_FILE || null);

  async function tgApi(method, payload = {}) {
    if (!botToken) {
      throw new Error('TELEGRAM_BOT_TOKEN is required to call Telegram Bot API');
    }
    const res = await fetchImpl(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!json.ok) {
      throw new Error(`Telegram API ${method} failed: ${json.description || res.status}`);
    }
    return json.result;
  }

  async function listOperationalPricedSkus() {
    const catalog = await subrailClient.getCatalog();
    const skus = Array.isArray(catalog?.skus) ? catalog.skus : [];
    return skus.filter((s) => s.status === 'operational').map((s) => ({
      sku: s,
      pricing: calculateRetailPricing(s, markupConfig)
    }));
  }

  async function createPendingOrder(chatId, skuCode) {
    const check = await subrailClient.verifySkuOperational(skuCode);
    if (!check.operational) {
      return { ok: false, message: `SKU ${skuCode} is currently unavailable (${check.reason}).` };
    }
    const pricing = calculateRetailPricing(check.sku, markupConfig);
    const shortId = crypto.randomBytes(4).toString('hex').toUpperCase();
    const orderId = `TG-${Date.now()}-${shortId}`;
    const orderKey = `${botId}:${orderId}`;

    const record = await orderStore.upsertOrder(orderKey, {
      orderId,
      chatId: String(chatId),
      skuCode,
      fulfillmentType: check.sku.fulfillment_type,
      wholesaleMinor: pricing.wholesale_minor,
      retailMinor: pricing.retail_minor,
      state: 'awaiting_payment',
      idempotencyKey: computeIdempotencyKey('tg', botId, orderId)
    });
    return { ok: true, order: record, pricing, sku: check.sku };
  }

  async function confirmAndFulfillOrder(orderId, { actorChatId = null, lang = '' } = {}) {
    const orderKey = `${botId}:${orderId}`;
    const existing = await orderStore.getOrder(orderKey);
    if (!existing) {
      return { ok: false, code: 'NOT_FOUND', message: `Order ${orderId} not found.` };
    }
    if (actorChatId && existing.chatId && String(actorChatId) !== String(existing.chatId) && !adminChatIds.includes(String(actorChatId))) {
      return { ok: false, code: 'FORBIDDEN', message: 'Not authorized to confirm this order.' };
    }

    const result = await executeMappedFulfillment({
      store: orderStore,
      client: subrailClient,
      orderKey,
      idempotencyKey: existing.idempotencyKey,
      mapping: {
        sku_code: existing.skuCode,
        mode: 'redemption',
        fulfillment_type: existing.fulfillmentType,
        hosted_skin: hostedSkin,
        expires_in_seconds: 86400
      },
      lang,
      metadata: {
        botId,
        orderId,
        buyerChatId: existing.chatId,
        retailMinor: existing.retailMinor
      }
    });

    if (result.error || result.rejected) {
      return {
        ok: false,
        code: result.order.errorCode || 'UPSTREAM_DECLINED',
        message: result.error?.message || `Fulfillment declined (${result.order.errorCode})`,
        order: result.order
      };
    }

    return {
      ok: true,
      deduped: Boolean(result.deduped),
      order: result.order,
      redemptionUrl: result.order.redemptionUrl
    };
  }

  async function handleUpdate(update, { sendFn = tgApi } = {}) {
    if (update?.pre_checkout_query) {
      await sendFn('answerPreCheckoutQuery', {
        pre_checkout_query_id: update.pre_checkout_query.id,
        ok: true
      });
      return { handled: 'pre_checkout_query' };
    }

    if (update?.message?.successful_payment) {
      const payloadStr = update.message.successful_payment.invoice_payload || '';
      const orderId = payloadStr.replace(/^order:/, '');
      const fulfilled = await confirmAndFulfillOrder(orderId, { actorChatId: update.message.chat.id });
      const reply = fulfilled.ok
        ? `Payment verified! Zero-watermark activation link:\n${fulfilled.redemptionUrl}\nOrder: ${orderId}`
        : `Order ${orderId} encountered an issue (${fulfilled.code}): ${fulfilled.message}`;
      await sendFn('sendMessage', { chat_id: update.message.chat.id, text: reply });
      return { handled: 'successful_payment', fulfilled };
    }

    const callback = update?.callback_query;
    const message = update?.message;
    const chatId = callback?.message?.chat?.id ?? message?.chat?.id;
    const text = callback ? String(callback.data || '') : String(message?.text || '').trim();

    if (!chatId || !text) {
      return { handled: 'ignored' };
    }

    if (callback) {
      await sendFn('answerCallbackQuery', { callback_query_id: callback.id });
    }

    if (text === '/start' || text === '/catalog') {
      const items = await listOperationalPricedSkus();
      const top = items.slice(0, 8);
      const lines = [
        'SubRail AI Auto-Shop (Live Operational Catalog):',
        ...top.map(
          ({ sku, pricing }) =>
            `• ${sku.sku_code} — ${sku.name} | ${formatUsd(pricing.retail_minor)}`
        ),
        '',
        'Tap a button below or send /buy <SKU_CODE> to order.'
      ];
      const inline_keyboard = top.map(({ sku, pricing }) => [
        { text: `${sku.sku_code} (${formatUsd(pricing.retail_minor)})`, callback_data: `buy:${sku.sku_code}` }
      ]);
      await sendFn('sendMessage', {
        chat_id: chatId,
        text: lines.join('\n'),
        reply_markup: { inline_keyboard }
      });
      return { handled: 'catalog', count: items.length };
    }

    if (text.startsWith('/buy ') || text.startsWith('buy:')) {
      const skuCode = text.startsWith('buy:') ? text.slice(4).trim() : text.slice(5).trim();
      const created = await createPendingOrder(chatId, skuCode);
      if (!created.ok) {
        await sendFn('sendMessage', { chat_id: chatId, text: created.message });
        return { handled: 'buy_rejected', reason: created.message };
      }

      if (providerToken) {
        await sendFn('sendInvoice', {
          chat_id: chatId,
          title: created.sku.name,
          description: `Instant SubRail white-label link for ${skuCode}`,
          payload: `order:${created.order.orderId}`,
          provider_token: providerToken,
          currency: 'USD',
          prices: [{ label: created.sku.name, amount: created.pricing.retail_minor }]
        });
        return { handled: 'buy_invoice', order: created.order };
      }

      const confirmHint = allowSandboxSelfConfirm && subrailClient.baseUrl.includes('sandbox')
        ? `Sandbox demo mode enabled — send /confirm ${created.order.orderId} to test instant /r/:token issuance.`
        : `Order created. Complete merchant payment and notify admin to run /confirm ${created.order.orderId}.`;

      await sendFn('sendMessage', {
        chat_id: chatId,
        text: [
          `Order ID: ${created.order.orderId}`,
          `SKU: ${skuCode} (${created.sku.name})`,
          `Total: ${formatUsd(created.pricing.retail_minor)}`,
          confirmHint
        ].join('\n')
      });
      return { handled: 'buy_pending', order: created.order };
    }

    if (text.startsWith('/confirm ')) {
      const orderId = text.slice(9).trim();
      const isAdmin = adminChatIds.includes(String(chatId));
      const sandboxMode = allowSandboxSelfConfirm && subrailClient.baseUrl.includes('sandbox');
      if (!isAdmin && !sandboxMode) {
        await sendFn('sendMessage', { chat_id: chatId, text: 'Only configured ADMIN_CHAT_IDS can confirm orders in live mode.' });
        return { handled: 'confirm_forbidden' };
      }

      const fulfilled = await confirmAndFulfillOrder(orderId, { actorChatId: chatId });
      if (!fulfilled.ok) {
        await sendFn('sendMessage', { chat_id: chatId, text: `Fulfillment failed (${fulfilled.code}): ${fulfilled.message}` });
        return { handled: 'confirm_failed', fulfilled };
      }

      const buyerMsg = `Your SubRail white-label activation link is ready:\n${fulfilled.redemptionUrl}\nOrder: ${orderId}`;
      await sendFn('sendMessage', { chat_id: fulfilled.order.chatId || chatId, text: buyerMsg });
      if (String(fulfilled.order.chatId) !== String(chatId)) {
        await sendFn('sendMessage', { chat_id: chatId, text: `Delivered ${orderId} -> ${fulfilled.redemptionUrl}` });
      }
      return { handled: 'confirm_succeeded', fulfilled };
    }

    if (text.startsWith('/order ')) {
      const orderId = text.slice(7).trim();
      const record = await orderStore.getOrder(`${botId}:${orderId}`);
      if (!record) {
        await sendFn('sendMessage', { chat_id: chatId, text: `Order ${orderId} not found.` });
        return { handled: 'order_not_found' };
      }
      const msg = [
        `Order ${orderId} — State: ${record.state}`,
        record.redemptionUrl ? `Link: ${record.redemptionUrl}` : null
      ]
        .filter(Boolean)
        .join('\n');
      await sendFn('sendMessage', { chat_id: chatId, text: msg });
      return { handled: 'order_status', order: record };
    }

    if (text === '/profit') {
      const items = await listOperationalPricedSkus();
      const lines = [
        'Operational SKU Margin Preview:',
        ...items.slice(0, 12).map(
          ({ pricing }) =>
            `${pricing.sku_code}: Cost ${formatUsd(pricing.wholesale_minor)} | Retail ${formatUsd(pricing.retail_minor)} | Margin ${formatUsd(pricing.gross_margin_minor)} (${pricing.margin_pct}%)`
        )
      ];
      await sendFn('sendMessage', { chat_id: chatId, text: lines.join('\n') });
      return { handled: 'profit', count: items.length };
    }

    await sendFn('sendMessage', { chat_id: chatId, text: 'Commands: /catalog, /buy <SKU>, /order <ORDER_ID>, /profit' });
    return { handled: 'help' };
  }

  let running = false;

  async function startPolling() {
    await orderStore.init();
    running = true;
    let offset = 0;

    const stop = () => {
      running = false;
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);

    console.log(`[subrail-telegram-shop-bot] polling started (sandbox=${subrailClient.baseUrl.includes('sandbox')})`);
    while (running) {
      try {
        const updates = await tgApi('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query', 'pre_checkout_query'] });
        for (const upd of updates) {
          offset = Math.max(offset, upd.update_id + 1);
          await handleUpdate(upd);
        }
      } catch (err) {
        console.error('[subrail-telegram-shop-bot] poll error:', err.message);
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }

  return {
    listOperationalPricedSkus,
    createPendingOrder,
    confirmAndFulfillOrder,
    handleUpdate,
    startPolling
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const markupPath = process.env.MARKUP_CONFIG_PATH || path.join(__dirname, '..', 'config', 'markup.example.json');
  let markupConfig = { default_markup_pct: Number(process.env.DEFAULT_MARKUP_PCT || 25), overrides: {} };
  try {
    markupConfig = JSON.parse(await fs.readFile(markupPath, 'utf8'));
  } catch {
    // fallback to env default
  }
  const storePath = process.env.BOT_ORDER_STORE_FILE || path.join(__dirname, '..', 'data', 'bot-orders.json');
  const bot = createTelegramShopBot({
    markupConfig,
    store: new FileOrderLockStore(storePath),
    client: new SubRailClient()
  });
  await bot.startPolling();
}
