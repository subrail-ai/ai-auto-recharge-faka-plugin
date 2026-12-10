import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC_API_BASE = 'https://subrailapi.com/v1';

const SUGGESTED_RETAIL_MINOR = {
  GPT_PLUS_1M: 2390,
  CLD_PRO_1M: 3190,
  GEM_PRO_1M: 2990,
  GRK_SUPER_1M: 4290,
  AI_VCARD_CURSOR_20: 2690,
  AI_VCARD_MJ_30: 3890,
  AI_VCARD_WINDSURF_15: 2090,
  AI_VCARD_SUNO_10: 1490,
  INV_GPT_PLUS_ACC_1M: 1990,
  INV_PERPLEXITY_PRO_12M: 3990
};

function usd(minor) {
  return `$${(Number(minor || 0) / 100).toFixed(2)}`;
}

function pad(str, len) {
  const s = String(str);
  return s.length >= len ? s.slice(0, len) : s + ' '.repeat(len - s.length);
}

/**
 * Compute merchant profit rows from live operational catalog SKUs.
 */
export function buildProfitRows(catalogSkus = []) {
  const operational = catalogSkus.filter((s) => s.status === 'operational');
  const featuredOrder = Object.keys(SUGGESTED_RETAIL_MINOR);
  const selected = [];

  for (const code of featuredOrder) {
    const found = operational.find((s) => s.sku_code === code);
    if (found) selected.push(found);
  }
  if (selected.length === 0) {
    selected.push(...operational.slice(0, 8));
  }

  return selected.map((sku) => {
    const wholesale = Number(sku.wholesale_minor || 0);
    const isCard = sku.fulfillment_type === 'disposable_card';
    // 1 card powers 5 accounts via 0-fee active recharge: $2.60/5=$0.52 ($2.85/5=$0.57 for $30+), SVIP $1.10/5=$0.22
    const openFeeStdAmortized = isCard ? (wholesale >= 3000 ? 57 : 52) : 0;
    const openFeeSvipAmortized = isCard ? 22 : 0;
    const retail = SUGGESTED_RETAIL_MINOR[sku.sku_code] ?? Math.round(wholesale * 1.28);
    const stdMargin = retail - wholesale - openFeeStdAmortized;
    const svipMargin = retail - wholesale - openFeeSvipAmortized;

    return {
      sku_code: sku.sku_code,
      fulfillment_type: sku.fulfillment_type,
      wholesale_minor: wholesale,
      open_fee_std_amortized_minor: openFeeStdAmortized,
      open_fee_svip_amortized_minor: openFeeSvipAmortized,
      retail_minor: retail,
      std_margin_minor: stdMargin,
      svip_margin_minor: svipMargin,
      margin_pct_svip: retail > 0 ? Number(((svipMargin / retail) * 100).toFixed(1)) : 0
    };
  });
}

/**
 * Call live public SubRail endpoints without signup and print wholesale vs retail profit summary.
 */
export async function runDemoProfitCheck({
  apiBase = PUBLIC_API_BASE,
  fetchImpl = globalThis.fetch,
  log = console.log
} = {}) {
  const base = apiBase.replace(/\/+$/, '');

  const [catalogRes, vcardDryRes, directDryRes] = await Promise.all([
    fetchImpl(`${base}/catalog`),
    fetchImpl(`${base}/public/showcase-dry-run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'vcard_charge', scene: 'cursor' })
    }),
    fetchImpl(`${base}/public/showcase-dry-run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'direct_preflight', protocol: 'chatgpt' })
    })
  ]);

  if (!catalogRes.ok) {
    throw new Error(`GET /v1/catalog failed with HTTP ${catalogRes.status}`);
  }
  const catalog = await catalogRes.json();
  const vcardDry = vcardDryRes.ok ? await vcardDryRes.json() : null;
  const directDry = directDryRes.ok ? await directDryRes.json() : null;

  const skus = Array.isArray(catalog?.skus) ? catalog.skus : [];
  const operationalCount = skus.filter((s) => s.status === 'operational').length;
  const rows = buildProfitRows(skus);

  log('==============================================================================================');
  log('  SubRail Live Catalog & Profit Margin Dry-Run (No API Key Required)');
  log(`  Total Catalog SKUs: ${catalog.total ?? skus.length} | Operational Now: ${operationalCount}`);
  log('  USDT Deposit Fee: 0% (BEP20/TRC20) | Card Recharge Open Fee: $0.00 (1 card -> 5-6 accounts)');
  log('==============================================================================================');
  log(
    `${pad('SKU_CODE', 24)} ${pad('TYPE', 16)} ${pad('COST', 9)} ${pad('OPEN(STD/SVIP)', 15)} ${pad('RETAIL', 9)} ${pad('PROFIT(SVIP)', 15)}`
  );
  log('----------------------------------------------------------------------------------------------');

  for (const r of rows) {
    const openLabel =
      r.open_fee_std_amortized_minor > 0
        ? `${usd(r.open_fee_std_amortized_minor)}/${usd(r.open_fee_svip_amortized_minor)}`
        : '$0.00/$0.00';
    log(
      `${pad(r.sku_code, 24)} ${pad(r.fulfillment_type, 16)} ${pad(usd(r.wholesale_minor), 9)} ${pad(openLabel, 15)} ${pad(usd(r.retail_minor), 9)} ${pad(`${usd(r.svip_margin_minor)} (${r.margin_pct_svip}%)`, 15)}`
    );
  }

  log('----------------------------------------------------------------------------------------------');
  if (vcardDry) {
    log(
      `[Dry-Run 1] POST /v1/public/showcase-dry-run (vcard_charge: cursor) -> status=${vcardDry.status}, pan=${vcardDry.masked_pan}, domain=${vcardDry.strict_merchant_domain}, fx_buffer=${vcardDry.fx_buffer_pct}%, balance_deducted=${vcardDry.balance_deducted_minor}`
    );
  }
  if (directDry) {
    log(
      `[Dry-Run 2] POST /v1/public/showcase-dry-run (direct_preflight: chatgpt) -> http=${directDry.http_status}, state=${directDry.state}, preflight=${directDry.preflight}, auto_cancel_renewal=${directDry.auto_cancel_renewal_supported}, balance_deducted=${directDry.balance_deducted_minor}`
    );
  }
  log('');
  log('Next Step (30s): Claim $500 zero-deposit sandbox balance (no card required):');
  log('  -> https://subrailapi.com/console?ref=github_faka');
  log('  -> Peer referral bonus: net deposit >= $100 & spend >= $35 grants 30d Super SVIP / Mini VIP');

  return { catalog, operationalCount, rows, vcardDry, directDry };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  await runDemoProfitCheck();
}
