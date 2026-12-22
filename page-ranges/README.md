# Page ranges

Dependency-free CommonJS module for Node.js (uses BigInt).

```js
const { parsePageRanges } = require('./parse');
parsePageRanges('8-10, 1-3, 2, 5', 12);
// [1, 2, 3, 5, 8, 9, 10]
```

Text must contain one or more comma-separated parts. Each part is an ASCII decimal whole page number or two such numbers joined by a single hyphen (inclusive). Leading zeros are accepted. Whitespace around parts and the hyphen is ignored; whitespace inside a number is invalid. Pages start at 1 and must not exceed lastPage. Parts may overlap or appear in any order. The result is an ascending array of unique integer Numbers.

Errors name the problem:

- TypeError: text is not a primitive string, or lastPage is not a numeric whole number at least 1 (including missing values, NaN and infinities).
- RangeError: empty/whitespace-only text; an empty comma part; invalid number/range syntax (including signs, fractions, exponents, missing endpoints or extra hyphens); page 0; a page above lastPage; a reversed range.

Types are validated first. Parts are validated left to right before expansion; within a part syntax, zero, upper bound and reversal are checked in that order.

Run tests from this directory: `node --test`.

Limitations: output is fully materialized; time and memory grow with expanded ranges, including repeated overlapping ranges. No resource cap is imposed by this API. Use bounded synthetic inputs. JavaScript Number results cannot exactly represent every integer above Number.MAX_SAFE_INTEGER; use page counts within that boundary for exact results. BigInt endpoint comparisons avoid rounding during validation and increment overflow. No production, performance or independent QA validation is claimed.
