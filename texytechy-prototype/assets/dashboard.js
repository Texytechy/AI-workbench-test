/*
 * Texytechy prototype - FICTIONAL demo dashboard UI.
 * Uses only local fictional data (demo-data.js) and local logic (reconcile.js).
 * No network requests, no storage, no form submission. All actions are simulated.
 */
(function () {
  'use strict';

  var R = window.TexyReconcile;
  var DATA = window.TexyDemoData;
  var fmt = R.formatCents;

  var state = {
    records: [],
    filters: { status: 'all', month: 'all', query: '' },
    activeTab: 'recon',
    reviewed: new Set(),
    openRef: null,
    lastTrigger: null
  };

  function $(id) { return document.getElementById(id); }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'text') { node.textContent = attrs[k]; }
        else if (k === 'className') { node.className = attrs[k]; }
        else { node.setAttribute(k, attrs[k]); }
      });
    }
    (children || []).forEach(function (c) {
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  function statusCell(r) {
    var text = R.STATUS_LABELS[r.status];
    if (r.status === 'missing') {
      text += ' (' + r.missingFrom.map(function (s) { return R.SOURCE_LABELS[s]; }).join(', ') + ')';
    }
    var td = el('td', {}, [el('span', { className: 'status ' + r.status, text: text })]);
    if (state.reviewed.has(r.ref)) {
      td.appendChild(el('span', { text: ' · Reviewed (simulated)' }));
    }
    return td;
  }

  function detailButton(r) {
    var b = el('button', {
      type: 'button',
      className: 'link-button',
      'data-ref': r.ref,
      'aria-label': 'View details for ' + r.ref,
      text: 'View'
    });
    b.addEventListener('click', function () { openDetail(r.ref, b); });
    return el('td', {}, [b]);
  }

  function num(cents) { return el('td', { className: 'num', text: fmt(cents) }); }

  // Column definitions per tab. Each returns a header row, a row builder and footer.
  var VIEWS = {
    recon: {
      caption: 'Reconciliation across sources (FICTIONAL)',
      source: 'all',
      headers: ['Reference', 'Date', 'Counterparty', 'Ledger', 'Payments', 'Spreadsheet', 'Variance', 'Status', 'Details'],
      numeric: [3, 4, 5, 6],
      row: function (r) {
        return [
          el('th', { scope: 'row', text: r.ref }),
          el('td', { text: r.date }),
          el('td', { text: r.counterparty }),
          num(r.ledgerCents), num(r.paymentsCents), num(r.sheetCents), num(r.varianceCents),
          statusCell(r), detailButton(r)
        ];
      },
      footer: function (rows) {
        return [
          el('th', { scope: 'row', colspan: '3', text: 'Totals for shown records (' + rows.length + ')' }),
          num(sum(rows, 'ledgerCents')), num(sum(rows, 'paymentsCents')), num(sum(rows, 'sheetCents')),
          num(sum(rows.filter(isException), 'varianceCents')),
          el('td', { colspan: '2', text: 'Variance total counts exceptions only' })
        ];
      }
    },
    ledger: sourceView('ledger', 'Bookkeeping ledger entries (FICTIONAL)', 'Account', 'account'),
    payments: sourceView('payments', 'Payments received (FICTIONAL, simulated)', 'Method', 'method'),
    sheet: sourceView('sheet', 'Order spreadsheet rows (FICTIONAL)', 'Owner', 'owner')
  };

  function sourceView(source, caption, extraLabel, extraField) {
    return {
      caption: caption,
      source: source,
      headers: ['Reference', 'Date', 'Counterparty', 'Description', extraLabel, 'Amount', 'Status', 'Details'],
      numeric: [5],
      row: function (r) {
        var e = r.entries[source];
        return [
          el('th', { scope: 'row', text: r.ref }),
          el('td', { text: e.date }),
          el('td', { text: e.counterparty }),
          el('td', { text: e.description }),
          el('td', { text: e[extraField] || '' }),
          num(e.amountCents),
          statusCell(r), detailButton(r)
        ];
      },
      footer: function (rows) {
        return [
          el('th', { scope: 'row', colspan: '5', text: 'Total for shown entries (' + rows.length + ')' }),
          num(sum(rows, source + 'Cents')),
          el('td', { colspan: '2' })
        ];
      }
    };
  }

  function isException(r) { return r.status !== 'matched'; }
  function sum(rows, field) {
    return rows.reduce(function (a, r) { return a + (r[field] === null ? 0 : r[field]); }, 0);
  }

  function renderMetrics() {
    var s = R.summarize(state.records);
    var items = [
      ['Ledger total', fmt(s.totals.ledger)],
      ['Payments total', fmt(s.totals.payments)],
      ['Spreadsheet total', fmt(s.totals.sheet)],
      ['Matched records', s.counts.matched + ' of ' + s.recordCount],
      ['Exceptions to review', String(s.exceptionCount)],
      ['Unreconciled variance', fmt(s.unreconciledCents)]
    ];
    var ul = $('metrics');
    ul.textContent = '';
    items.forEach(function (it) {
      ul.appendChild(el('li', { className: 'metric' }, [
        el('span', { className: 'label', text: it[0] + ' (fictional)' }),
        el('span', { className: 'value', text: it[1] })
      ]));
    });
  }

  function currentRows(view) {
    return R.filterRecords(state.records, {
      status: state.filters.status,
      month: state.filters.month,
      query: state.filters.query,
      source: view.source
    });
  }

  function renderTable(key) {
    var view = VIEWS[key];
    var rows = currentRows(view);
    var panel = $('panel-' + key);
    panel.textContent = '';
    var table = el('table', {}, [el('caption', { text: view.caption })]);
    var headRow = el('tr');
    view.headers.forEach(function (h, i) {
      headRow.appendChild(el('th', { scope: 'col', className: view.numeric.indexOf(i) >= 0 ? 'num' : '', text: h }));
    });
    table.appendChild(el('thead', {}, [headRow]));
    var tbody = el('tbody');
    if (rows.length === 0) {
      tbody.appendChild(el('tr', {}, [el('td', { colspan: String(view.headers.length), text: 'No fictional records match these filters.' })]));
    }
    rows.forEach(function (r) {
      tbody.appendChild(el('tr', { 'data-ref': r.ref }, view.row(r)));
    });
    table.appendChild(tbody);
    table.appendChild(el('tfoot', {}, [el('tr', {}, view.footer(rows))]));
    panel.appendChild(el('div', { className: 'table-wrap' }, [table]));
    return rows.length;
  }

  function render() {
    renderMetrics();
    var shown = 0;
    Object.keys(VIEWS).forEach(function (k) {
      var n = renderTable(k);
      if (k === state.activeTab) { shown = n; }
    });
    var totalForTab = R.filterRecords(state.records, { source: VIEWS[state.activeTab].source }).length;
    $('result-count').textContent = 'Showing ' + shown + ' of ' + totalForTab + ' fictional records in this view.';
  }

  // ----- Tabs -----
  var TAB_KEYS = ['recon', 'ledger', 'payments', 'sheet'];
  function selectTab(key, focus) {
    state.activeTab = key;
    TAB_KEYS.forEach(function (k) {
      var tab = $('tab-' + k);
      var on = k === key;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      $('panel-' + k).hidden = !on;
    });
    if (focus) { $('tab-' + key).focus(); }
    render();
  }

  function wireTabs() {
    TAB_KEYS.forEach(function (k, i) {
      var tab = $('tab-' + k);
      tab.addEventListener('click', function () { selectTab(k, false); });
      tab.addEventListener('keydown', function (ev) {
        var next = null;
        if (ev.key === 'ArrowRight') { next = TAB_KEYS[(i + 1) % TAB_KEYS.length]; }
        else if (ev.key === 'ArrowLeft') { next = TAB_KEYS[(i - 1 + TAB_KEYS.length) % TAB_KEYS.length]; }
        else if (ev.key === 'Home') { next = TAB_KEYS[0]; }
        else if (ev.key === 'End') { next = TAB_KEYS[TAB_KEYS.length - 1]; }
        if (next) { ev.preventDefault(); selectTab(next, true); }
      });
    });
  }

  // ----- Filters -----
  function wireFilters() {
    var monthSel = $('filter-month');
    R.months(state.records).forEach(function (m) {
      monthSel.appendChild(el('option', { value: m, text: m }));
    });
    $('filter-status').addEventListener('change', function (e) { state.filters.status = e.target.value; render(); });
    monthSel.addEventListener('change', function (e) { state.filters.month = e.target.value; render(); });
    $('filter-query').addEventListener('input', function (e) { state.filters.query = e.target.value; render(); });
    $('filter-reset').addEventListener('click', function () {
      state.filters = { status: 'all', month: 'all', query: '' };
      $('filter-status').value = 'all';
      monthSel.value = 'all';
      $('filter-query').value = '';
      render();
    });
  }

  // ----- Detail dialog -----
  function suggestion(r) {
    if (r.status === 'matched') {
      return 'No action suggested: all three fictional sources agree.';
    }
    if (r.status === 'amount_mismatch') {
      return 'Suggested next step (simulated rule): compare the invoice and payment for ' + r.ref +
        ' and correct whichever source is wrong. Difference: ' + fmt(r.varianceCents) + '.';
    }
    var names = r.missingFrom.map(function (s) { return R.SOURCE_LABELS[s]; }).join(' and ');
    return 'Suggested next step (simulated rule): check why ' + r.ref + ' is missing from ' + names +
      ' and add or explain the entry. Unreconciled amount: ' + fmt(r.varianceCents) + '.';
  }

  function openDetail(ref, trigger) {
    var r = state.records.find(function (x) { return x.ref === ref; });
    if (!r) { return; }
    state.openRef = ref;
    state.lastTrigger = trigger || null;
    $('detail-title').textContent = r.ref + ': ' + R.STATUS_LABELS[r.status] + ' (FICTIONAL)';
    var body = $('detail-body');
    body.textContent = '';
    body.appendChild(el('p', { text: r.counterparty + ' · ' + r.description }));
    var grid = el('div', { className: 'compare' });
    R.SOURCES.forEach(function (s) {
      var e = r.entries[s];
      var card = el('div', { className: 'card' }, [el('h3', { text: R.SOURCE_LABELS[s] })]);
      if (e) {
        card.appendChild(el('p', {}, ['Amount: ', el('strong', { text: fmt(e.amountCents) })]));
        card.appendChild(el('p', { text: 'Date: ' + e.date }));
        card.appendChild(el('p', { text: e.description }));
        if (s === 'payments' && Number.isInteger(e.feeCents)) {
          card.appendChild(el('p', { text: 'Processing fee (fictional): ' + fmt(e.feeCents) }));
        }
      } else {
        card.appendChild(el('p', { className: 'absent', text: 'Not found in this source' }));
      }
      grid.appendChild(card);
    });
    body.appendChild(grid);
    body.appendChild(el('p', { text: 'Variance: ' + fmt(r.varianceCents) }));
    body.appendChild(el('p', { className: 'note', text: suggestion(r) }));
    updateReviewButton();
    $('detail-status').textContent = '';
    var dlg = $('detail');
    if (typeof dlg.showModal === 'function') { dlg.showModal(); } else { dlg.setAttribute('open', ''); }
    $('detail-close').focus();
  }

  function updateReviewButton() {
    var on = state.reviewed.has(state.openRef);
    $('detail-review').textContent = on ? 'Undo reviewed mark (simulated)' : 'Mark as reviewed (simulated)';
    $('detail-review').setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function closeDetail() {
    var dlg = $('detail');
    if (dlg.open) {
      if (typeof dlg.close === 'function') { dlg.close(); } else { dlg.removeAttribute('open'); }
    }
  }

  function wireDialog() {
    var dlg = $('detail');
    $('detail-close').addEventListener('click', closeDetail);
    dlg.addEventListener('close', function () {
      var ref = state.openRef;
      state.openRef = null;
      render();
      // Tables were re-rendered; return focus to the matching View button.
      var panel = $('panel-' + state.activeTab);
      // Compare attribute values directly instead of building a CSS selector,
      // so references with spaces, quotes or other special characters work.
      var target = null;
      if (ref !== null) {
        Array.prototype.forEach.call(panel.querySelectorAll('button[data-ref]'), function (b) {
          if (target === null && b.getAttribute('data-ref') === ref) { target = b; }
        });
      }
      if (target) { target.focus(); }
    });
    $('detail-review').addEventListener('click', function () {
      var ref = state.openRef;
      if (!ref) { return; }
      if (state.reviewed.has(ref)) { state.reviewed.delete(ref); } else { state.reviewed.add(ref); }
      updateReviewButton();
      $('detail-status').textContent = state.reviewed.has(ref)
        ? ref + ' marked as reviewed (simulated, this browser tab only, nothing saved or sent).'
        : ref + ' reviewed mark removed (simulated).';
    });
  }

  // ----- Simulated re-run -----
  function rerun() {
    state.records = R.reconcile(DATA);
    render();
    var s = R.summarize(state.records);
    $('live-status').textContent = 'Simulated re-run finished: ' + s.recordCount +
      ' fictional records checked in this browser, ' + s.exceptionCount +
      ' exceptions. No systems were contacted.';
  }

  function init() {
    $('company-name').textContent = DATA.company;
    state.records = R.reconcile(DATA);
    wireTabs();
    wireFilters();
    wireDialog();
    $('rerun').addEventListener('click', rerun);
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
