// Demo 2 page script: AP and 3-way job-costing exception queue.
// FICTIONAL fixtures only. State lives in memory in this tab; Reset restores it.
(function () {
  'use strict';
  var A = window.TexyAp;
  var FX = window.TexyApFixtures;
  var U = window.TexyUi;
  var el = U.el;
  var money = A.money;
  var ASSUMPTIONS = { manualMinutesPerInvoice: 12, assistedMinutesClean: 2, assistedMinutesException: 8, weekEnding: 'Monday 30 November 2026' };
  var CHANNEL = { email: 'Email inbox (simulated)', s3: 'S3 upload folder (simulated)', scan: 'Scanned paper (simulated)' };

  var state = A.createState(FX);
  var selected = null;
  var $ = function (id) { return document.getElementById(id); };
  var vendorName = {};
  FX.vendors.forEach(function (v) { vendorName[v.id] = v.name; });
  var activeJobs = FX.jobs.filter(function (j) { return j.status === 'active'; });

  function announce(msg) { $('live-status').textContent = msg; }
  function inv(id) { return FX.invoices.filter(function (i) { return i.id === id; })[0]; }

  function statusOf(id) {
    var s = state.items[id].status;
    if (s === 'open') { return A.exceptions(FX, state, id).length ? 'Needs review' : 'Ready to approve'; }
    return { approved: 'Approved (local draft bill)', rejected: 'Rejected duplicate', on_hold: 'On hold' }[s];
  }

  function matchesFilter(id) {
    var f = $('queue-filter').value;
    var st = statusOf(id);
    return f === 'all' || (f === 'review' && st === 'Needs review') || (f === 'ready' && st === 'Ready to approve') ||
      (f === 'approved' && state.items[id].status === 'approved') || (f === 'rejected' && state.items[id].status === 'rejected') ||
      (f === 'on_hold' && state.items[id].status === 'on_hold');
  }

  function renderSummary() {
    var r = A.weeklyReport(FX, state, ASSUMPTIONS);
    var ready = FX.invoices.filter(function (i) { return state.items[i.id].status === 'open' && A.canApprove(FX, state, i.id).ok; }).length;
    var needs = FX.invoices.filter(function (i) { return state.items[i.id].status === 'open'; }).length - ready;
    U.clear($('ap-summary'));
    [['Invoices in queue', r.received], ['Arrived with exceptions', r.withExceptions], ['Needs review now', needs],
      ['Ready to approve', ready], ['Approved (local)', r.approved], ['Duplicates rejected', r.rejectedDuplicates], ['On hold', r.onHold]]
      .forEach(function (m) { $('ap-summary').appendChild(el('li', { className: 'metric' }, [el('span', { className: 'label', text: m[0] }), el('span', { className: 'value', text: String(m[1]) })])); });
    $('approve-clean').textContent = 'Approve all ' + ready + ' invoices with no open exceptions';
    $('approve-clean').disabled = ready === 0;
  }

  function renderQueue() {
    var rows = FX.invoices.filter(function (i) { return matchesFilter(i.id); }).map(function (i) {
      var n = state.items[i.id].status === 'open' ? A.exceptions(FX, state, i.id).length : 0;
      var btn = el('button', { type: 'button', className: 'link-button', 'data-id': i.id, 'aria-label': 'Review ' + i.id, onClick: function () { select(i.id, true); } }, ['Review']);
      return { className: i.id === selected ? 'selected' : null, cells: [i.id, CHANNEL[i.channel], vendorName[i.vendorId], i.invoiceNumber, i.po, money(i.statedTotal), String(n), statusOf(i.id), btn] };
    });
    U.clear($('queue')).appendChild(U.table('Inbound invoice queue (' + rows.length + ' shown, FICTIONAL)', ['ID', 'Received via', 'Vendor', 'Invoice no.', 'PO', 'Stated total', 'Open exceptions', 'Status', 'Action'], rows, { numeric: [5, 6], rowHeader: true }));
    if (!rows.length) { $('queue').appendChild(el('p', { text: 'No invoices match this filter.' })); }
  }

  function actionControl(id, e, line) {
    if (!e.actions.length) {
      return [el('p', { className: 'sim-label', text: e.blockedByDuplicate
        ? 'Shown for information only. This invoice is a duplicate, so the only allowed action is to reject it.'
        : 'No fix is available for this exception in the demo.' })];
    }
    return e.actions.map(function (action) {
      if (action === 'set_job') {
        var selId = 'job-' + id + '-' + e.key.replace(/[^A-Za-z0-9]/g, '-');
        var tw = A.threeWay(FX, state, id)[e.line];
        var sel = el('select', { id: selId }, activeJobs.map(function (j) {
          return el('option', { value: j.code, selected: tw && tw.poJob === j.code }, [j.code + ' - ' + j.name + (tw && tw.poJob === j.code ? ' (PO job)' : '')]);
        }));
        return el('div', { className: 'fix' }, [
          el('label', { for: selId, text: 'Job code for ' + line.sku }), sel,
          el('button', { type: 'button', className: 'button secondary small', onClick: function () { act(id, e.key, 'set_job', sel.value); } }, ['Assign job code'])
        ]);
      }
      return el('button', { type: 'button', className: 'button secondary small', onClick: function () { act(id, e.key, action); } }, [A.ACTION_LABELS[action]]);
    });
  }

  function billPreview(bill) {
    return el('div', { className: 'bill' }, [
      el('h3', { text: bill.billRef + ' (local draft-bill preview, FICTIONAL)' }),
      el('p', { className: 'sim-label', text: bill.destination }),
      U.table(bill.billRef + ' lines', ['SKU', 'Description', 'Job', 'Qty', 'Unit price', 'Amount'],
        bill.lines.map(function (l) { return [l.sku, l.description, l.job, l.qty, money(l.unitPrice), money(l.amount)]; }),
        { numeric: [3, 4, 5], foot: [['Bill total', '', '', '', '', money(bill.total)], ['Vendor stated total', '', '', '', '', money(bill.statedTotal)], ['Difference to dispute or credit', '', '', '', '', money(bill.difference)]] })
    ]);
  }

  function renderDetail() {
    var box = U.clear($('detail-body'));
    if (!selected) { $('detail-title').textContent = 'Invoice review'; box.appendChild(el('p', { text: 'Choose Review on an invoice in the queue.' })); return; }
    var i = inv(selected); var it = state.items[selected];
    $('detail-title').textContent = 'Invoice review: ' + i.id + ' (' + statusOf(i.id) + ')';
    var ext = i.extraction && i.extraction.simulated
      ? 'Simulated scan: there is no image and no OCR. Fields come from the fixture; confidence ' + i.extraction.confidence.toFixed(2) + ' is an invented value' + (i.extraction.note ? ' (' + i.extraction.note + ')' : '') + '.'
      : 'Simulated structured extraction: fields come from the fixture; no file was read.';
    box.appendChild(el('dl', { className: 'facts' }, [
      el('dt', { text: 'Vendor' }), el('dd', { text: vendorName[i.vendorId] }),
      el('dt', { text: 'Invoice no. / date' }), el('dd', { text: i.invoiceNumber + ' / ' + i.invoiceDate }),
      el('dt', { text: 'Purchase order' }), el('dd', { text: i.po }),
      el('dt', { text: 'Received via' }), el('dd', { text: CHANNEL[i.channel] }),
      el('dt', { text: 'Extraction' }), el('dd', { text: ext }),
      el('dt', { text: 'Stated total' }), el('dd', { text: money(i.statedTotal) })
    ]));
    var tw = A.threeWay(FX, state, selected);
    box.appendChild(U.table('Three-way match: invoice versus PO versus receiving', ['Line', 'SKU', 'Invoice qty', 'Received qty (already billed)', 'PO qty', 'Invoice unit price', 'PO unit price', 'Invoice job', 'PO job', 'Line amount'],
      tw.map(function (r) {
        return { className: r.excluded ? 'excluded' : null, cells: [String(r.line + 1) + (r.excluded ? ' (removed)' : ''), r.sku + ' ' + r.description, r.invoiceQty,
          r.receivedQty === null ? 'n/a' : r.receivedQty + ' (' + r.alreadyBilled + ')', r.poQty === null ? 'not on PO' : r.poQty,
          money(r.invoiceUnitPrice), r.poUnitPrice === null ? 'n/a' : money(r.poUnitPrice), r.invoiceJob || '(missing)', r.poJob || 'n/a',
          money(r.excluded ? 0 : r.invoiceQty * r.invoiceUnitPrice)] };
      }), { numeric: [2, 4, 5, 6, 9] }));
    if (it.status === 'open') {
      var exs = A.exceptions(FX, state, selected);
      box.appendChild(el('h3', { text: exs.length ? exs.length + ' open exception(s)' : 'No open exceptions' }));
      if (exs.some(function (e) { return e.code === 'DUPLICATE_INVOICE'; })) {
        box.appendChild(el('p', { id: 'reject-only', className: 'check bad', text: 'Reject-only: this invoice duplicates an earlier one. It can never be approved and its other exceptions cannot be fixed.' }));
      }
      if (exs.length) {
        box.appendChild(el('ul', { className: 'exceptions' }, exs.map(function (e) {
          var line = e.line === null ? null : it.lines[e.line];
          return el('li', null, [el('p', null, [el('strong', { text: e.title + (e.line === null ? '' : ' (line ' + (e.line + 1) + ')') + ': ' }), e.message])].concat(actionControl(selected, e, line)));
        })));
      }
      var can = A.canApprove(FX, state, selected);
      box.appendChild(el('div', { className: 'approve-box' }, [
        el('button', { type: 'button', className: 'button', id: 'approve', disabled: !can.ok, 'aria-describedby': 'approve-help', onClick: function () { doApprove(selected); } }, ['Approve and create local draft bill']),
        el('p', { id: 'approve-help', text: can.ok ? 'Ready. Approval creates a local draft-bill preview only; nothing is written to QuickBooks Online or any other system.' : 'Approval blocked: ' + can.reasons.join(' ') })
      ]));
    } else {
      var bill = state.bills.filter(function (b) { return b.invoiceId === selected; })[0];
      if (bill) { box.appendChild(billPreview(bill)); }
      else { box.appendChild(el('p', { text: 'This invoice was ' + statusOf(selected).toLowerCase() + ' and can no longer be approved in this demo. Use Reset demo to start again.' })); }
    }
    var trail = state.audit.filter(function (a) { return a.invoiceId === selected; });
    box.appendChild(el('h3', { text: 'Audit trail for ' + selected }));
    box.appendChild(trail.length ? el('ol', null, trail.map(auditItem)) : el('p', { text: 'No reviewer actions yet.' }));
  }

  function auditItem(a) { return el('li', { text: '#' + a.seq + ' ' + a.invoiceId + ' | ' + a.actor + ' | ' + a.action + ' | ' + a.detail }); }

  function renderAudit() {
    U.clear($('audit')).appendChild(state.audit.length ? el('ol', null, state.audit.map(auditItem)) : el('p', { text: 'No reviewer actions yet.' }));
    var bills = U.clear($('bills'));
    if (!state.bills.length) { bills.appendChild(el('p', { text: 'No draft bills yet. They appear here after approval, as local previews only.' })); }
    else {
      bills.appendChild(U.table('Local draft bills (' + state.bills.length + '), not written to any system', ['Draft bill', 'Invoice', 'Vendor', 'PO', 'Total'],
        state.bills.map(function (b) { return [b.billRef, b.invoiceId, b.vendor, b.po, money(b.total)]; }), { numeric: [4], foot: [['Total', '', '', '', money(state.bills.reduce(function (s, b) { return s + b.total; }, 0))]] }));
    }
  }

  function renderReport() {
    var r = A.weeklyReport(FX, state, ASSUMPTIONS);
    var box = U.clear($('report'));
    box.appendChild(el('h3', { text: r.title }));
    box.appendChild(el('p', { className: 'sim-label', text: 'PREVIEW ONLY. Not sent, scheduled or emailed. Time figures are ILLUSTRATIVE assumptions (manual ' + ASSUMPTIONS.manualMinutesPerInvoice + ' min per invoice; assisted ' + ASSUMPTIONS.assistedMinutesClean + ' min clean, ' + ASSUMPTIONS.assistedMinutesException + ' min with exceptions), not measurements or customer results.' }));
    box.appendChild(U.table('Weekly AP figures (FICTIONAL)', ['Measure', 'Value'], [
      ['Invoices received (simulated channels)', r.received], ['Clean on arrival', r.cleanOnArrival], ['Arrived with exceptions', r.withExceptions],
      ['Exceptions raised', r.exceptionsRaised], ['Reviewer fixes logged', r.reviewerFixes], ['Approved as local draft bills', r.approved],
      ['Duplicates rejected', r.rejectedDuplicates], ['On hold', r.onHold], ['Still open', r.stillOpen],
      ['Value approved (draft bills)', money(r.approvedValue)], ['Duplicate value blocked', money(r.duplicateValueBlocked)],
      ['Overbilling avoided on approved draft bills (price, quantity, removed lines)', money(r.overbillingAvoided)],
      ['Fix value on invoices not yet approved (not counted above)', money(r.fixValuePendingApproval)],
      ['Illustrative manual effort', (r.illustrativeMinutesManual / 60).toFixed(1) + ' hours'], ['Illustrative assisted effort', (r.illustrativeMinutesAssisted / 60).toFixed(1) + ' hours']
    ], { numeric: [1], rowHeader: true }));
  }

  function renderAll() { renderSummary(); renderQueue(); renderDetail(); renderAudit(); renderReport(); }

  function select(id, focus) {
    selected = id; renderAll();
    if (focus) { $('detail-title').focus(); }
  }

  function act(id, key, action, param) {
    try {
      state = A.resolve(FX, state, id, key, action, param);
      announce(id + ': ' + state.audit[state.audit.length - 1].detail);
    } catch (err) { announce('Not allowed: ' + err.message); }
    select(id, true);
  }

  function doApprove(id) {
    try {
      state = A.approve(FX, state, id);
      announce(id + ' approved. Local draft-bill preview created; nothing was written to any system.');
    } catch (err) { announce('Not allowed: ' + err.message); }
    select(id, true);
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('company-name').textContent = FX.company;
    $('fixture-count').textContent = String(FX.invoices.length);
    $('queue-filter').addEventListener('change', renderQueue);
    $('approve-clean').addEventListener('click', function () {
      var before = state.bills.length;
      state = A.approveAllClean(FX, state);
      announce((state.bills.length - before) + ' invoices with no open exceptions approved one by one, each logged. Local previews only.');
      renderAll();
    });
    $('reset').addEventListener('click', function () {
      state = A.createState(FX); selected = null; $('queue-filter').value = 'all'; renderAll();
      announce('Demo reset to the original ' + FX.invoices.length + ' FICTIONAL invoices. Nothing was saved anywhere.');
    });
    renderAll();
  });
})();
