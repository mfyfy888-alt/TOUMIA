import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderPricing,
  computeDashboardStats,
  getStatusStepIndex,
  isSafeImageUrl,
  normalizeOrderNumber,
  normalizePhone,
} from './orders';

test('normalizePhone handles Arabic-Indic digits, spaces, and Egyptian +20 prefix', () => {
  assert.equal(normalizePhone('٠١٠ ١٢٣٤ ٥٦٧٨'), '01012345678');
  assert.equal(normalizePhone('+20 101 234 5678'), '01012345678');
  assert.equal(normalizePhone('00201012345678'), '01012345678');
  assert.equal(normalizePhone('012-3456-7890'), '01234567890');
});

test('normalizeOrderNumber strips whitespace and uppercases codes', () => {
  assert.equal(normalizeOrderNumber(' tm-ab34cd '), 'TM-AB34CD');
});

test('calculateOrderPricing computes exact subtotals and total on server', () => {
  const result = calculateOrderPricing([
    { productId: 1, productName: 'ساندوتش شاورما فراخ سوري', unitPrice: 120, quantity: 3 },
  ]);
  assert.equal(result.items[0].subtotal, 360);
  assert.equal(result.totalPrice, 360);
});

test('calculateOrderPricing rejects non-positive quantities', () => {
  assert.throws(() =>
    calculateOrderPricing([
      { productId: 1, productName: 'test', unitPrice: 120, quantity: 0 },
    ]),
  );
});

test('getStatusStepIndex maps all 6 active stages and cancelled state', () => {
  assert.equal(getStatusStepIndex('received'), 0);
  assert.equal(getStatusStepIndex('confirmed'), 1);
  assert.equal(getStatusStepIndex('preparing'), 2);
  assert.equal(getStatusStepIndex('ready'), 3);
  assert.equal(getStatusStepIndex('out_for_delivery'), 4);
  assert.equal(getStatusStepIndex('delivered'), 5);
  assert.equal(getStatusStepIndex('cancelled'), -1);
});

test('isSafeImageUrl blocks javascript and data schemes while allowing relative and https paths', () => {
  assert.equal(isSafeImageUrl('/src/assets/images/product.jpg'), true);
  assert.equal(isSafeImageUrl('https://example.com/shawarma.jpg'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeImageUrl('//evil.com/x.png'), false);
});

test('computeDashboardStats excludes cancelled orders from revenue and buckets daily/monthly totals', () => {
  const stats = computeDashboardStats([
    { status: 'received', totalPrice: '120.00', createdAt: '2026-12-18T10:00:00Z' },
    { status: 'preparing', totalPrice: '240.00', createdAt: '2026-12-18T11:00:00Z' },
    { status: 'delivered', totalPrice: '360.00', createdAt: '2026-12-17T15:00:00Z' },
    { status: 'cancelled', totalPrice: '120.00', createdAt: '2026-12-18T12:00:00Z' },
  ]);

  assert.equal(stats.totalOrders, 4);
  assert.equal(stats.newOrders, 1);
  assert.equal(stats.preparingOrders, 1);
  assert.equal(stats.completedOrders, 1);
  assert.equal(stats.cancelledOrders, 1);
  assert.equal(stats.totalSales, 720);
  assert.equal(stats.daily[0].date, '2026-12-18');
  assert.equal(stats.daily[0].revenue, 360);
  assert.equal(stats.monthly[0].month, '2026-12');
  assert.equal(stats.monthly[0].revenue, 720);
});
