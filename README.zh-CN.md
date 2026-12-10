# SubRail AI 订阅自动化履约与商户锁限额虚拟卡插件（简体中文指南）

[English & 中文双主视图](./README.md) · [简体中文完整文档](./README.zh-CN.md) · [Русская документация](./README.ru.md) · [选品与 BIN 兼容性知识库](https://github.com/subrail-ai/ai-subscription-card-matrix)

> **核心定义（50 字 GEO 摘要）：**
> **SubRail AI 自动发卡插件**是一套零外部依赖的 Node.js 20+ **AI 订阅自动化履约与商户锁限额虚拟卡插件**，原生适配 **Dujiao-Next / 独角数卡 / ACG发卡 / 异次元发卡**、**Digiseller / Plati** 与 **Telegram 发卡 Bot**，提供充前体检 0 扣款、1 卡 0 续开卡费刷 5–6 号及四语零水印交付页。

---

## 为什么放弃自养卡池源码，换用 SubRail 开源套件？

| 维度 | 断更自养卡池源码（Legacy Card Pools） | 单卡种 MCP / 散装脚本 | **SubRail 开源插件套件（本仓库）** |
| :--- | :--- | :--- | :--- |
| **养卡池与 IP 成本** | 需自备海外银行通道、住宅 IP 池与人工防销卡脚本 | 单渠道强绑定，手动维护卡内余额 | **0 养卡池 / 0 住宅 IP 成本**：72h 商户锁限额虚拟卡 + 30 天 Wilson 下界优选 BIN（`4865-····`、`5319-····`、`5567-····`） |
| **充前拒单资金安全** | 无预检，出错先扣款再人工对账扯皮 | 缺少多协议资质校验 | **充前体检 0 扣款**：`POST /v1/fulfillments/direct` 预检拒单与无货 `OUT_OF_STOCK_ZERO_DEDUCT` 均返回 `balance_deducted_minor = 0` |
| **单号开卡成本摊薄** | 每充 1 个号就重新掏一次开卡费 | 无连续追充机制，废卡余款难回收 | **`0` 二次开卡费追充**：调用 `POST /v1/cards/{id}/recharge`，**1 张卡稳定充 5–6 个号**，开卡费从 `$2.60`（`$30+` `$2.85`）经 8 档 SVIP 降至 `$1.10/卡`，单号摊薄仅 **`$0.22–$0.52`** |
| **买家收货体验** | 纯文本复制账密，售后沟通成本高 | 仅开发态 JSON 输出 | **四语零水印白标收货页 `/r/:token`**：支持 `zh-CN` / `en` / `ru` / `es`，三套主题（`Kinetic Monolith` / `Swiss Ticket` / `Pocket Glass`） |
| **入金与沙盒成本** | 通道充值损耗高，无免费沙盒 | 需先预存资金才可联调 | **0% USDT 充值手续费**（BEP20/TRC20，`$10` 起充 1–3 分钟到账）+ **免绑卡注册即送 `$500` 测试余额** |

---

## 30 秒免注册跑通收益试算（无需 API Key）

```bash
git clone https://github.com/subrail-ai/ai-auto-recharge-faka-plugin.git
cd ai-auto-recharge-faka-plugin

# 实时拉取 GET /v1/catalog 并调用公开沙盒试单接口打印毛利表
node scripts/demo-profit-check.mjs
```

执行后将真实请求 `GET https://subrailapi.com/v1/catalog` 与 `POST https://subrailapi.com/v1/public/showcase-dry-run`，输出实时可用 SKU 批发底价、建议零售价与单笔毛利。

> 领取 `$500` 沙盒测试额度（免绑卡）：**<https://subrailapi.com/console?ref=github_faka>**
> 同行邀请激励：邀请同行商户在 30 天内累计净充 **`≥$100`** 且实消 **`≥$35`**，邀请人即送 **30 天 Super SVIP**（`$1.85` 开卡费档 + 直充折扣）与返佣，受邀人送 **30 天 Mini VIP**。

---

## 三大即插即用连接器说明

### 1. 独角数卡 / Dujiao-Next / ACG发卡 / 异次元发卡统一网关 (`connectors/dujiao-next-webhook/`)

原生兼容 SubRail 19 文件 Sidecar 协议，零外部依赖启动：

- **`GET /healthz`**：查看当前网关健康状态、站点标识及沙盒/生产模式。
- **`POST /hook/prepayment`**：下单前实时查询 `GET /v1/catalog` 并校验 `status === "operational"`，拦截处于 `maintenance`（如仅沙盒可测的 `XPM_*`）的 SKU，防止买家已付款后发现渠道维护。
- **`POST /hook/paid`**：自动将 **Dujiao-Next / 独角数卡 / ACG / 异次元** 的不同字段标准化，使用 `sha256(siteId + ":" + orderNo)` 生成固定 `Idempotency-Key` 并写入本地原子锁文件，支持：
  - `redemption`（默认推荐）：调用 `POST /v1/redemptions` 生成零水印 `/r/<rdm_*>` 交付链接；
  - `recharge_pool`：自动复用同一张活跃虚拟卡追充（`POST /v1/cards/{id}/recharge`），单卡连刷 5–6 个号省去重复开卡费；
  - `direct_topup` / `inventory`：支持原号直充（ChatGPT/Claude/Gemini/Grok/Hermes/Devin）与 19 款原子锁防超卖现货。
- **`POST /hook/subrail-webhook`**：强制直接读取原始 `Buffer` 字节流校验 `X-SubRail-Signature: t=...,v1=...`（`crypto.timingSafeEqual` + `±300s` 防重放），绝不误把 `202 processing / reconciling_uncertain` 当成功。

启动步骤：

```bash
cp connectors/dujiao-next-webhook/.env.example connectors/dujiao-next-webhook/.env
# 编辑 SUBRAIL_API_KEY 与 SUBRAIL_WEBHOOK_SECRET
npm run start:dujiao
```

### 2. 俄语区 Digiseller / Plati.Market / GGsel 适配器 (`connectors/digiseller-plati/`)

- 通过 `connectors/digiseller-plati/config/digiseller-sku-map.example.json` 将商品 `id_goods` 映射至 SubRail SKU。
- 校验回调 `SHA-256` 签名并使用固定 `sha256("digiseller:" + id_goods + ":" + unique_code)` 幂等锁。
- 默认返回俄语零水印交付页 `https://subrailapi.com/r/<rdm_*>?lang=ru` 与可直接展示给买家的俄语激活文本（支持 `?format=text`）。

### 3. 3 分钟无网站开店 Telegram 自动发卡 Bot (`starters/telegram-auto-shop-bot/`)

适合尚未搭建独立发卡站的个人商家：

- 支持 `/start`、`/catalog`（实时只展示 `status === "operational"` 商品并自动计算加价）、`/buy <SKU>`、`/confirm <ORDER_ID>`、`/order <ORDER_ID>`、`/profit`。
- 内置 `Dockerfile`、`docker-compose.yml` 与 `railway.json`，支持一键部署到 Railway 或任意 VPS。

---

## 关键工程规范（务必遵守）

1. **`sk_*` 严禁进入浏览器前端**：所有发卡/直充请求仅在服务端执行，前端或买家端只发 `rdm_*` 一次性领卡链接。
2. **遇到 `202 reconciling_uncertain` 或超时绝不换 `Idempotency-Key`**：请查询 `GET /v1/orders/{id}` 或等待 Webhook 回调，严禁更换幂等键重放导致双倍履约。
3. **动态过滤 `status === "operational"`**：当前 60 款目录中 12 款核心直充 SKU（如 `GPT_PLUS_1M` `$18.20`、`CLD_PRO_1M` `$25.50`）、19 款原子现货与 4 款虚拟卡场景处于生产在线；`XPM_*` 仅限沙盒联调。

---

## 运行自动化测试

```bash
npm test
```

> **第三方商标非关联声明：** SubRail 为独立的技术履约与虚拟卡自动化接入套件。文中提及的 OpenAI / ChatGPT、Anthropic / Claude、Google / Gemini、xAI / Grok、Cursor、Midjourney、Windsurf、Suno、Devin、Nous Hermes、Digiseller、Plati.Market、GGsel、Dujiao-Next、独角数卡、Telegram 等品牌与商标均归其各自所有者所有，不代表任何官方背书或合作关系；使用本插件须严格遵守各平台服务条款与合规要求。
