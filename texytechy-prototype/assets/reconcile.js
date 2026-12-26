/*
 * Texytechy prototype - reconciliation logic (FICTIONAL DEMO).
 * Pure functions, no network, no storage. Works as a browser <script>
 * (exposes window.TexyReconcile) and as a CommonJS module for node --test.
 * All amounts are integer cents to keep totals exact.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TexyReconcile = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SOURCES = ['ledger', 'payments', 'sheet'];
  var SOURCE_LABELS = {
    ledger: 'Bookkeeping ledger',
    payments: 'Payments',
    sheet: 'Spreadsheet'
  };
  var STATUS_LABELS = {
    matched: 'Matched',
    amount_mismatch: 'Amount mismatch',
    missing: 'Missing in a source'
  };

  function assertEntry(entry, source) {
    if (!entry || typeof entry !== 'object') {
      throw new TypeError(source + ': entry must be an object');
    }
    if (typeof entry.ref !== 'string' || entry.ref.trim() === '') {
      throw new TypeError(source + ': entry.ref must be a non-empty string');
    }
    if (!Number.isInteger(entry.amountCents)) {
      throw new TypeError(source + ' ' + entry.ref + ': amountCents must be an integer');
    }
    if (typeof entry.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) {
      throw new TypeError(source + ' ' + entry.ref + ': date must be YYYY-MM-DD');
    }
  }

  function indexByRef(entries, source) {
    if (!Array.isArray(entries)) {
      throw new TypeError(source + ': expected an array');
    }
    var map = new Map();
    entries.forEach(function (entry) {
      assertEntry(entry, source);
      if (map.has(entry.ref)) {
        throw new Error(source + ': duplicate ref ' + entry.ref);
      }
      map.set(entry.ref, entry);
    });
    return map;
  }

  /**
   * Reconcile three fictional sources by reference.
   * @param {{ledger: object[], payments: object[], sheet: object[]}} data
   * @returns {object[]} records sorted by date, then ref
   */
  function reconcile(data) {
    if (!data || typeof data !== 'object') {
      throw new TypeError('reconcile: data object required');
    }
    var maps = {};
    SOURCES.forEach(function (s) { maps[s] = indexByRef(data[s], s); });

    var refs = new Set();
    SOURCES.forEach(function (s) { maps[s].forEach(function (_v, k) { refs.add(k); }); });

    var records = [];
    refs.forEach(function (ref) {
      var entries = {};
      var missingFrom = [];
      var amounts = [];
      SOURCES.forEach(function (s) {
        var e = maps[s].get(ref) || null;
        entries[s] = e;
        if (e) { amounts.push(e.amountCents); } else { missingFrom.push(s); }
      });
      var status;
      if (missingFrom.length > 0) {
        status = 'missing';
      } else if (amounts.every(function (a) { return a === amounts[0]; })) {
        status = 'matched';
      } else {
        status = 'amount_mismatch';
      }
      var first = entries.ledger || entries.payments || entries.sheet;
      var maxA = Math.max.apply(null, amounts);
      var minA = Math.min.apply(null, amounts);
      records.push({
        ref: ref,
        date: first.date,
        month: first.date.slice(0, 7),
        counterparty: first.counterparty || '',
        description: first.description || '',
        status: status,
        missingFrom: missingFrom,
        ledgerCents: entries.ledger ? entries.ledger.amountCents : null,
        paymentsCents: entries.payments ? entries.payments.amountCents : null,
        sheetCents: entries.sheet ? entries.sheet.amountCents : null,
        // Spread between the largest and smallest amount seen across sources.
        // For a record present in only one source the spread is that amount,
        // because the whole amount is unreconciled.
        varianceCents: missingFrom.length > 0 ? maxA : maxA - minA,
        entries: entries
      });
    });

    records.sort(function (a, b) {
      if (a.date !== b.date) { return a.date < b.date ? -1 : 1; }
      return a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0;
    });
    return records;
  }

  function sumField(records, field) {
    return records.reduce(function (acc, r) {
      return acc + (r[field] === null ? 0 : r[field]);
    }, 0);
  }

  /** Summary metrics computed from the same records the tables show. */
  function summarize(records) {
    var counts = { matched: 0, amount_mismatch: 0, missing: 0 };
    records.forEach(function (r) { counts[r.status] += 1; });
    var exceptions = records.filter(function (r) { return r.status !== 'matched'; });
    return {
      recordCount: records.length,
      counts: counts,
      exceptionCount: exceptions.length,
      totals: {
        ledger: sumField(records, 'ledgerCents'),
        payments: sumField(records, 'paymentsCents'),
        sheet: sumField(records, 'sheetCents')
      },
      matchedCents: sumField(records.filter(function (r) { return r.status === 'matched'; }), 'ledgerCents'),
      unreconciledCents: sumField(exceptions, 'varianceCents'),
      matchRate: records.length === 0 ? 0 : counts.matched / records.length
    };
  }

  /**
   * Filter records. All criteria optional.
   * @param {object[]} records
   * @param {{status?: string, month?: string, query?: string, source?: string}} f
   */
  function filterRecords(records, f) {
    f = f || {};
    var q = (f.query || '').trim().toLowerCase();
    return records.filter(function (r) {
      if (f.status && f.status !== 'all' && r.status !== f.status) { return false; }
      if (f.month && f.month !== 'all' && r.month !== f.month) { return false; }
      if (f.source && f.source !== 'all' && r[f.source + 'Cents'] === null) { return false; }
      if (q) {
        var hay = (r.ref + ' ' + r.counterparty + ' ' + r.description).toLowerCase();
        if (hay.indexOf(q) === -1) { return false; }
      }
      return true;
    });
  }

  function formatCents(cents) {
    if (cents === null || cents === undefined) { return '—'; }
    if (!Number.isInteger(cents)) { throw new TypeError('formatCents: integer cents required'); }
    var neg = cents < 0;
    var abs = Math.abs(cents);
    var dollars = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var rest = String(abs % 100).padStart(2, '0');
    return (neg ? '-$' : '$') + dollars + '.' + rest;
  }

  function months(records) {
    var set = new Set(records.map(function (r) { return r.month; }));
    return Array.from(set).sort();
  }

  return {
    SOURCES: SOURCES,
    SOURCE_LABELS: SOURCE_LABELS,
    STATUS_LABELS: STATUS_LABELS,
    reconcile: reconcile,
    summarize: summarize,
    filterRecords: filterRecords,
    formatCents: formatCents,
    months: months
  };
});
