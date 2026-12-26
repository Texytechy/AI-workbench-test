// Demo 1 page script: runs the simulated month-end pipeline step by step.
// Everything happens in this browser tab with FICTIONAL embedded data.
(function () {
  'use strict';
  var R = window.TexyReporting;
  var DATA = window.TexyReportingData;
  var U = window.TexyUi;
  var el = U.el;
  var STEPS = ['ingest', 'normalize', 'variance', 'draft', 'dashboard', 'closepack'];
  var NAMES = {
    ingest: 'Ingest (simulated)', normalize: 'Normalize', variance: 'Variance',
    draft: 'Draft commentary (SIMULATED AI DRAFT)', dashboard: 'Dashboard (local mock of planned Power BI output)', closepack: 'Close pack'
  };

  var result = R.runPipeline(DATA);
  var items = R.draftCommentary(result.analysis);
  var state = { done: 0, validations: {} };
  var $ = function (id) { return document.getElementById(id); };

  function announce(msg) { $('live-status').textContent = msg; }
  var money = R.formatMoney; var signed = R.formatSignedMoney; var pct = R.formatPct;

  // ---------- inputs and assumptions (always visible) ----------
  function renderInputs() {
    $('company-name').textContent = DATA.company;
    $('period-name').textContent = DATA.period;
    $('input-source').textContent = DATA.sourceName;
    $('input-csv').textContent = DATA.csv;
    var m = DATA.materiality;
    U.clear($('assumptions')).appendChild(el('ul', null, [
      el('li', { text: 'Variance = actual minus budget. Revenue and profit above budget are favorable; costs above budget are unfavorable.' }),
      el('li', { text: 'Variance % = variance divided by the absolute budget. When the budget is zero the % is shown as "n/a (no budget)" and any non-zero actual is flagged for commentary.' }),
      el('li', { text: 'A line is flagged as material (and gets draft commentary) when the variance is at least ' + money(m.amountCents) +
        ', or at least ' + Math.round(m.pctThreshold * 100) + ' percent of budget and at least ' + money(m.pctMinAmountCents) + ', or when it has no budget.' }),
      el('li', { text: 'Amounts are handled in whole cents, so totals reconcile exactly. Negative amounts in brackets, such as (35.00), are credits.' }),
      el('li', { text: 'Gross profit = revenue minus cost of services. Net operating income = gross profit minus operating expenses.' })
    ]));
    var mapRows = Object.keys(DATA.chart).map(function (gl) { return [gl, DATA.chart[gl].line, label(DATA.chart[gl].category)]; });
    U.clear($('input-mapping')).appendChild(U.table('GL account to report-line mapping (FICTIONAL)', ['GL account', 'Report line', 'Section'], mapRows));
  }

  function label(cat) { return cat === 'revenue' ? 'Revenue' : (cat === 'cogs' ? 'Cost of services' : 'Operating expenses'); }

  // ---------- step renderers ----------
  var render = {
    ingest: function (box) {
      var ing = result.ingest;
      box.appendChild(el('p', { text: 'Read ' + ing.rows.length + ' rows from the embedded FICTIONAL workbook export; ' + ing.errors.length + ' rows rejected. No file was uploaded and no system was contacted.' }));
      box.appendChild(U.table('Parsed rows (amounts converted to exact cents)', ['CSV row', 'GL account', 'Account name', 'Actual', 'Budget'],
        ing.rows.map(function (r) { return [r.row, r.gl, r.name, money(r.actual), money(r.budget)]; }), { numeric: [3, 4] }));
    },
    normalize: function (box) {
      var lines = result.normalize.lines;
      box.appendChild(el('p', { text: result.ingest.rows.length + ' GL accounts mapped to ' + lines.length + ' report lines; ' + result.normalize.errors.length + ' unmapped accounts.' }));
      box.appendChild(U.table('Normalized report lines', ['Report line', 'Section', 'GL accounts', 'Actual', 'Budget'],
        lines.map(function (l) { return [l.line, label(l.category), l.gl.join(' + '), money(l.actual), money(l.budget)]; }), { numeric: [3, 4] }));
    },
    variance: function (box) {
      var a = result.analysis; var t = a.totals;
      var rows = a.lines.map(function (l) {
        return { className: l.material ? 'material' : null, cells: [l.line, label(l.category), money(l.actual), money(l.budget), signed(l.variance), pct(l.pct), l.direction, l.material ? 'Yes' : 'No'] };
      });
      var foot = ['revenue', 'cogs', 'grossProfit', 'opex', 'netOperatingIncome'].map(function (k) {
        var s = t[k]; return [s.label, '', money(s.actual), money(s.budget), signed(s.variance), pct(s.pct), s.direction, ''];
      });
      box.appendChild(U.table('Actual versus budget, ' + DATA.period + ' (FICTIONAL)', ['Line', 'Section', 'Actual', 'Budget', 'Variance', 'Variance %', 'Direction', 'Material'], rows, { numeric: [2, 3, 4, 5], foot: foot, rowHeader: true }));
      var lineSum = a.lines.reduce(function (s, l) { return s + (l.category === 'revenue' ? l.actual : -l.actual); }, 0);
      var rowSum = result.ingest.rows.reduce(function (s, r) { var c = DATA.chart[r.gl].category; return s + (c === 'revenue' ? r.actual : -r.actual); }, 0);
      var ok = lineSum === t.netOperatingIncome.actual && rowSum === lineSum;
      box.appendChild(el('p', { className: ok ? 'check ok' : 'check bad', id: 'reconcile-check',
        text: (ok ? 'Reconciled: ' : 'NOT reconciled: ') + 'net operating income from the raw rows (' + money(rowSum) + '), from the report lines (' + money(lineSum) + ') and from the subtotals (' + money(t.netOperatingIncome.actual) + ').' }));
    },
    draft: function (box) {
      var st = R.commentaryStatus(items, state.validations);
      box.appendChild(el('p', { className: 'sim-label', text: 'SIMULATED AI DRAFT. This text comes from fixed templates in this page, not from an AI model. A person must validate each item and add the business reasons before it can go into the close pack.' }));
      box.appendChild(el('p', { id: 'draft-progress', text: st.validated + ' of ' + st.total + ' items validated by a reviewer.' }));
      box.appendChild(el('ol', { className: 'commentary' }, items.map(function (i) {
        var ok = state.validations[i.id] === true;
        return el('li', { className: ok ? 'validated' : 'pending' }, [
          el('p', null, [el('strong', { text: (ok ? 'Validated: ' : 'SIMULATED AI DRAFT: ') }), i.text]),
          el('button', { type: 'button', className: 'button secondary small', 'aria-pressed': ok ? 'true' : 'false', 'data-commentary': i.id,
            onClick: function () { toggle(i.id); } }, [ok ? 'Undo validation' : 'Validate as reviewer (simulated)'])
        ]);
      })));
    },
    dashboard: function (box) {
      var t = result.analysis.totals;
      box.appendChild(el('p', { className: 'sim-label', text: 'Local HTML mock representing the planned Power BI output. It is not Power BI and nothing is published.' }));
      box.appendChild(el('ul', { className: 'metrics' }, ['revenue', 'grossProfit', 'opex', 'netOperatingIncome'].map(function (k) {
        var s = t[k];
        return el('li', { className: 'metric' }, [
          el('span', { className: 'label', text: s.label }),
          el('span', { className: 'value', text: money(s.actual) }),
          el('span', { className: 'sub ' + s.direction.replace(' ', '-'), text: 'Budget ' + money(s.budget) + ' | ' + signed(s.variance) + ' ' + s.direction })
        ]);
      })));
      var gm = t.grossMargin;
      box.appendChild(el('p', { text: 'Gross margin: ' + (gm.actual * 100).toFixed(1) + ' percent actual versus ' + (gm.budget * 100).toFixed(1) + ' percent budget.' }));
      var lines = result.analysis.lines.slice().sort(function (x, y) { return Math.abs(y.variance) - Math.abs(x.variance); }).slice(0, 6);
      var max = Math.max.apply(null, lines.map(function (l) { return Math.abs(l.variance); })) || 1;
      box.appendChild(el('h3', { text: 'Largest variances' }));
      box.appendChild(el('ul', { className: 'bars' }, lines.map(function (l) {
        var bar = el('span', { className: 'bar ' + l.direction.replace(' ', '-') });
        bar.style.width = Math.max(2, Math.round(Math.abs(l.variance) / max * 100)) + '%';
        return el('li', null, [el('span', { className: 'bar-label', text: l.line + ': ' + signed(l.variance) + ' (' + l.direction + ')' }), el('span', { className: 'bar-track' }, [bar])]);
      })));
    },
    closepack: function (box) {
      var pack = R.closePack(DATA, result.analysis, items, state.validations);
      box.appendChild(el('div', { className: 'closepack' }, [
        el('h3', { text: pack.title + ' (FICTIONAL)' }),
        el('p', { id: 'closepack-status', className: pack.status.complete ? 'check ok' : 'check bad', text: pack.header }),
        U.table('Close pack: actual versus budget', pack.rows[0], pack.rows.slice(1), { numeric: [2, 3, 4, 5] }),
        el('h4', { text: 'Commentary' }),
        el('ul', null, pack.commentary.map(function (c) { return el('li', null, [el('strong', { text: c.state + '. ' }), c.line + ': ' + c.text]); }))
      ]));
      box.appendChild(el('p', null, [el('button', { type: 'button', className: 'button', id: 'export-csv', onClick: function () {
        U.downloadText('example-services-close-pack-nov-2026-FICTIONAL.csv', R.closePack(DATA, result.analysis, items, state.validations).csv, 'text/csv');
        announce('Close pack CSV created in this browser tab (local download only; nothing was sent).');
      } }, ['Export close pack CSV (local file)'])]));
    }
  };

  function toggle(id) {
    if (state.validations[id] === true) { delete state.validations[id]; } else { state.validations[id] = true; }
    redraw('draft'); if (state.done >= 6) { redraw('closepack'); }
    var st = R.commentaryStatus(items, state.validations);
    announce(st.validated + ' of ' + st.total + ' commentary items validated.');
    Array.prototype.forEach.call(document.querySelectorAll('button[data-commentary]'), function (b) {
      if (b.getAttribute('data-commentary') === id) { b.focus(); }
    });
  }

  function redraw(step) {
    var box = U.clear($('body-' + step));
    if (STEPS.indexOf(step) < state.done) { render[step](box); }
  }

  function updateSteps() {
    STEPS.forEach(function (s, i) {
      var done = i < state.done;
      $('status-' + s).textContent = done ? 'Done' : (i === state.done ? 'Next' : 'Waiting');
      $('step-' + s).className = done ? 'done' : (i === state.done ? 'next' : '');
      $('out-' + s).hidden = !done;
    });
    $('run-next').disabled = state.done >= STEPS.length;
    $('run-all').disabled = state.done >= STEPS.length;
  }

  function runNext() {
    if (state.done >= STEPS.length) { return; }
    var step = STEPS[state.done];
    state.done += 1;
    updateSteps();
    redraw(step);
    announce('Step ' + state.done + ' of 6 done: ' + NAMES[step] + '. All local, FICTIONAL data.');
  }

  function reset() {
    state = { done: 0, validations: {} };
    STEPS.forEach(function (s) { U.clear($('body-' + s)); });
    updateSteps();
    announce('Demo reset. Nothing was saved anywhere.');
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderInputs();
    $('run-next').addEventListener('click', runNext);
    $('run-all').addEventListener('click', function () { while (state.done < STEPS.length) { runNext(); } announce('All 6 steps done. Commentary still needs human validation.'); });
    $('reset').addEventListener('click', reset);
    updateSteps();
  });
})();
