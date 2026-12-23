'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { median } = require('./median');

const examples = [
  ['required sample', [5, 1, 10, 3], 4],
  ['odd count', [7, 1, 3, 5, 9], 5],
  ['singleton', [42], 42],
  ['numeric sorting', [10, 9, 100], 10],
  ['negative numbers', [-3, -9, -1, -5], -4],
  ['fractions', [0.5, 2.5, 1.5, 3.5], 2],
  ['duplicates', [4, 4, 1], 4],
  ['zero and mixed signs', [-2, 0, 2], 0],
  ['large positive values', [Number.MAX_VALUE, Number.MAX_VALUE], Number.MAX_VALUE],
  ['large negative values', [-Number.MAX_VALUE, -Number.MAX_VALUE], -Number.MAX_VALUE],
  ['opposite extremes', [-Number.MAX_VALUE, Number.MAX_VALUE], 0],
  ['tiny equal values', [Number.MIN_VALUE, Number.MIN_VALUE], Number.MIN_VALUE],
];
for (const [name, input, expected] of examples) {
  test(name, () => assert.equal(median(input), expected));
}

test('does not mutate input, including frozen arrays', () => {
  const input = Object.freeze([5, 1, 10, 3]);
  assert.equal(median(input), 4);
  assert.deepEqual(input, [5, 1, 10, 3]);
});

test('empty array throws RangeError naming the problem', () => {
  assert.throws(() => median([]), { name: 'RangeError', message: /nonempty array/ });
});

for (const input of [null, undefined, '123', 123, {}, true, new Float64Array([1])]) {
  test(`rejects non-array ${String(input)}`, () => {
    assert.throws(() => median(input), TypeError);
  });
}

for (const [name, value] of [
  ['text', '2'], ['null', null], ['undefined', undefined], ['NaN', NaN],
  ['Infinity', Infinity], ['negative Infinity', -Infinity], ['boolean', true],
  ['object', {}], ['array', []], ['bigint', 2n], ['symbol', Symbol('number')],
]) {
  test(`rejects item: ${name}`, () => {
    assert.throws(() => median([1, value, 3]), TypeError);
  });
}

test('rejects sparse arrays', () => {
  assert.throws(() => median(new Array(3)), TypeError);
});
