# Number statistics

Dependency-free Node.js CommonJS module. Import with:

```js
const { mean, mode, range, variance } = require('./stats');
```

All functions accept a nonempty array of finite JavaScript numbers, including negatives and fractions. They never mutate the input array. Outputs are plain numbers without rounding, except `mode`, which returns an array.

- `mean(list)`: sum divided by count. `mean([2, 4, 4, 4, 5, 5, 7, 9])` is `40 / 8 = 5`.
- `mode(list)`: every value tied for the highest frequency, sorted numerically ascending. The sample above returns `[4]` because 4 occurs three times. A unique mode is still an array; `[2, 10, 2, 10]` returns `[2, 10]`. If each value occurs once, all values are returned in numeric order.
- `range(list)`: maximum minus minimum. The sample above returns `9 - 2 = 7`.
- `variance(list)`: population variance, the mean of squared distances from the mean. The sample above has mean 5 and squared distances summing to 32, so returns `32 / 8 = 4`.

## Shared validation and errors

All four functions use the same internal validation helper, in this order:

1. A non-array throws `TypeError` with `<function>: expected an array`.
2. An empty array throws `RangeError` with `<function>: array must not be empty`.
3. The first item that is not a finite number throws `TypeError` with `<function>: item at position <index> must be a finite number`. Positions are zero-based. This includes text, null, undefined, NaN, either infinity, booleans, objects, bigint and symbols. Sparse array holes are read as undefined and rejected identically.

For example, `mean([1, null])` throws `TypeError: mean: item at position 1 must be a finite number`.

## Reproduce tests

From this directory (`number-stats`), run:

```sh
node --test
```

Tests use only built-in `node:test` and `node:assert/strict`, with invented fixtures embedded in `stats.test.js` and separate explicit expected results. No installation or external data is needed.

## Limits

Arithmetic uses standard JavaScript IEEE-754 numbers: floating-point precision loss and overflow of intermediate sums, squared distances, or differences are possible even for finite inputs. No rounding, arbitrary-precision arithmetic, or overflow correction is provided. This synthetic helper has not been independently reviewed or approved for production use.
