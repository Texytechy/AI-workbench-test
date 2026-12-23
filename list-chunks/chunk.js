'use strict';

function chunk(list, size) {
  if (!Array.isArray(list)) {
    throw new TypeError('list must be an array');
  }
  if (typeof size !== 'number' || Number.isNaN(size)) {
    throw new TypeError('size must be a number (not NaN)');
  }
  if (!Number.isInteger(size)) {
    throw new RangeError('size must be a finite whole number');
  }
  if (size < 1) {
    throw new RangeError('size must be at least 1');
  }

  const groups = [];
  for (let index = 0; index < list.length; index += size) {
    groups.push(list.slice(index, index + size));
  }
  return groups;
}

module.exports = { chunk };
