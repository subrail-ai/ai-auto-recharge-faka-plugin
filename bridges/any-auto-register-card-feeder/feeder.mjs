#!/usr/bin/env node
/**
 * Any-Auto-Register Card Pool Bridge
 * Populates compatible `cards` rows (`number, exp_month, exp_year, cvc, name, brand, source, max_uses, uses, note`)
 * into `cards.db` using Node built-in `node:sqlite` (with dry-run JSON fallback) and local spend caps.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { SubRailClient } from '../../src/core/subrail-client.mjs';

const CARDS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT NOT NULL,
  exp_month TEXT NOT NULL,
  exp_year TEXT NOT NULL,
  cvc TEXT NOT NULL,
  name TEXT DEFAULT '',
  brand TEXT DEFAULT '',
  source TEXT DEFAULT '',
  max_uses INTEGER DEFAULT 10,
  uses INTEGER DEFAULT 0,
  note TEXT DEFAULT ''
);`;

async function openSqlite(dbPath) {
  try {
    const sqlite = await import('node:sqlite');
    await fs.mkdir(path.dirname(path.resolve(dbPath)), { recursive: true });
    const db = new sqlite.DatabaseSync(path.resolve(dbPath));
    db.exec(CARDS_SCHEMA_SQL);
    return db;
  } catch {
    return null;
  }
}

/**
 * Provision or dry-run insert one card entry into any-auto-register's `cards.db`.
 */
export async function feedCardToStore({
  dbPath,
  provider = 'local',
  skuCode = 'AI_VCARD_CURSOR_20',
  amountUsd = 20,
  maxSpendUsd = 50,
  merchantDomain = 'chatgpt.com',
  maxUses = 5,
  dryRun = true,
  subrailApiKey = process.env.SUBRAIL_API_KEY || '',
  subrailBaseUrl = process.env.SUBRAIL_BASE_URL || ''
} = {}) {
  if (Number(amountUsd) > Number(maxSpendUsd)) {
    throw new Error(`SPEND_CAP_EXCEEDED: Requested $${amountUsd} exceeds local --max-spend-usd $${maxSpendUsd} guardrail.`);
  }

  let cardEntry;
  if (dryRun || provider !== 'subrail') {
    cardEntry = {
      number: '4000000000000002',
      exp_month: '12',
      exp_year: '30',
      cvc: '123',
      name: 'PASSRAIL DRYRUN',
      brand: 'visa',
      source: dryRun ? 'subrail_dry_run' : 'local_fixture',
      max_uses: Number(maxUses || 5),
      uses: 0,
      note: `merchant_lock=${merchantDomain}; amount=$${amountUsd}`
    };
  } else {
    const client = new SubRailClient({ apiKey: subrailApiKey, baseUrl: subrailBaseUrl || undefined });
    const idemKey = `aar_${crypto.randomUUID()}`;
    const res = await client.issueVirtualCard(
      {
        skuCode,
        amountMinor: Math.round(Number(amountUsd) * 100),
        merchantLockDomain: merchantDomain
      },
      idemKey
    );
    const card = res.data?.card || res.data || {};
    cardEntry = {
      number: String(card.pan || card.number || card.masked_pan || ''),
      exp_month: String(card.exp_month || '12'),
      exp_year: String(card.exp_year || '30').slice(-2),
      cvc: String(card.cvc || '000'),
      name: String(card.cardholder_name || 'AI SUBSCRIPTION'),
      brand: String(card.brand || 'visa').toLowerCase(),
      source: 'subrail_v1',
      max_uses: Number(maxUses || 5),
      uses: 0,
      note: `order=${res.data?.order_id || idemKey}; merchant_lock=${merchantDomain}`
    };
  }

  let insertedId = null;
  let storageMode = 'memory-dry-run';
  if (dbPath && !dryRun) {
    const db = await openSqlite(dbPath);
    if (db) {
      storageMode = 'sqlite';
      const stmt = db.prepare(
        `INSERT INTO cards (number, exp_month, exp_year, cvc, name, brand, source, max_uses, uses, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const res = stmt.run(
        cardEntry.number,
        cardEntry.exp_month,
        cardEntry.exp_year,
        cardEntry.cvc,
        cardEntry.name,
        cardEntry.brand,
        cardEntry.source,
        cardEntry.max_uses,
        cardEntry.uses,
        cardEntry.note
      );
      insertedId = Number(res.lastInsertRowid);
      db.close();
    }
  } else if (dbPath && dryRun) {
    const db = await openSqlite(dbPath);
    if (db) {
      storageMode = 'sqlite-schema-verified';
      db.close();
    }
  }

  return {
    ok: true,
    dry_run: Boolean(dryRun),
    storage_mode: storageMode,
    inserted_id: insertedId,
    card_summary: {
      masked_number: `${cardEntry.number.slice(0, 4)}-****-${cardEntry.number.slice(-4)}`,
      brand: cardEntry.brand,
      source: cardEntry.source,
      max_uses: cardEntry.max_uses,
      note: cardEntry.note
    }
  };
}

function parseArgs(argv) {
  const opts = { dryRun: false, provider: 'local', maxSpendUsd: 50, amountUsd: 20, maxUses: 5, merchantDomain: 'chatgpt.com', dbPath: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--provider') opts.provider = argv[++i];
    else if (arg === '--db') opts.dbPath = argv[++i];
    else if (arg === '--max-spend-usd') opts.maxSpendUsd = Number(argv[++i]);
    else if (arg === '--amount-usd') opts.amountUsd = Number(argv[++i]);
    else if (arg === '--max-uses') opts.maxUses = Number(argv[++i]);
    else if (arg === '--merchant') opts.merchantDomain = argv[++i];
  }
  return opts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const opts = parseArgs(process.argv.slice(2));
  feedCardToStore(opts)
    .then((res) => console.log(JSON.stringify(res, null, 2)))
    .catch((err) => {
      console.error(JSON.stringify({ ok: false, error: err.message }));
      process.exit(1);
    });
}
