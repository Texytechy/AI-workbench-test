// Demo 2 logic: AP and 3-way job-costing exception queue (FICTIONAL data).
// Pure, deterministic functions for the browser (window.TexyAp) and Node.
// Money is integer cents. Nothing here reads email, S3, PDFs or images, runs
// OCR, or writes to QuickBooks Online or any other system. Every state change
// returns a NEW state object, so the demo is traceable and fully resettable.
(function (root) {
  'use strict';

  var LOW_CONFIDENCE = 0.85;

  var CODES = {
    DUPLICATE_INVOICE: { title: 'Duplicate invoice', actions: ['reject_duplicate'] },
    PO_NOT_FOUND: { title: 'Purchase order not found', actions: ['hold'] },
    VENDOR_MISMATCH: { title: 'Vendor does not match the PO', actions: ['hold'] },
    PRICE_MISMATCH: { title: 'Unit price differs from the PO', actions: ['use_po_price', 'accept_invoice_price'] },
    QTY_OVER_RECEIVED: { title: 'Billed quantity exceeds quantity received', actions: ['bill_received_qty'] },
    LINE_NOT_ON_PO: { title: 'Line is not on the PO', actions: ['remove_line'] },
    JOB_CODE_MISSING: { title: 'Job code missing', actions: ['set_job'] },
    JOB_CODE_UNKNOWN: { title: 'Job code does not exist', actions: ['set_job'] },
    JOB_CLOSED: { title: 'Job is closed', actions: ['set_job'] },
    JOB_CODE_PO_MISMATCH: { title: 'Job code differs from the PO line', actions: ['set_job'] },
    TOTAL_MISMATCH: { title: 'Stated total differs from the sum of the lines', actions: ['use_line_sum'] },
    SCAN_LOW_CONFIDENCE: { title: 'Low simulated extraction confidence', actions: ['confirm_extraction'] }
  };

  var ACTION_LABELS = {
    reject_duplicate: 'Reject as duplicate',
    hold: 'Put on hold (cannot be approved in this demo)',
    use_po_price: 'Bill at the PO price (request vendor credit)',
    accept_invoice_price: 'Accept invoice price (approved change order, simulated)',
    bill_received_qty: 'Bill only the quantity received',
    remove_line: 'Remove line and dispute it with the vendor',
    set_job: 'Assign a job code',
    use_line_sum: 'Use the sum of the lines (stated total was wrong)',
    confirm_extraction: 'Confirm fields against the simulated source document'
  };

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  // "INV-07014", "inv 7014" and "Inv.7014" all normalise to "INV-7014".
  // Leading zeros are stripped as TEXT (never via Number), so identifiers longer
  // than 15 digits keep every digit and do not collide.
  function normalizeInvoiceNumber(s) {
    return String(s).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean)
      .map(function (t) { return /^\d+$/.test(t) ? t.replace(/^0+(?=\d)/, '') : t; }).join('-');
  }

  function index(fx) {
    var po = {}; var rec = {}; var jobs = {}; var vendors = {}; var inv = {};
    fx.pos.forEach(function (p) { po[p.po] = p; });
    fx.receipts.forEach(function (r) { rec[r.po] = {}; r.lines.forEach(function (l) { rec[r.po][l.sku] = l.qtyReceived; }); });
    fx.jobs.forEach(function (j) { jobs[j.code] = j; });
    fx.vendors.forEach(function (v) { vendors[v.id] = v; });
    fx.invoices.forEach(function (i, n) { inv[i.id] = { invoice: i, order: n }; });
    return { po: po, rec: rec, jobs: jobs, vendors: vendors, inv: inv };
  }

  function lineSum(lines) {
    return lines.reduce(function (s, l) { return l.excluded ? s : s + l.qty * l.unitPrice; }, 0);
  }

  function poLine(po, sku) {
    if (!po) { return null; }
    for (var i = 0; i < po.lines.length; i++) { if (po.lines[i].sku === sku) { return po.lines[i]; } }
    return null;
  }

  // Quantity already billed on approved draft bills, per PO and SKU.
  function billedSoFar(state, exceptId) {
    var b = {};
    state.bills.forEach(function (bill) {
      if (bill.invoiceId === exceptId) { return; }
      bill.lines.forEach(function (l) { var k = bill.po + '|' + l.sku; b[k] = (b[k] || 0) + l.qty; });
    });
    return b;
  }

  function ex(code, line, message) {
    return { key: code + ':' + (line === null ? '-' : line), code: code, line: line, title: CODES[code].title, message: message, actions: CODES[code].actions.slice() };
  }

  // Quantity of `sku` on earlier, non-excluded lines of the same invoice.
  function earlierQty(lines, upTo, sku) {
    var q = 0;
    for (var k = 0; k < upTo; k++) { if (!lines[k].excluded && lines[k].sku === sku) { q += lines[k].qty; } }
    return q;
  }

  // Core check of one invoice against its PO, receiving record and the job list.
  // `lines` is the reviewer's working copy; `overrides` marks exceptions a
  // reviewer explicitly accepted; `billed` is quantity already approved.
  function validate(fx, ix, invoice, lines, overrides, billed) {
    var out = [];
    var duplicate = false;
    var order = ix.inv[invoice.id] ? ix.inv[invoice.id].order : fx.invoices.length;
    var norm = normalizeInvoiceNumber(invoice.invoiceNumber);
    for (var i = 0; i < order; i++) {
      var prev = fx.invoices[i];
      if (prev.vendorId === invoice.vendorId && normalizeInvoiceNumber(prev.invoiceNumber) === norm) {
        out.push(ex('DUPLICATE_INVOICE', null, 'Same vendor and invoice number as ' + prev.id + ' (' + prev.invoiceNumber + ').'));
        duplicate = true;
        break;
      }
    }
    var po = ix.po[invoice.po];
    if (!po) {
      out.push(ex('PO_NOT_FOUND', null, 'No purchase order ' + invoice.po + ' exists.'));
    } else if (po.vendorId !== invoice.vendorId) {
      out.push(ex('VENDOR_MISMATCH', null, invoice.po + ' was issued to ' + (ix.vendors[po.vendorId] || {}).name + '.'));
    }
    var original = lineSum(invoice.lines);
    if (original !== invoice.statedTotal) {
      out.push(ex('TOTAL_MISMATCH', null, 'Stated total ' + money(invoice.statedTotal) + ' but the extracted lines add up to ' + money(original) + '.'));
    }
    if (invoice.extraction && invoice.extraction.simulated && invoice.extraction.confidence !== null && invoice.extraction.confidence < LOW_CONFIDENCE) {
      out.push(ex('SCAN_LOW_CONFIDENCE', null, 'Simulated extraction confidence ' + invoice.extraction.confidence.toFixed(2) + ' is below ' + LOW_CONFIDENCE.toFixed(2) + '. A person must check the fields.'));
    }
    var poUsable = po && po.vendorId === invoice.vendorId;
    lines.forEach(function (l, n) {
      if (l.excluded) { return; }
      var pl = poUsable ? poLine(po, l.sku) : null;
      if (poUsable && !pl) {
        out.push(ex('LINE_NOT_ON_PO', n, l.sku + ' (' + l.description + ') is not on ' + po.po + '.'));
      }
      if (pl) {
        if (l.unitPrice !== pl.unitPrice) {
          out.push(ex('PRICE_MISMATCH', n, l.sku + ': invoice ' + money(l.unitPrice) + ' per unit, PO ' + money(pl.unitPrice) + '.'));
        }
        // Quantities accumulate per SKU across this invoice's lines, so a
        // split line cannot bill the received quantity twice.
        var received = (ix.rec[po.po] || {})[l.sku] || 0;
        var earlier = earlierQty(lines, n, l.sku);
        var available = received - ((billed || {})[po.po + '|' + l.sku] || 0) - earlier;
        if (l.qty > available) {
          out.push(ex('QTY_OVER_RECEIVED', n, l.sku + ': billed ' + l.qty + ', received and not yet billed ' + Math.max(0, available) +
            (earlier ? ' after ' + earlier + ' on earlier lines of this invoice' : '') + '.'));
        }
      }
      var job = ix.jobs[l.job];
      if (!l.job) {
        out.push(ex('JOB_CODE_MISSING', n, l.sku + ' has no job code.'));
      } else if (!job) {
        out.push(ex('JOB_CODE_UNKNOWN', n, l.sku + ': job code "' + l.job + '" does not exist.'));
      } else if (job.status !== 'active') {
        out.push(ex('JOB_CLOSED', n, l.sku + ': job ' + l.job + ' is closed to new costs.'));
      } else if (pl && pl.job !== l.job) {
        out.push(ex('JOB_CODE_PO_MISMATCH', n, l.sku + ': invoice job ' + l.job + ', PO line job ' + pl.job + '.'));
      }
    });
    out = out.filter(function (e) { return !(overrides && overrides[e.key]); });
    // A duplicate is reject-only: every other exception is shown for
    // information but offers no fix, so nothing can be "repaired" on it.
    if (duplicate) {
      out.forEach(function (e) {
        if (e.code !== 'DUPLICATE_INVOICE') { e.actions = []; e.blockedByDuplicate = true; }
      });
    }
    return out;
  }

  function money(c) {
    var neg = c < 0; var a = Math.abs(c);
    return (neg ? '-' : '') + '$' + Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(a % 100).padStart(2, '0');
  }

  // ---------- state ----------

  function createState(fx) {
    var ix = index(fx);
    var items = {};
    fx.invoices.forEach(function (inv) {
      var lines = clone(inv.lines).map(function (l) { l.excluded = false; return l; });
      items[inv.id] = {
        lines: lines, overrides: {}, status: 'open',
        initialExceptions: validate(fx, ix, inv, lines, {}, {}).map(function (e) { return e.code; })
      };
    });
    return { items: items, audit: [], bills: [], seq: 0 };
  }

  function item(state, id) {
    var it = state.items[id];
    if (!it) { throw new Error('unknown invoice ' + id); }
    return it;
  }

  function exceptions(fx, state, id) {
    var ix = index(fx);
    var it = item(state, id);
    return validate(fx, ix, ix.inv[id].invoice, it.lines, it.overrides, billedSoFar(state, id));
  }

  function log(state, id, action, detail, valueCents) {
    state.seq += 1;
    state.audit.push({ seq: state.seq, invoiceId: id, action: action, detail: detail, valueCents: valueCents || 0, actor: 'Reviewer (simulated)' });
  }

  function canApprove(fx, state, id) {
    var it = item(state, id);
    var reasons = [];
    if (it.status !== 'open') { reasons.push('Invoice is ' + it.status.replace('_', ' ') + '.'); }
    var open = exceptions(fx, state, id);
    if (open.some(function (e) { return e.code === 'DUPLICATE_INVOICE'; })) { reasons.push('Duplicates can never be approved.'); }
    if (open.length) { reasons.push(open.length + ' unresolved exception(s).'); }
    if (!it.lines.some(function (l) { return !l.excluded; })) { reasons.push('No billable lines remain.'); }
    return { ok: reasons.length === 0, reasons: reasons, exceptions: open };
  }

  // Apply a reviewer's fix to one exception. Throws on anything not allowed.
  function resolve(fx, state, id, key, action, param) {
    var next = clone(state);
    var it = item(next, id);
    if (it.status !== 'open') { throw new Error(id + ' is ' + it.status + '; it cannot be changed'); }
    var e = exceptions(fx, next, id).filter(function (x) { return x.key === key; })[0];
    if (!e) { throw new Error('no open exception ' + key + ' on ' + id); }
    var open = exceptions(fx, next, id);
    if (action !== 'reject_duplicate' && open.some(function (x) { return x.code === 'DUPLICATE_INVOICE'; })) {
      throw new Error(id + ' is a duplicate invoice: reject_duplicate is the only allowed action');
    }
    if (e.actions.indexOf(action) < 0) { throw new Error('action ' + action + ' does not resolve ' + e.code); }
    var ix = index(fx);
    var inv = ix.inv[id].invoice;
    var line = e.line === null ? null : it.lines[e.line];
    var pl = line ? poLine(ix.po[inv.po], line.sku) : null;
    var value = 0;
    var detail;
    switch (action) {
      case 'reject_duplicate':
        it.status = 'rejected'; value = inv.statedTotal;
        detail = 'Rejected as duplicate. ' + e.message; break;
      case 'hold':
        it.status = 'on_hold'; detail = 'Put on hold: ' + e.title + '.'; break;
      case 'use_po_price':
        value = (line.unitPrice - pl.unitPrice) * line.qty;
        detail = line.sku + ': unit price ' + money(line.unitPrice) + ' -> PO price ' + money(pl.unitPrice) + '.';
        line.unitPrice = pl.unitPrice; break;
      case 'accept_invoice_price':
        it.overrides[key] = true;
        detail = line.sku + ': invoice price ' + money(line.unitPrice) + ' accepted (approved change order, simulated).'; break;
      case 'bill_received_qty': {
        var received = (ix.rec[inv.po] || {})[line.sku] || 0;
        var available = Math.max(0, received - (billedSoFar(next, id)[inv.po + '|' + line.sku] || 0) - earlierQty(it.lines, e.line, line.sku));
        value = (line.qty - available) * line.unitPrice;
        detail = line.sku + ': quantity ' + line.qty + ' -> ' + available + ' (received, not yet billed, net of earlier lines on this invoice).';
        line.qty = available;
        if (available === 0) { line.excluded = true; }
        break;
      }
      case 'remove_line':
        value = line.qty * line.unitPrice; line.excluded = true;
        detail = line.sku + ' removed (' + money(value) + ') and marked for vendor dispute.'; break;
      case 'set_job':
        if (!ix.jobs[param] || ix.jobs[param].status !== 'active') { throw new Error('job ' + param + ' is not an active job'); }
        detail = line.sku + ': job "' + (line.job || '(none)') + '" -> ' + param + '.';
        line.job = param; break;
      case 'use_line_sum':
        it.overrides[key] = true; detail = 'Bill uses the line sum; stated total ' + money(inv.statedTotal) + ' disregarded.'; break;
      case 'confirm_extraction':
        it.overrides[key] = true; detail = 'Reviewer confirmed the extracted fields against the simulated source document.'; break;
      default: throw new Error('unknown action ' + action);
    }
    log(next, id, action, detail, value);
    return next;
  }

  function approve(fx, state, id) {
    var check = canApprove(fx, state, id);
    if (!check.ok) { throw new Error('cannot approve ' + id + ': ' + check.reasons.join(' ')); }
    var next = clone(state);
    var it = item(next, id);
    var ix = index(fx);
    var inv = ix.inv[id].invoice;
    var lines = it.lines.filter(function (l) { return !l.excluded; }).map(function (l) {
      return { sku: l.sku, description: l.description, qty: l.qty, unitPrice: l.unitPrice, amount: l.qty * l.unitPrice, job: l.job };
    });
    var total = lineSum(lines);
    var bill = {
      billRef: 'DRAFT-BILL-' + String(next.bills.length + 1).padStart(4, '0'),
      invoiceId: id, vendor: ix.vendors[inv.vendorId].name, invoiceNumber: inv.invoiceNumber, invoiceDate: inv.invoiceDate,
      po: inv.po, lines: lines, total: total, statedTotal: inv.statedTotal, difference: inv.statedTotal - total,
      destination: 'Local preview only. NOT written to QuickBooks Online or any other system.'
    };
    next.bills.push(bill);
    it.status = 'approved';
    log(next, id, 'approve', 'Approved by reviewer (simulated). ' + bill.billRef + ' created as a local preview, total ' + money(total) + '.', 0);
    return next;
  }

  // Convenience for the demo: approve every open invoice with no exceptions.
  // Each approval is still an individual, logged human decision.
  function approveAllClean(fx, state) {
    var s = state;
    fx.invoices.forEach(function (inv) {
      if (s.items[inv.id].status === 'open' && canApprove(fx, s, inv.id).ok) { s = approve(fx, s, inv.id); }
    });
    return s;
  }

  function threeWay(fx, state, id) {
    var ix = index(fx);
    var inv = ix.inv[id].invoice;
    var po = ix.po[inv.po];
    var billed = billedSoFar(state, id);
    return item(state, id).lines.map(function (l, n) {
      var pl = po && po.vendorId === inv.vendorId ? poLine(po, l.sku) : null;
      var received = pl ? ((ix.rec[po.po] || {})[l.sku] || 0) : null;
      return {
        line: n, sku: l.sku, description: l.description, excluded: !!l.excluded,
        invoiceQty: l.qty, invoiceUnitPrice: l.unitPrice, invoiceJob: l.job || '',
        poQty: pl ? pl.qty : null, poUnitPrice: pl ? pl.unitPrice : null, poJob: pl ? pl.job : null,
        receivedQty: received, alreadyBilled: pl ? (billed[po.po + '|' + l.sku] || 0) : null
      };
    });
  }

  // Monday report preview. Time figures are ILLUSTRATIVE assumptions supplied
  // by the caller, not measurements.
  function weeklyReport(fx, state, assumptions) {
    var ids = fx.invoices.map(function (i) { return i.id; });
    var st = function (s) { return ids.filter(function (id) { return state.items[id].status === s; }).length; };
    var withEx = ids.filter(function (id) { return state.items[id].initialExceptions.length > 0; }).length;
    // Value from fixes counts only for invoices in the given statuses, so a
    // rejected duplicate or a held invoice never adds to overbilling avoided
    // and no invoice is counted in two ROI figures.
    var sumAudit = function (actions, statuses) {
      return state.audit.filter(function (a) {
        return actions.indexOf(a.action) >= 0 && statuses.indexOf(state.items[a.invoiceId].status) >= 0;
      }).reduce(function (s, a) { return s + a.valueCents; }, 0);
    };
    var FIXES = ['use_po_price', 'bill_received_qty', 'remove_line'];
    var fixes = state.audit.filter(function (a) { return a.action !== 'approve'; }).length;
    var manual = ids.length * assumptions.manualMinutesPerInvoice;
    var assisted = (ids.length - withEx) * assumptions.assistedMinutesClean + withEx * assumptions.assistedMinutesException;
    return {
      title: 'Monday AP report preview (FICTIONAL) - week ending ' + assumptions.weekEnding,
      received: ids.length,
      cleanOnArrival: ids.length - withEx,
      withExceptions: withEx,
      exceptionsRaised: ids.reduce(function (s, id) { return s + state.items[id].initialExceptions.length; }, 0),
      reviewerFixes: fixes,
      approved: st('approved'),
      rejectedDuplicates: st('rejected'),
      onHold: st('on_hold'),
      stillOpen: st('open'),
      approvedValue: state.bills.reduce(function (s, b) { return s + b.total; }, 0),
      duplicateValueBlocked: sumAudit(['reject_duplicate'], ['rejected']),
      overbillingAvoided: sumAudit(FIXES, ['approved']),
      fixValuePendingApproval: sumAudit(FIXES, ['open']),
      illustrativeMinutesManual: manual,
      illustrativeMinutesAssisted: assisted,
      assumptions: assumptions,
      sent: false
    };
  }

  var api = {
    LOW_CONFIDENCE: LOW_CONFIDENCE, CODES: CODES, ACTION_LABELS: ACTION_LABELS,
    normalizeInvoiceNumber: normalizeInvoiceNumber, createState: createState, exceptions: exceptions,
    canApprove: canApprove, resolve: resolve, approve: approve, approveAllClean: approveAllClean,
    threeWay: threeWay, weeklyReport: weeklyReport, lineSum: lineSum, money: money
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  else { root.TexyAp = api; }
})(typeof self !== 'undefined' ? self : this);
