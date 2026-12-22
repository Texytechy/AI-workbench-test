# Page ranges

Dependency-free CommonJS module for Node.js (uses BigInt).

```js
const { parsePageRanges } = require('./parse');
parsePageRanges('8-10, 1-3, 2, 5', 12);
// [1, 2, 3, 5, 8, 9, 10]
```

Text must contain one or more comma-separated parts. Each part is an ASCII decimal whole page number or two such numbers joined by a single hyphen (inclusive). Leading zeros are accepted. Whitespace around parts and the hyphen is ignored; whitespace inside a number is invalid. Pages start at 1 and must not exceed lastPage or Number.MAX_SAFE_INTEGER (9007199254740991). Parts may overlap or appear in any order. The result is an ascending array of unique integer Numbers.

Errors name the problem:

- TypeError: text is not a primitive string, or lastPage is not a numeric whole number at least 1 (including missing values, NaN and infinities).
- RangeError: empty/whitespace-only text; an empty comma part; invalid number/range syntax (including signs, fractions, exponents, missing endpoints or extra hyphens); page 0; a page above lastPage; a page above the safe integer limit; a reversed range.

Types are validated first. Parts are validated left to right before expansion; within a part syntax, zero, upper bound, safe integer limit and reversal are checked in that order. An endpoint above Number.MAX_SAFE_INTEGER throws a RangeError naming the safe integer limit when it is within lastPage, rather than silently rounding the output. Endpoints above lastPage retain the existing upper-bound error. lastPage itself may be any numeric whole number at least 1, including values above the safe integer limit; safe page selections within it remain valid. Both endpoints are checked exactly using BigInt before conversion to Number.

Run tests from this directory: `node --test`.

Limitations: output is fully materialized; time and memory grow with expanded ranges, including repeated overlapping ranges. No resource cap is imposed by this API. Use bounded synthetic inputs. Huge-range stress testing is not performed. No production, performance or independent QA validation is claimed.
