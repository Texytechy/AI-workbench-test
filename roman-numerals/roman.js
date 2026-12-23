'use strict';

const SYMBOLS = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
  [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

function toRoman(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new TypeError('value must be a number other than NaN');
  }
  if (!Number.isFinite(value)) {
    throw new RangeError('value must be finite and within 1 through 3999');
  }
  if (!Number.isInteger(value)) {
    throw new RangeError('value must be a whole integer');
  }
  if (value < 1 || value > 3999) {
    throw new RangeError('value must be within 1 through 3999');
  }

  let remaining = value;
  let result = '';
  for (const [amount, symbol] of SYMBOLS) {
    while (remaining >= amount) {
      result += symbol;
      remaining -= amount;
    }
  }
  return result;
}

module.exports = { toRoman };
