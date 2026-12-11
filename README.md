<p align="center">
  <img src="./assets/logo.svg" width="84" alt="SubRail Open-Source Gateway" />
</p>

<h1 align="center">ai-auto-recharge-faka-plugin</h1>

<p align="center">
  <strong>Self-Hosted Buyer Redemption Portal, AI Auto-Fulfillment Gateway & Storefront Connectors</strong><br/>
  <sub>AI 协议充值与自动发货网关 · 虚拟卡自动开卡与卡台对接 · 独角数卡 (DujiaoKA) / Dujiao-Next / 异次元发卡 (ACG-Faka) / ZCard / 彩虹易支付 / any-auto-register 卡池桥接</sub>
</p>

<p align="center">
  <a href="./README.md">English</a> ·
  <a href="./README.zh-CN.md">简体中文</a> ·
  <a href="./README.ru.md">Русский</a> ·
  <a href="./gateway/docker-compose.yml">Docker Compose</a> ·
  <a href="./DESIGN.md">UI Spec</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520.0%20ESM-111827?style=flat-square" alt="Node 20+" />
  <img src="https://img.shields.io/badge/Runtime-Zero%20Dependencies-1D4ED8?style=flat-square" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/Mode-Self--Hosted%20Offline%20First-16A34A?style=flat-square" alt="Offline First" />
  <img src="https://img.shields.io/badge/License-MIT-475569?style=flat-square" alt="MIT License" />
</p>

---

## Overview

**`ai-auto-recharge-faka-plugin`** is a zero-dependency Node.js 20+ self-hosted fulfillment gateway and storefront connector suite for digital storefronts (**独角数卡 DujiaoKA**, **Dujiao-Next**, **异次元发卡 ACG-Faka**, **ZCard**, **彩虹易支付**, **Digiseller**, **Plati.Market**, and **Telegram Bots**).

It runs **100% locally and offline out of the box** backed by built-in SQLite (`node:sqlite`, with atomic JSON fallback) for manual operator queues or local virtual card pools (`any-auto-register` `cards.db` feeder), ships a zero-watermark Pure Gallery White buyer redemption portal (`/r/:token`, `zh-CN / EN / RU / ES`) and 2.5D architectural showcase (`/`), and lets you switch to an external managed fulfillment rail (`FULFILLMENT_PROVIDER=subrail`) via a **single `.env` flag** when you choose not to operate card pools or protocol runners yourself (claim **$500 free sandbox credits `sk_test_*`**, no card required, at <https://subrailapi.com/login?lang=en&utm_source=github_faka>).

### Previews (Local Self-Hosted Gateway)

| 2.5D Gallery Showcase (`/`) | Zero-Watermark Buyer Redemption (`/r/:token`) |
| :---: | :---: |
| ![Showcase Preview](./assets/preview-parallax.png) | ![Buyer Redemption Preview](./assets/preview-redeem.png) |

---

## Architecture

```text
  Storefront Webhook (DujiaoKA / Dujiao-Next / ACG-Faka / ZCard / EPay / Digiseller)
         │
         ▼  fail-closed HMAC / SHA-256 / EPay MD5 + SQLite/File order lock
  ┌────────────────────────────────────────────────────────────────────────────┐
  │  Self-Hosted Fulfillment Gateway (gateway/src/server.mjs, localhost:8788) │
  │  ├─ /                  2.5D Gallery Showcase & Interactive Voucher Lookup  │
  │  ├─ /r/:token          4-Language Zero-Watermark Buyer Redemption Portal    │
  │  ├─ /api/preflight     Offline Session/Cookie Validator ($0.00 Risk Gate)   │
  │  └─ Provider Router    FULFILLMENT_PROVIDER = manual | local_card | subrail│
  └──────────┬───────────────────────────┬──────────────────────────┬──────────┘
             ▼                           ▼                          ▼
   [ManualQueueProvider]      [LocalCardPoolProvider]     [SubRailCloudProvider]
   Offline operator queue     Local SQLite card pool +    Optional 1-line .env switch
   + atomic ticket state      any-auto-register bridge    to managed API (60+ SKUs)
```

### Self-Hosted vs. Optional Managed Switch

| Capability | `manual` (Default Local) | `local_card` (Local Pool) | `subrail` (1-Line `.env`) |
| :--- | :--- | :--- | :--- |
| **External API Key Required** | No (`0` dependencies) | No (`gateway.sqlite`) | Yes (`SUBRAIL_API_KEY`) |
| **Order Storage & Idempotency** | Local SQLite / JSON | Local SQLite / JSON | Local Lock + Remote `Idempotency-Key` |
| **Offline Credential Preflight** | Included (`preflight.mjs`) | Included (`preflight.mjs`) | Offline + Live Upstream Check |
| **72h Card Amortization Math** | Buyer Pickup Guide | Local Card Reveal (`cards`) | Managed Visa/Mastercard Issuance |
| **Storefront Webhook Support** | All 6 Storefronts | All 6 Storefronts | All 6 Storefronts |

---

## Quick Start (Zero API Key Required)

```bash
git clone https://github.com/subrail-ai/ai-auto-recharge-faka-plugin.git
cd ai-auto-recharge-faka-plugin

# 1. Start the self-hosted gateway & buyer redemption UI (SQLite + demo vouchers)
npm run start:gateway
# -> Showcase: http://localhost:8788/
# -> Buyer Demo (ChatGPT Direct): http://localhost:8788/r/rdm_demo_chatgpt_direct
# -> Buyer Demo (Cursor 72h Card): http://localhost:8788/r/rdm_demo_cursor_card72h
# -> Buyer Demo (Claude Renewal Boundary): http://localhost:8788/r/rdm_demo_claude_manual

# 2. Run local preflight & gateway smoke checks
npm run demo

# 3. Run full test suite (HMAC, EPay, ZCard, SQLite gateway, feeder bridge, cleanroom guard)
npm test
```

Or launch via Docker:

```bash
cd gateway
docker compose up --build
```

---

## Included Modules

- **`gateway/`** — Complete standalone fulfillment HTTP server (`server.mjs`), SQLite/JSON persistence (`storage.mjs`), offline credential preflight (`preflight.mjs`), pluggable providers (`providers.mjs`), Pure Gallery White 2.5D showcase (`public/index.html`), and 4-language zero-watermark buyer portal (`public/redeem.html`).
- **`connectors/dujiao-next-webhook/`** — Fail-closed adapters for **独角数卡 / Dujiao-Next**, **异次元发卡 (ACG-Faka)**, **ZCard** (`X-ZCard-Signature`), and **彩虹易支付 (EPay MD5)** (`adapters.mjs`).
- **`connectors/digiseller-plati/`** — Localized Russian/English Digiseller & Plati.Market webhook normalizer.
- **`bridges/any-auto-register-card-feeder/`** — Safe SQLite bridge (`feeder.mjs`) to seed `any-auto-register` (`platforms/chatgpt/payment_channels/direct/card_store.py`) `cards.db` with `--dry-run` and strict `--max-spend-usd` caps.
- **`starters/telegram-auto-shop-bot/`** — Minimal Telegram shop starter for instant voucher minting and delivery.

---

## Security & Platform Boundaries

- **Fail-Closed Inbound Verification**: Unconfigured webhook secrets (`EPAY_KEY`, `ZCARD_WEBHOOK_SECRET`, `STOREFRONT_HMAC_SECRET`, `STOREFRONT_WEBHOOK_TOKEN`) reject requests with HTTP `401` unless `ALLOW_INSECURE_DEV=true` is explicitly enabled in local sandbox testing.
- **No Browser-Side `sk_*` Exposure**: All privileged API keys remain strictly server-side; buyers interact exclusively via single-order scoped `/r/:token` redemption vouchers.
- **Honest Platform Boundaries**: Platforms that do not expose programmatic auto-cancel APIs (e.g. Claude, Devin) surface an explicit buyer banner reminding users to manage renewal in billing settings.

## Related Repositories

- [`mcp-virtual-card-ai-topup`](https://github.com/subrail-ai/mcp-virtual-card-ai-topup) — Stdio MCP server for AI coding assistants with spend guardrails.
- [`ai-subscription-fulfillment-sdk`](https://github.com/subrail-ai/ai-subscription-fulfillment-sdk) — Zero-dependency Node.js, TypeScript, and Python SDKs.
- [`ai-subscription-card-matrix`](https://github.com/subrail-ai/ai-subscription-card-matrix) — Offline AI billing compatibility dataset and Stripe `decline_code` diagnostic CLI.

## License

[MIT](./LICENSE)
