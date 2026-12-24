'use strict';

/** Create a staleness flag using a millisecond clock. */
function createStaleFlag(maxAgeMs, now = Date.now) {
  if (typeof maxAgeMs !== 'number' || !Number.isFinite(maxAgeMs) || maxAgeMs <= 0) {
    throw new RangeError('maxAgeMs must be a finite number greater than zero');
  }
  if (typeof now !== 'function') {
    throw new TypeError('now must be a function');
  }
  let refreshedAt = now();
  return {
    refresh() {
      refreshedAt = now();
    },
    isStale() {
      return now() - refreshedAt >= maxAgeMs;
    },
  };
}

module.exports = { createStaleFlag };
