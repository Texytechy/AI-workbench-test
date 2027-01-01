'use strict';

/**
 * Returns true only when value is an even whole number (a number type,
 * finite, integer, divisible by 2). Everything else returns false.
 * @param {unknown} value
 * @returns {boolean}
 */
function isEven(value) {
  return typeof value === 'number' && Number.isInteger(value) && value % 2 === 0;
}

module.exports = { isEven };
