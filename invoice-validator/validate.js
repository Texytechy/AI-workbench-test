'use strict';

/**
 * Invoice totals validator (synthetic, dependency-free).
 *
 * All arithmetic is done on exact decimals (BigInt + scale), never on binary
 * floating point, so rounding is deterministic: HALF UP to two decimal places
 * after every multiplication.
 *
 * validateInvoiceTotals(lines, subtotal, taxRatePercent, tax, total)
 *   -> { ok: true } | { ok: false, faults: Fault[] }
 *
 * Fault: { code, field, message, expected?, actual? }
 * The function never throws for bad input; every problem becomes a fault.
 */

const DECIMAL_RE = /^-?\d+(\.\d+)?$/;

/** Parse a number or decimal string into { units: BigInt, scale: number }, or null. */
function parseDecimal(value) {
  let text;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    text = String(value);
  } else if (typeof value === 'string') {
    text = value.trim();
  } else {
    return null;
  }
  if (!DECIMAL_RE.test(text)) return null; // rejects '', '1e5', '12.', '.5', 'abc'
  const negative = text.startsWith('-');
  const body = negative ? text.slice(1) : text;
  const [intPart, fracPart = ''] = body.split('.');
  let units = BigInt(intPart + fracPart);
  if (negative) units = -units;
  return { units, scale: fracPart.length };
}

function pow10(n) {
  return 10n ** BigInt(n);
}

/** Round a non-negative exact decimal HALF UP to 2 places; returns cents (BigInt). */
function roundHalfUpToCents(units, scale) {
  if (scale <= 2) return units * pow10(2 - scale);
  const divisor = pow10(scale - 2);
  const negative = units < 0n;
  const abs = negative ? -units : units;
  let q = abs / divisor;
  if ((abs % divisor) * 2n >= divisor) q += 1n; // half (and above) rounds away from zero
  return negative ? -q : q;
}

/** Format cents (BigInt) as a 2-decimal string, e.g. 32400n -> "324.00". */
function formatCents(cents) {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const s = abs.toString().padStart(3, '0');
  return (negative ? '-' : '') + s.slice(0, -2) + '.' + s.slice(-2);
}

/**
 * Parse a declared money amount: must be a plain decimal with at most two
 * decimal places. Returns cents (BigInt) or pushes a fault and returns null.
 */
function parseMoney(value, field, faults) {
  const d = parseDecimal(value);
  if (d === null) {
    faults.push({
      code: 'INVALID_NUMBER',
      field,
      message: `${field} must be a finite number or decimal string`,
      actual: describe(value),
    });
    return null;
  }
  if (d.scale > 2) {
    // Allow trailing zeros beyond 2 places (e.g. "1.500"), reject real extra precision.
    const extra = pow10(d.scale - 2);
    if (d.units % extra !== 0n) {
      faults.push({
        code: 'TOO_MANY_DECIMALS',
        field,
        message: `${field} must have at most two decimal places`,
        actual: describe(value),
      });
      return null;
    }
    return d.units / extra;
  }
  return d.units * pow10(2 - d.scale);
}

function describe(value) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function parseNonNegativeFactor(value, field, faults, negativeCode) {
  const d = parseDecimal(value);
  if (d === null) {
    faults.push({
      code: 'INVALID_NUMBER',
      field,
      message: `${field} must be a finite number or decimal string`,
      actual: describe(value),
    });
    return null;
  }
  if (d.units < 0n) {
    faults.push({
      code: negativeCode,
      field,
      message: `${field} must not be negative`,
      actual: describe(value),
    });
    return null;
  }
  return d;
}

function mismatch(code, field, label, expectedCents, actualCents) {
  return {
    code,
    field,
    message: `${label} is ${formatCents(actualCents)} but should be ${formatCents(expectedCents)}`,
    expected: formatCents(expectedCents),
    actual: formatCents(actualCents),
  };
}

function validateInvoiceTotals(lines, subtotal, taxRatePercent, tax, total) {
  const faults = [];
  let linesUsable = true;
  const computedLineCents = [];

  // --- lines -------------------------------------------------------------
  if (!Array.isArray(lines)) {
    faults.push({ code: 'INVALID_LINES', field: 'lines', message: 'lines must be an array', actual: describe(lines) });
    linesUsable = false;
  } else if (lines.length === 0) {
    faults.push({ code: 'EMPTY_LINES', field: 'lines', message: 'invoice must have at least one line' });
    linesUsable = false;
  } else {
    lines.forEach((line, i) => {
      const base = `lines[${i}]`;
      if (line === null || typeof line !== 'object' || Array.isArray(line)) {
        faults.push({ code: 'INVALID_LINE', field: base, message: `${base} must be an object`, actual: describe(line) });
        linesUsable = false;
        return;
      }
      const qty = parseNonNegativeFactor(line.quantity, `${base}.quantity`, faults, 'NEGATIVE_QUANTITY');
      const price = parseNonNegativeFactor(line.unitPrice, `${base}.unitPrice`, faults, 'NEGATIVE_UNIT_PRICE');
      const declared = parseMoney(line.lineTotal, `${base}.lineTotal`, faults);
      if (qty === null || price === null) {
        linesUsable = false;
        return;
      }
      const expected = roundHalfUpToCents(qty.units * price.units, qty.scale + price.scale);
      computedLineCents.push(expected);
      if (declared !== null && declared !== expected) {
        faults.push(mismatch('LINE_TOTAL_MISMATCH', `${base}.lineTotal`, `${base}.lineTotal`, expected, declared));
      }
    });
  }

  // --- header amounts ----------------------------------------------------
  const subtotalCents = parseMoney(subtotal, 'subtotal', faults);
  const rate = parseNonNegativeFactor(taxRatePercent, 'taxRatePercent', faults, 'NEGATIVE_TAX_RATE');
  const taxCents = parseMoney(tax, 'tax', faults);
  const totalCents = parseMoney(total, 'total', faults);

  // --- aggregate checks (only when every line could be computed) ---------
  if (linesUsable) {
    const expectedSubtotal = computedLineCents.reduce((a, b) => a + b, 0n);
    if (subtotalCents !== null && subtotalCents !== expectedSubtotal) {
      faults.push(mismatch('SUBTOTAL_MISMATCH', 'subtotal', 'subtotal', expectedSubtotal, subtotalCents));
    }
    if (rate !== null) {
      // tax = subtotal * rate / 100; subtotal has scale 2, rate has scale r, /100 adds 2.
      const expectedTax = roundHalfUpToCents(expectedSubtotal * rate.units, 2 + rate.scale + 2);
      if (taxCents !== null && taxCents !== expectedTax) {
        faults.push(mismatch('TAX_MISMATCH', 'tax', 'tax', expectedTax, taxCents));
      }
      const expectedTotal = expectedSubtotal + expectedTax;
      if (totalCents !== null && totalCents !== expectedTotal) {
        faults.push(mismatch('TOTAL_MISMATCH', 'total', 'total', expectedTotal, totalCents));
      }
    }
  }

  return faults.length === 0 ? { ok: true } : { ok: false, faults };
}

module.exports = { validateInvoiceTotals, roundHalfUpToCents, parseDecimal, formatCents };
