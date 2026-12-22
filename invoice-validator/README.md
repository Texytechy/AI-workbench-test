# invoice-validator

Dependency-free Node.js check of invoice arithmetic (synthetic test task TEX-476).

```js
const { validateInvoiceTotals } = require('./validate.js');
validateInvoiceTotals(lines, subtotal, taxRatePercent, tax, total);
// -> { ok: true }  or  { ok: false, faults: [ { code, field, message, expected?, actual? } ] }
```

## Line object

```js
{ description: 'Blue widget', quantity: 10, unitPrice: 12.5, lineTotal: 125.0 }
```

`description` is optional and not checked. `quantity`, `unitPrice` and `lineTotal` are numbers.
`taxRatePercent` is a percentage (8 means 8 %).

## Rules

- line total = quantity x unit price, rounded to 2 decimals
- subtotal = sum of the stated line totals
- tax = subtotal x taxRatePercent / 100, rounded to 2 decimals
- total = subtotal + tax

Each stated figure is checked against the stated figures it is derived from, so one wrong
value produces one fault for that value instead of a cascade.

## Rounding

Money uses 2 decimals. After every multiplication the result is rounded **half up** to
2 places (an exact .5 cent rounds up, e.g. 1.005 -> 1.01, 0.005 -> 0.01, 0.5025 -> 0.50).
Numbers are converted to exact decimals from their shortest string form and computed with
BigInt, so binary floating point errors (3 x 0.335 = 1.00499999... in plain JS) do not occur.
Stated money amounts (line totals, subtotal, tax, total) must have at most 2 decimal places.

## Error cases (returned as faults, never thrown)

| code | meaning |
| --- | --- |
| `EMPTY_LINES` | the line list is empty |
| `INVALID_LINES` | `lines` is not an array |
| `INVALID_LINE` | a line is not an object |
| `NEGATIVE_QUANTITY` | a line quantity is below zero |
| `NEGATIVE_UNIT_PRICE` | a line unit price is below zero |
| `NEGATIVE_TAX_RATE` | the tax rate is below zero |
| `INVALID_NUMBER` | a value is not a finite number |
| `INVALID_AMOUNT` | a stated money amount has more than 2 decimals |
| `LINE_TOTAL_MISMATCH` | `lines[i].lineTotal` differs from quantity x unit price |
| `SUBTOTAL_MISMATCH` | subtotal differs from the sum of line totals |
| `TAX_MISMATCH` | tax differs from subtotal x rate |
| `TOTAL_MISMATCH` | total differs from subtotal + tax |

Mismatch faults carry `expected` and `actual` as 2-decimal strings.

## Tests

```sh
cd invoice-validator && node --test
```

## Limits

- Single tax rate per invoice; no currency handling, discounts or per-line tax.
- Inputs must be JavaScript numbers; numeric strings are rejected as `INVALID_NUMBER`.
