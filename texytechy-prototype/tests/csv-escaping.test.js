'use strict';
// Regression tests for TEX-807 finding 3 on PR #28 (head d363458): the close-pack
// CSV writer must quote carriage returns as well as commas, quotes and line
// feeds, because parseCsv ends a row on CR, LF or CRLF. Every value written by
// csvCell must read back through parseCsv as exactly one unchanged cell.
// FICTIONAL data only.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../assets/reporting.js');
const DATA = require('../assets/reporting-data.js');

const roundTrip = (cells) => R.parseCsv(cells.map(R.csvCell).join(',') + '\n');

const AWKWARD = [
  'Carriage\rreturn',
  'Line\nfeed',
  'Windows\r\nline end',
  'Mixed\r\n\r\n\n\rbreaks',
  '\rLeading CR',
  'Trailing CR\r',
  'Comma, "quote" and\rCR',
  'plain'
];

test('csvCell quotes CR, LF, CRLF, commas and quotes, and leaves plain text alone', () => {
  for (const v of AWKWARD.slice(0, -1)) {
    const out = R.csvCell(v);
    assert.ok(out.startsWith('"') && out.endsWith('"'), JSON.stringify(v) + ' is quoted');
  }
  assert.equal(R.csvCell('plain'), 'plain');
  assert.equal(R.csvCell('a\rb'), '"a\rb"');
  assert.equal(R.csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(R.csvCell(12.5), '12.5');
});

test('each awkward value round-trips through parseCsv as one unchanged cell', () => {
  for (const v of AWKWARD) {
    assert.deepEqual(roundTrip([v]), [[v]], JSON.stringify(v));
  }
});

test('a row of awkward values round-trips with its column count intact', () => {
  assert.deepEqual(roundTrip(AWKWARD), [AWKWARD]);
  const two = R.parseCsv([AWKWARD, ['x', 'y\r', 'z']].map((r) => r.map(R.csvCell).join(',')).join('\r\n') + '\r\n');
  assert.deepEqual(two, [AWKWARD, ['x', 'y\r', 'z']]);
});

test('close pack CSV keeps a commentary item with embedded CR, LF and CRLF on one row', () => {
  const { analysis } = R.runPipeline(DATA);
  const items = [
    { id: 'line:opex:a', line: 'Line\rA', text: 'first\rsecond' },
    { id: 'line:opex:b', line: 'Line\nB', text: 'first\nsecond' },
    { id: 'line:opex:c', line: 'Line\r\nC', text: 'first\r\nsecond, "quoted"' }
  ];
  const pack = R.closePack(DATA, analysis, items, { 'line:opex:b': true });
  // Drop the two '#' header lines (they hold no line breaks) and parse the rest.
  const rows = R.parseCsv(pack.csv.split('\n').slice(2).join('\n'));
  const at = rows.findIndex((r) => r[0] === 'Commentary');
  assert.ok(at > 0, 'commentary header found');
  const commentary = rows.slice(at + 1);
  assert.deepEqual(commentary, [
    ['Line\rA: first\rsecond', 'SIMULATED AI DRAFT - not validated'],
    ['Line\nB: first\nsecond', 'Validated by reviewer (simulated sign-off)'],
    ['Line\r\nC: first\r\nsecond, "quoted"', 'SIMULATED AI DRAFT - not validated']
  ]);
  for (const r of rows) { assert.ok(r.length === 2 || r.length === 7, 'row has 2 or 7 cells: ' + JSON.stringify(r)); }
});
