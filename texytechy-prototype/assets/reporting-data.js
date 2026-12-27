// FICTIONAL demo data for Demo 1 (month-end management reporting).
// Example Services LLC is an invented company. Every account, amount and name
// below is made up for the prototype and is not a business result.
(function (root) {
  'use strict';

  var DATA = {
    company: 'Example Services LLC (FICTIONAL)',
    period: 'November 2026',
    sourceName: 'example-services-nov-2026-pl-vs-budget.csv (FICTIONAL workbook export, embedded locally)',
    // Simulated export of a P&L actual-versus-budget workbook. Amounts use the
    // formats a spreadsheet export typically mixes: "$" signs, thousands
    // separators, quoted fields and an accounting-style negative "(35.00)".
    csv: [
      'GL Account,Account Name,Actual,Budget',
      '4000,Consulting fees,"$182,400.00","$175,000.00"',
      '4010,Managed services retainers,"$96,000.00","$98,500.00"',
      '4020,Training workshops,"$6,250.00",$0.00',
      '4900,Reimbursable expenses billed,"$3,180.40","$3,000.00"',
      '5000,Subcontractor costs,"$61,250.00","$52,000.00"',
      '5010,Billable staff wages,"$88,900.00","$90,000.00"',
      '5020,Reimbursable expense cost,"$3,180.40","$3,000.00"',
      '6000,Admin salaries,"$24,500.00","$24,500.00"',
      '6100,Office rent,"$9,800.00","$9,800.00"',
      '6200,Software subscriptions,"$2,915.77","$2,400.00"',
      '6210,Cloud hosting,"$1,400.00","$1,200.00"',
      '6300,Marketing,"$1,120.00","$3,500.00"',
      '6400,"Travel, meals & lodging","$2,940.15","$2,000.00"',
      '6500,Professional fees,"$4,200.00","$1,500.00"',
      '6600,Insurance,"$1,450.00","$1,450.00"',
      '6700,One-off system migration,"$1,200.00",$0.00',
      '6800,Bank fees,($35.00),$150.00',
      '6900,Recruiting,$0.00,$0.00'
    ].join('\n'),
    // Mapping from GL account to management-report line (the "normalize" step).
    // Several GL accounts may roll up into one report line (6200 + 6210).
    chart: {
      '4000': { line: 'Consulting fees', category: 'revenue' },
      '4010': { line: 'Managed services retainers', category: 'revenue' },
      '4020': { line: 'Training workshops', category: 'revenue' },
      '4900': { line: 'Reimbursements billed', category: 'revenue' },
      '5000': { line: 'Subcontractors', category: 'cogs' },
      '5010': { line: 'Billable staff wages', category: 'cogs' },
      '5020': { line: 'Reimbursable costs', category: 'cogs' },
      '6000': { line: 'Admin salaries', category: 'opex' },
      '6100': { line: 'Office rent', category: 'opex' },
      '6200': { line: 'Software & hosting', category: 'opex' },
      '6210': { line: 'Software & hosting', category: 'opex' },
      '6300': { line: 'Marketing', category: 'opex' },
      '6400': { line: 'Travel, meals & lodging', category: 'opex' },
      '6500': { line: 'Professional fees', category: 'opex' },
      '6600': { line: 'Insurance', category: 'opex' },
      '6700': { line: 'One-off system migration', category: 'opex' },
      '6800': { line: 'Bank fees', category: 'opex' },
      '6900': { line: 'Recruiting', category: 'opex' }
    },
    // Assumptions shown on the page next to the inputs.
    materiality: { amountCents: 250000, pctThreshold: 0.10, pctMinAmountCents: 50000 }
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; }
  else { root.TexyReportingData = DATA; }
})(typeof self !== 'undefined' ? self : this);
