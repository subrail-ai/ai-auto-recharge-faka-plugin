# SubRail — Плагин автоматической выдачи AI-подписок и виртуальных карт для Digiseller, Plati.Market, GGsel и Telegram

[English & 中文](./README.md) · [简体中文](./README.zh-CN.md) · [Русская версия](./README.ru.md) · [Матрица совместимости BIN и подписок](https://github.com/subrail-ai/ai-subscription-card-matrix)

> **Краткое описание:**
> **SubRail AI Auto-Recharge Faka Plugin** — это плагин автоматизированной выдачи AI-подписок и виртуальных карт с привязкой к мерчанту (**Automated AI Subscription Fulfillment & Merchant-Locked Virtual Card Plugin**) на чистом **Node.js 20+ ESM** (без сторонних npm-зависимостей). Подключает **Digiseller / Plati.Market / GGsel**, **Dujiao-Next** и **Telegram-бота** к 60 SKU каталога SubRail, проверке аккаунта до списания (0% потерь при отказе), пополняемым 72-часовым картам и white-label страницам выдачи `/r/:token?lang=ru` без водяных знаков.

---

## Преимущества для продавцов на Plati.Market, Digiseller и GGsel

1. **Прямая русскоязычная выдача без бренда платформы (`?lang=ru`)**:
   Покупатель на Plati / GGsel получает персональную ссылку вида `https://subrailapi.com/r/<rdm_*>?lang=ru` (темы `Kinetic Monolith`, `Swiss Ticket`, `Pocket Glass`) на русском языке.
2. **Экономия на открытии виртуальных карт (`POST /v1/cards/{id}/recharge`)**:
   - Открытие карты Live стоит от **`$2.60`** (`$2.85` для номиналов `$30+`) и автоматически снижается по 8 уровням SVIP (по накопительному пополнению USDT) до **`$1.10/карта`**.
   - Повторное пополнение активной карты (`$5–$500`, лимит карты до `$2,000`) проходит с **0% комиссии за повторное открытие** — **1 карта стабильно обслуживает 5–6 аккаунтов**, снижая стоимость открытия до **`$0.22–$0.52` на аккаунт**.
3. **Защита баланса до списания и 0% комиссия USDT**:
   - Пополнение баланса в USDT (BEP20 / TRC20) с **0% комиссией платформы** (от `$10`, зачисление за 1–3 минуты).
   - Проверка аккаунта перед оплатой (preflight) и атомарная блокировка склада: при отказе баланс не списывается (`balance_deducted_minor = 0`).
4. **Бесплатный старт — `$500` на тестовый баланс без привязки карты**:
   Регистрация по email на **<https://subrailapi.com/login?ref=github_oss>**.
   При приглашении коллеги с чистым пополнением **`≥$100`** и тратами **`≥$35`** за 30 дней оба участника получают бонусные статусы (**30 дней Super SVIP** пригласившему и **30 дней Mini VIP** приглашённому).

---

## Быстрая проверка маржинальности за 30 секунд (без регистрации)

```bash
git clone https://github.com/subrail-ai/ai-auto-recharge-faka-plugin.git
cd ai-auto-recharge-faka-plugin
node scripts/demo-profit-check.mjs
```

---

## Адаптер Digiseller / Plati.Market / GGsel (`connectors/digiseller-plati/`)

- Маппинг `id_goods` -> SubRail SKU: `connectors/digiseller-plati/config/digiseller-sku-map.example.json`
- Проверка подписи `SHA-256` через `crypto.timingSafeEqual`
- Жёсткий детерминированный `Idempotency-Key = sha256("digiseller:" + id_goods + ":" + unique_code)` (исключает дубли при повторных callback от площадки)
- Запуск сервера:

```bash
cp connectors/digiseller-plati/.env.example connectors/digiseller-plati/.env
npm run start:digiseller
```

Эндпоинт `POST /digiseller/deliver?format=text` сразу отдаёт готовую строку для авто-выдачи товара на русском языке.

---

## Telegram-бот авто-продаж за 3 минуты (`starters/telegram-auto-shop-bot/`)

- Фильтрует только активные SKU (`status === "operational"`) из `GET /v1/catalog`
- Гибкая наценка (`config/markup.example.json` или `DEFAULT_MARKUP_PCT`)
- Готовые `Dockerfile`, `docker-compose.yml` и `railway.json` для деплоя

---

## Проверка безопасности и тесты

```bash
npm test
```

> **Отказ от ответственности (товарные знаки):** SubRail является независимой инфраструктурой автоматизации биллинга и выдачи подписок. Упомянутые названия сторонних сервисов (OpenAI / ChatGPT, Anthropic / Claude, Google / Gemini, xAI / Grok, Cursor, Midjourney, Windsurf, Suno, Devin, Digiseller, Plati.Market, GGsel, Telegram и др.) принадлежат их законным владельцам и не означают официального партнёрства. Используйте плагин исключительно в рамках правил соответствующих площадок.
