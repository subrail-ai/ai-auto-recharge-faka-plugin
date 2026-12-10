/**
 * Declarative field-extraction rules for Dujiao-Next, 独角数卡, ACG发卡, and 异次元发卡.
 */
const PLATFORM_FIELD_MAPS = {
  'dujiao-next': {
    orderNo: ['order_sn', 'order_no', 'sn'],
    goodsKey: ['sku_code', 'goods_id', 'product_id', 'product_code'],
    siteId: ['site_id', 'store_id', 'tenant_id'],
    quantity: ['quantity', 'buy_amount', 'num'],
    contact: ['email', 'contact', 'account'],
    credentialPayload: ['credential_payload', 'info', 'other_ipu', 'remark'],
    lang: ['lang', 'locale']
  },
  dujiaoka: {
    orderNo: ['order_sn', 'out_trade_no', 'order_no'],
    goodsKey: ['goods_id', 'pid', 'sku'],
    siteId: ['site_id', 'app_id'],
    quantity: ['buy_amount', 'num', 'quantity'],
    contact: ['email', 'account'],
    credentialPayload: ['info', 'other_ipu', 'credential_payload'],
    lang: ['lang']
  },
  acg: {
    orderNo: ['trade_no', 'order_no', 'out_trade_no'],
    goodsKey: ['good_id', 'goods_id', 'commodity_id', 'sku'],
    siteId: ['site_id', 'merchant_id'],
    quantity: ['num', 'quantity'],
    contact: ['contact', 'email'],
    credentialPayload: ['widget', 'attach', 'credential_payload'],
    lang: ['lang']
  },
  yiciyuan: {
    orderNo: ['out_trade_no', 'trade_no', 'order_no'],
    goodsKey: ['commodity_id', 'card_id', 'sku', 'goods_id'],
    siteId: ['site_id', 'shop_id'],
    quantity: ['card_num', 'num', 'quantity'],
    contact: ['contact', 'email'],
    credentialPayload: ['secret', 'attach', 'credential_payload'],
    lang: ['lang']
  }
};

function pickFirst(obj, candidates) {
  for (const key of candidates) {
    const val = obj?.[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val;
    }
  }
  return null;
}

/**
 * Normalize inbound storefront payload into canonical order structure.
 */
export function normalizeStorefrontPayload(rawPayload, { defaultSiteId = 'store_default', platformHint = '' } = {}) {
  const payload = rawPayload && typeof rawPayload === 'object' ? rawPayload : {};
  const detectedPlatform =
    (platformHint && PLATFORM_FIELD_MAPS[platformHint] ? platformHint : null) ||
    (payload.platform && PLATFORM_FIELD_MAPS[payload.platform] ? payload.platform : null) ||
    (payload.commodity_id ? 'yiciyuan' : payload.good_id ? 'acg' : payload.other_ipu ? 'dujiaoka' : 'dujiao-next');

  const rules = PLATFORM_FIELD_MAPS[detectedPlatform];
  const orderNo = pickFirst(payload, [...rules.orderNo, 'order_sn', 'out_trade_no', 'trade_no', 'order_no']);
  const goodsKey = pickFirst(payload, [...rules.goodsKey, 'sku_code', 'goods_id', 'good_id', 'commodity_id', 'sku']);
  const siteId = String(pickFirst(payload, [...rules.siteId, 'site_id']) || defaultSiteId).trim();
  const rawQty = pickFirst(payload, [...rules.quantity, 'quantity', 'buy_amount', 'num']);
  const quantity = Math.max(1, Number.parseInt(String(rawQty ?? '1'), 10) || 1);
  const contact = pickFirst(payload, [...rules.contact, 'email', 'contact']) || '';
  const credentialPayload = pickFirst(payload, [...rules.credentialPayload, 'credential_payload']) || null;
  const lang = String(pickFirst(payload, [...rules.lang, 'lang']) || '').trim();

  return {
    platform: detectedPlatform,
    siteId,
    orderNo: orderNo ? String(orderNo).trim() : '',
    goodsKey: goodsKey !== null ? String(goodsKey).trim() : '',
    quantity,
    contact: String(contact).trim(),
    credentialPayload,
    lang
  };
}

/**
 * Parse raw HTTP request body from JSON or application/x-www-form-urlencoded without external deps.
 */
export function parseWebhookBody(rawBuffer, contentType = '') {
  const text = rawBuffer.toString('utf8').trim();
  if (!text) return {};
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(text).entries());
  }
  return JSON.parse(text);
}

/**
 * Resolve normalized goodsKey against skuMap object (supports exact key or sku_code direct match).
 */
export function resolveSkuMapping(skuMap, goodsKey) {
  if (!skuMap || !goodsKey) return null;
  if (skuMap[goodsKey]) return skuMap[goodsKey];
  for (const value of Object.values(skuMap)) {
    if (value && value.sku_code === goodsKey) {
      return value;
    }
  }
  return null;
}
