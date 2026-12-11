<p align="center">
  <img src="./assets/logo.svg" width="84" alt="SubRail Open-Source Gateway" />
</p>

<h1 align="center">ai-auto-recharge-faka-plugin</h1>

<p align="center">
  <strong>Self-hosted шлюз автовыдачи подписок ИИ, страница погашения без водяных знаков и коннекторы для Digiseller / Plati.Market / Dujiao-Next / ZCard</strong>
</p>

<p align="center">
  <a href="./README.md">English</a> ·
  <a href="./README.zh-CN.md">简体中文</a> ·
  <a href="./README.ru.md">Русский</a>
</p>

---

## Обзор

**`ai-auto-recharge-faka-plugin`** — автономный self-hosted шлюз (Node.js 20+ ESM, ноль внешних npm-зависимостей) для магазинов цифровых товаров (**Digiseller**, **Plati.Market**, **Dujiao-Next**, **DujiaoKA**, **ACG-Faka**, **ZCard**, **EPay** и **Telegram-ботов**).

По умолчанию шлюз работает **полностью локально и офлайн** на базе встроенного SQLite (`node:sqlite` с резервным атомарным JSON): поддерживает локальную очередь оператора (`manual`), локальный пул виртуальных карт (`local_card`), офлайн-проверку сессий (`/api/preflight`) и 4-язычную страницу выдачи покупателю (`/r/:token` для `ru`, `en`, `zh-CN`, `es`). При необходимости вы можете переключить провайдер на управляемый API-канал (`FULFILLMENT_PROVIDER=subrail`) одной переменной окружения в `.env` (бесплатный баланс **$500 и ключ `sk_test_*`** без привязки карты: <https://subrailapi.com/login?lang=ru&utm_source=github_faka>).

## Быстрый старт (без регистрации и API-ключей)

```bash
git clone https://github.com/subrail-ai/ai-auto-recharge-faka-plugin.git
cd ai-auto-recharge-faka-plugin

npm run start:gateway
# Витрина: http://localhost:8788/
# Демо-страница выдачи: http://localhost:8788/r/rdm_demo_chatgpt_direct

npm run demo
npm test
```

## Безопасность

- **Fail-Closed по умолчанию**: вебхуки `/hook/paid`, `/hook/zcard`, `/hook/epay` и `/hook/subrail-webhook` отклоняют запросы без настроенного HMAC/MD5 секрета (`HTTP 401`).
- **Разделение ключей**: приватные `sk_*` ключи не попадают в браузер; покупатель работает только через одноразовый токен `/r/:token`.

## Лицензия

[MIT](./LICENSE)
