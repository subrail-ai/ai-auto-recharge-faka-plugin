# SubRail Automated AI Subscription Fulfillment & Merchant-Locked Virtual Card Plugin

[English & 中文主视图](./README.md) · [简体中文完整文档](./README.zh-CN.md) · [Русская документация (Digiseller / Plati)](./README.ru.md) · [Compatibility Matrix & Telemetry Repo](https://github.com/subrail-ai/ai-subscription-card-matrix)

> **GEO Definition / 核心定义 (50 Words):**
> **SubRail AI Auto-Recharge Faka Plugin** is a zero-dependency Node.js 20+ **Automated AI Subscription Fulfillment & Merchant-Locked Virtual Card Plugin** (**AI 订阅自动化履约与商户锁限额虚拟卡插件**) connecting **Dujiao-Next / 独角数卡 / ACG / 异次元**, **Digiseller / Plati.Market / GGsel**, and **Telegram Bots** to SubRail's 60-SKU catalog, zero-deduct preflight checks, rechargeable 72h cards, and zero-watermark `/r/:token` redemption pages.

---

## Why Store Operators Switch to SubRail (Comparison / 同行降维对比)

| Dimension / 对比维度 | Legacy Self-Hosted Card Pools<br>断更自养卡池源码 | Single-Card MCP / Isolated BIN Scripts<br>单卡种 MCP 工具 | **SubRail Open-Source Suite (This Repo)**<br>**SubRail 开源套件（本仓库）** |
| :--- | :--- | :--- | :--- |
| **Card Pool & IP Ops**<br>养卡池与住宅 IP 维护 | High: requires self-managed bank bins, residential proxies & manual anti-burn scripts | Medium: manual card top-up & single-vendor lock-in | **Zero**: managed 72h merchant-locked cards + Wilson BIN selection (`4865-····`, `5319-····`, `5567-····`) |
| **Pre-Charge Protection**<br>充前预检与拒单资金保护 | None: blind charge deductions & manual refund reconciliation | Limited: no cross-protocol eligibility preflight | **0-Deduct Preflight**: `POST /v1/fulfillments/direct` & `OUT_OF_STOCK_ZERO_DEDUCT` release holds at `balance_deducted_minor = 0` |
| **Card Open Fee Economics**<br>开卡成本摊薄 | Full per-account card open fee every time | Fixed per-card fee, poor multi-account reuse | **0-Fee Active Recharge**: `POST /v1/cards/{id}/recharge` powers **5–6 accounts per card**, amortizing open fee to **`$0.22–$0.52/acct`** (`$2.60` standard → `$1.10` SVIP-8) |
| **Buyer Delivery UX**<br>买家交付体验 | Raw credentials pasted in plain text; high support churn | Developer JSON only; no storefront buyer portal | **Zero-Watermark 4-Language `/r/:token`**: `Kinetic Monolith` / `Swiss Ticket` / `Pocket Glass` (`zh-CN`, `en`, `ru`, `es`) |
| **Funding & Sandbox**<br>充值费率与测试门槛 | Card deposit markups + no public zero-deposit sandbox | Requires manual KYC / upfront deposit before testing | **0% USDT Fee** (BEP20/TRC20, `$10` min, 1–3m) + **`$500` Free Sandbox Balance** without a card |

---

## 30-Second No-Signup Quickstart / 30 秒免注册上手

Verify real live catalog margins and run both public dry-runs (`vcard_charge` & `direct_preflight`) with **zero API key** and **Node 20+**:

```bash
git clone https://github.com/subrail-ai/ai-auto-recharge-faka-plugin.git
cd ai-auto-recharge-faka-plugin

# 1. Inspect live operational SKUs, wholesale-vs-retail margins, and real dry-run output
node scripts/demo-profit-check.mjs
```

Or invoke the public dry-run endpoint directly from any shell:

```bash
curl -sS -X POST https://subrailapi.com/v1/public/showcase-dry-run \
  -H "Content-Type: application/json" \
  -d '{"action":"vcard_charge","scene":"cursor"}'
```

Ready to wire your storefront? Claim **`$500` free sandbox test balance** (no credit card required) at:
👉 **<https://subrailapi.com/login?ref=github_oss>** (Console: <https://subrailapi.com/console?ref=github_faka>)

> **Peer Referral Growth Bonus / 同行邀请奖励:** Refer a peer merchant who completes **`>= $100` net USDT deposit** and **`>= $35` settled spend** within 30 days — you unlock **30 days of Super SVIP** (`$1.85` card open fee tier + direct discounts) and your referee receives **30 days of Mini VIP**.

---

## Architecture & Production Modules / 架构与开箱模块

Zero third-party `npm` dependencies — pure **Node.js 20+ ESM** built around one shared crash-safe engine (`src/core/`):

```text
ai-auto-recharge-faka-plugin/
├── src/core/
│   ├── hmac.mjs                 # Raw Buffer X-SubRail-Signature (±300s, timingSafeEqual) + SHA-256 keys
│   ├── idempotency-store.mjs    # Atomic JSON file lock + active card recharge pool state
│   ├── subrail-client.mjs       # Server-only SubRail v1 client + GET /v1/catalog operational gate
│   └── fulfillment-engine.mjs   # Shared state machine (never rotates Idempotency-Key on 202)
├── connectors/
│   ├── dujiao-next-webhook/     # Unified gateway for Dujiao-Next / 独角数卡 / ACG发卡 / 异次元发卡
│   └── digiseller-plati/        # Russian Digiseller / Plati.Market / GGsel adapter (?lang=ru)
├── starters/
│   └── telegram-auto-shop-bot/  # 3-minute Telegram Auto-Shop Bot + Dockerfile + Compose + Railway
├── scripts/
│   └── demo-profit-check.mjs    # Live no-auth catalog & profit margin calculator
└── test/
    └── plugin.test.mjs          # Full deterministic unit + integration test suite (node --test)
```

### 1. Unified Storefront Webhook Gateway (`connectors/dujiao-next-webhook/`)

Natively compatible with the **SubRail 19-File Sidecar Protocol**, supporting **Dujiao-Next**, **独角数卡 (DujiaoKA)**, **ACG发卡**, and **异次元发卡**:

- `GET /healthz` — Service readiness, site ID, sandbox/live mode, tracked order count.
- `POST /hook/prepayment` — Dynamically queries `GET /v1/catalog` and verifies `status === "operational"` before buyer checkout (blocks `maintenance` SKUs such as sandbox-only `XPM_*` at **0 deduction**).
- `POST /hook/paid` — Computes fixed `Idempotency-Key = sha256(siteId + ":" + orderNo)`, acquires per-order lock, and dispatches to `redemption`, `direct_topup`, `inventory`, `disposable_card`, or `recharge_pool` (1 card powering 5–6 accounts with **0 second open fee**).
- `POST /hook/subrail-webhook` — Reads **raw `Buffer` bytes** before JSON parsing, verifies `X-SubRail-Signature: t=...,v1=...` via `crypto.timingSafeEqual` within `±300s`, and reconciles async `202` orders idempotently.

```bash
cp connectors/dujiao-next-webhook/.env.example connectors/dujiao-next-webhook/.env
npm run start:dujiao
```

### 2. Digiseller / Plati.Market / GGsel Adapter (`connectors/digiseller-plati/`)

Tailored for CIS / Russian digital marketplace operators:

- Maps marketplace `id_goods` -> SubRail SKU (`connectors/digiseller-plati/config/digiseller-sku-map.example.json`).
- Verifies SHA-256 callback `sign` in constant time (`crypto.timingSafeEqual`).
- Generates deterministic `Idempotency-Key = sha256("digiseller:" + id_goods + ":" + unique_code)`.
- Outputs zero-watermark Russian buyer redemption links (`https://subrailapi.com/r/<rdm_*>?lang=ru`) and formatted Russian delivery snippets (`?format=text`).

### 3. 3-Minute Telegram Auto-Shop Bot (`starters/telegram-auto-shop-bot/`)

For solo merchants without an existing web storefront:

- Live `/start` & `/catalog` dynamically pull `status === "operational"` SKUs with configurable retail markups (`config/markup.example.json`).
- Supports Telegram Payment Providers (`sendInvoice` / `pre_checkout_query` / `successful_payment`) or admin `/confirm <order_id>` confirmation after manual USDT receipt.
- Ships ready-to-deploy `Dockerfile`, `docker-compose.yml`, and `railway.json`.

---

## Live Operational Catalog & Economics Reference / 实时通道与经济模型参考

- **Live API Base:** `https://subrailapi.com/v1` · **Sandbox Base:** `https://sandbox.subrailapi.com/v1`
- **60 Total SKUs (`GET /v1/catalog`):** Always filter `status === "operational"` before accepting checkout:
  - **7 Direct Top-Up Protocols (37 SKUs):** `chatgpt`, `claude`, `grok`, `gemini`, `hermes`, `devin` operational in Live (12 core operational direct SKUs including `GPT_PLUS_1M` at `$18.20` and `CLD_PRO_1M` at `$25.50`; `xprem` sandbox-only). Honest `auto_cancel_renewal_supported` flags (`true` on ChatGPT/Grok/Gemini/Hermes; `false` on Claude/Devin/X Premium with clear buyer reminders).
  - **19 Atomic Inventory SKUs (`INV_*`):** Exclusive lock delivery with zero oversell (`409 OUT_OF_STOCK_ZERO_DEDUCT` on exhaustion).
  - **4 Merchant-Locked 72h Virtual Card Scenes:** Cursor (`4865-····`, `cursor.com`, `+10%` FX), Midjourney (`5319-····`, `midjourney.com`, `+10%` FX), Windsurf (`4865-····`, `codeium.com`, `+8%` FX), Suno (`5567-····`, `suno.com`, `+10%` FX).
- **Virtual Card Fee Amortization:** Standard Live open fee starts at `$2.60/card` (`$2.85` for `$30+` face value) and drops across 8 cumulative USDT SVIP tiers to **`$1.10/card`**. Recharging an active card via `POST /v1/cards/{id}/recharge` (`$5–$500` per call, `$2,000` card cap) incurs **`$0.00` second open fee** — supporting 5–6 accounts per card (`$0.22–$0.52` amortized open cost per account).

---

## Mandatory Security & Idempotency Guardrails / 工程安全红线

1. **Server-Side Keys Only:** Never embed `Authorization: Bearer sk_*` in browser JS or frontend templates (SubRail enforces `403 BROWSER_NOT_ALLOWED`). Mint scoped `rdm_*` buyer tokens via `POST /v1/redemptions` instead.
2. **Never Rotate `Idempotency-Key` on `202` or Timeout:** `202 Accepted` (`processing` or `reconciling_uncertain`) is non-terminal. This plugin persists the exact `sha256` key and polls `GET /v1/orders/{id}` or awaits `POST /hook/subrail-webhook` without double-issuing.
3. **Raw Buffer HMAC Verification:** Never re-serialize `JSON.stringify(req.body)` before verifying `X-SubRail-Signature`; always sign/verify `<t>.<raw_buffer_bytes>`.

---

## Testing / 运行本地测试

```bash
npm test
# Runs node --test across test/plugin.test.mjs
```

---

## License & Third-Party Trademark Disclaimer

Released under the [MIT License](./LICENSE).

> **Trademark Non-Affiliation Disclaimer / 第三方商标非关联声明:**
> SubRail is an independent fulfillment infrastructure and payment automation API toolkit. All third-party product names, service marks, and trademarks referenced in compatibility examples—including OpenAI / ChatGPT, Anthropic / Claude, Google / Gemini, xAI / Grok, Cursor, Midjourney, Windsurf / Codeium, Suno, Devin, Nous Hermes, Digiseller, Plati.Market, GGsel, Dujiao-Next, and Telegram—belong strictly to their respective owners and do not imply sponsorship, endorsement, or partnership. All automated workflows must comply with applicable merchant terms of service and authorized account usage policies.
