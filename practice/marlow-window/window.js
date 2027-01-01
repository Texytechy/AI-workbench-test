'use strict';

// Marlow Street Physio (INVENTED practice customer) reminder time window check.
//
// Input contract:
//   isWithinReminderWindow(reminder[, day])
//   - reminder: a valid Date instance (required). Strings, numbers and other
//     values are rejected with a TypeError so no ambiguous time parsing can
//     happen. An invalid Date (getTime() is NaN) is rejected with a RangeError.
//   - day: optional valid Date instance naming the calendar day the reminder
//     must fall on. Only its local year, month and date are used. When it is
//     omitted, the window is the reminder's own local calendar day.
//   - All checks use the host's local time zone (Date#getHours etc.).
//
// Edge decision: both edges are INCLUSIVE, at millisecond precision.
//   07:59:59.999 -> false, 08:00:00.000 -> true,
//   20:00:00.000 -> true,  20:00:00.001 -> false.
//
// Returns true only when the reminder is on the same local calendar day as
// `day` (if given) and its local time is between 08:00 and 20:00 inclusive.

const START_MS = 8 * 60 * 60 * 1000;
const END_MS = 20 * 60 * 60 * 1000;

function assertValidDate(value, name) {
  if (!(value instanceof Date)) {
    throw new TypeError(`${name} must be a Date instance`);
  }
  if (Number.isNaN(value.getTime())) {
    throw new RangeError(`${name} must be a valid Date`);
  }
}

function isWithinReminderWindow(reminder, day) {
  assertValidDate(reminder, 'reminder');
  if (day !== undefined) {
    assertValidDate(day, 'day');
    if (
      reminder.getFullYear() !== day.getFullYear() ||
      reminder.getMonth() !== day.getMonth() ||
      reminder.getDate() !== day.getDate()
    ) {
      return false;
    }
  }
  const msOfDay =
    ((reminder.getHours() * 60 + reminder.getMinutes()) * 60 +
      reminder.getSeconds()) * 1000 +
    reminder.getMilliseconds();
  return msOfDay >= START_MS && msOfDay <= END_MS;
}

module.exports = { isWithinReminderWindow };
