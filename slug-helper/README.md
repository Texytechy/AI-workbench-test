# slug-helper

Dependency-free Node.js helper (synthetic workbench task TEX-456).

```js
const { slugify } = require('./slugify.js');
slugify('  Hello, World! Café 2026 '); // 'hello-world-cafe-2026'
```

## `slugify(text, maxLength = 60)`

Returns a lowercase URL slug.

### Rules

1. The result is lowercase.
2. Accented Latin letters lose their accents (`é` U+00E9 becomes `e`). This uses Unicode NFD decomposition and removes combining marks U+0300–U+036F.
3. Only letters `a-z` and digits `0-9` are kept.
4. Each run of any other characters becomes one hyphen `-`.
5. The result has no leading or trailing hyphen.
6. The result is cut to at most `maxLength` characters and never ends in a hyphen (a trailing hyphen left by the cut is removed, so the result may be shorter than `maxLength`).
7. Text with no usable character (for example `''`, `'   '`, `'!!!'`) returns the empty string `''`.

### Errors

| Condition | Error |
|---|---|
| `text` is not a string (number, `null`, `undefined`, object, ...) | `TypeError` |
| `maxLength` is below 1 | `RangeError` |

The `text` check runs first.

### Assumptions (behavior not stated in the requirement)

- `maxLength` that is not a number (for example `'10'` or `null`) or is `NaN` throws `RangeError`. Passing `undefined` uses the default 60.
- A non-integer `maxLength` of at least 1 is rounded down (`3.9` behaves as `3`); `Infinity` means no limit.
- Letters that do not decompose to a-z with a combining mark (for example `ß`, `æ`, `ø`, `ł`) and non-Latin scripts are not transliterated; they are treated as separators.

## Tests

```sh
cd slug-helper && node --test
```
