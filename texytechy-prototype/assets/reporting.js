// Demo 1 logic: deterministic month-end management reporting (FICTIONAL data).
// Pure functions, usable in the browser (window.TexyReporting) and in Node
// (require). All money is integer cents. Nothing here calls a model, a BI
// service or any network API: the "AI draft" commentary is a fixed template.
(function (root) {
  'use strict';

  var CATEGORIES = ['revenue', 'cogs', 'opex'];

  // ---------- ingest ----------

  // Minimal RFC 4180-style CSV parser: quoted fields, "" escapes, CRLF or LF.
  function parseCsv(text) {
    if (typeof text !== 'string') { throw new TypeError('CSV input must be text'); }
    var rows = [];
    var row = [];
    var field = '';
    var quoted = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else { quoted = false; }
        } else { field += c; }
      } else if (c === '"') {
        quoted = true;
      } else if (c === ',') {
        row.push(field); field = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') { i++; }
        row.push(field); field = '';
        rows.push(row); row = [];
      } else { field += c; }
    }
    if (quoted) { throw new Error('CSV has an unterminated quoted field'); }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return !(r.length === 1 && r[0].trim() === ''); });
  }

  // "$1,234.56", "1234.5", "-12.00", "-$12.00", "($35.00)", "$0" -> integer cents.
  // Brackets and a minus sign are two ways to write ONE negative: a minus
  // inside brackets ("(-35.00)", "(-$35.00)", "($-35.00)") is malformed and
  // rejected rather than read as a positive amount.
  function parseMoney(value) {
    if (typeof value !== 'string') { throw new TypeError('amount must be text'); }
    var s = value.trim();
    var negative = false;
    if (/^\(.*\)$/.test(s)) {
      negative = true; s = s.slice(1, -1).trim();
      if (s.indexOf('-') >= 0) { throw new Error('not a money amount: "' + value + '"'); }
    } else if (s[0] === '-') { negative = true; s = s.slice(1).trim(); }
    if (s[0] === '$') { s = s.slice(1); }
    if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(s)) {
      throw new Error('not a money amount: "' + value + '"');
    }
    var parts = s.replace(/,/g, '').split('.');
    var cents = Number(parts[0]) * 100 + (parts[1] ? Number((parts[1] + '0').slice(0, 2)) : 0);
    if (!Number.isSafeInteger(cents)) { throw new Error('amount out of range: "' + value + '"'); }
    return negative && cents !== 0 ? -cents : cents;
  }

  // Simulated "ingest": CSV text -> typed rows. Bad rows are reported, not dropped silently.
  function ingest(csvText) {
    var rows = parseCsv(csvText);
    if (!rows.length) { throw new Error('workbook export is empty'); }
    var header = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    var expected = ['gl account', 'account name', 'actual', 'budget'];
    if (header.join('|') !== expected.join('|')) {
      throw new Error('unexpected header: ' + rows[0].join(','));
    }
    var out = [];
    var errors = [];
    var seen = {};
    rows.slice(1).forEach(function (r, idx) {
      var rowNo = idx + 2;
      if (r.length !== 4) { errors.push({ row: rowNo, message: 'expected 4 columns, found ' + r.length }); return; }
      var gl = r[0].trim();
      if (!/^\d{4}$/.test(gl)) { errors.push({ row: rowNo, message: 'invalid GL account "' + r[0] + '"' }); return; }
      if (seen[gl]) { errors.push({ row: rowNo, message: 'GL account ' + gl + ' appears more than once' }); return; }
      try {
        out.push({ row: rowNo, gl: gl, name: r[1].trim(), actual: parseMoney(r[2]), budget: parseMoney(r[3]) });
        seen[gl] = true;
      } catch (e) {
        errors.push({ row: rowNo, message: e.message });
      }
    });
    return { rows: out, errors: errors };
  }

  // ---------- normalize ----------

  // Roll GL rows up into management-report lines using the chart mapping.
  // Unmapped accounts are returned as errors so totals never silently drop them.
  function normalize(rows, chart) {
    var lines = [];
    var byName = {};
    var errors = [];
    rows.forEach(function (r) {
      var m = chart[r.gl];
      if (!m) { errors.push({ row: r.row, message: 'GL account ' + r.gl + ' (' + r.name + ') has no report-line mapping' }); return; }
      if (CATEGORIES.indexOf(m.category) < 0) { errors.push({ row: r.row, message: 'unknown category ' + m.category }); return; }
      var key = m.category + '|' + m.line;
      var line = byName[key];
      if (!line) {
        line = { line: m.line, category: m.category, actual: 0, budget: 0, gl: [] };
        byName[key] = line;
        lines.push(line);
      }
      line.actual += r.actual;
      line.budget += r.budget;
      line.gl.push(r.gl);
    });
    return { lines: lines, errors: errors };
  }

  // ---------- variance ----------

  // Variance is actual minus budget. Whether that is good depends on the line:
  // more revenue (or profit) than budget is favorable; more cost than budget is
  // unfavorable. pct is null when the budget is zero (no meaningful percentage).
  function variance(actual, budget, kind) {
    var v = actual - budget;
    var income = kind === 'revenue' || kind === 'income';
    var direction = v === 0 ? 'on budget' : ((income ? v > 0 : v < 0) ? 'favorable' : 'unfavorable');
    return {
      variance: v,
      pct: budget === 0 ? null : v / Math.abs(budget),
      direction: direction,
      noBudget: budget === 0 && actual !== 0
    };
  }

  function isMaterial(line, m) {
    if (line.noBudget) { return true; }
    var abs = Math.abs(line.variance);
    if (abs >= m.amountCents) { return true; }
    return line.pct !== null && Math.abs(line.pct) >= m.pctThreshold && abs >= m.pctMinAmountCents;
  }

  function sum(lines, key) { return lines.reduce(function (s, l) { return s + l[key]; }, 0); }

  function subtotal(label, actual, budget, kind) {
    var v = variance(actual, budget, kind);
    return { label: label, actual: actual, budget: budget, variance: v.variance, pct: v.pct, direction: v.direction, noBudget: v.noBudget };
  }

  // Full analysis of normalized lines: per-line variances plus reconciled subtotals.
  function analyze(lines, materiality) {
    var analyzed = lines.map(function (l) {
      var v = variance(l.actual, l.budget, l.category);
      var out = {
        line: l.line, category: l.category, gl: l.gl.slice(), actual: l.actual, budget: l.budget,
        variance: v.variance, pct: v.pct, direction: v.direction, noBudget: v.noBudget
      };
      out.material = isMaterial(out, materiality);
      return out;
    });
    var by = function (c) { return analyzed.filter(function (l) { return l.category === c; }); };
    var rev = by('revenue'); var cogs = by('cogs'); var opex = by('opex');
    var revA = sum(rev, 'actual'); var revB = sum(rev, 'budget');
    var cogsA = sum(cogs, 'actual'); var cogsB = sum(cogs, 'budget');
    var opexA = sum(opex, 'actual'); var opexB = sum(opex, 'budget');
    var totals = {
      revenue: subtotal('Total revenue', revA, revB, 'revenue'),
      cogs: subtotal('Total cost of services', cogsA, cogsB, 'cost'),
      grossProfit: subtotal('Gross profit', revA - cogsA, revB - cogsB, 'income'),
      opex: subtotal('Total operating expenses', opexA, opexB, 'cost'),
      netOperatingIncome: subtotal('Net operating income', revA - cogsA - opexA, revB - cogsB - opexB, 'income')
    };
    totals.grossMargin = { actual: revA === 0 ? null : (revA - cogsA) / revA, budget: revB === 0 ? null : (revB - cogsB) / revB };
    return { lines: analyzed, totals: totals, materiality: materiality };
  }

  // Run every simulated stage from raw CSV to analysis; used by the UI and tests.
  function runPipeline(data) {
    var ing = ingest(data.csv);
    var norm = normalize(ing.rows, data.chart);
    var analysis = analyze(norm.lines, data.materiality);
    return { ingest: ing, normalize: norm, analysis: analysis, errors: ing.errors.concat(norm.errors) };
  }

  // ---------- formatting ----------

  function formatMoney(cents) {
    var neg = cents < 0;
    var abs = Math.abs(cents);
    var dollars = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + '$' + dollars + '.' + String(abs % 100).padStart(2, '0');
  }

  // Gross margin is null when revenue is zero: show that it is unavailable
  // instead of multiplying null into "0.0".
  function formatMargin(m) {
    if (m === null || m === undefined || !isFinite(m)) { return 'n/a (no revenue)'; }
    var r = Math.round(m * 1000) / 10;
    if (r === 0) { r = 0; }
    return r.toFixed(1) + '%';
  }

  function formatSignedMoney(cents) { return (cents > 0 ? '+' : '') + formatMoney(cents); }

  function formatPct(p) {
    if (p === null) { return 'n/a (no budget)'; }
    var r = Math.round(p * 1000) / 10;
    if (r === 0) { r = 0; } // avoid "-0.0%"
    return (r > 0 ? '+' : '') + r.toFixed(1) + '%';
  }

  // ---------- simulated AI draft commentary ----------

  // Deterministic template text. It is labelled everywhere as a SIMULATED AI
  // DRAFT: no model produces it, and every item needs human validation.
  function draftCommentary(analysis) {
    var t = analysis.totals;
    var items = [];
    items.push({
      id: 'summary',
      line: 'Summary',
      text: 'Net operating income was ' + formatMoney(t.netOperatingIncome.actual) + ' against a budget of ' +
        formatMoney(t.netOperatingIncome.budget) + ' (' + formatSignedMoney(t.netOperatingIncome.variance) + ', ' +
        t.netOperatingIncome.direction + '). Revenue was ' + formatSignedMoney(t.revenue.variance) + ' versus budget and ' +
        'operating expenses were ' + formatSignedMoney(t.opex.variance) + ' versus budget.'
    });
    analysis.lines.filter(function (l) { return l.material; }).forEach(function (l) {
      var cat = l.category === 'revenue' ? 'revenue' : (l.category === 'cogs' ? 'cost of services' : 'operating expense');
      var text;
      if (l.noBudget) {
        text = l.line + ' (' + cat + ') recorded ' + formatMoney(l.actual) + ' with no budget, which is ' + l.direction +
          '. Reviewer: confirm whether this was planned and how it should be explained.';
      } else {
        text = l.line + ' (' + cat + ') was ' + formatSignedMoney(l.variance) + ' (' + formatPct(l.pct) + ') versus budget, ' +
          l.direction + '. Reviewer: add the business reason; this draft does not know it.';
      }
      // The id includes the category: the same line name may exist under
      // revenue and under costs, and each needs its own validation.
      items.push({ id: 'line:' + l.category + ':' + l.line, line: l.line, text: text });
    });
    var seen = {};
    items.forEach(function (i) {
      if (seen[i.id]) { throw new Error('duplicate commentary id ' + i.id); }
      seen[i.id] = true;
    });
    return items.map(function (i) { return { id: i.id, line: i.line, text: i.text, label: 'SIMULATED AI DRAFT', status: 'needs validation' }; });
  }

  // validations: { [commentaryId]: true } for items a human has validated.
  function commentaryStatus(items, validations) {
    var pending = items.filter(function (i) { return !(validations && validations[i.id] === true); });
    return { total: items.length, validated: items.length - pending.length, pending: pending.length, complete: pending.length === 0 };
  }

  // ---------- close pack ----------

  // Quote any cell that holds a comma, a double quote, LF or CR. parseCsv (like
  // spreadsheet tools) ends a row on CR as well as LF, so an unquoted CR would
  // split one cell into two rows (TEX-807 finding 3).
  function csvCell(v) {
    var s = String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function closePack(data, analysis, items, validations) {
    var status = commentaryStatus(items, validations);
    var t = analysis.totals;
    var header = status.complete
      ? 'READY FOR CONTROLLER SIGN-OFF (simulated): all commentary validated by a reviewer'
      : 'DRAFT: ' + status.pending + ' of ' + status.total + ' commentary items still need human validation';
    var rows = [['Section', 'Line', 'Actual', 'Budget', 'Variance', 'Variance %', 'Direction']];
    analysis.lines.forEach(function (l) {
      rows.push([l.category, l.line, formatMoney(l.actual), formatMoney(l.budget), formatSignedMoney(l.variance), formatPct(l.pct), l.direction]);
    });
    ['revenue', 'cogs', 'grossProfit', 'opex', 'netOperatingIncome'].forEach(function (k) {
      var s = t[k];
      rows.push(['total', s.label, formatMoney(s.actual), formatMoney(s.budget), formatSignedMoney(s.variance), formatPct(s.pct), s.direction]);
    });
    var commentary = items.map(function (i) {
      var ok = validations && validations[i.id] === true;
      return { line: i.line, text: i.text, state: ok ? 'Validated by reviewer (simulated sign-off)' : 'SIMULATED AI DRAFT - not validated' };
    });
    var csv = ['# ' + data.company + ' - management close pack - ' + data.period,
      '# FICTIONAL demo data. Generated locally in the browser. ' + header]
      .concat(rows.map(function (r) { return r.map(csvCell).join(','); }))
      .concat(['', 'Commentary,State'])
      .concat(commentary.map(function (c) { return csvCell(c.line + ': ' + c.text) + ',' + csvCell(c.state); }))
      .join('\n') + '\n';
    return { title: data.company + ' - Management close pack - ' + data.period, status: status, header: header, rows: rows, commentary: commentary, csv: csv };
  }

  var api = {
    parseCsv: parseCsv, parseMoney: parseMoney, ingest: ingest, normalize: normalize, variance: variance,
    isMaterial: isMaterial, analyze: analyze, runPipeline: runPipeline, draftCommentary: draftCommentary,
    commentaryStatus: commentaryStatus, closePack: closePack, csvCell: csvCell,
    formatMoney: formatMoney, formatMargin: formatMargin, formatSignedMoney: formatSignedMoney, formatPct: formatPct
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  else { root.TexyReporting = api; }
})(typeof self !== 'undefined' ? self : this);
