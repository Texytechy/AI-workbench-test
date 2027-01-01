'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { formatHours } = require('./hours');

// Marlow Street Physio is an invented practice; all hours below are made up.

test('example week: seven lines in Mon..Sun order with exact format', () => {
  const result = formatHours([
    { day: 'Mon', open: '08:00', close: '17:00' },
    { day: 'Tue', open: '08:00', close: '17:00' },
    { day: 'Wed', open: '09:30', close: '19:00' },
    { day: 'Thu', open: '08:00', close: '17:00' },
    { day: 'Fri', open: '08:00', close: '16:00' },
    { day: 'Sat', open: '09:00', close: '12:00' },
  ]);
  assert.deepEqual(result, [
    'Mon 08:00 to 17:00',
    'Tue 08:00 to 17:00',
    'Wed 09:30 to 19:00',
    'Thu 08:00 to 17:00',
    'Fri 08:00 to 16:00',
    'Sat 09:00 to 12:00',
    'Sun closed',
  ]);
});

test('empty list gives seven closed days', () => {
  assert.deepEqual(formatHours([]), [
    'Mon closed', 'Tue closed', 'Wed closed', 'Thu closed',
    'Fri closed', 'Sat closed', 'Sun closed',
  ]);
});

test('input order does not matter and day names are case-insensitive', () => {
  const result = formatHours([
    { day: 'sun', open: '10:00', close: '14:00' },
    { day: 'WED', open: '07:45', close: '18:15' },
  ]);
  assert.deepEqual(result, [
    'Mon closed', 'Tue closed', 'Wed 07:45 to 18:15', 'Thu closed',
    'Fri closed', 'Sat closed', 'Sun 10:00 to 14:00',
  ]);
});

test('multiple periods on one day are sorted and joined with a comma', () => {
  const result = formatHours([
    { day: 'Tue', open: '13:30', close: '18:00' },
    { day: 'Tue', open: '08:00', close: '12:00' },
  ]);
  assert.equal(result[1], 'Tue 08:00 to 12:00, 13:30 to 18:00');
  assert.equal(result.length, 7);
});

test('touching periods are merged into one', () => {
  const result = formatHours([
    { day: 'Thu', open: '12:00', close: '17:00' },
    { day: 'Thu', open: '08:00', close: '12:00' },
  ]);
  assert.equal(result[3], 'Thu 08:00 to 17:00');
});

test('overlapping periods are rejected', () => {
  assert.throws(() => formatHours([
    { day: 'Fri', open: '08:00', close: '12:00' },
    { day: 'Fri', open: '11:00', close: '15:00' },
  ]), { name: 'RangeError', message: /Fri: overlapping/ });
});

test('invalid times are rejected', () => {
  for (const [open, close] of [
    ['8:00', '17:00'], ['08:00', '24:00'], ['08:60', '17:00'], ['08:00', '5pm'],
  ]) {
    assert.throws(() => formatHours([{ day: 'Mon', open, close }]), RangeError,
      `${open}-${close} should be rejected`);
  }
});

test('close not later than open is rejected (no overnight periods)', () => {
  assert.throws(() => formatHours([{ day: 'Mon', open: '17:00', close: '17:00' }]),
    { name: 'RangeError', message: /close must be later/ });
  assert.throws(() => formatHours([{ day: 'Sat', open: '22:00', close: '02:00' }]),
    RangeError);
});

test('unknown day and wrong shapes are rejected', () => {
  assert.throws(() => formatHours([{ day: 'Monday', open: '08:00', close: '17:00' }]), RangeError);
  assert.throws(() => formatHours([{ day: 'Xyz', open: '08:00', close: '17:00' }]), RangeError);
  assert.throws(() => formatHours(null), TypeError);
  assert.throws(() => formatHours('Mon 08:00'), TypeError);
  assert.throws(() => formatHours([null]), TypeError);
  assert.throws(() => formatHours([{ day: 'Mon', open: 800, close: '17:00' }]), TypeError);
  assert.throws(() => formatHours([{ open: '08:00', close: '17:00' }]), TypeError);
});

test('input array is not modified', () => {
  const input = [{ day: 'Mon', open: '13:00', close: '17:00' }, { day: 'Mon', open: '08:00', close: '13:00' }];
  const copy = JSON.parse(JSON.stringify(input));
  formatHours(input);
  assert.deepEqual(input, copy);
});
