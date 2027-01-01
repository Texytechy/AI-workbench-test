'use strict';

// Patient reference check for Marlow Street Physio (INVENTED practice).
// A valid reference is exactly: uppercase "P-" followed by three ASCII digits,
// e.g. "P-042". Nothing else is allowed (no spaces, no newline, no extra text).

// [0-9] is spelled out so only ASCII digits match. The regex has no /m flag,
// and the length is also checked explicitly, so a trailing "\n" can never pass.
const REF_RE = /^P-[0-9]{3}$/;
const REF_LENGTH = 5;

function isValidPatientRef(value) {
  if (typeof value !== 'string') return false;
  if (value.length !== REF_LENGTH) return false;
  return REF_RE.test(value);
}

module.exports = { isValidPatientRef };
