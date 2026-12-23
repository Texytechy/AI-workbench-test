'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { formatBytes } = require('./format');

const examples = [
  [0, '0 B'], [-0, '0 B'], [1, '1 B'], [1023, '1023 B'],
  [1024, '1.0 KB'], [1536, '1.5 KB'],
  [1024 ** 2 - 1, '1024.0 KB'], [1024 ** 2, '1.0 MB'],
  [1536 * 1024, '1.5 MB'], [1024 ** 3, '1.0 GB'],
  [1024 ** 4, '1.0 TB'], [1024 ** 5, '1024.0 TB'],
  [Number.MAX_SAFE_INTEGER, '8192.0 TB'],
  [1279, '1.2 KB'], [1280, '1.3 KB'], [1281, '1.3 KB'],
  [1024 ** 4 + 1024 ** 4 / 4 - 1, '1.2 TB'],
  [1024 ** 4 + 1024 ** 4 / 4, '1.3 TB'],
  [1024 ** 4 + 1024 ** 4 / 4 + 1, '1.3 TB'],
];
for (const [input, expected] of examples) {
  test(`formats ${input} as ${expected}`, () => {
    assert.equal(formatBytes(input), expected);
  });
}

const nonNumbers = ['1024', null, undefined, NaN, true, {}, [], 1024n, Symbol('bytes'), new Number(1)];
nonNumbers.forEach((input, index) => {
  test(`rejects non-number case ${index + 1}`, () => {
    assert.throws(() => formatBytes(input), TypeError);
  });
});

for (const [input, message] of [
  [-1, /negative/], [-Infinity, /negative/],
  [0.5, /whole/], [1024.5, /whole/],
  [Number.MAX_SAFE_INTEGER + 1, /MAX_SAFE_INTEGER/],
  [Infinity, /MAX_SAFE_INTEGER/],
]) {
  test(`rejects out-of-range ${input}`, () => {
    assert.throws(() => formatBytes(input), { name: 'RangeError', message });
  });
}
