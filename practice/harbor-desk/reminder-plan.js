'use strict';

const COLUMNS = ['date', 'time', 'patient_ref', 'phone_ref'];
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidDate(value) {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

function isValidTime(value) {
  return TIME_RE.test(value);
}

function planReminders(csvText, targetDate) {
  if (typeof csvText !== 'string') {
    throw new TypeError('csvText must be a string');
  }
  if (typeof targetDate !== 'string' || !isValidDate(targetDate)) {
    throw new RangeError('targetDate must be a valid YYYY-MM-DD date');
  }

  const lines = csvText.replace(/^﻿/, '').split(/\r?\n/);
  const rows = lines.filter(line => line.trim() !== '');
  if (rows.length === 0) return { reminders: [], skipped: 0 };

  const header = rows[0].split(',').map(name => name.trim());
  const missing = COLUMNS.filter(name => !header.includes(name));
  if (
    header.length !== COLUMNS.length ||
    missing.length > 0 ||
    new Set(header).size !== header.length
  ) {
    throw new Error(`CSV header must contain exactly these four columns, each once: ${COLUMNS.join(',')}`);
  }
  const index = Object.fromEntries(COLUMNS.map(name => [name, header.indexOf(name)]));

  const reminders = [];
  let skipped = 0;
  for (const line of rows.slice(1)) {
    const fields = line.split(',').map(field => field.trim());
    if (fields.length !== header.length) {
      skipped += 1;
      continue;
    }
    const date = fields[index.date];
    const time = fields[index.time];
    if (!isValidDate(date) || !isValidTime(time)) {
      skipped += 1;
      continue;
    }
    if (date !== targetDate) continue;
    reminders.push({
      date,
      time,
      patient_ref: fields[index.patient_ref],
      phone_ref: fields[index.phone_ref],
    });
  }

  // Array.prototype.sort is stable: equal times keep their input order.
  reminders.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
  return { reminders, skipped };
}

module.exports = { planReminders, isValidDate, isValidTime };
