'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { estimate, quote } = require('./engine');
function measured(quantity, price, loss = '8', pack = '1.44') {
  const row = {
    name: 'Tile',
    labor: { limit: '6000', spent: '10', measure: { quantity, price: '55' } },
    material: {
      limit: '10000',
      spent: '20',
      remaining: '900',
      measure: { quantity, price, loss, pack },
    },
  };
  return estimate({ ...base, stages: [row] }).stages[0];
}
test('labor excludes waste and committed cost is counted once', () => {
  const row = measured('100', '90');
  assert.equal(row.labor.forecast, 551000n);
  assert.equal(row.material.forecast, 974000n);
  assert.equal(row.material.detail.batches, 75n);
});
test('one additional centi-unit requires a whole extra pack', () => {
  const row = measured('100.01', '90');
  assert.equal(row.material.detail.batches, 76n);
  assert.equal(row.material.remaining, 984960n);
});
test('no remaining quantity never purchases a pack', () => {
  assert.equal(measured('0', '99').material.remaining, 0n);
});
test('invalid packing or loss cannot generate an estimate', () => {
  for (const [loss, pack] of [
    ['1', '0'],
    ['-1', '1'],
    ['100.01', '2'],
  ])
    assert.throws(() => measured('1', '10', loss, pack), RangeError);
});
test('quote is a whitelist of customer fields and includes no margin data', () => {
  const q = quote([
    {
      name: 'Tile',
      unit: 'm²',
      quantity: '100',
      price: '198',
      cost: 'private',
    },
    { name: 'Trim', unit: 'pc', quantity: '3', price: '150' },
  ]);
  assert.equal(q.total, 2025000n);
  assert.deepEqual(Object.keys(q.items[0]), [
    'name',
    'unit',
    'quantity',
    'price',
    'amount',
  ]);
});
test('zero quantity cannot produce a quote and fractional cents round up per line', () => {
  const row = { name: 'Item', unit: 'm', quantity: '0.01', price: '0.01' };
  assert.equal(quote([row, row]).total, 2n);
  assert.throws(() => quote([{ ...row, quantity: '0' }]), RangeError);
});

const item = (limit, spent, remaining) => ({ limit, spent, remaining });
const base = {
  contract: '180000',
  additions: '6000',
  reductions: '2000',
  pending: '4000',
  targetPercent: '15',
  monthly: '36000',
  concurrent: 6,
  months: 3,
  other: '12000',
  stages: [
    {
      name: 'Rough-in',
      labor: item('32000', '17000', '13000'),
      material: item('36000', '20000', '13000'),
    },
    {
      name: 'Finish',
      labor: item('18000', '5000', '14000'),
      material: item('40000', '23000', '14000'),
    },
  ],
};
test('contract changes, overhead and full cost', () => {
  const r = estimate(base);
  assert.equal(r.revenue, 18400000n);
  assert.equal(r.overhead, 1800000n);
  assert.equal(r.total, 14900000n);
  assert.equal(r.profit, 3500000n);
  assert.equal(r.ceiling, 12640000n);
  assert.equal(r.headroom, 740000n);
});
test('pending changes cannot cover a loss', () => {
  const r = estimate({ ...base, contract: '100000', pending: '999999' });
  assert.equal(r.profit, -4500000n);
  assert.equal(r.minimumRevenue, 17529412n);
});
test('an overrun cannot be hidden by savings elsewhere', () => {
  const r = estimate(base);
  assert.equal(r.stages[1].labor.available, -100000n);
  assert.equal(r.stages[1].material.available, 300000n);
  assert.ok(r.headroom > 0n);
});
test('cent precision and conservative rounding', () => {
  const r = estimate({
    ...base,
    monthly: '0.01',
    months: 1,
    contract: '180000.01',
    additions: '0.02',
  });
  assert.equal(r.revenue, 17800003n);
  assert.equal(r.overhead, 1n);
  assert.equal(r.targetProfit, 2670001n);
});
test('exact target boundary', () => {
  const r = estimate({ ...base, contract: '182250', targetPercent: '20' });
  assert.equal(r.headroom, 0n);
  assert.equal(r.minimumRevenue, r.revenue);
});
test('reject invalid data', () => {
  for (const patch of [
    { contract: '0.001' },
    { reductions: '186000' },
    { other: '-1' },
    { contract: '1e6' },
    { pending: '' },
    { concurrent: 0 },
    { months: 1.2 },
    { targetPercent: '100' },
    { stages: [] },
  ]) {
    assert.throws(() => estimate({ ...base, ...patch }), RangeError);
  }
});
