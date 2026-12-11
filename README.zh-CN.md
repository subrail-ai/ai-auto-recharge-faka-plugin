<p align="center">
  <img src="./assets/logo.svg" width="84" alt="SubRail 开源自动发货网关" />
</p>

<h1 align="center">ai-auto-recharge-faka-plugin</h1>

<p align="center">
  <strong>自托管 AI 协议充值与自动发货网关 · 虚拟卡自动开卡与卡台对接 · 零水印买家自提台</strong><br/>
  <sub>原生支持 独角数卡 (DujiaoKA) · Dujiao-Next · 异次元发卡 (ACG-Faka) · ZCard · 彩虹易支付 · Digiseller · any-auto-register 卡池桥接</sub>
</p>

<p align="center">
  <a href="./README.md">English</a> ·
  <a href="./README.zh-CN.md">简体中文</a> ·
  <a href="./README.ru.md">Русский</a> ·
  <a href="./gateway/docker-compose.yml">Docker Compose</a> ·
  <a href="./DESIGN.md">UI 设计规范</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520.0%20ESM-111827?style=flat-square" alt="Node 20+" />
  <img src="https://img.shields.io/badge/依赖-零第三方依赖-1D4ED8?style=flat-square" alt="零第三方依赖" />
  <img src="https://img.shields.io/badge/架构-完全离线自托管优先-16A34A?style=flat-square" alt="离线优先" />
  <img src="https://img.shields.io/badge/License-MIT-475569?style=flat-square" alt="MIT License" />
</p>

---

## 项目简介

**`ai-auto-recharge-faka-plugin`** 是一套 **零外部 npm 依赖、开箱即用、100% 可离线自托管** 的 AI 订阅协议充值与发卡台自动发货网关。

针对 **独角数卡 (DujiaoKA)**、**Dujiao-Next**、**异次元发卡 (ACG-Faka)**、**ZCard**、**彩虹易支付** 与 **Telegram 发卡 Bot** 常见痛点，本项目直接提供完整可运行的本地服务引擎：

1. **无需注册任何外部平台，本地即可跑全流程**：内置 SQLite (`node:sqlite`，Node 20 自动回落 JSON 原子存储)、本地人工履约队列 (`manual`) 与本地卡池发卡器 (`local_card`)。
2. **标准白零水印买家自提台 (`/r/:token`)**：自带 `简体中文 / EN / RU / ES` 四语切换、离线凭证预检（命中已订阅账号 `0` 扣款拦截）、72 小时单商户虚拟卡展示与手动续费边界提示。
3. **2.5D 建筑画廊展示主页 (`/`)**：用于本地演示与卡台说明展示，无任何强制营销水印或导流跳转。
4. **一行 `.env` 无缝切换托管履约通道**：若你后续不想自维海外卡池或协议环境，只需把 `FULFILLMENT_PROVIDER=subrail` 并填入服务端 Key，即可平滑接入外部统一履约接口，原有卡台回调协议与买家提卡链接格式无需改动（免绑卡邮箱注册即领 **$500 沙箱测试额度与 `sk_test_*`**：<https://subrailapi.com/login?utm_source=github_faka>）。

### 界面预览（本地自托管网关实屏）

| 2.5D 展示主页 (`/`) | 零水印买家核销自提台 (`/r/:token`) |
| :---: | :---: |
| ![Showcase Preview](./assets/preview-parallax.png) | ![Buyer Redemption Preview](./assets/preview-redeem.png) |

---

## 系统架构

```text
  卡台支付回调 (独角数卡 DujiaoKA / Dujiao-Next / 异次元 ACG-Faka / ZCard / 彩虹易支付)
         │
         ▼  Fail-Closed HMAC / SHA-256 / 易支付 MD5 验签 + 本地文件/数据库订单锁
  ┌────────────────────────────────────────────────────────────────────────────┐
  │  自托管履约网关 (gateway/src/server.mjs, localhost:8788)                    │
  │  ├─ /                  2.5D 多层视差展示与自助查单弹窗                       │
  │  ├─ /r/:token          四语零水印买家自提台（直充预检 / 72h 虚拟卡 / 边界提示）│
  │  ├─ /api/preflight     离线凭证格式与已订阅状态核验（先拦截，不盲目扣费）      │
  │  └─ Provider 路由      FULFILLMENT_PROVIDER = manual | local_card | subrail│
  └──────────┬───────────────────────────┬──────────────────────────┬──────────┘
             ▼                           ▼                          ▼
   [ManualQueueProvider]      [LocalCardPoolProvider]     [SubRailCloudProvider]
   本地人工排队履约 + 状态流   本地 SQLite 卡池分摊 +      一行 .env 可选切换托管 API
                              any-auto-register 桥接
```

### 运行模式对比

| 能力维度 | `manual`（默认纯本地） | `local_card`（本地卡池） | `subrail`（可选托管） |
| :--- | :--- | :--- | :--- |
| **是否需要外部 Key** | 不需要（开箱离线） | 不需要（读本地 `cards` 表） | 需要配置 `SUBRAIL_API_KEY` |
| **订单存储与幂等** | 本地 SQLite / JSON | 本地 SQLite / JSON | 本地锁 + 上游 `Idempotency-Key` |
| **离线凭证预检** | 启用（`preflight.mjs`） | 启用（`preflight.mjs`） | 离线预检 + 线上双重校验 |
| **虚拟卡均摊与展示** | 展示指引与人工排队 | 发放本地卡池虚拟卡 | 72h 单商户锁定虚拟卡 |
| **卡台回调适配** | 独角/异次元/ZCard/易支付 | 独角/异次元/ZCard/易支付 | 独角/异次元/ZCard/易支付 |

---

## 快速启动（离线即可运行）

```bash
git clone https://github.com/subrail-ai/ai-auto-recharge-faka-plugin.git
cd ai-auto-recharge-faka-plugin

# 1. 启动本地网关（自动初始化 SQLite 与 3 条演示兑换单）
npm run start:gateway
# -> 首页展示: http://localhost:8788/
# -> ChatGPT 直充自提演示: http://localhost:8788/r/rdm_demo_chatgpt_direct
# -> Cursor 72h 虚拟卡自提演示: http://localhost:8788/r/rdm_demo_cursor_card72h
# -> Claude 续费边界演示: http://localhost:8788/r/rdm_demo_claude_manual

# 2. 运行离线网关与预检冒烟验证
npm run demo

# 3. 运行全套单元测试（易支付 MD5 / ZCard HMAC / 预检 / 网关 / 桥接器 / 脱敏审计）
npm test
```

Docker 一键运行：

```bash
cd gateway
docker compose up --build
```

---

## 目录模块说明

- **`gateway/`** — 独立自托管服务核心，包括 `server.mjs` HTTP 服务、`storage.mjs` SQLite 存储、`preflight.mjs` 离线凭证预检、`providers.mjs` 路由与零水印前端 `public/`。
- **`connectors/dujiao-next-webhook/`** — 面向 **独角数卡 / Dujiao-Next**、**异次元发卡**、**ZCard**（`X-ZCard-Signature` HMAC-SHA256）与 **彩虹易支付**（标准 MD5 `sign` 参数字典序验签）的 Fail-Closed 适配器。未配置密钥时默认拒绝回调（`401`）。
- **`connectors/digiseller-plati/`** — 俄语/英语跨境数字商城 Digiseller 与 Plati.Market 回调转换器。
- **`bridges/any-auto-register-card-feeder/`** — 将虚拟卡数据安全写入 `any-auto-register`（`card_store.py` 同款 SQLite `cards` 表结构）的本地桥接工具，支持 `--dry-run` 预演与 `--max-spend-usd` 金额上限锁定。
- **`starters/telegram-auto-shop-bot/`** — 轻量 Telegram 自动售卡与凭证派发 Bot 模板。

---

## 安全与运维红线

- **Fail-Closed 默认安全拦截**：所有卡台回调路由（`/hook/paid`、`/hook/zcard`、`/hook/epay`）未设置对应密钥时直接返回 `401`，杜绝无鉴权伪造发货。
- **服务端密钥隔离**：`sk_*` 类高权限凭据绝不出前端；买家只接收单个订单作用域的 `/r/:token` 自提链接。
- **如实标注平台续费边界**：对于不开放自动取消次月订阅接口的平台，前端页面会强制显示清晰提示，避免售后误解。

## 关联仓库

- [`mcp-virtual-card-ai-topup`](https://github.com/subrail-ai/mcp-virtual-card-ai-topup) — 带本地消费护栏的 AI Agent Stdio MCP 服务端。
- [`ai-subscription-fulfillment-sdk`](https://github.com/subrail-ai/ai-subscription-fulfillment-sdk) — 零依赖 Node.js / TypeScript / Python SDK。
- [`ai-subscription-card-matrix`](https://github.com/subrail-ai/ai-subscription-card-matrix) — 2026 主流 AI 订阅兼容矩阵与 Stripe `decline_code` 离线诊断工具。

## 开源协议

[MIT](./LICENSE)
