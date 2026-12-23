'use strict';

function createBackoff(baseMs, factor, maxMs) {
  if (!Number.isFinite(baseMs) || baseMs <= 0) {
    throw new RangeError('baseMs must be a finite number > 0');
  }
  if (!Number.isFinite(factor) || factor < 1) {
    throw new RangeError('factor must be a finite number >= 1');
  }
  if (!Number.isFinite(maxMs) || maxMs < baseMs) {
    throw new RangeError('maxMs must be a finite number >= baseMs');
  }
  let delay = baseMs;
  return {
    next() {
      const current = delay;
      delay = Math.min(delay * factor, maxMs);
      return current;
    },
    reset() {
      delay = baseMs;
    },
  };
}

async function waitAll(delays, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))) {
  if (!Array.isArray(delays)) {
    throw new TypeError('delays must be an array of finite numbers >= 0');
  }
  // Copy and validate the entire schedule before calling any external sleep.
  const schedule = Array.from(delays);
  if (schedule.some((delay) => !Number.isFinite(delay) || delay < 0)) {
    throw new TypeError('delays must be an array of finite numbers >= 0');
  }
  let total = 0;
  for (const delay of schedule) {
    await sleep(delay);
    total += delay;
  }
  return total;
}

module.exports = { createBackoff, waitAll };
