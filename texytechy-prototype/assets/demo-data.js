/*
 * FICTIONAL DEMO DATA. Every business name, reference, date and amount here
 * is invented for the Texytechy prototype. Nothing is taken from or connected
 * to any real bookkeeping, payment or spreadsheet system, or any real customer.
 * Amounts are integer cents.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TexyDemoData = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var company = 'Bluebonnet Sample Bakery (FICTIONAL)';

  var ledger = [
    { ref: 'INV-1001', date: '2026-10-02', counterparty: 'Example Cafe A (fictional)', description: 'Wholesale bread order', amountCents: 48250, account: 'Sales - Wholesale' },
    { ref: 'INV-1002', date: '2026-10-05', counterparty: 'Example Office B (fictional)', description: 'Catering tray', amountCents: 21500, account: 'Sales - Catering' },
    { ref: 'INV-1003', date: '2026-10-09', counterparty: 'Example Market C (fictional)', description: 'Weekly pastry supply', amountCents: 73400, account: 'Sales - Wholesale' },
    { ref: 'INV-1004', date: '2026-10-14', counterparty: 'Example School D (fictional)', description: 'Event cookies', amountCents: 15975, account: 'Sales - Catering' },
    { ref: 'INV-1005', date: '2026-10-20', counterparty: 'Example Cafe A (fictional)', description: 'Wholesale bread order', amountCents: 50100, account: 'Sales - Wholesale' },
    { ref: 'INV-1006', date: '2026-10-27', counterparty: 'Example Gym E (fictional)', description: 'Protein bar trial batch', amountCents: 9900, account: 'Sales - Retail' },
    { ref: 'INV-1007', date: '2026-11-03', counterparty: 'Example Office B (fictional)', description: 'Catering tray', amountCents: 23000, account: 'Sales - Catering' },
    { ref: 'INV-1008', date: '2026-11-06', counterparty: 'Example Market C (fictional)', description: 'Weekly pastry supply', amountCents: 71850, account: 'Sales - Wholesale' },
    { ref: 'INV-1009', date: '2026-11-12', counterparty: 'Example Church F (fictional)', description: 'Holiday pies', amountCents: 64000, account: 'Sales - Catering' },
    { ref: 'INV-1010', date: '2026-11-18', counterparty: 'Example Cafe A (fictional)', description: 'Wholesale bread order', amountCents: 49600, account: 'Sales - Wholesale' },
    { ref: 'INV-1012', date: '2026-11-25', counterparty: 'Example Hotel G (fictional)', description: 'Breakfast pastry contract', amountCents: 112500, account: 'Sales - Wholesale' },
    { ref: 'INV-1013', date: '2026-12-01', counterparty: 'Example School D (fictional)', description: 'Bake sale stock', amountCents: 18800, account: 'Sales - Catering' }
  ];

  var payments = [
    { ref: 'INV-1001', date: '2026-10-04', counterparty: 'Example Cafe A (fictional)', description: 'Card payment', amountCents: 48250, method: 'Card (simulated)', feeCents: 1430 },
    { ref: 'INV-1002', date: '2026-10-07', counterparty: 'Example Office B (fictional)', description: 'Bank transfer', amountCents: 21500, method: 'Bank transfer (simulated)', feeCents: 0 },
    { ref: 'INV-1003', date: '2026-10-11', counterparty: 'Example Market C (fictional)', description: 'Card payment', amountCents: 73400, method: 'Card (simulated)', feeCents: 2159 },
    { ref: 'INV-1004', date: '2026-10-16', counterparty: 'Example School D (fictional)', description: 'Card payment', amountCents: 15795, method: 'Card (simulated)', feeCents: 488 },
    { ref: 'INV-1005', date: '2026-10-22', counterparty: 'Example Cafe A (fictional)', description: 'Card payment', amountCents: 50100, method: 'Card (simulated)', feeCents: 1483 },
    { ref: 'INV-1007', date: '2026-11-05', counterparty: 'Example Office B (fictional)', description: 'Bank transfer', amountCents: 23000, method: 'Bank transfer (simulated)', feeCents: 0 },
    { ref: 'INV-1008', date: '2026-11-08', counterparty: 'Example Market C (fictional)', description: 'Card payment', amountCents: 71850, method: 'Card (simulated)', feeCents: 2114 },
    { ref: 'INV-1009', date: '2026-11-14', counterparty: 'Example Church F (fictional)', description: 'Check deposit', amountCents: 60000, method: 'Check (simulated)', feeCents: 0 },
    { ref: 'INV-1010', date: '2026-11-20', counterparty: 'Example Cafe A (fictional)', description: 'Card payment', amountCents: 49600, method: 'Card (simulated)', feeCents: 1468 },
    { ref: 'INV-1011', date: '2026-11-22', counterparty: 'Example Walk-in (fictional)', description: 'Card payment, no invoice found', amountCents: 4250, method: 'Card (simulated)', feeCents: 153 },
    { ref: 'INV-1012', date: '2026-11-27', counterparty: 'Example Hotel G (fictional)', description: 'Bank transfer', amountCents: 112500, method: 'Bank transfer (simulated)', feeCents: 0 },
    { ref: 'INV-1013', date: '2026-12-03', counterparty: 'Example School D (fictional)', description: 'Card payment', amountCents: 18800, method: 'Card (simulated)', feeCents: 575 }
  ];

  var sheet = [
    { ref: 'INV-1001', date: '2026-10-02', counterparty: 'Example Cafe A (fictional)', description: 'Order tracker row', amountCents: 48250, owner: 'Ops (fictional)' },
    { ref: 'INV-1002', date: '2026-10-05', counterparty: 'Example Office B (fictional)', description: 'Order tracker row', amountCents: 21500, owner: 'Ops (fictional)' },
    { ref: 'INV-1003', date: '2026-10-09', counterparty: 'Example Market C (fictional)', description: 'Order tracker row', amountCents: 73400, owner: 'Ops (fictional)' },
    { ref: 'INV-1004', date: '2026-10-14', counterparty: 'Example School D (fictional)', description: 'Order tracker row', amountCents: 15975, owner: 'Ops (fictional)' },
    { ref: 'INV-1005', date: '2026-10-20', counterparty: 'Example Cafe A (fictional)', description: 'Order tracker row', amountCents: 50100, owner: 'Ops (fictional)' },
    { ref: 'INV-1006', date: '2026-10-27', counterparty: 'Example Gym E (fictional)', description: 'Order tracker row', amountCents: 9900, owner: 'Ops (fictional)' },
    { ref: 'INV-1007', date: '2026-11-03', counterparty: 'Example Office B (fictional)', description: 'Order tracker row', amountCents: 23000, owner: 'Ops (fictional)' },
    { ref: 'INV-1008', date: '2026-11-06', counterparty: 'Example Market C (fictional)', description: 'Order tracker row', amountCents: 71850, owner: 'Ops (fictional)' },
    { ref: 'INV-1009', date: '2026-11-12', counterparty: 'Example Church F (fictional)', description: 'Order tracker row', amountCents: 64000, owner: 'Ops (fictional)' },
    { ref: 'INV-1010', date: '2026-11-18', counterparty: 'Example Cafe A (fictional)', description: 'Order tracker row', amountCents: 49600, owner: 'Ops (fictional)' },
    { ref: 'INV-1012', date: '2026-11-25', counterparty: 'Example Hotel G (fictional)', description: 'Order tracker row', amountCents: 115000, owner: 'Ops (fictional)' },
    { ref: 'INV-1013', date: '2026-12-01', counterparty: 'Example School D (fictional)', description: 'Order tracker row', amountCents: 18800, owner: 'Ops (fictional)' }
  ];

  return { company: company, ledger: ledger, payments: payments, sheet: sheet };
});
