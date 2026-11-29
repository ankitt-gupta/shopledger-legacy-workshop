var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');

test('CURRENT BEHAVIOUR: billing totals use HSN slabs and subtotal coupon discount', function () {
  var items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 2 },
    { id: 2, name: 'Tea', hsn: '0902', price: 50, qty: 1 }
  ];

  assert.deepEqual(pricing.computeTotals(items, 'WELCOME'), {
    subtotal: 250,
    discount: 12.5,
    taxable: 237.5,
    tax: 18.05,
    cgst: 9.03,
    sgst: 9.02,
    total: 255.55,
    lines: [
      { id: 1, name: 'Rice', hsn: '1006', gstPercent: 5, gross: 200, discount: 10, taxable: 190, tax: 9.5, net: 199.5 },
      { id: 2, name: 'Tea', hsn: '0902', gstPercent: 18, gross: 50, discount: 2.5, taxable: 47.5, tax: 8.55, net: 56.05 }
    ]
  });
});

test('invoice recalculation matches billing HSN slabs, discount, and GST split', function () {
  var order = {
    id: 1001,
    items: [
      { id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 2 },
      { id: 2, name: 'Tea', hsn: '0902', price: 50, qty: 1 }
    ],
    coupon: 'WELCOME',
    subtotal: 250,
    discount: 12.5,
    tax: 18.05,
    total: 255.55
  };

  assert.deepEqual(invoice.computeInvoiceFigures(order), {
    subtotal: 250,
    discount: 12.5,
    tax: 18.05,
    cgst: 9.03,
    sgst: 9.02,
    total: 255.55,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 2, price: 100, gstPercent: 5, line: 200, lineTax: 9.5 },
      { name: 'Tea', sku: '-', hsn: '0902', qty: 1, price: 50, gstPercent: 18, line: 50, lineTax: 8.55 }
    ]
  });
});

test('rendered invoice matches the recorded billed total without a reconciliation warning', function () {
  var html = invoice.render({
    id: 1001,
    date: '2026-11-29',
    items: [
      { name: 'Rice', hsn: '1006', price: 100, qty: 2 },
      { name: 'Tea', hsn: '0902', price: 50, qty: 1 }
    ],
    coupon: 'WELCOME',
    total: 255.55
  });

  assert.match(html, /Invoice Total<\/td><td class="r">₹255\.55/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  assert.match(html, /<td class="r">5%<\/td><td class="r">₹9\.50/);
});

test('invoice total and GST breakdown match the amounts recorded by billing', function () {
  var items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 2 },
    { id: 2, name: 'Tea', hsn: '0902', price: 50, qty: 1 }
  ];
  var billed = pricing.computeTotals(items, 'WELCOME');
  var figures = invoice.computeInvoiceFigures({ items: items, coupon: 'WELCOME' });

  assert.equal(figures.total, billed.total);
  assert.equal(figures.tax, billed.tax);
  assert.equal(figures.cgst, billed.cgst);
  assert.equal(figures.sgst, billed.sgst);
  assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }), [9.5, 8.55]);
});
