'use strict';

function createQuota(limit, windowMs, now = Date.now) {
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new RangeError('limit must be an integer above zero');
  }
  if (typeof windowMs !== 'number' || !Number.isFinite(windowMs) || windowMs <= 0) {
    throw new RangeError('windowMs must be a finite number above zero');
  }
  if (typeof now !== 'function') {
    throw new TypeError('now must be a function');
  }
  const createdAt = now();
  let windowIndex = 0;
  let grants = 0;

  function refresh() {
    const currentIndex = Math.floor((now() - createdAt) / windowMs);
    if (currentIndex !== windowIndex) {
      windowIndex = currentIndex;
      grants = 0;
    }
  }

  return {
    take() {
      refresh();
      if (grants >= limit) return false;
      grants += 1;
      return true;
    },
    remaining() {
      refresh();
      return limit - grants;
    },
  };
}

module.exports = { createQuota };
