'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseDuration } = require('./parse.js');

test('sample from the requirement', () => {
  assert.equal(parseDuration('1h 30m 15s'), 5415);
});

test('days and all four units in d, h, m, s order', () => {
  assert.equal(parseDuration('2d'), 172800);
  assert.equal(parseDuration('1d 2h 3m 4s'), 93784);
  assert.equal(parseDuration('1d 15s'), 86415);
});

test('uppercase and mixed-case unit letters are accepted', () => {
  assert.equal(parseDuration('1D 2H 3M 4S'), 93784);
  assert.equal(parseDuration('1H 30m 15S'), 5415);
});

test('parts with no spaces and multiple or surrounding spaces', () => {
  assert.equal(parseDuration('1h30m15s'), 5415);
  assert.equal(parseDuration('1d2h3m4s'), 93784);
  assert.equal(parseDuration('  1h   30m  '), 5400);
});

test('zero values, leading zeros, and unnormalized totals', () => {
  assert.equal(parseDuration('0s'), 0);
  assert.equal(parseDuration('0d 0h 0m 0s'), 0);
  assert.equal(parseDuration('01h 05m 09s'), 3909);
  assert.equal(parseDuration('90m'), 5400);
  assert.equal(parseDuration('48h'), 172800);
});

test('safe integer boundary is respected', () => {
  assert.equal(
    parseDuration('9007199254740991s'),
    Number.MAX_SAFE_INTEGER,
  );
  assert.throws(
    () => parseDuration('9007199254740992s'),
    { name: 'RangeError', message: /safe integer/i },
  );
  assert.throws(
    () => parseDuration('104249991375d'),
    { name: 'RangeError', message: /safe integer/i },
  );
});

test('non-string input throws TypeError', () => {
  for (const bad of [
    undefined,
    null,
    42,
    NaN,
    true,
    {},
    [],
    Symbol('1s'),
    new String('1s'),
  ]) {
    assert.throws(
      () => parseDuration(bad),
      { name: 'TypeError', message: /string/i },
    );
  }
});

test('empty or whitespace-only text throws RangeError naming empty', () => {
  for (const empty of ['', '   ', '\t\n ']) {
    assert.throws(
      () => parseDuration(empty),
      { name: 'RangeError', message: /empty/i },
    );
  }
});

test('unknown unit throws RangeError naming unknown unit', () => {
  for (const bad of ['1w', '2Y', '500ms', '1h 2x', '1toString']) {
    assert.throws(
      () => parseDuration(bad),
      { name: 'RangeError', message: /unknown unit/i },
    );
  }
});

test('repeated unit throws RangeError naming repeated unit', () => {
  for (const bad of ['1h 2h', '1h 2H', '1s 1s', '1h 30m 2h', '1d2d']) {
    assert.throws(
      () => parseDuration(bad),
      { name: 'RangeError', message: /repeated unit/i },
    );
  }
});

test('units out of order throw RangeError naming out of order', () => {
  for (const bad of ['30m 1h', '1s 1m', '1h 1d', '1d 5s 2m', '10s2h', '2M 1H']) {
    assert.throws(
      () => parseDuration(bad),
      { name: 'RangeError', message: /out of order/i },
    );
  }
});

test('negative number throws RangeError naming negative number', () => {
  for (const bad of ['-5s', '-0s', '1h -30m', '1h-30m', '-1.5h', '-.5m']) {
    assert.throws(
      () => parseDuration(bad),
      { name: 'RangeError', message: /negative number/i },
    );
  }
});

test('fractional number throws RangeError naming fractional number', () => {
  for (const bad of ['1.5h', '0.5s', '.5m', '1.0s', '1h 2.5m', '1h.5m']) {
    assert.throws(
      () => parseDuration(bad),
      { name: 'RangeError', message: /fractional number/i },
    );
  }
});

test('malformed parts throw RangeError with descriptive messages', () => {
  assert.throws(
    () => parseDuration('10'),
    { name: 'RangeError', message: /missing unit/i },
  );
  assert.throws(
    () => parseDuration('1h 30'),
    { name: 'RangeError', message: /missing unit/i },
  );
  assert.throws(
    () => parseDuration('1 h'),
    { name: 'RangeError', message: /missing unit/i },
  );
  assert.throws(
    () => parseDuration('h'),
    { name: 'RangeError', message: /missing number/i },
  );
  assert.throws(
    () => parseDuration('1h m'),
    { name: 'RangeError', message: /missing number/i },
  );
  assert.throws(
    () => parseDuration('+1h'),
    { name: 'RangeError', message: /\+/ },
  );
  assert.throws(
    () => parseDuration('1h, 30m'),
    { name: 'RangeError', message: /unexpected character/i },
  );
});
