import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * File-backed + in-memory idempotency & order state store with per-key async mutex
 * and atomic temp-file rename writes. Prevents duplicate SubRail writes across retries.
 */
export class FileOrderLockStore {
  constructor(filePath = null) {
    this.filePath = filePath;
    this.state = { orders: {}, activeCards: {} };
    this.loaded = false;
    this.keyLocks = new Map();
    this.writeQueue = Promise.resolve();
  }

  async init() {
    if (this.loaded) return;
    if (this.filePath) {
      try {
        const raw = await fs.readFile(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        this.state = {
          orders: parsed.orders && typeof parsed.orders === 'object' ? parsed.orders : {},
          activeCards: parsed.activeCards && typeof parsed.activeCards === 'object' ? parsed.activeCards : {}
        };
      } catch (err) {
        if (err && err.code !== 'ENOENT') {
          throw err;
        }
        await this.persist();
      }
    }
    this.loaded = true;
  }

  async persist() {
    if (!this.filePath) return;
    const targetDir = path.dirname(this.filePath);
    const runWrite = async () => {
      await fs.mkdir(targetDir, { recursive: true });
      const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(this.state, null, 2), 'utf8');
      await fs.rename(tmpPath, this.filePath);
    };
    this.writeQueue = this.writeQueue.then(runWrite, runWrite);
    await this.writeQueue;
  }

  async withOrderLock(orderKey, handler) {
    await this.init();
    const prev = this.keyLocks.get(orderKey) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    const chained = prev.then(() => current, () => current);
    this.keyLocks.set(orderKey, chained);

    await prev;
    try {
      return await handler();
    } finally {
      release();
      if (this.keyLocks.get(orderKey) === chained) {
        this.keyLocks.delete(orderKey);
      }
    }
  }

  async getOrder(orderKey) {
    await this.init();
    return this.state.orders[orderKey] ? structuredClone(this.state.orders[orderKey]) : null;
  }

  async findOrderBySubrailId(subrailOrderId) {
    await this.init();
    if (!subrailOrderId) return null;
    for (const [key, record] of Object.entries(this.state.orders)) {
      if (record.subrailOrderId === subrailOrderId || record.cardId === subrailOrderId) {
        return { key, record: structuredClone(record) };
      }
    }
    return null;
  }

  async upsertOrder(orderKey, patch) {
    await this.init();
    const existing = this.state.orders[orderKey] || {
      orderKey,
      createdAt: new Date().toISOString()
    };
    const next = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString()
    };
    this.state.orders[orderKey] = next;
    await this.persist();
    return structuredClone(next);
  }

  async listOrders() {
    await this.init();
    return Object.values(this.state.orders).map((item) => structuredClone(item));
  }

  async getActiveCard(scene) {
    await this.init();
    const card = this.state.activeCards[scene];
    return card ? structuredClone(card) : null;
  }

  async setActiveCard(scene, cardRecord) {
    await this.init();
    if (!cardRecord) {
      delete this.state.activeCards[scene];
    } else {
      this.state.activeCards[scene] = { ...cardRecord, updatedAt: new Date().toISOString() };
    }
    await this.persist();
  }
}
