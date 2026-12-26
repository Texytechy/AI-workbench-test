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
    if (!isValidDate(entry.date)) {
      throw new TypeError(source + ' ' + entry.ref + ': date must be a real calendar date in YYYY-MM-DD form');
    }
  }

  /** True only for a real calendar date written as YYYY-MM-DD (e.g. rejects 2026-02-30). */
  function isValidDate(value) {
    if (typeof value !== 'string') { return false; }
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!m) { return false; }
    var y = Number(m[1]); var mo = Number(m[2]); var d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1) { return false; }
    var dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  /**
   * Nonnegative unreconciled magnitude for one record, in cents.
   * - All sources present: largest minus smallest amount (0 when matched).
   * - Missing from a source: the largest absolute amount present, or the
   *   spread between present amounts if that is larger. A missing refund
   *   (negative amount) therefore counts as a positive exception and can
   *   never cancel out a missing invoice in an aggregate total.
   */
  function varianceOf(amounts, missing) {
    var maxA = Math.max.apply(null, amounts);
    var minA = Math.min.apply(null, amounts);
    var spread = maxA - minA;
    if (!missing) { return spread; }
    var maxAbs = Math.max(Math.abs(maxA), Math.abs(minA));
    return Math.max(maxAbs, spread);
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
      // The record is anchored ("pinned") to its bookkeeping entry when there
      // is one, otherwise to the payment, otherwise to the spreadsheet row.
      // The Reconciliation view filters months by this anchor date; the
      // per-source views filter by each entry's own date (see filterRecords).
      var first = entries.ledger || entries.payments || entries.sheet;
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
        varianceCents: varianceOf(amounts, missingFrom.length > 0),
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

  var SEARCH_FIELDS = ['counterparty', 'description', 'account', 'method', 'owner'];

  function entryText(e) {
    if (!e) { return ''; }
    return SEARCH_FIELDS.map(function (k) { return typeof e[k] === 'string' ? e[k] : ''; }).join(' ');
  }

  /**
   * Filter records. All criteria optional.
   * - source 'all' or absent (Reconciliation view): month uses the record's
   *   anchor month; query searches the ref and the text of every source entry.
   * - source 'ledger' | 'payments' | 'sheet' (single-source view): only records
   *   present in that source; month uses THAT entry's own date; query searches
   *   the ref and THAT entry's text (what the view actually shows).
   * @param {object[]} records
   * @param {{status?: string, month?: string, query?: string, source?: string}} f
   */
  function filterRecords(records, f) {
    f = f || {};
    var q = (f.query || '').trim().toLowerCase();
    var src = f.source && f.source !== 'all' ? f.source : null;
    if (src !== null && SOURCES.indexOf(src) === -1) {
      throw new TypeError('filterRecords: unknown source ' + src);
    }
    return records.filter(function (r) {
      var e = src ? r.entries[src] : null;
      if (src && !e) { return false; }
      if (f.status && f.status !== 'all' && r.status !== f.status) { return false; }
      if (f.month && f.month !== 'all') {
        var month = src ? e.date.slice(0, 7) : r.month;
        if (month !== f.month) { return false; }
      }
      if (q) {
        var hay = r.ref + ' ' + (src ? entryText(e) : SOURCES.map(function (s) { return entryText(r.entries[s]); }).join(' '));
        if (hay.toLowerCase().indexOf(q) === -1) { return false; }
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

  /** Every month that appears in any record's anchor date or any entry date. */
  function months(records) {
    var set = new Set();
    records.forEach(function (r) {
      set.add(r.month);
      SOURCES.forEach(function (s) { if (r.entries[s]) { set.add(r.entries[s].date.slice(0, 7)); } });
    });
    return Array.from(set).sort();
  }

  return {
    SOURCES: SOURCES,
    SOURCE_LABELS: SOURCE_LABELS,
    STATUS_LABELS: STATUS_LABELS,
    reconcile: reconcile,
    summarize: summarize,
    filterRecords: filterRecords,
    isValidDate: isValidDate,
    formatCents: formatCents,
    months: months
  };
});
