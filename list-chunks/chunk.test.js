'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { chunk } = require('./chunk');

test('splits the sample in order with a partial final group', () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});

test('empty input returns an empty array', () => {
  assert.deepEqual(chunk([], 2), []);
});

test('size larger than the list produces one group', () => {
  assert.deepEqual(chunk([1, 2], 5), [[1, 2]]);
});

test('size equal to list length produces one group', () => {
  assert.deepEqual(chunk([1, 2, 3], 3), [[1, 2, 3]]);
});

test('size one produces singleton groups', () => {
  assert.deepEqual(chunk([1, 2, 3], 1), [[1], [2], [3]]);
});

test('exact multiples have no trailing empty group', () => {
  assert.deepEqual(chunk([1, 2, 3, 4], 2), [[1, 2], [3, 4]]);
});

test('preserves frozen input and item references, with new group arrays', () => {
  const first = Object.freeze({ id: 1 });
  const second = Object.freeze(['nested']);
  const third = Object.freeze({ id: 3 });
  const list = Object.freeze([first, second, third]);
  const result = chunk(list, 2);
  assert.deepEqual(list, [first, second, third]);
  assert.strictEqual(result[0][0], first);
  assert.strictEqual(result[0][1], second);
  assert.strictEqual(result[1][0], third);
  assert.notStrictEqual(result[0], list);
  assert.notStrictEqual(result[0], result[1]);
  result[0].push('new');
  assert.equal(list.length, 3);
  assert.deepEqual(second, ['nested']);
});

for (const list of [null, undefined, {}, 'abc', 42, new Uint8Array([1])]) {
  test(`rejects non-array list: ${String(list)}`, () => {
    assert.throws(() => chunk(list, 2), TypeError);
  });
}

for (const size of ['2', null, undefined, NaN, true, {}, [], 2n, Symbol('size')]) {
  test(`rejects invalid size type/value: ${String(size)}`, () => {
    assert.throws(() => chunk([1, 2], size), TypeError);
  });
}

for (const size of [0, -0, -1]) {
  test(`rejects size below one: ${String(size)}`, () => {
    assert.throws(() => chunk([1], size), {
      name: 'RangeError', message: /size.*at least 1/i,
    });
  });
}

for (const size of [0.5, 1.5, -1.5, Infinity, -Infinity]) {
  test(`rejects non-whole or infinite size: ${String(size)}`, () => {
    assert.throws(() => chunk([1], size), {
      name: 'RangeError', message: /size.*finite whole number/i,
    });
  });
}

test('validates size even for empty input', () => {
  assert.throws(() => chunk([], undefined), TypeError);
  assert.throws(() => chunk([], 0), RangeError);
});
