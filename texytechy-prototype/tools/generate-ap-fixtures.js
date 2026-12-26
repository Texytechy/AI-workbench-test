'use strict';
// Generates assets/ap-fixtures.js: FICTIONAL vendor invoices, purchase orders,
// receiving records and jobs for Demo 2 (AP and 3-way job-costing exceptions).
//
// Usage (from texytechy-prototype/):  node tools/generate-ap-fixtures.js > assets/ap-fixtures.js
// tests/ap.test.js checks that the committed file equals this output.
//
// Every invoice carries `designedDefects`: the exceptions it was deliberately
// built to contain. The tests compare the validator's findings with that list,
// so the expected results are set by this plan, not by the validator itself.
// Deterministic: no randomness, no dates from the clock.

const VENDORS = [
  { id: 'V01', name: 'Ridgeline Lumber Co. (FICTIONAL)' },
  { id: 'V02', name: 'Bluepeak Electrical Supply (FICTIONAL)' },
  { id: 'V03', name: 'Cedar Valley Concrete (FICTIONAL)' },
  { id: 'V04', name: 'Summit Equipment Rental (FICTIONAL)' },
  { id: 'V05', name: 'Harborline Plumbing Wholesale (FICTIONAL)' },
  { id: 'V06', name: 'Ironleaf Fasteners (FICTIONAL)' }
];

const JOBS = [
  { code: 'J-2401', name: 'Clinic fit-out, Maple Ave (FICTIONAL)', status: 'active' },
  { code: 'J-2402', name: 'Warehouse mezzanine (FICTIONAL)', status: 'active' },
  { code: 'J-2403', name: 'Retail unit refresh (FICTIONAL)', status: 'active' },
  { code: 'J-2404', name: 'Office HVAC upgrade (FICTIONAL)', status: 'active' },
  { code: 'J-2398', name: 'Library roof repair (FICTIONAL, closed)', status: 'closed' }
];
const ACTIVE_JOBS = JOBS.filter((j) => j.status === 'active').map((j) => j.code);

// Catalogue per vendor: [sku, description, unit price in cents].
const CATALOG = {
  V01: [['LUM-2X4-8', '2x4 stud, 8 ft', 485], ['PLY-34-4X8', 'Plywood 3/4 in 4x8 sheet', 5290], ['LUM-2X6-10', '2x6 board, 10 ft', 1175]],
  V02: [['EL-12-2-250', '12/2 cable, 250 ft roll', 11850], ['EL-BOX-4SQ', '4 in square box', 312], ['EL-BRK-20A', '20 A breaker', 1895]],
  V03: [['CON-4000-YD', 'Ready-mix 4000 psi, cubic yard', 16500], ['CON-PUMP-HR', 'Pump truck, hour', 21000], ['CON-FIB-BAG', 'Fiber additive bag', 2450]],
  V04: [['RNT-LIFT-DAY', 'Scissor lift, day', 18900], ['RNT-GEN-DAY', 'Generator 7 kW, day', 9500], ['RNT-DEL', 'Delivery and pickup', 12500]],
  V05: [['PL-PEX-34', 'PEX 3/4 in, 100 ft', 6875], ['PL-VALVE-34', 'Ball valve 3/4 in', 1460], ['PL-WH-50', 'Water heater 50 gal', 64900]],
  V06: [['FA-SCR-3IN', 'Deck screws 3 in, 5 lb box', 3420], ['FA-ANC-12', 'Wedge anchor 1/2 in, box of 25', 4775], ['FA-BOLT-58', 'Hex bolt 5/8 in, box of 10', 2210]]
};

// Defect plan: invoice number (1-based) -> list of defects to build in.
// Invoices not listed are clean (they should pass three-way matching).
const PLAN = {
  4: ['PRICE_MISMATCH'],
  7: ['QTY_OVER_RECEIVED'],
  9: ['JOB_CODE_MISSING'],
  11: ['SCAN_LOW_CONFIDENCE'],
  12: ['PRICE_MISMATCH', 'JOB_CODE_UNKNOWN'],
  14: ['DUPLICATE_INVOICE:2'],
  15: ['JOB_CLOSED'],
  17: ['TOTAL_MISMATCH'],
  18: ['LINE_NOT_ON_PO'],
  20: ['JOB_CODE_PO_MISMATCH'],
  22: ['PRICE_MISMATCH'],
  23: ['PO_NOT_FOUND'],
  25: ['DUPLICATE_INVOICE:6'],
  26: ['QTY_OVER_RECEIVED', 'JOB_CODE_MISSING'],
  28: ['VENDOR_MISMATCH'],
  30: ['JOB_CODE_UNKNOWN'],
  31: ['SCAN_LOW_CONFIDENCE', 'TOTAL_MISMATCH'],
  33: ['JOB_CLOSED'],
  35: ['PRICE_MISMATCH'],
  36: ['DUPLICATE_INVOICE:21'],
  38: ['QTY_OVER_RECEIVED'],
  39: ['JOB_CODE_PO_MISMATCH']
};
const COUNT = 40;
const CHANNELS = ['email', 's3', 'scan'];

function pad(n, w) { return String(n).padStart(w, '0'); }
function date(n) { return '2026-11-' + pad(2 + (n % 27), 2); } // 2026-11-02 .. 2026-11-28

function build() {
  const pos = [];
  const receipts = [];
  const invoices = [];

  for (let n = 1; n <= COUNT; n++) {
    const plan = PLAN[n] || [];
    const dup = plan.find((d) => d.startsWith('DUPLICATE_INVOICE'));
    if (dup) {
      // Same vendor, same lines, invoice number written differently (still the same after normalising).
      const orig = invoices[Number(dup.split(':')[1]) - 1];
      const copy = JSON.parse(JSON.stringify(orig));
      copy.id = 'AP-' + pad(n, 3);
      copy.invoiceNumber = orig.invoiceNumber.toLowerCase().replace('-', ' ').replace(/ 0+/, ' ');
      copy.channel = CHANNELS[n % 3];
      copy.receivedVia = copy.channel;
      copy.extraction = copy.channel === 'scan' ? { simulated: true, confidence: 0.96 } : { simulated: false, confidence: null };
      copy.designedDefects = ['DUPLICATE_INVOICE'];
      invoices.push(copy);
      continue;
    }
    const vendor = VENDORS[(n - 1) % VENDORS.length];
    const items = CATALOG[vendor.id];
    const job = ACTIVE_JOBS[(n - 1) % ACTIVE_JOBS.length];
    const lineCount = 2 + (n % 3); // 2-4 lines; a vendor catalogue has 3 items
    const poLines = [];
    for (let i = 0; i < Math.min(lineCount, items.length); i++) {
      const [sku, desc, price] = items[i];
      poLines.push({ sku, description: desc, qty: 2 + ((n + i * 3) % 9), unitPrice: price, job });
    }
    const poNumber = 'PO-' + (5100 + n);
    pos.push({ po: poNumber, vendorId: vendor.id, job, lines: poLines });
    receipts.push({ po: poNumber, lines: poLines.map((l) => ({ sku: l.sku, qtyReceived: l.qty })) });

    const lines = poLines.map((l) => ({ sku: l.sku, description: l.description, qty: l.qty, unitPrice: l.unitPrice, job: l.job }));
    const inv = {
      id: 'AP-' + pad(n, 3),
      channel: CHANNELS[n % 3],
      vendorId: vendor.id,
      invoiceNumber: 'INV-' + pad(7000 + n * 7, 5),
      invoiceDate: date(n),
      po: poNumber,
      lines,
      statedTotal: 0,
      extraction: CHANNELS[n % 3] === 'scan' ? { simulated: true, confidence: 0.97 } : { simulated: false, confidence: null },
      designedDefects: plan.slice()
    };

    for (const d of plan) {
      switch (d) {
        case 'PRICE_MISMATCH': inv.lines[0].unitPrice += 35 + n; break; // small overbilling per unit
        case 'QTY_OVER_RECEIVED': {
          const r = receipts[receipts.length - 1].lines[1];
          r.qtyReceived -= 1; // receiving recorded one fewer than invoiced
          break;
        }
        case 'JOB_CODE_MISSING': inv.lines[inv.lines.length - 1].job = ''; break;
        case 'JOB_CODE_UNKNOWN': inv.lines[1].job = 'J-24O1'; break; // letter O typed for zero
        case 'JOB_CLOSED': inv.lines[0].job = 'J-2398'; break;
        case 'JOB_CODE_PO_MISMATCH': inv.lines[0].job = ACTIVE_JOBS[(ACTIVE_JOBS.indexOf(job) + 1) % ACTIVE_JOBS.length]; break;
        case 'LINE_NOT_ON_PO': inv.lines.push({ sku: 'MISC-FUEL', description: 'Fuel surcharge', qty: 1, unitPrice: 4500, job }); break;
        case 'PO_NOT_FOUND': inv.po = 'PO-' + (9900 + n); break;
        case 'VENDOR_MISMATCH': inv.vendorId = VENDORS[n % VENDORS.length].id; break;
        case 'SCAN_LOW_CONFIDENCE':
          inv.channel = 'scan';
          inv.extraction = { simulated: true, confidence: n === 11 ? 0.62 : 0.71, note: 'skewed page in the simulated scan' };
          break;
        case 'TOTAL_MISMATCH': break; // applied after the total is computed
        default: throw new Error('unknown defect ' + d);
      }
    }
    inv.receivedVia = inv.channel;
    inv.statedTotal = inv.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
    if (plan.includes('TOTAL_MISMATCH')) { inv.statedTotal += 9000; } // extraction or vendor addition error
    invoices.push(inv);
  }
  return { pos, receipts, invoices };
}

function render() {
  const { pos, receipts, invoices } = build();
  const data = {
    company: 'Example Services LLC (FICTIONAL)',
    note: 'FICTIONAL fixtures generated by tools/generate-ap-fixtures.js. Inbound channels and scan extraction are SIMULATED: there are no emails, S3 buckets, PDFs, images or OCR in this prototype.',
    vendors: VENDORS,
    jobs: JOBS,
    pos,
    receipts,
    invoices
  };
  return '// GENERATED FILE: do not edit by hand. Run: node tools/generate-ap-fixtures.js > assets/ap-fixtures.js\n' +
    '// FICTIONAL demo data for Demo 2. All vendors, jobs, POs and invoices are invented.\n' +
    '(function (root) {\n  \'use strict\';\n  var DATA = ' + JSON.stringify(data, null, 2).replace(/\n/g, '\n  ') + ';\n' +
    '  if (typeof module !== \'undefined\' && module.exports) { module.exports = DATA; }\n' +
    '  else { root.TexyApFixtures = DATA; }\n' +
    '})(typeof self !== \'undefined\' ? self : this);\n';
}

if (require.main === module) { process.stdout.write(render()); }
module.exports = { render, build, PLAN, COUNT };
