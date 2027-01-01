'use strict';

// Opening-hours formatter for Marlow Street Physio.
// The practice is INVENTED; no real customer data is used.
//
// Conventions (see README.md):
// - Input: an array of periods { day, open, close }.
//   day   'Mon'..'Sun' (case-insensitive, three-letter abbreviation).
//   open, close  'HH:MM' 24-hour time, 00:00..23:59; close must be later
//   than open on the same day (no overnight periods).
// - Output: an array of exactly seven strings in the order Mon..Sun.
//   'Mon 08:00 to 17:00' for one period, 'Mon closed' for no period.
//   Several periods on one day are sorted by open time and joined with ', ':
//   'Mon 08:00 to 12:00, 13:00 to 17:00'. Periods that touch (one closes when
//   the next opens) are merged into one. Overlapping periods are rejected.
// - Invalid input throws: TypeError for wrong types/shapes, RangeError for
//   unknown days, malformed or out-of-range times, close <= open, overlaps.

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function toMinutes(value, field, index) {
  if (typeof value !== 'string') {
    throw new TypeError(`period ${index}: ${field} must be a string`);
  }
  const match = TIME_RE.exec(value);
  if (!match) {
    throw new RangeError(`period ${index}: ${field} must be HH:MM (00:00-23:59)`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

function normalizeDay(value, index) {
  if (typeof value !== 'string') {
    throw new TypeError(`period ${index}: day must be a string`);
  }
  const lower = value.trim().toLowerCase();
  const day = DAYS.find((d) => d.toLowerCase() === lower);
  if (!day) {
    throw new RangeError(`period ${index}: unknown day (use Mon..Sun)`);
  }
  return day;
}

function formatHours(periods) {
  if (!Array.isArray(periods)) {
    throw new TypeError('periods must be an array');
  }
  const byDay = new Map(DAYS.map((d) => [d, []]));

  periods.forEach((period, index) => {
    if (period === null || typeof period !== 'object' || Array.isArray(period)) {
      throw new TypeError(`period ${index}: must be an object`);
    }
    const day = normalizeDay(period.day, index);
    const open = toMinutes(period.open, 'open', index);
    const close = toMinutes(period.close, 'close', index);
    if (close <= open) {
      throw new RangeError(`period ${index}: close must be later than open`);
    }
    byDay.get(day).push({ open, close, openText: period.open, closeText: period.close });
  });

  return DAYS.map((day) => {
    const list = byDay.get(day).slice().sort((a, b) => a.open - b.open);
    if (list.length === 0) return `${day} closed`;
    const merged = [];
    for (const p of list) {
      const last = merged[merged.length - 1];
      if (last && p.open < last.close) {
        throw new RangeError(`${day}: overlapping periods`);
      }
      if (last && p.open === last.close) {
        last.close = p.close;
        last.closeText = p.closeText;
      } else {
        merged.push({ ...p });
      }
    }
    return `${day} ${merged.map((p) => `${p.openText} to ${p.closeText}`).join(', ')}`;
  });
}

module.exports = { formatHours, DAYS };
