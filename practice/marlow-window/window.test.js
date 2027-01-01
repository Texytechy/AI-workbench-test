'use strict';

// Tests for the Marlow Street Physio (INVENTED) reminder window check.
// Dates are built with the local-time Date constructor, so the tests hold in
// any host time zone.

const test = require('node:test');
const assert = require('node:assert/strict');
const { isWithinReminderWindow } = require('./window.js');

// Local time on 15 Jan 2027 (month index 0 = January).
const at = (h, m = 0, s = 0, ms = 0) => new Date(2027, 0, 15, h, m, s, ms);

test('inside the window (12:30) is true', () => {
  assert.equal(isWithinReminderWindow(at(12, 30)), true);
});

test('before the window (07:59:59.999 and 00:00) is false', () => {
  assert.equal(isWithinReminderWindow(at(7, 59, 59, 999)), false);
  assert.equal(isWithinReminderWindow(at(0, 0)), false);
});

test('after the window (20:00:00.001 and 23:59:59.999) is false', () => {
  assert.equal(isWithinReminderWindow(at(20, 0, 0, 1)), false);
  assert.equal(isWithinReminderWindow(at(23, 59, 59, 999)), false);
});

test('08:00:00.000 start edge is inclusive (true)', () => {
  assert.equal(isWithinReminderWindow(at(8, 0, 0, 0)), true);
});

test('20:00:00.000 end edge is inclusive (true)', () => {
  assert.equal(isWithinReminderWindow(at(20, 0, 0, 0)), true);
});

test('same day: true when reminder is on the given day', () => {
  const day = new Date(2027, 0, 15, 0, 0);
  assert.equal(isWithinReminderWindow(at(9, 15), day), true);
  assert.equal(isWithinReminderWindow(at(20, 0), new Date(2027, 0, 15, 23, 59)), true);
});

test('same day: false when reminder is on another day, even inside 08:00-20:00', () => {
  assert.equal(isWithinReminderWindow(new Date(2027, 0, 16, 12, 0), at(12, 0)), false);
  assert.equal(isWithinReminderWindow(new Date(2027, 0, 14, 12, 0), at(12, 0)), false);
  // Same date and month, different year.
  assert.equal(isWithinReminderWindow(new Date(2028, 0, 15, 12, 0), at(12, 0)), false);
});

test('input: non-Date values are rejected with TypeError (no string parsing)', () => {
  for (const bad of ['2027-01-15T12:00', '12:00', 1799913600000, null, undefined, {}]) {
    assert.throws(() => isWithinReminderWindow(bad), TypeError);
  }
  assert.throws(() => isWithinReminderWindow(at(12, 0), '2027-01-15'), TypeError);
});

test('input: invalid Date is rejected with RangeError', () => {
  assert.throws(() => isWithinReminderWindow(new Date('not a date')), RangeError);
  assert.throws(() => isWithinReminderWindow(at(12, 0), new Date(NaN)), RangeError);
});

test('input: reminder Date is not mutated', () => {
  const reminder = at(10, 0);
  const before = reminder.getTime();
  isWithinReminderWindow(reminder, at(0, 0));
  assert.equal(reminder.getTime(), before);
});
