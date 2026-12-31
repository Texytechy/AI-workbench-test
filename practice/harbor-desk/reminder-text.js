'use strict';

// Builds the SMS text for one appointment reminder.
// Practice data is INVENTED (Harbor Desk Dental); no real data is used.

const MAX_SMS_LENGTH = 160;
const MAX_PATIENT_REF_LENGTH = 32;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const ELLIPSIS = '...';
// A phone reference: a run of 7 or more digits, optionally separated by
// spaces, dots, dashes, slashes or brackets, optionally starting with +.
const PHONE_LIKE_RE = /\+?\(?\d(?:[\s().\/-]*\d){6,}/g;
// Words that point the reader to a phone number. Letter-only boundaries, so an
// underscore or digit next to the word (phone_ref, call5550100) still counts.
const PHONE_WORD_RE = /(?<!\p{L})(?:phone|tel|telephone|call|mobile|cell)(?!\p{L})/giu;
// Safety limit for the clean-up passes; each pass removes text, so the loop
// reaches a fixed point long before this.
const MAX_CLEAN_PASSES = 50;

function hasPhoneReference(text) {
  PHONE_LIKE_RE.lastIndex = 0;
  PHONE_WORD_RE.lastIndex = 0;
  return PHONE_LIKE_RE.test(text) || PHONE_WORD_RE.test(text);
}

function removeUnbalancedParens(text) {
  let out = text;
  let prev;
  do {
    prev = out;
    out = out.replace(/\(\s*\)/g, ' ');
  } while (out !== prev);
  const open = (out.match(/\(/g) || []).length;
  const close = (out.match(/\)/g) || []).length;
  return open === close ? out : out.replace(/[()]/g, ' ');
}

// Removes phone-like digit runs and phone words until nothing changes, so a
// removal can never join leftovers into a new phone reference.
function cleanPracticeName(name) {
  let out = name.replace(/_/g, ' ');
  for (let pass = 0; pass < MAX_CLEAN_PASSES; pass += 1) {
    PHONE_LIKE_RE.lastIndex = 0;
    PHONE_WORD_RE.lastIndex = 0;
    const next = removeUnbalancedParens(
      out.replace(PHONE_LIKE_RE, ' ').replace(PHONE_WORD_RE, ' ')
    )
      .replace(/\s+/g, ' ')
      .replace(/^[\s.,;:\/-]+|[\s,;:\/-]+$/g, '')
      .trim();
    if (next === out) break;
    out = next;
  }
  if (hasPhoneReference(out)) {
    throw new Error('practiceName could not be cleaned of phone references');
  }
  return out;
}

function buildText(practice, patientRef, time) {
  return `${practice}: Reminder for ${patientRef}. Your dental appointment is at ${time}. Reply YES to confirm or NO to reschedule.`;
}

/**
 * @param {{time: string, patient_ref: string}} reminder
 * @param {string} practiceName
 * @returns {string} SMS text, at most 160 characters, without a phone reference.
 */
function reminderText(reminder, practiceName) {
  if (reminder === null || typeof reminder !== 'object') {
    throw new TypeError('reminder must be an object');
  }
  const { time, patient_ref: patientRef } = reminder;
  if (time === undefined || time === null || (typeof time === 'string' && time.trim() === '')) {
    throw new Error('reminder time is required');
  }
  if (typeof time !== 'string' || !TIME_RE.test(time.trim())) {
    throw new RangeError('reminder time must be HH:MM (24-hour)');
  }
  if (typeof patientRef !== 'string' || patientRef.trim() === '') {
    throw new Error('reminder patient_ref is required');
  }
  const ref = patientRef.trim();
  if (ref.length > MAX_PATIENT_REF_LENGTH) {
    throw new RangeError(`patient_ref must be at most ${MAX_PATIENT_REF_LENGTH} characters`);
  }
  if (hasPhoneReference(ref)) {
    throw new Error('patient_ref must not contain a phone reference');
  }
  if (typeof practiceName !== 'string') {
    throw new TypeError('practiceName must be a string');
  }
  const practice = cleanPracticeName(practiceName);
  if (practice === '') {
    throw new Error('practiceName is required');
  }

  const cleanTime = time.trim();
  let text = buildText(practice, ref, cleanTime);
  if (text.length > MAX_SMS_LENGTH) {
    const room = MAX_SMS_LENGTH - buildText('', ref, cleanTime).length;
    // room is always > ELLIPSIS.length because patient_ref and time are bounded.
    const chars = Array.from(practice); // cut on code points, never mid-surrogate
    let cut = chars.join('');
    // Keep cutting while the result is too long OR the cut created a phone
    // reference (for example 'Callisto' cut to 'Call...').
    while (
      chars.length > 0 &&
      (cut.trimEnd().length + ELLIPSIS.length > room ||
        hasPhoneReference(buildText(cut.trimEnd() + ELLIPSIS, ref, cleanTime)))
    ) {
      chars.pop();
      cut = chars.join('');
    }
    text = buildText(cut.trimEnd() + ELLIPSIS, ref, cleanTime);
  }
  // Final guard on the whole output: never return a phone reference.
  if (text.length > MAX_SMS_LENGTH || hasPhoneReference(text)) {
    throw new Error('could not build a safe reminder text');
  }
  return text;
}

module.exports = { reminderText, hasPhoneReference, MAX_SMS_LENGTH };
