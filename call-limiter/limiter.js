'use strict';

/** A sliding window covers (now - windowMs, now]. Use a nondecreasing clock. */
function createLimiter(maxCalls, windowMs, now) {
  if (!Number.isInteger(maxCalls) || maxCalls < 1) {
    throw new RangeError('maxCalls must be a whole number >= 1');
  }
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new RangeError('windowMs must be a finite number > 0');
  }
  if (arguments.length < 3) now = Date.now;
  if (typeof now !== 'function') {
    throw new TypeError('now must be a function');
  }
  let allowed = [];
  return {
    allow() {
      const time = now();
      allowed = allowed.filter(timestamp => timestamp > time - windowMs);
      if (allowed.length >= maxCalls) return false;
      allowed.push(time);
      return true;
    },
  };
}

module.exports = { createLimiter };
