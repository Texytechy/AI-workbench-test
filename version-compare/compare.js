'use strict';

function parseVersion(value, name) {
  if (typeof value !== 'string') {
    throw new TypeError(`${name} must be a string`);
  }
  const text = value.trim().replace(/^[vV]/, '');
  if (text.length === 0) throw new RangeError(`${name}: empty version text`);
  const parts = text.split('.');
  if (parts.length > 4) throw new RangeError(`${name}: more than four components`);
  for (const part of parts) {
    if (part === '') throw new RangeError(`${name}: empty component`);
    if (!/^[0-9]+$/.test(part)) {
      throw new RangeError(`${name}: components must be unsigned whole numbers (ASCII digits)`);
    }
    if (part.length > 1 && part[0] === '0') {
      throw new RangeError(`${name}: component has a leading zero`);
    }
  }
  return parts;
}

function compareVersions(a, b) {
  const left = parseVersion(a, 'a');
  const right = parseVersion(b, 'b');
  for (let i = 0; i < 4; i += 1) {
    const x = left[i] ?? '0';
    const y = right[i] ?? '0';
    // Canonical decimal strings compare exactly, without Number precision loss.
    if (x.length !== y.length) return x.length < y.length ? -1 : 1;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

module.exports = { compareVersions };
