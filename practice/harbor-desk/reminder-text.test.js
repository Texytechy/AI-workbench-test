'use strict';

// All data below is INVENTED placeholder data.
const test = require('node:test');
const assert = require('node:assert/strict');
const { reminderText, hasPhoneReference, MAX_SMS_LENGTH } = require('./reminder-text');

const PRACTICE = 'Harbor Desk Dental';

test('normal reminder produces the expected text within 160 characters', () => {
  const text = reminderText({ time: '09:30', patient_ref: 'P-001' }, PRACTICE);
  assert.equal(
    text,
    'Harbor Desk Dental: Reminder for P-001. Your dental appointment is at 09:30. Reply YES to confirm or NO to reschedule.'
  );
  assert.ok(text.length <= MAX_SMS_LENGTH);
});

test('long practice name is cut to fit 160 characters', () => {
  const longName = 'Harbor Desk Dental and Family Orthodontics of the Invented Bay Area Example Group';
  const reminder = { time: '14:05', patient_ref: 'P-002-EXTENDED-REFERENCE-ABCDEFG' };
  const text = reminderText(reminder, longName);
  assert.ok(text.length <= MAX_SMS_LENGTH, `length ${text.length}`);
  assert.ok(text.startsWith('Harbor Desk Dental'));
  assert.match(text, /\.\.\.: Reminder for P-002-EXTENDED-REFERENCE-ABCDEFG\./);
  assert.ok(text.includes('14:05'));
  assert.ok(!text.includes(longName));
});

test('long practice name with short ref is cut to exactly fit and never exceeds 160', () => {
  for (let n = 1; n <= 300; n += 1) {
    const text = reminderText({ time: '08:00', patient_ref: 'P-003' }, 'H'.repeat(n));
    assert.ok(text.length <= MAX_SMS_LENGTH, `name length ${n} gave ${text.length}`);
  }
  const text = reminderText({ time: '08:00', patient_ref: 'P-003' }, 'H'.repeat(300));
  assert.equal(text.length, MAX_SMS_LENGTH);
});

test('cut does not split a surrogate pair', () => {
  const text = reminderText({ time: '08:00', patient_ref: 'P-003' }, '\u{1F9B7}'.repeat(100));
  assert.ok(text.length <= MAX_SMS_LENGTH);
  assert.doesNotMatch(text, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
});

test('missing time is rejected', () => {
  assert.throws(() => reminderText({ patient_ref: 'P-001' }, PRACTICE), /time is required/);
  assert.throws(() => reminderText({ time: '', patient_ref: 'P-001' }, PRACTICE), /time is required/);
  assert.throws(() => reminderText({ time: null, patient_ref: 'P-001' }, PRACTICE), /time is required/);
});

test('invalid time and missing patient_ref are rejected', () => {
  assert.throws(() => reminderText({ time: '25:00', patient_ref: 'P-001' }, PRACTICE), RangeError);
  assert.throws(() => reminderText({ time: '9:30', patient_ref: 'P-001' }, PRACTICE), RangeError);
  assert.throws(() => reminderText({ time: '09:30' }, PRACTICE), /patient_ref is required/);
  assert.throws(() => reminderText(null, PRACTICE), TypeError);
});

test('output contains no phone reference', () => {
  const reminder = { time: '10:15', patient_ref: 'P-002', phone_ref: 'PH-555-0100-INVENTED' };
  const text = reminderText(reminder, 'Harbor Desk Dental call 555-010-0199');
  assert.equal(hasPhoneReference(text), false, text);
  assert.ok(!text.includes('PH-555'));
  assert.ok(!text.includes('phone_ref'));
  assert.ok(!/\d{3}[-. ]?\d{3,4}/.test(text.replace('10:15', '')));
  assert.equal(
    text,
    'Harbor Desk Dental: Reminder for P-002. Your dental appointment is at 10:15. Reply YES to confirm or NO to reschedule.'
  );
});

test('patient_ref that looks like a phone number is rejected', () => {
  assert.throws(
    () => reminderText({ time: '10:15', patient_ref: '+1 555 010 0199' }, PRACTICE),
    /phone reference/
  );
});
