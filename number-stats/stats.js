'use strict';

function validate(list, name) {
  if (!Array.isArray(list)) throw new TypeError(`${name}: expected an array`);
  if (list.length === 0) throw new RangeError(`${name}: array must not be empty`);
  for (let position = 0; position < list.length; position += 1) {
    if (typeof list[position] !== 'number' || !Number.isFinite(list[position])) {
      throw new TypeError(`${name}: item at position ${position} must be a finite number`);
    }
  }
}

function mean(list) {
  validate(list, 'mean');
  return list.reduce((sum, value) => sum + value, 0) / list.length;
}

function mode(list) {
  validate(list, 'mode');
  const counts = new Map();
  let highest = 0;
  for (const value of list) {
    const count = (counts.get(value) || 0) + 1;
    counts.set(value, count);
    highest = Math.max(highest, count);
  }
  return [...counts.keys()].filter(value => counts.get(value) === highest).sort((a, b) => a - b);
}

function range(list) {
  validate(list, 'range');
  let minimum = list[0];
  let maximum = list[0];
  for (const value of list) {
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }
  return maximum - minimum;
}

function variance(list) {
  validate(list, 'variance');
  const average = list.reduce((sum, value) => sum + value, 0) / list.length;
  return list.reduce((sum, value) => sum + (value - average) ** 2, 0) / list.length;
}

module.exports = { mean, mode, range, variance };
