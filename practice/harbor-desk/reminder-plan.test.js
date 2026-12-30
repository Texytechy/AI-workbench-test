'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { planReminders, isValidDate, isValidTime } = require('./reminder-plan');

const HEADER = 'date,time,patient_ref,phone_ref';
const csv = (...rows) => [HEADER, ...rows].join('\n');

test('normal day returns all reminders for the target date', () => {
  const result = planReminders(csv(
    '2027-01-15,09:00,P-001,T-001',
    '2027-01-15,10:30,P-002,T-002',
  ), '2027-01-15');
  assert.deepEqual(result, {
    reminders: [
      { date: '2027-01-15', time: '09:00', patient_ref: 'P-001', phone_ref: 'T-001' },
      { date: '2027-01-15', time: '10:30', patient_ref: 'P-002', phone_ref: 'T-002' },
    ],
    skipped: 0,
  });
});

test('empty file, blank-only file and header-only file give no reminders', () => {
  for (const text of ['', '\n\n', '  \r\n', HEADER, `${HEADER}\n`]) {
    assert.deepEqual(planReminders(text, '2027-01-15'), { reminders: [], skipped: 0 }, JSON.stringify(text));
  }
});

test('malformed rows are skipped and counted', () => {
  const result = planReminders(csv(
    '2027-01-15,09:00,P-001,T-001',
    ',09:15,P-002,T-002',             // missing date
    '2027-01-15,,P-003,T-003',        // missing time
    '15/01/2027,09:30,P-004,T-004',   // wrong date format
    '2027-02-30,09:30,P-005,T-005',   // impossible calendar date
    '2027-01-15,24:00,P-006,T-006',   // hour out of range
    '2027-01-15,9:45,P-007,T-007',    // not zero-padded HH:mm
    '2027-01-15,09:60,P-008,T-008',   // minute out of range
    '2027-01-15,10:00,P-009',         // too few columns
    '2027-01-15,10:00,P-010,T-010,x', // too many columns
  ), '2027-01-15');
  assert.equal(result.skipped, 9);
  assert.deepEqual(result.reminders.map(r => r.patient_ref), ['P-001']);
});

test('valid rows for other dates are ignored and not counted as skipped', () => {
  const result = planReminders(csv(
    '2027-01-14,09:00,P-001,T-001',
    '2027-01-15,11:00,P-002,T-002',
    '2027-01-16,08:00,P-003,T-003',
    '2026-13-01,08:00,P-004,T-004',   // invalid on any date: counted
  ), '2027-01-15');
  assert.deepEqual(result.reminders.map(r => r.patient_ref), ['P-002']);
  assert.equal(result.skipped, 1);
});

test('reminders are sorted by time; equal times keep input order', () => {
  const result = planReminders(csv(
    '2027-01-15,14:00,P-001,T-001',
    '2027-01-15,08:05,P-002,T-002',
    '2027-01-15,23:59,P-003,T-003',
    '2027-01-15,08:05,P-004,T-004',
    '2027-01-15,00:00,P-005,T-005',
  ), '2027-01-15');
  assert.deepEqual(result.reminders.map(r => `${r.time} ${r.patient_ref}`), [
    '00:00 P-005', '08:05 P-002', '08:05 P-004', '14:00 P-001', '23:59 P-003',
  ]);
});

test('CRLF, BOM, blank lines, spaces and reordered columns are handled', () => {
  const text = '﻿phone_ref, patient_ref ,time,date\r\n\r\nT-002,P-002, 10:00 ,2027-01-15\r\nT-001,P-001,09:00,2027-01-15\r\n';
  assert.deepEqual(planReminders(text, '2027-01-15'), {
    reminders: [
      { date: '2027-01-15', time: '09:00', patient_ref: 'P-001', phone_ref: 'T-001' },
      { date: '2027-01-15', time: '10:00', patient_ref: 'P-002', phone_ref: 'T-002' },
    ],
    skipped: 0,
  });
});

test('reference values are preserved exactly (no number coercion)', () => {
  const result = planReminders(csv('2027-01-15,09:00,P-007,T-0042'), '2027-01-15');
  assert.equal(result.reminders[0].patient_ref, 'P-007');
  assert.equal(result.reminders[0].phone_ref, 'T-0042');
});

test('leap days are validated as real calendar dates', () => {
  assert.equal(isValidDate('2028-02-29'), true);
  assert.equal(isValidDate('2027-02-29'), false);
  assert.equal(isValidDate('2000-02-29'), true);
  assert.equal(isValidDate('1900-02-29'), false);
  assert.equal(isValidDate('2027-04-31'), false);
  assert.equal(isValidDate('2027-00-10'), false);
  assert.equal(isValidTime('00:00'), true);
  assert.equal(isValidTime('23:59'), true);
  assert.equal(isValidTime('12:00:00'), false);
  const result = planReminders(csv(
    '2028-02-29,09:00,P-001,T-001',
    '2027-02-29,09:00,P-002,T-002',
  ), '2028-02-29');
  assert.deepEqual(result.reminders.map(r => r.patient_ref), ['P-001']);
  assert.equal(result.skipped, 1);
});

test('invalid arguments and headers throw', () => {
  assert.throws(() => planReminders(null, '2027-01-15'), TypeError);
  assert.throws(() => planReminders(HEADER, '2027-1-15'), RangeError);
  assert.throws(() => planReminders(HEADER, '2027-02-30'), RangeError);
  assert.throws(() => planReminders(HEADER, undefined), RangeError);
  assert.throws(() => planReminders('date,time,patient_ref\n2027-01-15,09:00,P-001', '2027-01-15'), /header/);
  assert.throws(() => planReminders('2027-01-15,09:00,P-001,T-001', '2027-01-15'), /header/);
  assert.throws(() => planReminders('date,date,time,patient_ref,phone_ref', '2027-01-15'), /header/);
  // Exactly four header columns: an extra named column or a trailing empty column is rejected.
  assert.throws(() => planReminders('date,time,patient_ref,phone_ref,note\n2027-01-15,09:00,P-001,T-001,x', '2027-01-15'), /header/);
  assert.throws(() => planReminders('date,time,patient_ref,phone_ref,\n2027-01-15,09:00,P-001,T-001,', '2027-01-15'), /header/);
  assert.throws(() => planReminders('date,time,patient_ref,phone_ref,', '2027-01-15'), /header/);
});
