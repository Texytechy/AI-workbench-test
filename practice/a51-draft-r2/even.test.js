'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isEven } = require('./even.js');

test('even whole numbers return true (including 0 and negatives)', () => {
  assert.equal(isEven(4), true);
  assert.equal(isEven(0), true);
  assert.equal(isEven(-2), true);
});

test('odd whole numbers return false', () => {
  assert.equal(isEven(3), false);
  assert.equal(isEven(-7), false);
});

test('non-whole numbers and non-numbers return false', () => {
  assert.equal(isEven(2.5), false);
  assert.equal(isEven(NaN), false);
  assert.equal(isEven(Infinity), false);
  assert.equal(isEven('4'), false);
  assert.equal(isEven(null), false);
});
