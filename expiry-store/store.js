'use strict';

function createExpiryStore(ttlMs, now = Date.now) {
  if (typeof ttlMs !== 'number' || !Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new RangeError('ttlMs must be a finite number greater than zero');
  }
  if (typeof now !== 'function') throw new TypeError('now must be a function');
  const entries = new Map();
  function checkKey(key) {
    if (typeof key !== 'string' || key.length === 0) {
      throw new TypeError('key must be a non-empty string');
    }
  }
  function alive(key, time) {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (time - entry.timestamp >= ttlMs) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  }
  return {
    set(key, value) {
      checkKey(key);
      entries.set(key, { value, timestamp: now() });
    },
    get(key) {
      checkKey(key);
      return alive(key, now())?.value;
    },
    size() {
      const time = now();
      for (const key of entries.keys()) alive(key, time);
      return entries.size;
    },
  };
}

module.exports = { createExpiryStore };
