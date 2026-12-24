'use strict';

function createTally(bucketMs, now) {
  if (arguments.length < 2) now = Date.now;
  if (typeof bucketMs !== 'number' || !Number.isFinite(bucketMs) || bucketMs <= 0) {
    throw new RangeError('bucketMs must be a finite number above zero');
  }
  if (typeof now !== 'function') throw new TypeError('now must be a function');
  const start = now();
  let bucket = 0;
  let current = 0;
  let prior = 0;
  function advance() {
    const next = Math.floor((now() - start) / bucketMs);
    if (next !== bucket) {
      prior = next === bucket + 1 ? current : 0;
      current = 0;
      bucket = next;
    }
  }
  return {
    add() { advance(); current += 1; },
    count() { advance(); return current; },
    previous() { advance(); return prior; },
  };
}

module.exports = { createTally };
