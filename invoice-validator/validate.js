'use strict';

/**
 * Invoice totals validator (synthetic, dependency-free).
 *
 * Line object shape:
 *   { description: string (optional), quantity: number, unitPrice: number, lineTotal: number }
 *
 * validateInvoiceTotals(lines, subtotal, taxRatePercent, tax, total)
 *   -> { ok: true } or { ok: false, faults: [ { code, field, message, expected?, actual? } ] }
 *
 * All arithmetic is exact decimal arithmetic on BigInt values (no binary
 * floating point errors). Every multiplication result is rounded half up
 * to 2 decimal places (cents). It never throws for bad input; problems are
 * returned as faults.
 */

const CENT_SCALE = 2;

// Convert a finite number to an exact decimal { int: BigInt, scale: number }
// using its shortest round-trip string, so 0.1 is read as 1/10, not as the
// nearest binary double.
function toDecimal(value) {
  const text = String(value).toLowerCase();
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/.exec(text);
  if (!match) return null;
  const sign = match[1] === '-' ? -1n : 1n;
  const intPart = match[2];
  const fracPart = match[3] || '';
  const exp = match[4] ? Number(match[4]) : 0;
  let digits = BigInt(intPart + fracPart);
  let scale = fracPart.length - exp;
  if (scale < 0) {
    digits *= 10n ** BigInt(-scale);
    scale = 0;
  }
  return { int: sign * digits, scale };
}

// Round a non-negative or negative exact decimal half up (away from zero at
// exactly .5) to the given scale. Returns a BigInt at that scale.
function roundHalfUp(dec, targetScale) {
  if (dec.scale <= targetScale) {
    return dec.int * 10n ** BigInt(targetScale - dec.scale);
  }
  const divisor = 10n ** BigInt(dec.scale - targetScale);
  const negative = dec.int < 0n;
  const abs = negative ? -dec.int : dec.int;
  let q = abs / divisor;
  const r = abs % divisor;
  if (r * 2n >= divisor) q += 1n;
  return negative ? -q : q;
}

function multiply(a, b) {
  return { int: a.int * b.int, scale: a.scale + b.scale };
}

function centsToString(cents) {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${frac}`;
}

// Describe any input for a fault's "actual" field without ever invoking
// user code (no String()/template coercion of objects, which can throw, e.g.
// Object.create(null) or a throwing toString / Symbol.toPrimitive).
function describeValue(value) {
  switch (typeof value) {
    case 'number':
      return String(value);
    case 'string':
      return JSON.stringify(value.length > 40 ? `${value.slice(0, 40)}...` : value);
    case 'bigint':
      return `${value.toString()}n`;
    case 'boolean':
      return value ? 'true' : 'false';
    case 'undefined':
      return 'undefined';
    case 'symbol':
      return 'symbol';
    case 'function':
      return 'function';
    default:
      if (value === null) return 'null';
      return Array.isArray(value) ? 'array' : 'object';
  }
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

// Parse a stated money amount into integer cents. Returns
// { cents } on success or { fault } describing why it is not usable.
function readAmount(value, field) {
  if (!isFiniteNumber(value)) {
    return {
      fault: {
        code: 'INVALID_NUMBER',
        field,
        message: `${field} must be a finite number`,
        actual: describeValue(value),
      },
    };
  }
  const dec = toDecimal(value);
  if (!dec || dec.scale > CENT_SCALE) {
    return {
      fault: {
        code: 'INVALID_AMOUNT',
        field,
        message: `${field} must have at most 2 decimal places`,
        actual: describeValue(value),
      },
    };
  }
  return { cents: roundHalfUp(dec, CENT_SCALE) };
}

function mismatch(code, field, label, expectedCents, actualCents) {
  return {
    code,
    field,
    message: `${label} is ${centsToString(actualCents)} but should be ${centsToString(expectedCents)}`,
    expected: centsToString(expectedCents),
    actual: centsToString(actualCents),
  };
}

function validateInvoiceTotals(lines, subtotal, taxRatePercent, tax, total) {
  const faults = [];

  // ---- Lines -------------------------------------------------------------
  // statedLineSum: sum of the stated line totals (used to check the subtotal).
  let statedLineSum = 0n;
  let lineSumUsable = true;

  if (!Array.isArray(lines)) {
    faults.push({ code: 'INVALID_LINES', field: 'lines', message: 'lines must be an array of line objects' });
    lineSumUsable = false;
  } else if (lines.length === 0) {
    faults.push({ code: 'EMPTY_LINES', field: 'lines', message: 'invoice has no lines' });
    lineSumUsable = false;
  } else {
    // Plain index loop (not forEach/map) so holes in sparse arrays such as
    // new Array(1) or [line, ,] are visited and reported, not skipped.
    for (let i = 0; i < lines.length; i += 1) {
      const base = `lines[${i}]`;
      if (!Object.prototype.hasOwnProperty.call(lines, i)) {
        faults.push({ code: 'INVALID_LINE', field: base, message: `${base} is missing (hole in sparse array)` });
        lineSumUsable = false;
        continue;
      }
      const raw = lines[i];
      if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
        faults.push({ code: 'INVALID_LINE', field: base, message: `${base} must be an object` });
        lineSumUsable = false;
        continue;
      }
      // Read each field once; a throwing getter or Proxy trap becomes a fault.
      let line;
      try {
        line = { quantity: raw.quantity, unitPrice: raw.unitPrice, lineTotal: raw.lineTotal };
      } catch (err) {
        faults.push({ code: 'INVALID_LINE', field: base, message: `${base} fields could not be read` });
        lineSumUsable = false;
        continue;
      }

      let qtyDec = null;
      if (!isFiniteNumber(line.quantity)) {
        faults.push({
          code: 'INVALID_NUMBER',
          field: `${base}.quantity`,
          message: `${base}.quantity must be a finite number`,
          actual: describeValue(line.quantity),
        });
      } else if (line.quantity < 0) {
        faults.push({
          code: 'NEGATIVE_QUANTITY',
          field: `${base}.quantity`,
          message: `${base}.quantity must not be negative`,
          actual: describeValue(line.quantity),
        });
      } else {
        qtyDec = toDecimal(line.quantity);
      }

      let priceDec = null;
      if (!isFiniteNumber(line.unitPrice)) {
        faults.push({
          code: 'INVALID_NUMBER',
          field: `${base}.unitPrice`,
          message: `${base}.unitPrice must be a finite number`,
          actual: describeValue(line.unitPrice),
        });
      } else if (line.unitPrice < 0) {
        faults.push({
          code: 'NEGATIVE_UNIT_PRICE',
          field: `${base}.unitPrice`,
          message: `${base}.unitPrice must not be negative`,
          actual: describeValue(line.unitPrice),
        });
      } else {
        priceDec = toDecimal(line.unitPrice);
      }

      const stated = readAmount(line.lineTotal, `${base}.lineTotal`);
      if (stated.fault) {
        faults.push(stated.fault);
        lineSumUsable = false;
      } else {
        statedLineSum += stated.cents;
      }

      if (qtyDec && priceDec && !stated.fault) {
        const expected = roundHalfUp(multiply(qtyDec, priceDec), CENT_SCALE);
        if (expected !== stated.cents) {
          faults.push(
            mismatch('LINE_TOTAL_MISMATCH', `${base}.lineTotal`, `${base}.lineTotal`, expected, stated.cents),
          );
        }
      }
    }
  }

  // ---- Subtotal ----------------------------------------------------------
  const sub = readAmount(subtotal, 'subtotal');
  if (sub.fault) {
    faults.push(sub.fault);
  } else if (lineSumUsable && statedLineSum !== sub.cents) {
    faults.push(mismatch('SUBTOTAL_MISMATCH', 'subtotal', 'subtotal', statedLineSum, sub.cents));
  }

  // ---- Tax rate ----------------------------------------------------------
  let rateDec = null;
  if (!isFiniteNumber(taxRatePercent)) {
    faults.push({
      code: 'INVALID_NUMBER',
      field: 'taxRatePercent',
      message: 'taxRatePercent must be a finite number',
      actual: describeValue(taxRatePercent),
    });
  } else if (taxRatePercent < 0) {
    faults.push({
      code: 'NEGATIVE_TAX_RATE',
      field: 'taxRatePercent',
      message: 'taxRatePercent must not be negative',
      actual: describeValue(taxRatePercent),
    });
  } else {
    rateDec = toDecimal(taxRatePercent);
  }

  // ---- Tax ---------------------------------------------------------------
  const taxAmt = readAmount(tax, 'tax');
  if (taxAmt.fault) {
    faults.push(taxAmt.fault);
  } else if (!sub.fault && rateDec) {
    // subtotal (cents, scale 2) * rate (percent) / 100  => scale + 2
    const product = multiply({ int: sub.cents, scale: CENT_SCALE }, rateDec);
    const expected = roundHalfUp({ int: product.int, scale: product.scale + 2 }, CENT_SCALE);
    if (expected !== taxAmt.cents) {
      faults.push(mismatch('TAX_MISMATCH', 'tax', 'tax', expected, taxAmt.cents));
    }
  }

  // ---- Total -------------------------------------------------------------
  const tot = readAmount(total, 'total');
  if (tot.fault) {
    faults.push(tot.fault);
  } else if (!sub.fault && !taxAmt.fault) {
    const expected = sub.cents + taxAmt.cents;
    if (expected !== tot.cents) {
      faults.push(mismatch('TOTAL_MISMATCH', 'total', 'total', expected, tot.cents));
    }
  }

  return faults.length === 0 ? { ok: true } : { ok: false, faults };
}

module.exports = { validateInvoiceTotals };
