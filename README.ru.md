<p align="center">
  <img src="./assets/preview-parallax.png" alt="Шлюз автовыдачи ИИ-подписок и white-label страница выдачи" width="100%" />
</p>

<h1 align="center">ai-auto-recharge-faka-plugin</h1>

<p align="center">
  <strong>Self-hosted шлюз автовыдачи ИИ-подписок и виртуальных карт для Digiseller, Plati.Market, Telegram-шопов и Dujiao-Next</strong><br/>
  <sub>White-label страница выдачи на русском (`/r/:token?lang=ru`) без чужих логотипов · Офлайн-проверка до списания ($0 потерь) · Ноль внешних зависимостей</sub>
</p>

<p align="center">
  <a href="./README.md">English</a> ·
  <a href="./README.zh-CN.md">简体中文</a> ·
  <a href="./README.ru.md"><strong>Русский</strong></a> ·
  <a href="./gateway/docker-compose.yml">Docker Compose</a> ·
  <a href="https://github.com/subrail-ai/ai-subscription-card-matrix/blob/main/README.ru.md">Матрица 16 ИИ-сервисов</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520.0%20ESM-111827?style=flat-square" alt="Node 20+" />
  <img src="https://img.shields.io/badge/Зависимости-Ноль-1D4ED8?style=flat-square" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/Режим-Локально%20и%20Офлайн-16A34A?style=flat-square" alt="Offline First" />
  <img src="https://img.shields.io/badge/License-MIT-475569?style=flat-square" alt="MIT" />
</p>

---

## Что решает этот шлюз

Если вы продаёте ChatGPT Plus, Claude Pro, Cursor, Midjourney, Gemini или SuperGrok на **FunPay / Plati.Market / Digiseller / в Telegram-боте**, этот репозиторий закрывает рутину без внешних npm-пакетов:

1. **White-label страница выдачи `/r/:token?lang=ru`**: покупатель открывает ссылку, видит только ваш магазин, без передачи пароля вставляет токен или получает виртуальную карту с привязкой к мерчанту и безналоговым ZIP США (`97201`).
2. **Проверка аккаунта до списания (`$0.00` потерь)**: если у покупателя уже активна подписка или просрочен токен — система остановит выдачу до списания баланса.
3. **Готовые коннекторы**: Digiseller / Plati.Market (SHA-256), Telegram-бот, Dujiao-Next / ACG-Faka / ZCard / EPay. Без настроенного секрета вебхуки отклоняются с кодом `401`.
4. **Работает локально + переключение на облачный API одной строкой**: стартуйте на своей локальной очереди (`manual`) или своём пуле карт SQLite (`local_card`), а при росте объёма переключите `FULFILLMENT_PROVIDER=subrail` в `.env` (пополнение активной карты `$0`, закрытие карты в любой момент с возвратом остатка).

<p align="center">
  <img src="./assets/preview-redeem.png" alt="Страница выдачи покупателю /r/:token" width="96%" />
</p>

---

## Быстрый старт за 30 секунд (без API-ключа)

```bash
git clone https://github.com/subrail-ai/ai-auto-recharge-faka-plugin.git
cd ai-auto-recharge-faka-plugin
npm run start:gateway
# -> Обзор:                http://localhost:8788/
# -> Демо (ChatGPT):       http://localhost:8788/r/rdm_demo_chatgpt_direct?lang=ru
# -> Демо (Карта Cursor):  http://localhost:8788/r/rdm_demo_cursor_card72h?lang=ru
npm test
```

Подключение облачного канала и бесплатный тестовый режим (`sk_test_*`) без привязки карты: [subrailapi.com/?lang=ru](https://subrailapi.com/?lang=ru&utm_source=github_faka) (**0% комиссия за пополнение USDT BEP20/TRC20, от `$10`**).

Канал обновлений и прямая связь: Telegram [`@SubRailNews`](https://t.me/SubRailNews) · [`@SubRailHQ`](https://t.me/SubRailHQ)

## Лицензия

[MIT](./LICENSE)
