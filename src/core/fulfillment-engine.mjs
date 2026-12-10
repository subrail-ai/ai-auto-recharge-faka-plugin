import {
  NON_TERMINAL_ORDER_STATES,
  SubRailApiError,
  TERMINAL_ORDER_STATES,
  buildRedemptionUrl
} from './subrail-client.mjs';

/**
 * Shared crash-safe fulfillment engine used across Dujiao-Next, Digiseller, and Telegram Bot.
 * Strictly preserves deterministic Idempotency-Key across retries and never treats 202 as succeeded.
 */
export async function executeMappedFulfillment({
  store,
  client,
  orderKey,
  idempotencyKey,
  mapping,
  credentialPayload = null,
  lang = '',
  metadata = {}
}) {
  if (!mapping || !mapping.sku_code) {
    throw new SubRailApiError({
      status: 400,
      code: 'SKU_UNMAPPED_UPSTREAM',
      message: 'Store SKU is not mapped to any SubRail SKU.',
      retryable: false
    });
  }

  return store.withOrderLock(orderKey, async () => {
    const existing = await store.getOrder(orderKey);

    if (existing) {
      if (existing.idempotencyKey && existing.idempotencyKey !== idempotencyKey) {
        throw new SubRailApiError({
          status: 409,
          code: 'REQUEST_CONFLICT',
          message: 'Order already locked under a different Idempotency-Key; key rotation is forbidden.',
          retryable: false
        });
      }

      if (existing.state === 'succeeded') {
        return { deduped: true, idempotencyKey: existing.idempotencyKey, order: existing };
      }

      if (existing.state === 'reconciling_uncertain') {
        if (existing.subrailOrderId) {
          const polled = await safePollOrder(client, existing.subrailOrderId);
          if (polled) {
            const updated = await store.upsertOrder(orderKey, polled);
            return { deduped: true, polled: true, idempotencyKey: updated.idempotencyKey, order: updated };
          }
        }
        // Strictly refuse to auto-retry or rotate Idempotency-Key while read-only reconciliation runs
        return {
          deduped: true,
          actionRequired: 'WAIT_READ_ONLY_RECONCILIATION',
          idempotencyKey: existing.idempotencyKey,
          order: existing
        };
      }

      if (existing.state === 'awaiting_async_reconcile') {
        if (existing.subrailOrderId) {
          const polled = await safePollOrder(client, existing.subrailOrderId);
          if (polled) {
            const updated = await store.upsertOrder(orderKey, polled);
            return { deduped: true, polled: true, idempotencyKey: updated.idempotencyKey, order: updated };
          }
        }
        return {
          deduped: true,
          actionRequired: 'AWAITING_WEBHOOK_OR_POLL',
          idempotencyKey: existing.idempotencyKey,
          order: existing
        };
      }
    }

    // Gate on live GET /v1/catalog status === "operational" before calling write endpoints
    const check = await client.verifySkuOperational(mapping.sku_code);
    if (!check.operational) {
      const rejected = await store.upsertOrder(orderKey, {
        idempotencyKey,
        skuCode: mapping.sku_code,
        mode: mapping.mode || 'redemption',
        state: 'declined_zero_deduct',
        errorCode: check.reason,
        balanceDeductedMinor: 0,
        metadata
      });
      return {
        deduped: false,
        rejected: true,
        idempotencyKey,
        order: rejected
      };
    }

    const mode = mapping.mode || 'redemption';
    const effectiveLang = lang || mapping.lang || '';

    await store.upsertOrder(orderKey, {
      idempotencyKey,
      skuCode: mapping.sku_code,
      mode,
      state: 'in_flight',
      metadata
    });

    try {
      if (mode === 'redemption') {
        const res = await client.mintRedemption(
          {
            fulfillmentType: mapping.fulfillment_type || check.sku.fulfillment_type,
            skuCode: mapping.sku_code,
            hostedSkin: mapping.hosted_skin || 'kinetic_monolith',
            expiresInSeconds: mapping.expires_in_seconds || 86400
          },
          idempotencyKey
        );
        const token = res.data?.token || res.data?.redemption_token || res.data?.id || null;
        const rawUrl = res.data?.redemption_url || res.data?.url || (token ? `https://subrailapi.com/r/${token}` : null);
        const redemptionUrl = buildRedemptionUrl(rawUrl, effectiveLang);
        const saved = await store.upsertOrder(orderKey, {
          state: 'succeeded',
          httpStatus: res.status,
          subrailOrderId: res.data?.order_id || res.data?.id || null,
          redemptionToken: token,
          redemptionUrl,
          rawResponse: res.data
        });
        return { deduped: false, idempotencyKey, order: saved };
      }

      if (mode === 'direct_topup') {
        const res = await client.submitDirectFulfillment(
          {
            protocol: mapping.protocol || check.sku.protocol,
            skuCode: mapping.sku_code,
            credentialPayload: credentialPayload || mapping.default_credential_payload || '{}'
          },
          idempotencyKey
        );
        const subrailState = res.data?.status || res.data?.state || (res.status === 202 ? 'processing' : 'succeeded');
        const nextLocalState =
          res.status === 202 || NON_TERMINAL_ORDER_STATES.has(subrailState)
            ? subrailState === 'reconciling_uncertain'
              ? 'reconciling_uncertain'
              : 'awaiting_async_reconcile'
            : TERMINAL_ORDER_STATES.has(subrailState)
              ? subrailState
              : 'succeeded';
        const saved = await store.upsertOrder(orderKey, {
          state: nextLocalState,
          subrailState,
          httpStatus: res.status,
          subrailOrderId: res.data?.order_id || res.data?.id || null,
          autoCancelRenewalSupported: res.data?.auto_cancel_renewal_supported ?? check.sku.auto_cancel_renewal_supported,
          rawResponse: res.data
        });
        return { deduped: false, idempotencyKey, order: saved };
      }

      if (mode === 'inventory') {
        const res = await client.claimInventoryOrder({ skuCode: mapping.sku_code }, idempotencyKey);
        const saved = await store.upsertOrder(orderKey, {
          state: 'succeeded',
          httpStatus: res.status,
          subrailOrderId: res.data?.order_id || res.data?.id || null,
          deliveryItem: res.data?.item || res.data?.delivery || res.data,
          rawResponse: res.data
        });
        return { deduped: false, idempotencyKey, order: saved };
      }

      if (mode === 'disposable_card' || mode === 'recharge_pool') {
        const scene = mapping.scene || check.sku.protocol || 'cursor';
        const amountMinor = Number(mapping.amount_minor || check.sku.wholesale_minor || 2000);
        const activeCard = mode === 'recharge_pool' ? await store.getActiveCard(scene) : null;
        const maxAccountsPerCard = Number(mapping.max_accounts_per_card || 5);
        const canReuseActive =
          activeCard &&
          activeCard.card_id &&
          activeCard.recharged_count < maxAccountsPerCard &&
          Number(activeCard.limit_minor || 0) + amountMinor <= 200_000;

        if (canReuseActive) {
          const res = await client.rechargeCard(activeCard.card_id, { amountMinor }, idempotencyKey);
          if (res.status === 202 || res.data?.status === 'reconciling_uncertain') {
            const saved = await store.upsertOrder(orderKey, {
              state: 'reconciling_uncertain',
              httpStatus: res.status,
              cardId: activeCard.card_id,
              subrailOrderId: res.data?.order_id || null,
              note: 'Recharge entered read-only reconciliation; keep exact Idempotency-Key.',
              rawResponse: res.data
            });
            return { deduped: false, idempotencyKey, order: saved };
          }

          await store.setActiveCard(scene, {
            card_id: activeCard.card_id,
            recharged_count: activeCard.recharged_count + 1,
            limit_minor: res.data?.limit_minor ?? Number(activeCard.limit_minor || 0) + amountMinor
          });

          const saved = await store.upsertOrder(orderKey, {
            state: 'succeeded',
            httpStatus: res.status,
            cardId: activeCard.card_id,
            rechargedExistingCard: true,
            secondOpenFeeMinor: 0,
            rawResponse: res.data
          });
          return { deduped: false, idempotencyKey, order: saved };
        }

        const res = await client.issueDisposableCard(
          {
            scene,
            amountMinor,
            currency: 'USD',
            autoReclaimHours: mapping.auto_reclaim_hours || 72
          },
          idempotencyKey
        );

        if (res.status === 202 || res.data?.status === 'reconciling_uncertain') {
          const saved = await store.upsertOrder(orderKey, {
            state: 'reconciling_uncertain',
            httpStatus: res.status,
            subrailOrderId: res.data?.order_id || null,
            rawResponse: res.data
          });
          return { deduped: false, idempotencyKey, order: saved };
        }

        const issuedCardId = res.data?.card_id || res.data?.card?.id || res.data?.id || null;
        if (mode === 'recharge_pool' && issuedCardId) {
          await store.setActiveCard(scene, {
            card_id: issuedCardId,
            recharged_count: 1,
            limit_minor: res.data?.limit_minor ?? res.data?.card?.limit_minor ?? amountMinor
          });
        }

        const saved = await store.upsertOrder(orderKey, {
          state: 'succeeded',
          httpStatus: res.status,
          cardId: issuedCardId,
          subrailOrderId: res.data?.order_id || null,
          rechargedExistingCard: false,
          rawResponse: res.data
        });
        return { deduped: false, idempotencyKey, order: saved };
      }

      throw new SubRailApiError({
        status: 400,
        code: 'INVALID_REQUEST',
        message: `Unsupported fulfillment mode: ${mode}`,
        retryable: false
      });
    } catch (err) {
      if (err instanceof SubRailApiError) {
        const zeroDeductCodes = new Set([
          'INSUFFICIENT_BALANCE',
          'KEY_SPEND_LIMIT_EXCEEDED',
          'OUT_OF_STOCK_ZERO_DEDUCT',
          'PREFLIGHT_ALREADY_ACTIVE',
          'PREFLIGHT_CREDENTIAL_INVALID',
          'UPSTREAM_DECLINED',
          'UPSTREAM_REJECTED'
        ]);
        const nextState = zeroDeductCodes.has(err.code)
          ? 'declined_zero_deduct'
          : err.status >= 500 || err.status === 429
            ? 'reconciling_uncertain'
            : 'failed_terminal';
        const saved = await store.upsertOrder(orderKey, {
          state: nextState,
          errorCode: err.code,
          errorMessage: err.message,
          balanceDeductedMinor: err.balanceDeductedMinor,
          httpStatus: err.status
        });
        return { deduped: false, error: err, idempotencyKey, order: saved };
      }
      // Network error / AbortError timeout: preserve exact Idempotency-Key in reconciling_uncertain
      const saved = await store.upsertOrder(orderKey, {
        state: 'reconciling_uncertain',
        errorCode: 'NETWORK_TIMEOUT_UNCERTAIN',
        errorMessage: err?.message || 'Network timeout'
      });
      return { deduped: false, error: err, idempotencyKey, order: saved };
    }
  });
}

async function safePollOrder(client, subrailOrderId) {
  try {
    const res = await client.getOrder(subrailOrderId);
    const remoteState = res.data?.state || res.data?.status || null;
    if (!remoteState) return null;
    if (remoteState === 'succeeded') {
      return { state: 'succeeded', subrailState: remoteState, rawResponse: res.data };
    }
    if (TERMINAL_ORDER_STATES.has(remoteState)) {
      return { state: remoteState, subrailState: remoteState, rawResponse: res.data };
    }
    return {
      state: remoteState === 'reconciling_uncertain' ? 'reconciling_uncertain' : 'awaiting_async_reconcile',
      subrailState: remoteState,
      rawResponse: res.data
    };
  } catch {
    return null;
  }
}
