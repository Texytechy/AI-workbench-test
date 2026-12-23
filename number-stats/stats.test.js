'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const stats = require('./stats');

const sample = [2, 4, 4, 4, 5, 5, 7, 9];
const cases = {
  mean: [
    ['sample', sample, 5],
    ['singleton', [7], 7],
    ['negatives', [-6, -2], -4],
    ['fractions', [0.5, 1.5], 1],
    ['mixed signs', [-3, 0, 3], 0],
    ['repeated values', [4, 4, 4], 4],
  ],
  mode: [
    ['sample', sample, [4]],
    ['singleton', [7], [7]],
    ['negatives', [-2, -6, -2], [-2]],
    ['fractions', [1.5, 0.5, 1.5], [1.5]],
    ['two modes sorted numerically', [10, 2, 10, 2, 3], [2, 10]],
    ['all unique sorted numerically', [10, -2, 3, 0], [-2, 0, 3, 10]],
    ['three tied modes', [3, 1, 2, 3, 2, 1], [1, 2, 3]],
  ],
  range: [
    ['sample', sample, 7],
    ['singleton', [7], 0],
    ['negatives', [-6, -2], 4],
    ['fractions', [0.25, 1.5], 1.25],
    ['mixed signs', [-3, 0, 3], 6],
    ['repeated values', [4, 4, 4], 0],
  ],
  variance: [
    ['sample', sample, 4],
    ['singleton', [7], 0],
    ['negatives', [-6, -2], 4],
    ['fractions', [0.5, 1.5], 0.25],
    ['mixed signs population denominator', [-3, 0, 3], 6],
    ['repeated values', [4, 4, 4], 0],
  ],
};

for (const [name, fn] of Object.entries(stats)) {
  for (const [description, input, expected] of cases[name]) {
    test(`${name}: ${description}`, () => assert.deepStrictEqual(fn(input), expected));
  }
  test(`${name}: does not mutate frozen input`, () => {
    const input = Object.freeze([9, -2, 0.5, -2]);
    const before = [...input];
    fn(input);
    assert.deepStrictEqual(input, before);
  });
  test(`${name}: rejects empty array with function name`, () => {
    assert.throws(() => fn([]), { name: 'RangeError', message: `${name}: array must not be empty` });
  });
  for (const input of [null, undefined, '123', 12, {}, { 0: 2, length: 1 }]) {
    test(`${name}: rejects non-array ${String(input)}`, () => {
      assert.throws(() => fn(input), { name: 'TypeError', message: `${name}: expected an array` });
    });
  }
  for (const [label, value] of [
    ['text', '2'], ['null', null], ['undefined', undefined], ['NaN', NaN],
    ['Infinity', Infinity], ['negative Infinity', -Infinity], ['boolean', true],
    ['object', {}], ['bigint', 2n], ['symbol', Symbol('number')],
  ]) {
    test(`${name}: rejects ${label} at position 1`, () => {
      assert.throws(() => fn([1, value, 3]), {
        name: 'TypeError', message: `${name}: item at position 1 must be a finite number`,
      });
    });
  }
  test(`${name}: sparse hole is invalid undefined at position 1`, () => {
    assert.throws(() => fn([1, , 3]), {
      name: 'TypeError', message: `${name}: item at position 1 must be a finite number`,
    });
  });
  test(`${name}: reports first invalid position`, () => {
    assert.throws(() => fn([null, NaN]), {
      name: 'TypeError', message: `${name}: item at position 0 must be a finite number`,
    });
  });
}
