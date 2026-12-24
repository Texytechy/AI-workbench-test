'use strict';

function createLease(ttlMs, now = Date.now) {
  if (typeof ttlMs !== 'number' || !Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new RangeError('ttlMs must be a finite positive number');
  }
  if (typeof now !== 'function') {
    throw new TypeError('now must be a function');
  }
  let renewedAt;
  let renewed = false;
  return {
    renew() {
      renewedAt = now();
      renewed = true;
    },
    held() {
      return renewed && now() - renewedAt < ttlMs;
    },
  };
}

module.exports = { createLease };
