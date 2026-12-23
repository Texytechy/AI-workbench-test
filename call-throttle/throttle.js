'use strict';

function createThrottle(minGapMs, now) {
  if (arguments.length < 2) now = Date.now;
  if (typeof minGapMs !== 'number' || !Number.isFinite(minGapMs) || minGapMs <= 0) {
    throw new RangeError('minGapMs must be a finite number greater than zero');
  }
  if (typeof now !== 'function') throw new TypeError('now must be a function');
  let lastAccepted;
  return {
    tryCall() {
      const time = now();
      if (lastAccepted === undefined || time - lastAccepted >= minGapMs) {
        lastAccepted = time;
        return true;
      }
      return false;
    },
    waitMs() {
      return lastAccepted === undefined ? 0 : Math.max(0, minGapMs - (now() - lastAccepted));
    },
  };
}

module.exports = { createThrottle };
