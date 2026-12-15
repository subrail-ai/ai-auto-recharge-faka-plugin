<p align="center">
  <img src="./assets/preview-parallax.png" alt="Self-Hosted AI Auto-Fulfillment Gateway & Zero-Watermark Buyer Portal" width="100%" />
</p>

<h1 align="center">ai-auto-recharge-faka-plugin</h1>

<p align="center">
  <strong>Self-Hosted AI Subscription Auto-Delivery Gateway &amp; Zero-Watermark Buyer Redemption Portal</strong><br/>
  <sub>给 AI 代充商和发卡站长用的自动发货网关与零水印买家提卡页 · 原生适配 独角数卡 / Dujiao-Next / 异次元发卡 / ZCard / 彩虹易支付 / Digiseller / Plati / Telegram 机器人</sub>
</p>

<p align="center">
  <a href="./README.md"><strong>English</strong></a> ·
  <a href="./README.zh-CN.md"><strong>简体中文</strong></a> ·
  <a href="./README.ru.md"><strong>Русский</strong></a> ·
  <a href="./gateway/docker-compose.yml">Docker Compose</a> ·
  <a href="https://github.com/subrail-ai/ai-subscription-card-matrix">16-AI Card Matrix</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520.0%20ESM-111827?style=flat-square" alt="Node 20+" />
  <img src="https://img.shields.io/badge/Dependencies-Zero%20External%20npm-1D4ED8?style=flat-square" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/Mode-100%25%20Offline%20First-16A34A?style=flat-square" alt="Offline First" />
  <img src="https://img.shields.io/badge/License-MIT-475569?style=flat-square" alt="MIT License" />
</p>

---

## Why Storefront Owners Use This

Selling ChatGPT Plus, Claude Pro, Gemini, SuperGrok, Cursor, or Midjourney manually breaks down fast: buyers send expired cookies, accounts already have active plans, and resellers get burned by duplicate charges or platform watermarks.

**`ai-auto-recharge-faka-plugin`** solves all three with **zero external npm dependencies** and runs **100% locally out of the box**:

1. **Zero-Watermark Buyer Redemption Portal (`/r/:token`, EN / 中文 / Русский / ES)**: Buyers open your link, see **only your store**, paste their session or claim their merchant-locked virtual card in 15 seconds — no account password required.
2. **Pre-Payment Account Check (`$0.00` Risk Gate)**: Automatically catches expired sessions, malformed cookies, or accounts that already have an active Pro subscription **before** any balance is deducted.
3. **Ready Storefront Webhooks**: Fail-closed signature verification &amp; order locking for **DujiaoKA**, **Dujiao-Next**, **ACG-Faka**, **ZCard**, **EPay**, **Digiseller / Plati.Market**, and **Telegram Shop Bots**.
4. **Offline First, Optional Cloud Rail in 1 `.env` Line**: Start with your own local manual queue (`manual`) or local SQLite card pool (`local_card` + `any-auto-register` feeder bridge). If you do not want to maintain overseas cards or top-up scripts yourself, flip `FULFILLMENT_PROVIDER=subrail` to connect managed AI direct top-ups &amp; reusable virtual cards (`$0` top-up fee, close anytime to refund unused balance).

### Live Buyer Redemption Portal (`/r/:token`)

<p align="center">
  <img src="./assets/preview-redeem.png" alt="Zero-Watermark Buyer Redemption Portal Preview" width="96%" />
</p>

---

## Run Locally in 30 Seconds (No API Key Needed)

```bash
git clone https://github.com/subrail-ai/ai-auto-recharge-faka-plugin.git
cd ai-auto-recharge-faka-plugin

# 1. Start the local gateway & buyer redemption UI (built-in SQLite + demo orders)
npm run start:gateway
# -> Gateway Overview:        http://localhost:8788/
# -> ChatGPT Direct Demo:     http://localhost:8788/r/rdm_demo_chatgpt_direct
# -> Cursor Card Demo:        http://localhost:8788/r/rdm_demo_cursor_card72h
# -> Claude Renewal Boundary: http://localhost:8788/r/rdm_demo_claude_manual

# 2. Run local smoke demo & full test suite
npm run demo
npm test
```

Or run with Docker:

```bash
cd gateway
docker compose up --build
```

---

## Choose Your Fulfillment Mode (`FULFILLMENT_PROVIDER`)

| Feature | `manual` (Default Local) | `local_card` (Your Card Pool) | `subrail` (1-Line `.env` Switch) |
| :--- | :--- | :--- | :--- |
| **External API Key Required** | No (`0` dependencies) | No (`gateway.sqlite`) | Yes (`SUBRAIL_API_KEY`) |
| **Buyer `/r/:token` White-Label Portal** | Included (4 languages) | Included (4 languages) | Included (4 languages) |
| **Pre-Charge Account Check (`$0` reject)** | Local format &amp; expiry check | Local format &amp; expiry check | Local + live upstream check |
| **Virtual Card Delivery** | Manual queue / guide | Dispenses from local SQLite pool | Managed Visa/MC (`$0` top-up, close anytime) |
| **Storefront Webhooks** | All 6 storefronts + TG Bot | All 6 storefronts + TG Bot | All 6 storefronts + TG Bot |

Want to test managed delivery without risking real funds? Sign up with email for free test mode (`sk_test_*`) at [subrailapi.com](https://subrailapi.com/?lang=en&utm_source=github_faka) (**0% USDT BEP20/TRC20 deposit fee**, `$10` min when going live).

---

## Included Modules

- **`gateway/`** — Standalone Node 20+ server (`server.mjs`), SQLite/JSON storage (`storage.mjs`), offline credential preflight (`preflight.mjs`), provider router (`providers.mjs`), and 4-language buyer UI (`public/redeem.html`).
- **`connectors/dujiao-next-webhook/`** — Fail-closed adapters for **DujiaoKA / Dujiao-Next**, **ACG-Faka**, **ZCard** (`X-ZCard-Signature`), and **EPay (MD5)**. Rejects unauthenticated webhooks with HTTP `401` by default.
- **`connectors/digiseller-plati/`** — Digiseller &amp; Plati.Market SHA-256 webhook handler returning `?lang=ru` white-label links.
- **`bridges/any-auto-register-card-feeder/`** — SQLite bridge (`feeder.mjs`) compatible with `any-auto-register` `cards.db` with `--dry-run` and `--max-spend-usd` caps.
- **`starters/telegram-auto-shop-bot/`** — Minimal Telegram shop bot starter for instant order delivery.

---

## Related Open-Source Tools

- **16-AI Virtual Card Compatibility Matrix &amp; Stripe Decline Fixer**: [`ai-subscription-card-matrix`](https://github.com/subrail-ai/ai-subscription-card-matrix)
- **Node.js / TypeScript / Python SDK**: [`ai-subscription-fulfillment-sdk`](https://github.com/subrail-ai/ai-subscription-fulfillment-sdk)
- **Spend-Guarded MCP Server for AI Agents**: [`mcp-virtual-card-ai-topup`](https://github.com/subrail-ai/mcp-virtual-card-ai-topup)
- **Telegram Updates &amp; Merchant Desk**: [`@SubRailNews`](https://t.me/SubRailNews) · [`@SubRailHQ`](https://t.me/SubRailHQ)

## License

[MIT](./LICENSE)
