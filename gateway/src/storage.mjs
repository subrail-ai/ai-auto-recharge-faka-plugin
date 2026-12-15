import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

let cachedSqliteMod = null;
async function tryLoadNodeSqlite() {
  if (cachedSqliteMod !== null) return cachedSqliteMod;
  try {
    cachedSqliteMod = await import('node:sqlite');
  } catch {
    cachedSqliteMod = false;
  }
  return cachedSqliteMod;
}

export const DEMO_VOUCHERS = Object.freeze([
  {
    token: 'rdm_demo_chatgpt_direct',
    sku_code: 'GPT_PLUS_1M',
    sku_name: 'ChatGPT Plus 1-Month Direct Top-Up',
    sku_name_zh: 'ChatGPT Plus 直充',
    protocol: 'chatgpt',
    fulfillment_type: 'direct_topup',
    status: 'issued',
    credential_hint: '1-Click Session JSON (chatgpt.com/api/auth/session)',
    auto_cancel_renewal_supported: true,
    fx_buffer_pct: 8,
    strict_merchant_domain: 'chatgpt.com',
    expires_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
    notes: 'Supports zero-deduct offline preflight and sidecar renewal cancellation.'
  },
  {
    token: 'rdm_demo_claude_manual',
    sku_code: 'CLD_PRO_1M',
    sku_name: 'Claude Pro 1-Month Direct Top-Up',
    sku_name_zh: 'Claude Pro 直充',
    protocol: 'claude',
    fulfillment_type: 'direct_topup',
    status: 'issued',
    credential_hint: 'Cookie-Editor JSON Export or sessionKey',
    auto_cancel_renewal_supported: false,
    fx_buffer_pct: 10,
    strict_merchant_domain: 'claude.ai',
    expires_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
    notes: 'Honest platform boundary: manual renewal cancellation reminder shown after activation.'
  },
  {
    token: 'rdm_demo_gemini_pro',
    sku_code: 'GEM_PRO_1M',
    sku_name: 'Gemini AI Pro 1-Month Direct Top-Up',
    sku_name_zh: 'Gemini Pro 直充',
    protocol: 'gemini',
    fulfillment_type: 'direct_topup',
    status: 'issued',
    credential_hint: 'Google Cookie JSON (<=256KB auto-trimmed)',
    auto_cancel_renewal_supported: true,
    fx_buffer_pct: 8,
    strict_merchant_domain: 'gemini.google.com',
    expires_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
    notes: 'Automatically prunes non-Google cookies <= 256KB and arms sidecar renewal cancellation.'
  },
  {
    token: 'rdm_demo_grok_super',
    sku_code: 'GRK_SUPER_1M',
    sku_name: 'SuperGrok 1-Month Direct Top-Up',
    sku_name_zh: 'SuperGrok 直充',
    protocol: 'grok',
    fulfillment_type: 'direct_topup',
    status: 'issued',
    credential_hint: 'Grok Cookie-Editor JSON or sso cookie',
    auto_cancel_renewal_supported: true,
    fx_buffer_pct: 8,
    strict_merchant_domain: 'grok.com',
    expires_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
    notes: 'Supports Cookie-Editor JSON export with offline preflight and sidecar renewal cancellation.'
  },
  {
    token: 'rdm_demo_cursor_card72h',
    sku_code: 'AI_VCARD_CURSOR_20',
    sku_name: 'Cursor Pro Merchant-Locked Virtual Card ($20)',
    sku_name_zh: 'Cursor 专用虚拟卡',
    protocol: 'cursor',
    fulfillment_type: 'virtual_card_72h',
    status: 'issued',
    credential_hint: 'No account password required (Click to issue locked card)',
    auto_cancel_renewal_supported: true,
    fx_buffer_pct: 10,
    face_value_usd: 20,
    authorized_limit_usd: 22,
    strict_merchant_domain: 'cursor.com',
    expires_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
    notes: 'Locked to cursor.com with +10% tax/FX cushion; recharge at $0 fee and close anytime to refund unused balance.'
  }
]);

const DEFAULT_DEMO_CARDS = Object.freeze([
  {
    id: 'lcard_demo_cursor_01',
    bin_mask: '4000-····',
    masked_pan: '4000-····-····-4821',
    demo_pan: '4000-8420-1900-4821',
    exp_month: '12',
    exp_year: '2029',
    cvc: '842',
    cardholder_name: 'ETHAN CARTER',
    billing_zip: '97201',
    billing_address: '1200 SW Morrison St, Portland, OR 97201, US',
    merchant_lock: 'cursor.com',
    currency: 'USD',
    balance_minor: 2200,
    max_uses: 6,
    uses: 0,
    status: 'active'
  },
  {
    id: 'lcard_demo_midjourney_02',
    bin_mask: '5100-····',
    masked_pan: '5100-····-····-9914',
    demo_pan: '5100-0000-0000-9914',
    exp_month: '09',
    exp_year: '2029',
    cvc: '319',
    cardholder_name: 'SOPHIA BENNETT',
    billing_zip: '97201',
    billing_address: '1200 SW Morrison St, Portland, OR 97201, US',
    merchant_lock: 'midjourney.com',
    currency: 'USD',
    balance_minor: 3300,
    max_uses: 5,
    uses: 0,
    status: 'active'
  }
]);

function clone(obj) {
  return obj === undefined ? undefined : JSON.parse(JSON.stringify(obj));
}

/**
 * Unified self-hosted gateway storage backed by Node's built-in `node:sqlite`
 * when available (Node >= 22.5) with transparent atomic JSON fallback (Node 20+).
 */
export class GatewayStorage {
  constructor({ dbPath = null, seedDemo = true, brandName = 'Verified Access' } = {}) {
    this.dbPath = dbPath ? path.resolve(dbPath) : null;
    this.seedDemo = seedDemo;
    this.brandName = brandName;
    this.engine = 'memory';
    this.db = null;
    this.locks = new Map();
    this.state = {
      vouchers: new Map(),
      localCards: new Map(),
      manualQueue: new Map(),
      idempotency: new Map()
    };
    this.initPromise = null;
  }

  async init() {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      if (this.dbPath) {
        await fs.mkdir(path.dirname(this.dbPath), { recursive: true });
        const sqliteMod = await tryLoadNodeSqlite();
        if (sqliteMod && typeof sqliteMod.DatabaseSync === 'function') {
          this.db = new sqliteMod.DatabaseSync(this.dbPath);
          this.engine = 'sqlite';
          this.db.exec(`
            PRAGMA journal_mode = WAL;
            CREATE TABLE IF NOT EXISTS vouchers (
              token TEXT PRIMARY KEY,
              sku_code TEXT NOT NULL,
              protocol TEXT NOT NULL,
              fulfillment_type TEXT NOT NULL,
              status TEXT NOT NULL,
              data_json TEXT NOT NULL,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS local_cards (
              id TEXT PRIMARY KEY,
              merchant_lock TEXT NOT NULL,
              status TEXT NOT NULL,
              uses INTEGER NOT NULL DEFAULT 0,
              max_uses INTEGER NOT NULL DEFAULT 6,
              data_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS manual_queue (
              id TEXT PRIMARY KEY,
              token TEXT NOT NULL,
              status TEXT NOT NULL,
              data_json TEXT NOT NULL,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS idempotency_keys (
              idem_key TEXT PRIMARY KEY,
              response_json TEXT NOT NULL,
              created_at TEXT NOT NULL
            );
          `);
        } else {
          this.engine = 'json-file';
          try {
            const raw = await fs.readFile(this.dbPath, 'utf8');
            const parsed = JSON.parse(raw);
            for (const [k, v] of parsed.vouchers || []) this.state.vouchers.set(k, v);
            for (const [k, v] of parsed.localCards || []) this.state.localCards.set(k, v);
            for (const [k, v] of parsed.manualQueue || []) this.state.manualQueue.set(k, v);
            for (const [k, v] of parsed.idempotency || []) this.state.idempotency.set(k, v);
          } catch (err) {
            if (err?.code !== 'ENOENT') throw err;
          }
        }
      }

      if (this.seedDemo) {
        for (const v of DEMO_VOUCHERS) {
          const existing = await this._getVoucherUnchecked(v.token);
          if (!existing || existing.credential_hint !== v.credential_hint || existing.sku_name_zh !== v.sku_name_zh) {
            await this._putVoucherUnchecked({
              ...clone(v),
              brand_name: existing?.brand_name || this.brandName,
              created_at: existing?.created_at || new Date().toISOString(),
              updated_at: new Date().toISOString(),
              result: existing?.result || null
            });
          }
        }
        for (const c of DEFAULT_DEMO_CARDS) {
          const existingCard = await this._getLocalCardUnchecked(c.id);
          if (!existingCard || !existingCard.cardholder_name || Number(existingCard.uses || 0) >= Number(existingCard.max_uses || 6)) {
            await this._putLocalCardUnchecked(clone(c));
          }
        }
      }
      return this;
    })().catch((err) => {
      this.initPromise = null;
      throw err;
    });
    return this.initPromise;
  }

  async withLock(key, taskFn) {
    const k = String(key || 'global');
    const prev = this.locks.get(k) || Promise.resolve();
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const tail = prev.then(() => gate);
    this.locks.set(k, tail);
    await prev;
    try {
      return await taskFn();
    } finally {
      release();
      if (this.locks.get(k) === tail) {
        this.locks.delete(k);
      }
    }
  }

  async persistJson() {
    if (this.engine !== 'json-file' || !this.dbPath) return;
    const payload = {
      vouchers: Array.from(this.state.vouchers.entries()),
      localCards: Array.from(this.state.localCards.entries()),
      manualQueue: Array.from(this.state.manualQueue.entries()),
      idempotency: Array.from(this.state.idempotency.entries())
    };
    const tmp = `${this.dbPath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(payload, null, 2), 'utf8');
    await fs.rename(tmp, this.dbPath);
  }

  async _getVoucherUnchecked(token) {
    const key = String(token || '').trim();
    if (!key) return null;
    if (this.engine === 'sqlite') {
      const row = this.db.prepare('SELECT data_json FROM vouchers WHERE token = ?').get(key);
      return row ? JSON.parse(row.data_json) : null;
    }
    return clone(this.state.vouchers.get(key) || null);
  }

  async getVoucher(token) {
    await this.init();
    return this._getVoucherUnchecked(token);
  }

  async _putVoucherUnchecked(voucher) {
    const now = new Date().toISOString();
    const record = {
      ...clone(voucher),
      created_at: voucher.created_at || now,
      updated_at: now
    };
    if (this.engine === 'sqlite') {
      this.db
        .prepare(
          `INSERT INTO vouchers (token, sku_code, protocol, fulfillment_type, status, data_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(token) DO UPDATE SET
             sku_code = excluded.sku_code,
             protocol = excluded.protocol,
             fulfillment_type = excluded.fulfillment_type,
             status = excluded.status,
             data_json = excluded.data_json,
             updated_at = excluded.updated_at`
        )
        .run(
          record.token,
          record.sku_code,
          record.protocol,
          record.fulfillment_type,
          record.status,
          JSON.stringify(record),
          record.created_at,
          record.updated_at
        );
    } else {
      this.state.vouchers.set(record.token, record);
      await this.persistJson();
    }
    return clone(record);
  }

  async putVoucher(voucher) {
    await this.init();
    return this._putVoucherUnchecked(voucher);
  }

  async mintVoucher(input = {}) {
    const token = input.token || `rdm_${crypto.randomBytes(8).toString('hex')}`;
    return this.putVoucher({
      token,
      sku_code: input.sku_code || 'GPT_PLUS_1M',
      sku_name: input.sku_name || 'AI Subscription Direct Top-Up',
      sku_name_zh: input.sku_name_zh || input.sku_name || 'AI 订阅核销券',
      protocol: input.protocol || 'chatgpt',
      fulfillment_type: input.fulfillment_type || 'direct_topup',
      status: 'issued',
      credential_hint: input.credential_hint || 'Session JSON',
      auto_cancel_renewal_supported: input.auto_cancel_renewal_supported !== false,
      fx_buffer_pct: Number(input.fx_buffer_pct ?? 8),
      strict_merchant_domain: input.strict_merchant_domain || '',
      brand_name: input.brand_name || this.brandName,
      expires_at: input.expires_at || new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
      result: null
    });
  }

  async listDemoVouchers() {
    await this.init();
    const out = [];
    for (const d of DEMO_VOUCHERS) {
      const current = await this.getVoucher(d.token);
      if (current) out.push(current);
    }
    return out;
  }

  async _getLocalCardUnchecked(id) {
    if (this.engine === 'sqlite') {
      const row = this.db.prepare('SELECT data_json FROM local_cards WHERE id = ?').get(id);
      return row ? JSON.parse(row.data_json) : null;
    }
    return clone(this.state.localCards.get(id) || null);
  }

  async getLocalCard(id) {
    await this.init();
    return this._getLocalCardUnchecked(id);
  }

  async _putLocalCardUnchecked(card) {
    const record = clone(card);
    if (this.engine === 'sqlite') {
      this.db
        .prepare(
          `INSERT INTO local_cards (id, merchant_lock, status, uses, max_uses, data_json)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             merchant_lock = excluded.merchant_lock,
             status = excluded.status,
             uses = excluded.uses,
             max_uses = excluded.max_uses,
             data_json = excluded.data_json`
        )
        .run(
          record.id,
          record.merchant_lock || '',
          record.status || 'active',
          Number(record.uses || 0),
          Number(record.max_uses || 6),
          JSON.stringify(record)
        );
    } else {
      this.state.localCards.set(record.id, record);
      await this.persistJson();
    }
    return clone(record);
  }

  async putLocalCard(card) {
    await this.init();
    return this._putLocalCardUnchecked(card);
  }

  async allocateLocalCard(merchantDomain, { isDemo = false } = {}) {
    await this.init();
    return this.withLock('local_card_pool', async () => {
      let cards = [];
      if (this.engine === 'sqlite') {
        const rows = this.db.prepare("SELECT data_json FROM local_cards WHERE status = 'active'").all();
        cards = rows.map((r) => JSON.parse(r.data_json));
      } else {
        cards = Array.from(this.state.localCards.values()).filter((c) => c.status === 'active');
      }
      const cleanDomain = String(merchantDomain || '').trim().toLowerCase();
      const match = cleanDomain
        ? cards.find((c) => (isDemo || c.uses < c.max_uses) && (String(c.merchant_lock || '').toLowerCase() === cleanDomain || c.merchant_lock === '*'))
        : cards.find((c) => isDemo || c.uses < c.max_uses);
      if (!match) return null;
      if (isDemo) {
        const demoCard = clone(match);
        demoCard.uses = Math.min(Number(demoCard.max_uses || 6), Math.max(1, Number(demoCard.uses || 0) + 1));
        return demoCard;
      }
      match.uses = Number(match.uses || 0) + 1;
      await this.putLocalCard(match);
      return clone(match);
    });
  }

  async enqueueManualTask(task) {
    await this.init();
    const record = {
      id: task.id || `mq_${crypto.randomBytes(6).toString('hex')}`,
      token: task.token,
      status: task.status || 'queued_for_operator',
      created_at: new Date().toISOString(),
      ...clone(task)
    };
    if (this.engine === 'sqlite') {
      this.db
        .prepare('INSERT OR REPLACE INTO manual_queue (id, token, status, data_json, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(record.id, record.token, record.status, JSON.stringify(record), record.created_at);
    } else {
      this.state.manualQueue.set(record.id, record);
      await this.persistJson();
    }
    return clone(record);
  }

  async getIdempotency(key) {
    await this.init();
    if (!key) return null;
    if (this.engine === 'sqlite') {
      const row = this.db.prepare('SELECT response_json FROM idempotency_keys WHERE idem_key = ?').get(key);
      return row ? JSON.parse(row.response_json) : null;
    }
    return clone(this.state.idempotency.get(key) || null);
  }

  async saveIdempotency(key, response) {
    await this.init();
    const now = new Date().toISOString();
    if (this.engine === 'sqlite') {
      this.db
        .prepare('INSERT OR IGNORE INTO idempotency_keys (idem_key, response_json, created_at) VALUES (?, ?, ?)')
        .run(key, JSON.stringify(response), now);
    } else if (!this.state.idempotency.has(key)) {
      this.state.idempotency.set(key, clone(response));
      await this.persistJson();
    }
    return clone(response);
  }

  close() {
    if (this.db && typeof this.db.close === 'function') {
      this.db.close();
      this.db = null;
    }
  }
}
