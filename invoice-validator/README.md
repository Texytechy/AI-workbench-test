# invoice-validator

Dependency-free Node.js module that checks the arithmetic of an invoice.
All data used here is synthetic.

```js
const { validateInvoiceTotals } = require('./validate.js');
validateInvoiceTotals(lines, subtotal, taxRatePercent, tax, total);
// -> { ok: true }  or  { ok: false, faults: [ ... ] }
```

## Input shape

| Argument | Type | Meaning |
| --- | --- | --- |
| `lines` | array of line objects (at least one) | invoice lines |
| `subtotal` | money | declared sum of line totals |
| `taxRatePercent` | decimal ≥ 0 | tax rate in percent (`8` means 8 %, `7.25` allowed) |
| `tax` | money | declared tax amount |
| `total` | money | declared invoice total |

Line object:

| Property | Type | Meaning |
| --- | --- | --- |
| `description` | string, optional | label only, not validated |
| `quantity` | decimal ≥ 0 | may be fractional (e.g. `1.5` hours) |
| `unitPrice` | decimal ≥ 0 | may have more than two decimals (e.g. `0.125`) |
| `lineTotal` | money | declared line total |

Numbers may be given as JavaScript numbers (`12.5`) or plain decimal strings
(`"12.50"`). Exponent notation (`1e21`), `NaN`, `Infinity` and other types are
rejected. **Money** values must have at most two decimal places (trailing
zeros such as `"1.500"` are accepted).

## Rules and rounding

All arithmetic uses exact decimals (BigInt), not binary floating point.

* expected line total = `round(quantity × unitPrice)`
* expected subtotal = sum of the *expected* line totals
* expected tax = `round(expected subtotal × taxRatePercent / 100)`
* expected total = expected subtotal + expected tax

`round` is **HALF UP to two decimal places**, applied after each
multiplication: `0.125 → 0.13`, `1.005 → 1.01`, `0.5045 → 0.50`.
All rounded values are non-negative because negative factors are rejected.

## Faults

Each fault is `{ code, field, message, expected?, actual? }`; `field` names the
input (e.g. `lines[1].lineTotal`), `expected`/`actual` are two-decimal strings
for mismatches. Bad input never throws.

| Code | When |
| --- | --- |
| `EMPTY_LINES` | `lines` is an empty array |
| `INVALID_LINES` | `lines` is not an array |
| `INVALID_LINE` | a line is not an object |
| `NEGATIVE_QUANTITY` | a line quantity is below 0 |
| `NEGATIVE_UNIT_PRICE` | a line unit price is below 0 |
| `NEGATIVE_TAX_RATE` | `taxRatePercent` is below 0 |
| `INVALID_NUMBER` | a value is not a finite plain decimal |
| `TOO_MANY_DECIMALS` | a money value has more than two decimal places |
| `LINE_TOTAL_MISMATCH` | declared line total ≠ expected line total |
| `SUBTOTAL_MISMATCH` | declared subtotal ≠ expected subtotal |
| `TAX_MISMATCH` | declared tax ≠ expected tax |
| `TOTAL_MISMATCH` | declared total ≠ expected total |

If the line list is empty or invalid, or any line has an invalid/negative
quantity or unit price, the subtotal/tax/total comparisons are skipped (their
expected values are undefined); only input faults are reported then. Because
expected values are recomputed from the inputs, a wrong line total does not by
itself cause a subtotal fault, and a wrong subtotal does not cascade into tax
or total faults.

## Tests

```sh
cd invoice-validator && node --test
```
