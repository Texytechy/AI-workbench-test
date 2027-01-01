'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isEven } = require('./even.js');

test('returns true for even whole numbers, including zero and negatives', () => {
  assert.equal(isEven(4), true);
  assert.equal(isEven(0), true);
  assert.equal(isEven(-6), true);
});

test('returns false for odd whole numbers', () => {
  assert.equal(isEven(7), false);
  assert.equal(isEven(-3), false);
});

test('returns false for values that are not whole numbers', () => {
  assert.equal(isEven(2.5), false);
  assert.equal(isEven(NaN), false);
  assert.equal(isEven(Infinity), false);
  assert.equal(isEven('4'), false);
  assert.equal(isEven(null), false);
});
