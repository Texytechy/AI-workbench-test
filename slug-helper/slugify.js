'use strict';

/**
 * Turn text into a lowercase URL slug.
 *
 * Rules:
 * - Accented Latin letters lose their accents (é -> e) via Unicode NFD
 *   decomposition and removal of combining marks U+0300..U+036F.
 * - Only a-z and 0-9 are kept; each run of other characters becomes one hyphen.
 * - No leading or trailing hyphen.
 * - The result is cut to maxLength characters and never ends in a hyphen.
 *
 * @param {string} text
 * @param {number} [maxLength=60]
 * @returns {string}
 * @throws {TypeError} when text is not a string
 * @throws {RangeError} when maxLength is not a number, is NaN, or is below 1
 */
function slugify(text, maxLength = 60) {
  if (typeof text !== 'string') {
    throw new TypeError('slugify: text must be a string');
  }
  if (typeof maxLength !== 'number' || Number.isNaN(maxLength) || maxLength < 1) {
    throw new RangeError('slugify: maxLength must be a number >= 1');
  }

  const slug = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug.slice(0, Math.floor(maxLength)).replace(/-+$/, '');
}

module.exports = { slugify };
