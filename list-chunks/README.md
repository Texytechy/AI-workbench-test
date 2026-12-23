# List chunks

CommonJS: `const { chunk } = require('./chunk');`

`chunk(list, size)` returns new consecutive group arrays in input order. Each
has `size` items except the final group, which has the remaining 1 to `size`
items. Empty input returns `[]`; exact multiples add no empty group.

Example: `chunk([1, 2, 3, 4, 5], 2)` returns `[[1, 2], [3, 4], [5]]`.
The input is not mutated. Items are not cloned or changed: object references
are preserved. Group arrays are shallow copies.

Errors (also validated for empty input):
- Non-array `list`: `TypeError`.
- Non-number `size`, including strings, null, undefined, and NaN: `TypeError`.
- Fractional or infinite numeric `size`: `RangeError` naming the finite whole
  number requirement.
- Whole numeric `size` below 1: `RangeError` naming the minimum of 1.

Validation checks list first, then size type, whole-number requirement, and
minimum. Uses no dependencies. Tests use invented values only.

Run from this directory with Node.js: `node --test`.
