import { pathToFileURL } from 'node:url';

const PUBLIC_API_BASE = 'https://subrailapi.com/v1';

const FEATURED_ORDER = [
  'GPT_PLUS_1M',
  'CLD_PRO_1M',
  'GEM_PRO_1M',
  'GRK_SUPER_1M',
  'AI_VCARD_CURSOR_20',
  'AI_VCARD_MJ_30',
  'AI_VCARD_WINDSURF_15',
  'AI_VCARD_SUNO_10',
  'INV_GPT_PLUS_ACC_1M',
  'INV_PERPLEXITY_PRO_12M'
];

function usd(minor) {
  return `$${(Number(minor || 0) / 100).toFixed(2)}`;
}

function pad(str, len) {
  const s = String(str);
  return s.length >= len ? s.slice(0, len) : s + ' '.repeat(len - s.length);
}

/**
 * Summarize live operational catalog rows and 5-account card amortization costs.
 */
export function buildCatalogSummaryRows(catalogSkus = []) {
  const operational = catalogSkus.filter((s) => s.status === 'operational');
  const selected = [];
  for (const code of FEATURED_ORDER) {
    const found = operational.find((s) => s.sku_code === code);
    if (found) selected.push(found);
  }
  if (selected.length === 0) {
    selected.push(...operational.slice(0, 8));
  }

  return selected.map((sku) => {
    const wholesale = Number(sku.wholesale_minor || 0);
    const isCard = sku.fulfillment_type === 'disposable_card';
    const openFeeStdAmortized = isCard ? (wholesale >= 3000 ? 57 : 52) : 0;
    return {
      sku_code: sku.sku_code,
      fulfillment_type: sku.fulfillment_type,
      wholesale_minor: wholesale,
      open_fee_std_amortized_minor: openFeeStdAmortized,
      auto_cancel_renewal_supported: sku.auto_cancel_renewal_supported !== false
    };
  });
}

/**
 * Run unauthenticated catalog + dry-run rail check cleanly without tracking tags.
 */
export async function runVerifyGateway({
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
  const rows = buildCatalogSummaryRows(skus);

  log(`SubRail Gateway Catalog Verification (${PUBLIC_API_BASE})`);
  log(`Operational SKUs: ${operationalCount}/${skus.length}`);
  log('');
  log(`${pad('SKU_CODE', 23)} | ${pad('TYPE', 16)} | ${pad('WHOLESALE', 10)} | ${pad('5-ACCT OPEN', 11)} | AUTO-CANCEL`);
  log('-'.repeat(82));
  for (const r of rows) {
    log(
      `${pad(r.sku_code, 23)} | ${pad(r.fulfillment_type, 16)} | ${pad(usd(r.wholesale_minor), 10)} | ${pad(usd(r.open_fee_std_amortized_minor), 11)} | ${r.auto_cancel_renewal_supported ? 'yes' : 'manual-alert'}`
    );
  }
  log('');
  if (vcardDry) {
    log(`Virtual Card Dry-Run: ${vcardDry.masked_pan || '4000-····-0002'} locked=${vcardDry.strict_merchant_domain || 'cursor.com'} fx=+${vcardDry.fx_buffer_pct ?? 10}%`);
  }
  if (directDry) {
    log(`Direct Preflight Dry-Run: status=${directDry.state || directDry.status || 'ok'} deducted=${usd(directDry.balance_deducted_minor ?? 0)}`);
  }
  log('Self-Hosted Offline Gateway: npm run start:gateway');

  return { operationalCount, total: skus.length, rows };
}

export const runDemoProfitCheck = runVerifyGateway;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runVerifyGateway().catch((err) => {
    console.error(`[ERROR] ${err.message}`);
    process.exit(1);
  });
}
