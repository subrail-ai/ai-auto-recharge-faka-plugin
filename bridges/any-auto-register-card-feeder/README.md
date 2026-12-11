# any-auto-register Card Feeder Bridge

Provides a zero-dependency feeder targeting `any-auto-register`'s `platforms/chatgpt/payment_channels/direct/card_store.py` SQLite schema (`cards` table in `cards.db`).

## Usage

```bash
# Dry-run schema check & spend-cap verification (zero spend)
node bridges/any-auto-register-card-feeder/feeder.mjs --dry-run --db ./tmp-cards.db --max-spend-usd 50

# Live or sandbox provisioning from SubRail into cards.db
SUBRAIL_API_KEY=sk_test_xxx node bridges/any-auto-register-card-feeder/feeder.mjs \
  --provider subrail \
  --db /path/to/any-auto-register/platforms/chatgpt/payment_channels/cards.db \
  --merchant chatgpt.com \
  --amount-usd 20 \
  --max-uses 5 \
  --max-spend-usd 50
```
