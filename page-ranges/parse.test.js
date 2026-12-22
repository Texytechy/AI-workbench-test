'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parsePageRanges } = require('./parse');

test('required sample', () => {
  assert.deepEqual(parsePageRanges('8-10, 1-3, 2, 5', 12), [1, 2, 3, 5, 8, 9, 10]);
});
test('single page and inclusive boundaries', () => {
  assert.deepEqual(parsePageRanges('1', 1), [1]);
  assert.deepEqual(parsePageRanges('5', 5), [5]);
  assert.deepEqual(parsePageRanges('2-2', 5), [2]);
});
test('overlaps, duplicates and unordered parts', () => {
  assert.deepEqual(parsePageRanges('5-7,2-5,3,7,1', 7), [1, 2, 3, 4, 5, 6, 7]);
});
test('spaces around parts and hyphens; leading zeros', () => {
  assert.deepEqual(parsePageRanges('  03 - 05 , 01 , 2  ', 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(parsePageRanges('\t1\t-\t2\n, 4 ', 4), [1, 2, 4]);
});
test('non-string text throws TypeError', () => {
  for (const text of [undefined, null, 1, true, {}, [], new String('1')]) {
    assert.throws(() => parsePageRanges(text, 5), { name: 'TypeError', message: /text.*string/ });
  }
});
test('invalid lastPage throws TypeError', () => {
  for (const limit of [undefined, null, '5', 0, -1, 1.5, NaN, Infinity, -Infinity, 5n, {}, true]) {
    assert.throws(() => parsePageRanges('1', limit), { name: 'TypeError', message: /lastPage.*whole number.*1/ });
  }
});
test('empty text throws named RangeError', () => {
  for (const text of ['', ' \t\n']) {
    assert.throws(() => parsePageRanges(text, 5), { name: 'RangeError', message: /empty text/ });
  }
});
test('empty comma parts throw named RangeError', () => {
  for (const text of [',1', '1,', '1,,2', '1, ,2', ',']) {
    assert.throws(() => parsePageRanges(text, 5), { name: 'RangeError', message: /empty part/ });
  }
});
test('malformed numbers and ranges throw named RangeError', () => {
  for (const text of ['-1', '+1', '1.5', '1e0', '0x1', 'one', '1 2', '1-', '-2', '1--2', '1-2-3', '1/2', '1;2', '1–2', '１２']) {
    assert.throws(() => parsePageRanges(text, 5), { name: 'RangeError', message: /invalid number\/range part/ });
  }
});
test('zero pages are rejected at either endpoint', () => {
  for (const text of ['0', '00', '0-2', '2-0']) {
    assert.throws(() => parsePageRanges(text, 5), { name: 'RangeError', message: /page 0/ });
  }
});
test('pages above lastPage are rejected at either endpoint', () => {
  for (const text of ['6', '1-6', '6-7', '6-2', '999999999999999999999999']) {
    assert.throws(() => parsePageRanges(text, 5), { name: 'RangeError', message: /above lastPage/ });
  }
});
test('reversed ranges throw named RangeError', () => {
  assert.throws(() => parsePageRanges('4-2', 5), { name: 'RangeError', message: /reversed range/ });
});
test('safe integer boundary singleton terminates correctly', () => {
  assert.deepEqual(parsePageRanges('9007199254740991', Number.MAX_SAFE_INTEGER), [Number.MAX_SAFE_INTEGER]);
});
test('unsafe endpoints throw instead of rounding or collapsing pages', () => {
  const lastPage = 2 ** 53 + 2;
  for (const text of [
    '9007199254740993',
    '9007199254740992-9007199254740993',
    '9007199254740991-9007199254740992',
    '9007199254740992-9007199254740991',
    '9007199254740992',
    '1,9007199254740993',
  ]) {
    assert.throws(() => parsePageRanges(text, lastPage), {
      name: 'RangeError', message: /safe integer limit/,
    });
  }
});
test('safe boundary ranges remain exact with a larger whole-number lastPage', () => {
  const max = Number.MAX_SAFE_INTEGER;
  assert.deepEqual(parsePageRanges('9007199254740990-9007199254740991', 2 ** 53 + 2), [max - 1, max]);
  assert.deepEqual(parsePageRanges('1', Number.MAX_VALUE), [1]);
  assert.throws(() => parsePageRanges('9007199254740992', max), {
    name: 'RangeError', message: /above lastPage/,
  });
});
