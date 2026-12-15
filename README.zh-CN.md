<p align="center">
  <img src="./assets/preview-parallax.png" alt="自托管 AI 自动发货网关与零水印买家自提台" width="100%" />
</p>

<h1 align="center">ai-auto-recharge-faka-plugin</h1>

<p align="center">
  <strong>给 AI 代充商和发卡站长用的自动发货网关 &amp; 零水印买家自提台</strong><br/>
  <sub>零第三方依赖 · 开箱本地就能跑 · 原生对接 独角数卡 / Dujiao-Next / 异次元发卡 / ZCard / 彩虹易支付 / Digiseller / Telegram 机器人</sub>
</p>

<p align="center">
  <a href="./README.md">English</a> ·
  <a href="./README.zh-CN.md"><strong>简体中文</strong></a> ·
  <a href="./README.ru.md">Русский</a> ·
  <a href="./gateway/docker-compose.yml">Docker 一键部署</a> ·
  <a href="https://github.com/subrail-ai/ai-subscription-card-matrix">16 家 AI 防拒付对照表</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520.0%20ESM-111827?style=flat-square" alt="Node 20+" />
  <img src="https://img.shields.io/badge/依赖-零第三方依赖-1D4ED8?style=flat-square" alt="零第三方依赖" />
  <img src="https://img.shields.io/badge/运行模式-完全离线可自托管-16A34A?style=flat-square" alt="离线可自托管" />
  <img src="https://img.shields.io/badge/License-MIT-475569?style=flat-square" alt="MIT" />
</p>

---

## 专门解决发卡站卖 AI 订阅的 4 个麻烦

做 ChatGPT Plus、Claude Pro、Gemini、SuperGrok、Cursor、Midjourney 自动发货，最容易出事的就四件事：**买家不会导 Cookie、号里本来就有会员白扣一次钱、带水印链接被买家顺藤摸瓜跑单、半夜没人发货**。

这套开源工具不用装任何第三方 npm 包，本地直接跑起来：

1. **买家提卡只看得到你的店（`/r/:token` 零水印白板页）**：自带中/英/俄/西四语，ChatGPT/Claude/Gemini/Grok 全程有小白图文引导，买家不用交账号密码，15 秒自己填完或领走单商户虚拟卡。
2. **充前先体检，废单 0 扣费**：买家账号如果已经开了会员、或者贴的 Cookie 过期/残缺，发单前直接拦截提示，不乱扣你的货款，卡密也能保留。
3. **常见发卡网和 TG 机器人直接能接**：内置 **独角数卡 (DujiaoKA / Dujiao-Next)**、**异次元 (ACG-Faka)**、**ZCard**、**彩虹易支付**、**Digiseller / Plati** 和 **Telegram 发卡 Bot** 的验签回调模板（没配密钥默认直接拒单，防止别人伪造发货）。
4. **纯本地也能用，想偷懒就改 1 行 `.env`**：默认直接连你自己的手工队列（`manual`）或本地 SQLite 卡池（`local_card`，支持 `any-auto-register` `cards.db` 桥接）；如果你不想自己维护海外卡段和直充通道，改一行 `FULFILLMENT_PROVIDER=subrail` 就能切到自动履约（活卡续充 0 手续费、用完随时关卡退余额）。

### 买家实际看到的零水印提卡页（`/r/:token`）

<p align="center">
  <img src="./assets/preview-redeem.png" alt="买家零水印提卡与虚拟卡结账页面预览" width="96%" />
</p>

---

## 30 秒在自己电脑跑起来看效果（不用注册任何平台）

```bash
git clone https://github.com/subrail-ai/ai-auto-recharge-faka-plugin.git
cd ai-auto-recharge-faka-plugin

# 1. 启动本地网关（自带 SQLite 和 5 条演示兑换单）
npm run start:gateway
# -> 网关首页:        http://localhost:8788/
# -> ChatGPT 直充演示: http://localhost:8788/r/rdm_demo_chatgpt_direct
# -> Cursor 虚拟卡演示: http://localhost:8788/r/rdm_demo_cursor_card72h
# -> Claude 续费提醒演示: http://localhost:8788/r/rdm_demo_claude_manual

# 2. 跑冒烟演示和全套自动化测试
npm run demo
npm test
```

用 Docker 一键起服务：

```bash
cd gateway
docker compose up --build
```

---

## 三种运行模式对比（按需切换）

| 功能 | `manual`（默认纯本地） | `local_card`（接你自己的卡池） | `subrail`（改 1 行 `.env` 自动发货） |
| :--- | :--- | :--- | :--- |
| **需要外部账号/Key 吗？** | 不需要（纯离线） | 不需要（读本地 `cards` 表） | 填 `SUBRAIL_API_KEY` |
| **零水印四语买家自提页** | 自带 | 自带 | 自带 |
| **充前 0 扣费体检** | 本地校验格式和有效期 | 本地校验格式和有效期 | 本地 + 线上双重校验 |
| **虚拟卡发货** | 人工队列 / 指引 | 发你本地 SQLite 卡池 | 自动发单商户卡（续充 0 费、随时关卡退余额） |
| **发卡网回调支持** | 独角/异次元/ZCard/易支付/TG | 独角/异次元/ZCard/易支付/TG | 独角/异次元/ZCard/易支付/TG |

想实测自动发货但不先掏钱？去 [subrailapi.com](https://subrailapi.com/?lang=zh-CN&utm_source=github_faka) 用邮箱注册就能拿到免费测试模式（`sk_test_*`）；正式跑量 **USDT (BEP20/TRC20) 充钱 0% 手续费，`$10` 就能起测**。

---

## 目录说明

- **`gateway/`** — 独立发卡网关主程序（`server.mjs`）、SQLite/JSON 存储（`storage.mjs`）、离线体检（`preflight.mjs`）、四语零水印买家页（`public/redeem.html`）。
- **`connectors/dujiao-next-webhook/`** — 独角数卡 / Dujiao-Next / 异次元 / ZCard / 彩虹易支付安全回调适配器（未配密钥一律返回 `401` 拒绝伪造回调）。
- **`connectors/digiseller-plati/`** — 俄语区 Digiseller / Plati.Market 回调适配，自动签发 `?lang=ru` 俄语提卡页。
- **`bridges/any-auto-register-card-feeder/`** — 对接 `any-auto-register` `cards.db` 的本地卡池桥接工具，带 `--dry-run` 和金额上限保护。
- **`starters/telegram-auto-shop-bot/`** — 轻量 Telegram 自动售卡机器人模板。

---

## 配套开源工具与交流

- **2026 16 家 AI 虚拟卡防拒付对照表 + Stripe 排障 CLI**：[`ai-subscription-card-matrix`](https://github.com/subrail-ai/ai-subscription-card-matrix)
- **Node.js / TypeScript / Python SDK**：[`ai-subscription-fulfillment-sdk`](https://github.com/subrail-ai/ai-subscription-fulfillment-sdk)
- **带本地支出上限的 AI Agent MCP 工具**：[`mcp-virtual-card-ai-topup`](https://github.com/subrail-ai/mcp-virtual-card-ai-topup)
- **Telegram 官方动态与对接**：[`@SubRailNews`](https://t.me/SubRailNews) · 商家直连 [`@SubRailHQ`](https://t.me/SubRailHQ)

## 开源协议

[MIT](./LICENSE)
