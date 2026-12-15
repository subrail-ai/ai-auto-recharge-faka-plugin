import crypto from 'node:crypto';
import { validateCredentialOffline } from './preflight.mjs';
import { SubRailClient } from '../../src/core/subrail-client.mjs';

/**
 * ManualQueueProvider: 100% offline self-hosted provider requiring zero API keys.
 * Validates buyer credentials via offline preflight, records idempotent queue entries
 * in local storage, or returns immediate deterministic preview data for demo tokens.
 */
export class ManualQueueProvider {
  constructor({ storage, simulateDemoInstant = true } = {}) {
    this.name = 'manual_queue';
    this.storage = storage;
    this.simulateDemoInstant = simulateDemoInstant;
  }

  async health() {
    return { ok: true, provider: this.name, mode: 'offline_self_hosted', requires_api_key: false };
  }

  async preflight({ protocol, credentialPayload, simulateAlreadyActive = false }) {
    return validateCredentialOffline(protocol, credentialPayload, { simulateAlreadyActive });
  }

  async fulfill({ voucher, credentialPayload, simulateAlreadyActive = false, idempotencyKey }) {
    const pre = await this.preflight({
      protocol: voucher.protocol,
      credentialPayload,
      simulateAlreadyActive
    });

    if (!pre.ok) {
      return {
        ok: false,
        status: 422,
        code: pre.code,
        message: pre.summary,
        balance_deducted_minor: 0,
        preflight: pre
      };
    }

    const isDemo = String(voucher.token || '').startsWith('rdm_demo_');
    const task = await this.storage.enqueueManualTask({
      token: voucher.token,
      sku_code: voucher.sku_code,
      protocol: voucher.protocol,
      fulfillment_type: voucher.fulfillment_type,
      redacted_credential: pre.redacted_preview,
      idempotency_key: idempotencyKey,
      status: isDemo && this.simulateDemoInstant ? 'demo_completed' : 'queued_for_operator'
    });

    if (isDemo && this.simulateDemoInstant) {
      return {
        ok: true,
        status: 200,
        state: 'succeeded',
        provider: this.name,
        order_id: task.id,
        fulfillment_type: 'direct_topup',
        auto_cancel_renewal_supported: pre.auto_cancel_renewal_supported,
        manual_cancel_required: !pre.auto_cancel_renewal_supported,
        summary:
          pre.auto_cancel_renewal_supported
            ? 'Direct fulfillment verified cleanly (offline self-hosted demo mode).'
            : 'Subscription verified (offline demo mode). Manual renewal cancel reminder issued.',
        preflight: pre,
        receipt: {
          queue_id: task.id,
          redacted_credential: pre.redacted_preview,
          completed_at: new Date().toISOString()
        }
      };
    }

    return {
      ok: true,
      status: 202,
      state: 'queued_for_operator',
      provider: this.name,
      order_id: task.id,
      fulfillment_type: 'direct_topup',
      auto_cancel_renewal_supported: pre.auto_cancel_renewal_supported,
      manual_cancel_required: !pre.auto_cancel_renewal_supported,
      summary: 'Credential passed offline preflight and entered your self-hosted fulfillment queue.',
      preflight: pre,
      receipt: {
        queue_id: task.id,
        redacted_credential: pre.redacted_preview,
        queued_at: task.created_at
      }
    };
  }
}

/**
 * LocalCardPoolProvider: Issues merchant-locked virtual cards from the local self-hosted
 * `local_cards` table with max_uses reuse caps and zero external network dependency.
 */
export class LocalCardPoolProvider {
  constructor({ storage, simulateDemoInstant = true } = {}) {
    this.name = 'local_card_pool';
    this.storage = storage;
    this.simulateDemoInstant = simulateDemoInstant;
  }

  async health() {
    return { ok: true, provider: this.name, mode: 'offline_local_cards', requires_api_key: false };
  }

  async preflight({ protocol }) {
    return validateCredentialOffline(protocol, '');
  }

  async fulfill({ voucher, credentialPayload, simulateAlreadyActive = false, idempotencyKey }) {
    if (voucher.fulfillment_type !== 'virtual_card_72h' && voucher.fulfillment_type !== 'disposable_card') {
      const manualFallback = new ManualQueueProvider({ storage: this.storage, simulateDemoInstant: this.simulateDemoInstant });
      return manualFallback.fulfill({ voucher, credentialPayload, simulateAlreadyActive, idempotencyKey });
    }

    const isDemo = String(voucher.token || '').startsWith('rdm_demo_');
    const allocated = await this.storage.allocateLocalCard(voucher.strict_merchant_domain || '', { isDemo });
    if (!allocated) {
      return {
        ok: false,
        status: 409,
        code: 'LOCAL_CARD_POOL_EMPTY',
        message: 'No virtual card quota is currently available for this product. Please contact merchant support.',
        balance_deducted_minor: 0
      };
    }

    return {
      ok: true,
      status: 200,
      state: 'succeeded',
      provider: this.name,
      order_id: `lcord_${crypto.randomBytes(6).toString('hex')}`,
      fulfillment_type: 'virtual_card_72h',
      auto_cancel_renewal_supported: true,
      card: {
        card_id: allocated.id,
        masked_pan: allocated.masked_pan,
        pan: allocated.demo_pan || allocated.pan || allocated.masked_pan,
        exp_month: allocated.exp_month,
        exp_year: allocated.exp_year,
        cvc: allocated.cvc,
        cardholder_name: allocated.cardholder_name || 'ETHAN CARTER',
        billing_zip: allocated.billing_zip || '97201',
        billing_address: allocated.billing_address || '1200 SW Morrison St, Portland, OR 97201, US',
        billing_country: 'US',
        otp_code: allocated.last_otp_code || null,
        otp_status: allocated.last_otp_code ? 'ready' : 'none',
        merchant_lock: allocated.merchant_lock || voucher.strict_merchant_domain || 'cursor.com',
        currency: allocated.currency || 'USD',
        balance_usd: ((allocated.balance_minor || 2200) / 100).toFixed(2),
        fx_buffer_pct: voucher.fx_buffer_pct || 10,
        expires_at: voucher.expires_at,
        reusable_quota: `${allocated.uses}/${allocated.max_uses} uses`,
        is_demo_card: String(voucher.token || '').startsWith('rdm_demo_')
      },
      summary: `Merchant-locked virtual card assigned (${allocated.merchant_lock}).`
    };
  }
}

/**
 * SubRailCloudProvider: Drop-in cloud rail adapter activated via 1-line .env
 * (`FULFILLMENT_PROVIDER=subrail` + `SUBRAIL_API_KEY=sk_test_*` or `sk_live_*`).
 */
export class SubRailCloudProvider {
  constructor({ client = null, apiKey = process.env.SUBRAIL_API_KEY || '', baseUrl = process.env.SUBRAIL_BASE_URL || '' } = {}) {
    this.name = 'subrail_cloud';
    this.client = client || new SubRailClient({ apiKey, baseUrl: baseUrl || undefined });
  }

  async health() {
    return {
      ok: Boolean(this.client.apiKey),
      provider: this.name,
      mode: this.client.baseUrl.includes('sandbox') ? 'sandbox_cloud' : 'live_cloud',
      base_url: this.client.baseUrl,
      requires_api_key: true
    };
  }

  async preflight({ protocol, credentialPayload, simulateAlreadyActive = false }) {
    return validateCredentialOffline(protocol, credentialPayload, { simulateAlreadyActive });
  }

  async fulfill({ voucher, credentialPayload, simulateAlreadyActive = false, idempotencyKey }) {
    const pre = await this.preflight({
      protocol: voucher.protocol,
      credentialPayload,
      simulateAlreadyActive
    });
    if (!pre.ok) {
      return {
        ok: false,
        status: 422,
        code: pre.code,
        message: pre.summary,
        balance_deducted_minor: 0,
        preflight: pre
      };
    }

    if (voucher.fulfillment_type === 'virtual_card_72h' || voucher.fulfillment_type === 'disposable_card') {
      const res = await this.client.issueVirtualCard(
        {
          skuCode: voucher.sku_code,
          amountMinor: Number(voucher.face_value_usd || 20) * 100,
          merchantLockDomain: voucher.strict_merchant_domain || 'cursor.com'
        },
        idempotencyKey
      );
      return {
        ok: true,
        status: res.status,
        state: res.status === 202 ? 'reconciling_uncertain' : 'succeeded',
        provider: this.name,
        order_id: res.data?.order_id || res.data?.id || idempotencyKey,
        fulfillment_type: 'virtual_card_72h',
        auto_cancel_renewal_supported: true,
        card: res.data?.card || res.data,
        preflight: pre
      };
    }

    const normalizedCred = pre.normalized_credential || credentialPayload;
    const res = await this.client.submitDirectFulfillment(
      {
        skuCode: voucher.sku_code,
        credentialPayload: normalizedCred,
        simulateAlreadyActive
      },
      idempotencyKey
    );
    return {
      ok: true,
      status: res.status,
      state: res.status === 202 ? 'awaiting_async_reconcile' : 'succeeded',
      provider: this.name,
      order_id: res.data?.order_id || res.data?.id || idempotencyKey,
      fulfillment_type: 'direct_topup',
      auto_cancel_renewal_supported: res.data?.auto_cancel_renewal_supported !== false,
      receipt: res.data,
      preflight: pre
    };
  }
}

export function createProviderRegistry({ storage, providerName = process.env.FULFILLMENT_PROVIDER || 'manual', subrailClient = null } = {}) {
  const manual = new ManualQueueProvider({ storage });
  const localCard = new LocalCardPoolProvider({ storage });
  const subrail = new SubRailCloudProvider({ client: subrailClient });

  const normalized = String(providerName || 'manual').trim().toLowerCase();
  const active = normalized === 'subrail' ? subrail : normalized === 'local_card' ? localCard : manual;

  return {
    activeName: active.name,
    active,
    manual,
    localCard,
    subrail,
    selectForVoucher(voucher, overrideName = '') {
      const explicit = String(overrideName || '').trim().toLowerCase();
      if (explicit === 'subrail') return subrail;
      if (explicit === 'local_card') return localCard;
      if (explicit === 'manual') return manual;
      if (normalized === 'subrail') return subrail;
      if (voucher?.fulfillment_type === 'virtual_card_72h' || voucher?.fulfillment_type === 'disposable_card') {
        return localCard;
      }
      return active;
    }
  };
}
