# Roman numerals

Dependency-free CommonJS module for Node.js. Use `const { toRoman } = require('./roman');`.
For example, `toRoman(1994)` returns `'MCMXCIV'`.

Accepts primitive number values that are whole integers from 1 through 3999 inclusive.
Returns uppercase canonical Roman numerals using I=1, V=5, X=10, L=50,
C=100, D=500 and M=1000, in descending order with IV, IX, XL, XC, CD and CM
as the subtractive forms. No symbol repeats more than three times consecutively.
Inputs are never coerced.

Validation order and errors:

- Non-number inputs (including strings, null, undefined, boxed numbers and bigint)
  and NaN throw TypeError with a message identifying the number requirement.
- Positive and negative Infinity throw RangeError identifying the finite range
  requirement (1 through 3999).
- Finite non-integers throw RangeError identifying the whole-integer requirement,
  even if also outside the permitted range.
- Remaining integers below 1 (including 0 and -0) or above 3999 throw RangeError
  identifying the range 1 through 3999.

Run from this directory: `node --test`.
Tests use invented examples and an exhaustive generated domain of integers 1–3999;
independent decoding and a canonical grammar check each output. No dependencies,
external datasets, services, or network calls are needed. No parsing API is supplied.
