'use strict';

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

function formatBytes(count) {
  if (typeof count !== 'number' || Number.isNaN(count)) {
    throw new TypeError('count must be a number (not NaN)');
  }
  if (count < 0) {
    throw new RangeError('count must not be negative');
  }
  if (count > Number.MAX_SAFE_INTEGER) {
    throw new RangeError('count must not exceed Number.MAX_SAFE_INTEGER');
  }
  if (!Number.isInteger(count)) {
    throw new RangeError('count must be a whole number');
  }

  const bytes = BigInt(count);
  let divisor = 1n;
  let unit = 0;
  while (unit < UNITS.length - 1 && bytes >= divisor * 1024n) {
    divisor *= 1024n;
    unit += 1;
  }
  if (unit === 0) return `${bytes} B`;

  // Integer arithmetic keeps exact ties and nearby values independent of
  // floating point rounding. Units are chosen before display rounding.
  const tenths = (bytes * 10n + divisor / 2n) / divisor;
  return `${tenths / 10n}.${tenths % 10n} ${UNITS[unit]}`;
}

module.exports = { formatBytes };
