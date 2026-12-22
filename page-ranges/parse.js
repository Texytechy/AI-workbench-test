'use strict';

/** Return sorted, unique pages selected by comma-separated numbers/ranges. */
function parsePageRanges(text, lastPage) {
  if (typeof text !== 'string') {
    throw new TypeError('text must be a string');
  }
  if (!Number.isInteger(lastPage) || lastPage < 1) {
    throw new TypeError('lastPage must be a whole number at least 1');
  }
  if (text.trim() === '') {
    throw new RangeError('empty text');
  }

  const limit = BigInt(lastPage);
  const safeLimit = BigInt(Number.MAX_SAFE_INTEGER);
  const ranges = text.split(',').map((part, index) => {
    const trimmed = part.trim();
    if (trimmed === '') {
      throw new RangeError(`empty part at position ${index + 1}`);
    }
    const match = /^([0-9]+)(?:\s*-\s*([0-9]+))?$/.exec(trimmed);
    if (!match) {
      throw new RangeError(`invalid number/range part at position ${index + 1}`);
    }
    const start = BigInt(match[1]);
    const end = match[2] === undefined ? start : BigInt(match[2]);
    if (start < 1n || end < 1n) {
      throw new RangeError(`page 0 is not allowed at position ${index + 1}`);
    }
    if (start > limit || end > limit) {
      throw new RangeError(`page above lastPage at position ${index + 1}`);
    }
    if (start > safeLimit || end > safeLimit) {
      throw new RangeError(`page above safe integer limit at position ${index + 1}`);
    }
    if (start > end) {
      throw new RangeError(`reversed range at position ${index + 1}`);
    }
    return [start, end];
  });

  const pages = new Set();
  for (const [start, end] of ranges) {
    for (let page = start; page <= end; page += 1n) {
      pages.add(Number(page));
    }
  }
  return [...pages].sort((a, b) => a - b);
}

module.exports = { parsePageRanges };
