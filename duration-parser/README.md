# duration-parser

Dependency-free Node.js duration string parser (synthetic workbench task TEX-466).

```js
const { parseDuration } = require('./parse.js');
parseDuration('1h 30m 15s'); // 5415
```

## `parseDuration(text)`

Parses a duration string and returns the total as an integer number of seconds.

### Rules

1. Input must contain one or more parts.
2. Each part is a whole number (`0`, `1`, `2`, ...) immediately followed by one unit letter:
   - `d` — days (`86400` seconds)
   - `h` — hours (`3600` seconds)
   - `m` — minutes (`60` seconds)
   - `s` — seconds (`1` second)
3. Upper-case unit letters (`D`, `H`, `M`, `S`) are accepted.
4. Parts may be separated by spaces, including no spaces (e.g. `'1h30m15s'`).
5. Units must appear in strict `d`, `h`, `m`, `s` order, and each unit may appear at most once (case-insensitively).

### Error Cases

| Condition | Error | Message mentions |
|---|---|---|
| Non-string input (`null`, `undefined`, number, object, etc.) | `TypeError` | `string` |
| Empty or whitespace-only text | `RangeError` | `empty` |
| Unknown unit (e.g. `'1w'`, `'500ms'`) | `RangeError` | `unknown unit` |
| Repeated unit (e.g. `'1h 2h'`, `'1h 2H'`) | `RangeError` | `repeated unit` |
| Units out of order (e.g. `'30m 1h'`, `'1s 1d'`) | `RangeError` | `out of order` |
| Negative number (e.g. `'-5s'`, `'1h -30m'`) | `RangeError` | `negative number` |
| Fractional number (e.g. `'1.5h'`, `'.5m'`) | `RangeError` | `fractional number` |
| Malformed part (missing unit, missing number, space between number and unit, leading `+`, unexpected punctuation) | `RangeError` | specific syntax issue |
| Total exceeds `Number.MAX_SAFE_INTEGER` seconds | `RangeError` | `safe integer` |

### Assumptions

- Leading and trailing whitespace is ignored; parts may be separated by zero or more whitespace characters (`\s+`), while no whitespace is permitted between a number and its unit (`'1 h'` throws `RangeError`).
- `0` and leading zeros (e.g. `'0s'`, `'05m'`) are accepted as whole numbers.
- Values are not capped per unit (e.g. `'90m'` returns `5400`, `'48h'` returns `172800`).
- When a unit both repeats an earlier unit and violates order (e.g. `'1h 30m 2h'`), the repeated-unit check reports `repeated unit`.
- Boxed `new String('1s')` is rejected with `TypeError` because `typeof` is `'object'`.
- Totals exceeding `Number.MAX_SAFE_INTEGER` throw `RangeError` to preserve exact integer return values.

## Tests

```sh
cd duration-parser && node --test
```
