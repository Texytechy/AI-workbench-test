# Version text comparer

Dependency-free CommonJS module for Node.js (Node 18 or newer).

```js
const { compareVersions } = require('./compare');
compareVersions('v1.10', '1.9.5'); // 1
```

`compareVersions(a, b)` returns exactly -1, 0 or 1 when a is lower,
identical in value or higher, respectively. Both operands are validated
before comparison. Components are compared numerically from left to right.
Missing trailing components are zero, so `1.2` equals `1.2.0.0`.

Rules and errors:

- Both operands must be primitive strings; otherwise throw TypeError.
  Boxed strings are also rejected.
- Surrounding JavaScript `trim()` whitespace is ignored, followed by removal
  of at most one leading `v` or `V`. Internal whitespace (including whitespace
  after the prefix) is rejected.
- A version contains one to four dot-separated unsigned whole numbers.
  Only ASCII digits 0–9 are accepted. Zero itself is allowed.
- Empty text (also whitespace-only or prefix-only) throws RangeError
  identifying empty version text.
- More than four components throws RangeError identifying the component limit.
- Empty components, including leading/trailing dots or consecutive dots,
  throw RangeError identifying an empty component.
- Signs, letters, exponent notation, non-ASCII digits and other non-digit
  component content throw RangeError identifying unsigned whole numbers.
- Leading zeros followed by additional digits throw RangeError identifying
  a leading zero; examples: `01`, `1.00`.

Errors identify the argument (`a` or `b`). If multiple rules fail, the first
validation failure is reported: a before b; empty text, component count,
then per-component empty/digits/leading-zero checks in that order.

Canonical decimal strings are compared by digit count and then lexical order,
so arbitrarily large components retain numeric correctness without conversion
to JavaScript Number. There is no explicit digit limit; available memory and
runtime impose practical limits. This is not a Semantic Versioning parser:
prerelease/build suffixes and negative values are unsupported.

Run the synthetic tests from this directory:

```sh
node --test
```

No packages, services, real data or network calls are required.
