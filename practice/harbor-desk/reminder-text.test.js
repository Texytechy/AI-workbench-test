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

// Regression tests for Staff review findings on PR #31 (invented data only).
const REVIEW_REMINDER = { time: '09:30', patient_ref: 'P-001' };

test('finding 1: removing a phone word never joins digits into a phone reference', () => {
  const text = reminderText(REVIEW_REMINDER, 'Harbor Desk 555 call 0100');
  assert.equal(hasPhoneReference(text), false, text);
  assert.ok(!text.includes('555'));
  assert.ok(!text.includes('0100'));
  assert.ok(text.startsWith('Harbor Desk: '));
  // Names that are nothing but a phone reference clean to empty and are rejected.
  for (const name of ['(555) tel 0100', '020-call-7946']) {
    assert.throws(() => reminderText(REVIEW_REMINDER, name), /practiceName is required/, name);
  }
  // With a real name around them the output is safe.
  for (const name of ['Harbor (555) tel 0100 Desk', 'Harbor 020-call-7946 Desk']) {
    const out = reminderText(REVIEW_REMINDER, name);
    assert.equal(hasPhoneReference(out), false, out);
    assert.ok(out.startsWith('Harbor Desk: '), out);
  }
});

test('finding 2: truncation never creates a phone word such as Call...', () => {
  const name = 'Harbor Desk Dental Care Group at The Bayfront Center Callisto Plaza';
  const text = reminderText(REVIEW_REMINDER, name);
  assert.ok(text.length <= MAX_SMS_LENGTH, `length ${text.length}`);
  assert.equal(hasPhoneReference(text), false, text);
  assert.ok(!/Call\.\.\./i.test(text), text);
  assert.match(text, /\.\.\.: Reminder for P-001\./);
  // Every cut position of a name full of phone-word prefixes stays safe.
  const word = 'Callisto Telford Cellar Phoenix Mobilehome ';
  for (let n = 1; n <= 200; n += 1) {
    const out = reminderText(REVIEW_REMINDER, word.repeat(6).slice(0, n) + 'Z');
    assert.ok(out.length <= MAX_SMS_LENGTH, `n=${n} length ${out.length}`);
    assert.equal(hasPhoneReference(out), false, `n=${n}: ${out}`);
  }
});

test('phone sanitization leaves no dangling bracket and catches underscore tokens', () => {
  const text = reminderText(REVIEW_REMINDER, 'Harbor Desk (555) 010-0199');
  assert.equal(text.startsWith('Harbor Desk: '), true, text);
  assert.ok(!/[()]/.test(text), text);
  assert.equal(hasPhoneReference('phone_ref'), true);
  assert.equal(hasPhoneReference('call5550100'), true);
  const underscored = reminderText(REVIEW_REMINDER, 'Harbor phone_line Desk');
  assert.equal(hasPhoneReference(underscored), false, underscored);
  // Balanced brackets in a normal name are kept.
  assert.ok(reminderText(REVIEW_REMINDER, 'Harbor (Bay) Desk').startsWith('Harbor (Bay) Desk: '));
});
