'use strict';

/** Return the median of a nonempty array of finite numbers without mutation. */
function median(list) {
  if (!Array.isArray(list)) {
    throw new TypeError('median requires an array');
  }
  if (list.length === 0) {
    throw new RangeError('median requires a nonempty array');
  }
  for (const value of list) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new TypeError('median requires every item to be a finite number');
    }
  }
  const sorted = [...list].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  const lower = sorted[middle - 1];
  const upper = sorted[middle];
  // Avoid overflowing the sum of large finite values of the same sign.
  return (lower < 0) === (upper < 0)
    ? lower + (upper - lower) / 2
    : (lower + upper) / 2;
}

module.exports = { median };
