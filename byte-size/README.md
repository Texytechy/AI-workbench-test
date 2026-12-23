# Byte size formatter

CommonJS usage: `const { formatBytes } = require('./format');`
For example, `formatBytes(1536)` returns `'1.5 KB'`.

Accepts primitive number values representing nonnegative whole byte counts up to
`Number.MAX_SAFE_INTEGER`. Negative zero is accepted and displayed as `0 B`.
Uses B, KB, MB, GB, TB, each 1024 times its predecessor. Selects the largest
unit with an unrounded value at least 1, capped at TB. Counts 0–1023 display
as integer bytes; all larger counts display exactly one decimal digit, rounded
half up using exact integer arithmetic. One space separates number and unit.
Unit selection happens before rounding: 1048575 yields `1024.0 KB`.
Counts at or above 1024 TB stay in TB.

Non-numbers (including boxed numbers, strings, null, undefined, and NaN) throw
TypeError. Negative numbers throw RangeError mentioning negative; counts above
Number.MAX_SAFE_INTEGER (including positive Infinity) throw RangeError naming
that limit; other non-whole counts throw RangeError mentioning whole numbers.
Checks follow that order; negative Infinity is rejected as negative.
No coercion, dependencies, network access, or locale-specific formatting.

Run with a Node.js version supporting BigInt and the built-in test runner:

```sh
cd byte-size
node --test
```

Tests use invented numeric inputs and explicit expected outputs. They cover
unit thresholds, TB capping, safe integer limits, rounding below/at/above exact
halfway points, and input error categories. No performance or cross-runtime
compatibility claim is made.
