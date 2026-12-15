FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY connectors ./connectors
COPY gateway ./gateway
RUN mkdir -p /app/gateway/data && chown -R node:node /app
USER node
ENV PORT=8788
ENV HOST=0.0.0.0
ENV SEED_DEMO=false
EXPOSE 8788
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8788) + '/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "gateway/src/server.mjs"]
