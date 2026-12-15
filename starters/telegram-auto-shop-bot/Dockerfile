FROM node:20-alpine

WORKDIR /app

COPY package.json ./
COPY src ./src
COPY starters/telegram-auto-shop-bot ./starters/telegram-auto-shop-bot

RUN mkdir -p /app/starters/telegram-auto-shop-bot/data && chown -R node:node /app
USER node

ENV NODE_ENV=production
ENV BOT_ORDER_STORE_FILE=/app/starters/telegram-auto-shop-bot/data/bot-orders.json
ENV MARKUP_CONFIG_PATH=/app/starters/telegram-auto-shop-bot/config/markup.example.json

HEALTHCHECK --interval=60s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "const fs=require('fs');process.exit(fs.existsSync('/app/starters/telegram-auto-shop-bot/src/bot.mjs')?0:1)"

CMD ["node", "starters/telegram-auto-shop-bot/src/bot.mjs"]
