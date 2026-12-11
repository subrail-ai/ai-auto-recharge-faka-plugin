FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY connectors ./connectors
COPY gateway ./gateway
ENV PORT=8788
ENV HOST=localhost
ENV SEED_DEMO=false
EXPOSE 8788
CMD ["node", "gateway/src/server.mjs"]
