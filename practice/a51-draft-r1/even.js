'use strict';

/**
 * Returns true only when value is a whole number (a finite integer of type
 * number) that is divisible by 2. Everything else returns false: odd
 * integers, fractions, NaN, Infinity, strings, bigint and other types.
 *
 * @param {*} value
 * @returns {boolean}
 */
function isEven(value) {
  return Number.isInteger(value) && value % 2 === 0;
}

module.exports = { isEven };
