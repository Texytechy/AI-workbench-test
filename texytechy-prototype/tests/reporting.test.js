'use strict';
// Demo 1 (month-end management reporting): finance calculations. Expected
// figures were worked out by hand from the FICTIONAL CSV in reporting-data.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../assets/reporting.js');
const DATA = require('../assets/reporting-data.js');

const clone = (x) => JSON.parse(JSON.stringify(x));

test('parseMoney handles $, commas, brackets, minus and rejects junk', () => {
  assert.equal(R.parseMoney('$182,400.00'), 18240000);
  assert.equal(R.parseMoney('3180.4'), 318040);
  assert.equal(R.parseMoney('($35.00)'), -3500);
  assert.equal(R.parseMoney('-12.05'), -1205);
  assert.equal(R.parseMoney('$0.00'), 0);
  assert.equal(Object.is(R.parseMoney('(0.00)'), -0), false, 'no negative zero');
  for (const bad of ['', 'abc', '1,23.00', '12.345', '$', '1.2.3', '12,0000']) {
    assert.throws(() => R.parseMoney(bad), /not a money amount/, bad);
  }
});

test('parseCsv handles quoted commas, escaped quotes and CRLF', () => {
  assert.deepEqual(R.parseCsv('a,"b, c","d ""e"""\r\n1,2,3\n'), [['a', 'b, c', 'd "e"'], ['1', '2', '3']]);
  assert.throws(() => R.parseCsv('a,"b'), /unterminated/);
});

test('ingest reads all 18 fictional rows with no errors; bad rows are reported, not dropped silently', () => {
  const ing = R.ingest(DATA.csv);
  assert.equal(ing.rows.length, 18);
  assert.deepEqual(ing.errors, []);
  assert.equal(ing.rows.find((r) => r.gl === '6400').name, 'Travel, meals & lodging');
  assert.equal(ing.rows.find((r) => r.gl === '6800').actual, -3500);
  const bad = R.ingest('GL Account,Account Name,Actual,Budget\n4000,A,$1.00,$2.00\n4000,Dup,$1.00,$1.00\nX1,Bad GL,1,1\n4010,B,oops,1\n4020,C,1');
  assert.equal(bad.rows.length, 1);
  assert.deepEqual(bad.errors.map((e) => e.row), [3, 4, 5, 6]);
  assert.throws(() => R.ingest('Account,Actual\n1,2'), /unexpected header/);
});

test('normalize rolls 6200 + 6210 into one line and reports unmapped accounts', () => {
  const { rows } = R.ingest(DATA.csv);
  const norm = R.normalize(rows, DATA.chart);
  assert.equal(norm.lines.length, 17);
  const sh = norm.lines.find((l) => l.line === 'Software & hosting');
  assert.deepEqual(sh.gl, ['6200', '6210']);
  assert.equal(sh.actual, 291577 + 140000);
  assert.equal(sh.budget, 240000 + 120000);
  const chart = clone(DATA.chart); delete chart['6300'];
  const n2 = R.normalize(rows, chart);
  assert.equal(n2.errors.length, 1);
  assert.match(n2.errors[0].message, /6300/);
});

test('subtotals reconcile to hand-calculated figures', () => {
  const { analysis, errors } = R.runPipeline(DATA);
  assert.deepEqual(errors, []);
  const t = analysis.totals;
  assert.deepEqual([t.revenue.actual, t.revenue.budget, t.revenue.variance], [28783040, 27650000, 1133040]);
  assert.deepEqual([t.cogs.actual, t.cogs.budget, t.cogs.variance], [15333040, 14500000, 833040]);
  assert.deepEqual([t.grossProfit.actual, t.grossProfit.budget, t.grossProfit.variance], [13450000, 13150000, 300000]);
  assert.deepEqual([t.opex.actual, t.opex.budget, t.opex.variance], [4949092, 4650000, 299092]);
  assert.deepEqual([t.netOperatingIncome.actual, t.netOperatingIncome.budget, t.netOperatingIncome.variance], [8500908, 8500000, 908]);
  assert.equal(t.revenue.direction, 'favorable');
  assert.equal(t.cogs.direction, 'unfavorable');
  assert.equal(t.opex.direction, 'unfavorable');
  assert.equal(t.netOperatingIncome.direction, 'favorable');
  // Lines add up to the subtotals, and the raw rows add up to the same net figure.
  const sum = (cat, k) => analysis.lines.filter((l) => l.category === cat).reduce((s, l) => s + l[k], 0);
  assert.equal(sum('revenue', 'actual') - sum('cogs', 'actual') - sum('opex', 'actual'), t.netOperatingIncome.actual);
  const raw = R.ingest(DATA.csv).rows.reduce((s, r) => s + (DATA.chart[r.gl].category === 'revenue' ? r.actual : -r.actual), 0);
  assert.equal(raw, 8500908);
});

test('favorable/unfavorable direction depends on revenue versus expense', () => {
  assert.equal(R.variance(110, 100, 'revenue').direction, 'favorable');
  assert.equal(R.variance(90, 100, 'revenue').direction, 'unfavorable');
  assert.equal(R.variance(110, 100, 'opex').direction, 'unfavorable');
  assert.equal(R.variance(90, 100, 'cogs').direction, 'favorable');
  assert.equal(R.variance(100, 100, 'opex').direction, 'on budget');
  // Negative budget (e.g. a budgeted credit): percentage uses the absolute budget.
  assert.equal(R.variance(-50, -100, 'opex').pct, 0.5);
});

test('zero budgets give no percentage and are flagged; zero/zero is on budget', () => {
  const lines = R.runPipeline(DATA).analysis.lines;
  const training = lines.find((l) => l.line === 'Training workshops');
  assert.deepEqual([training.pct, training.noBudget, training.direction, training.material], [null, true, 'favorable', true]);
  const migration = lines.find((l) => l.line === 'One-off system migration');
  assert.deepEqual([migration.pct, migration.direction, migration.material], [null, 'unfavorable', true]);
  const recruiting = lines.find((l) => l.line === 'Recruiting');
  assert.deepEqual([recruiting.pct, recruiting.noBudget, recruiting.direction, recruiting.material], [null, false, 'on budget', false]);
  assert.equal(R.formatPct(null), 'n/a (no budget)');
  const bank = lines.find((l) => l.line === 'Bank fees');
  assert.deepEqual([bank.variance, bank.direction, bank.material], [-18500, 'favorable', false]);
});

test('materiality flags exactly the nine expected lines', () => {
  const material = R.runPipeline(DATA).analysis.lines.filter((l) => l.material).map((l) => l.line);
  assert.deepEqual(material, ['Consulting fees', 'Managed services retainers', 'Training workshops', 'Subcontractors',
    'Software & hosting', 'Marketing', 'Travel, meals & lodging', 'Professional fees', 'One-off system migration']);
});

test('formatting: money, signed money and percentages', () => {
  assert.equal(R.formatMoney(8500908), '$85,009.08');
  assert.equal(R.formatMoney(-3500), '-$35.00');
  assert.equal(R.formatSignedMoney(908), '+$9.08');
  assert.equal(R.formatPct(0.2), '+20.0%');
  assert.equal(R.formatPct(-0.68), '-68.0%');
  assert.equal(R.formatPct(-0.00001), '0.0%');
});

test('commentary is a labelled SIMULATED AI DRAFT and the close pack stays DRAFT until all items are validated', () => {
  const { analysis } = R.runPipeline(DATA);
  const items = R.draftCommentary(analysis);
  assert.equal(items.length, 10);
  for (const i of items) { assert.equal(i.label, 'SIMULATED AI DRAFT'); assert.equal(i.status, 'needs validation'); }
  assert.match(items[0].text, /\$85,009\.08 against a budget of \$85,000\.00 \(\+\$9\.08, favorable\)/);
  const v = {};
  let pack = R.closePack(DATA, analysis, items, v);
  assert.equal(pack.status.complete, false);
  assert.match(pack.header, /^DRAFT: 10 of 10/);
  assert.match(pack.csv, /SIMULATED AI DRAFT - not validated/);
  items.slice(0, 9).forEach((i) => { v[i.id] = true; });
  assert.match(R.closePack(DATA, analysis, items, v).header, /^DRAFT: 1 of 10/);
  v[items[9].id] = 'yes'; // only literal true counts as validated
  assert.equal(R.closePack(DATA, analysis, items, v).status.complete, false);
  v[items[9].id] = true;
  pack = R.closePack(DATA, analysis, items, v);
  assert.equal(pack.status.complete, true);
  assert.match(pack.header, /^READY FOR CONTROLLER SIGN-OFF \(simulated\)/);
  assert.doesNotMatch(pack.csv, /not validated/);
});

test('close pack CSV quotes commas and lists every line and subtotal', () => {
  const { analysis } = R.runPipeline(DATA);
  const pack = R.closePack(DATA, analysis, R.draftCommentary(analysis), {});
  assert.ok(pack.csv.includes('\nopex,"Travel, meals & lodging","$2,940.15","$2,000.00",+$940.15,+47.0%,unfavorable\n'));
  const rows = R.parseCsv(pack.csv.split('\n').slice(2).join('\n'));
  const table = rows.slice(0, rows.findIndex((r) => r[0] === 'Commentary'));
  assert.equal(table.length, 1 + 17 + 5);
  const noi = table.find((r) => r[1] === 'Net operating income');
  assert.deepEqual(noi.slice(2, 5), ['$85,009.08', '$85,000.00', '+$9.08']);
  const travel = table.find((r) => r[1] === 'Travel, meals & lodging');
  assert.equal(travel[2], '$2,940.15');
});
