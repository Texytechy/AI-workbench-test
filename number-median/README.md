# Number median

Dependency-free CommonJS module for Node.js:

```js
const { median } = require('./median');
median([5, 1, 10, 3]); // 4
```

`median(list)` accepts a nonempty array containing only finite JavaScript numbers. It sorts a copy numerically without changing the original array. Odd lengths return the middle number; even lengths return the mean of the two middle numbers. Negative values, fractions, duplicates and zero are allowed. A singleton returns its sole number.

Non-array input throws `TypeError`. Any nonnumber or nonfinite item throws `TypeError`, including text, null, undefined, NaN, Infinity and -Infinity. Sparse array holes are treated as undefined and rejected. An empty array throws `RangeError` with the message `median requires a nonempty array`.

From this directory run:

```sh
node --test
```

Uses JavaScript IEEE-754 number precision; fractional means may round. Averaging avoids overflow for finite endpoints. Sorting takes O(n log n) time and the copied array takes O(n) space. Tests use invented values only; no external data, dependencies or services are needed. Builder test success does not establish independent review, QA approval or production readiness.
