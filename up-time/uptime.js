'use strict';

function createUptime(now) {
  if (arguments.length === 0) now = Date.now;
  if (typeof now !== 'function') {
    throw new TypeError('now must be a function');
  }
  const start = now();
  function seconds() {
    return Math.max(0, Math.floor((now() - start) / 1000));
  }
  function label() {
    const elapsed = seconds();
    return `${Math.floor(elapsed / 60)}m ${elapsed % 60}s`;
  }
  return { seconds, label };
}

module.exports = { createUptime };
