'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { toRoman } = require('./roman');

const examples = [
  [1, 'I'], [2, 'II'], [3, 'III'], [4, 'IV'], [5, 'V'],
  [9, 'IX'], [10, 'X'], [39, 'XXXIX'], [40, 'XL'], [49, 'XLIX'],
  [50, 'L'], [90, 'XC'], [100, 'C'], [400, 'CD'], [500, 'D'],
  [900, 'CM'], [1000, 'M'], [1994, 'MCMXCIV'], [3998, 'MMMCMXCVIII'],
  [3999, 'MMMCMXCIX'],
];
for (const [value, expected] of examples) {
  test(`toRoman(${value}) = ${expected}`, () => {
    assert.equal(toRoman(value), expected);
  });
}

test('non-numbers and NaN produce useful TypeErrors without coercion', () => {
  for (const value of ['4', '', null, undefined, NaN, true, {}, [], 4n, Symbol('4'), new Number(4), () => 4]) {
    assert.throws(() => toRoman(value), { name: 'TypeError', message: /number/ });
  }
  assert.throws(() => toRoman(), TypeError);
});

test('finite non-integers produce useful RangeErrors', () => {
  for (const value of [0.5, 1.5, -1.5, 3999.5]) {
    assert.throws(() => toRoman(value), { name: 'RangeError', message: /whole integer/ });
  }
});

test('out-of-range integers including signed zero produce useful RangeErrors', () => {
  for (const value of [-1, 0, -0, 4000, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => toRoman(value), { name: 'RangeError', message: /1 through 3999/ });
  }
});

test('both infinities produce documented finite-range errors', () => {
  for (const value of [Infinity, -Infinity]) {
    assert.throws(() => toRoman(value), { name: 'RangeError', message: /finite.*1 through 3999/ });
  }
});

test('all 3999 valid integers have canonical, unique, value-preserving encodings', () => {
  const canonical = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
  const weights = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  const seen = new Set();
  for (let value = 1; value <= 3999; value++) {
    const roman = toRoman(value);
    assert.match(roman, canonical);
    assert.ok(roman.length > 0);
    assert.doesNotMatch(roman, /(.)\1{3}/);
    assert.ok(!seen.has(roman), `duplicate encoding at ${value}`);
    seen.add(roman);
    let decoded = 0;
    for (let i = 0; i < roman.length; i++) {
      const current = weights[roman[i]];
      const next = weights[roman[i + 1]] || 0;
      decoded += current < next ? -current : current;
    }
    assert.equal(decoded, value);
  }
  assert.equal(seen.size, 3999);
});
