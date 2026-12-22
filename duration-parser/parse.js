'use strict';

const UNIT_SECONDS = Object.freeze(
  Object.assign(Object.create(null), {
    d: 86400n,
    h: 3600n,
    m: 60n,
    s: 1n,
  }),
);

const UNIT_ORDER = Object.freeze(
  Object.assign(Object.create(null), {
    d: 0,
    h: 1,
    m: 2,
    s: 3,
  }),
);

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

const DIGITS_RE = /[0-9]+/y;
const LETTERS_RE = /\p{L}+/uy;
const WHITESPACE_RE = /\s+/y;

function matchAt(re, str, pos) {
  re.lastIndex = pos;
  const match = re.exec(str);
  return match ? match[0] : null;
}

/**
 * Parse a duration string into integer seconds.
 *
 * Rules:
 * - One or more parts, each a whole number immediately followed by one unit
 *   letter: d (days), h (hours), m (minutes), s (seconds).
 * - Upper-case unit letters (D, H, M, S) are accepted.
 * - Parts may be separated by whitespace or no spaces at all.
 * - Units must appear in d, h, m, s order and each unit may appear at most once.
 *
 * @param {string} text
 * @returns {number} Integer duration in seconds.
 * @throws {TypeError} When text is not a string.
 * @throws {RangeError} When text is empty, malformed, has an unknown/repeated/
 *   out-of-order unit, contains a negative or fractional number, or exceeds
 *   Number.MAX_SAFE_INTEGER seconds.
 */
function parseDuration(text) {
  if (typeof text !== 'string') {
    throw new TypeError('parseDuration: text must be a string');
  }

  const trimmed = text.trim();
  if (trimmed.length === 0) {
    throw new RangeError('parseDuration: empty duration text');
  }

  let pos = 0;
  const len = trimmed.length;
  let total = 0n;
  let lastOrder = -1;
  let lastUnit = null;
  const seenUnits = new Set();

  while (pos < len) {
    const ws = matchAt(WHITESPACE_RE, trimmed, pos);
    if (ws !== null) {
      pos += ws.length;
      continue;
    }

    const ch = trimmed[pos];

    if (ch === '-') {
      const next = trimmed[pos + 1];
      const nextNext = trimmed[pos + 2];
      if (
        (next !== undefined && /[0-9]/.test(next)) ||
        (next === '.' && nextNext !== undefined && /[0-9]/.test(nextNext))
      ) {
        throw new RangeError('parseDuration: negative number is not allowed');
      }
      throw new RangeError(
        'parseDuration: unexpected "-" (negative number is not allowed)',
      );
    }

    if (ch === '.') {
      if (pos + 1 < len && /[0-9]/.test(trimmed[pos + 1])) {
        throw new RangeError('parseDuration: fractional number is not allowed');
      }
      throw new RangeError('parseDuration: unexpected "."');
    }

    if (ch === '+') {
      throw new RangeError('parseDuration: leading "+" sign is not allowed');
    }

    const digits = matchAt(DIGITS_RE, trimmed, pos);
    if (digits === null) {
      const letters = matchAt(LETTERS_RE, trimmed, pos);
      if (letters !== null) {
        const lower = /^[a-zA-Z]$/.test(letters) ? letters.toLowerCase() : null;
        if (lower !== null && Object.hasOwn(UNIT_SECONDS, lower)) {
          throw new RangeError(
            `parseDuration: missing number before unit "${letters}"`,
          );
        }
        throw new RangeError(
          `parseDuration: invalid token "${letters}" (expected a whole number followed by a unit)`,
        );
      }
      const cp = String.fromCodePoint(trimmed.codePointAt(pos));
      throw new RangeError(`parseDuration: unexpected character "${cp}"`);
    }

    pos += digits.length;

    if (pos < len && trimmed[pos] === '.') {
      throw new RangeError('parseDuration: fractional number is not allowed');
    }

    if (pos >= len || /\s/.test(trimmed[pos])) {
      throw new RangeError(
        `parseDuration: missing unit after number "${digits}"`,
      );
    }

    const rawUnit = matchAt(LETTERS_RE, trimmed, pos);
    if (rawUnit === null) {
      const cp = String.fromCodePoint(trimmed.codePointAt(pos));
      throw new RangeError(
        `parseDuration: missing unit after number "${digits}" (unexpected "${cp}")`,
      );
    }

    pos += rawUnit.length;

    const unit = /^[a-zA-Z]$/.test(rawUnit) ? rawUnit.toLowerCase() : null;
    if (unit === null || !Object.hasOwn(UNIT_SECONDS, unit)) {
      throw new RangeError(`parseDuration: unknown unit "${rawUnit}"`);
    }

    if (seenUnits.has(unit)) {
      throw new RangeError(`parseDuration: repeated unit "${unit}"`);
    }

    const order = UNIT_ORDER[unit];
    if (order < lastOrder) {
      throw new RangeError(
        `parseDuration: units out of order ("${unit}" cannot follow "${lastUnit}")`,
      );
    }

    seenUnits.add(unit);
    lastOrder = order;
    lastUnit = unit;

    total += BigInt(digits) * UNIT_SECONDS[unit];
    if (total > MAX_SAFE_BIGINT) {
      throw new RangeError(
        'parseDuration: duration exceeds maximum safe integer seconds',
      );
    }
  }

  return Number(total);
}

module.exports = { parseDuration };
