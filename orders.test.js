'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { estimate } = require('./engine');
const order = {
  kind: 'cabinet',
  status: 'pending',
  name: 'Wardrobe',
  scope: 'Additional area',
  included: '30',
  actual: '45',
  rate: '799',
  amount: '0',
  discount: '0',
  labor: '1200',
  material: '7800',
  received: '0',
  reference: 'C-01',
};
const line = { limit: '1000', spent: '10', remaining: '90' };
const base = {
  contract: '20000',
  additions: '0',
  reductions: '0',
  pending: '0',
  targetPercent: '15',
  monthly: '0',
  months: '1',
  concurrent: '1',
  other: '0',
};
const run = (entry = {}, project = {}) =>
  estimate({
    ...base,
    stages: [
      {
        name: 'Install',
        labor: line,
        material: line,
        changes: [{ ...order, ...entry }],
      },
    ],
    ...project,
  });
test('pending cabinet order reserves costs against each trade, with no revenue', () => {
  const r = run();
  assert.equal(r.pending, 1198500n);
  assert.equal(r.revenue, 2000000n);
  assert.equal(r.exposed, 900000n);
  assert.equal(r.stages[0].labor.available, -30000n);
  assert.equal(r.stages[0].material.forecast, 790000n);
  assert.equal(r.stages[0].changes[0].room, 139676n);
});
test('only approved net price adjusts revenue, cash is tracked separately', () => {
  const r = run({
    status: 'confirmed',
    discount: '985',
    amount: '500',
    received: '3000',
  });
  assert.equal(r.revenue, 3150000n);
  assert.equal(r.pending, 0n);
  assert.equal(r.outstanding, 850000n);
  assert.equal(r.total, run().total);
  assert.equal(r.profit, 2230000n);
});
test('a shortfall in measured area is not an implicit refund', () => {
  assert.equal(run({ actual: '25' }).pending, 0n);
  assert.equal(run({ actual: '30.01' }).pending, 799n);
});
test('signed credits reduce revenue without erasing committed costs', () => {
  const x = { kind: 'credit', amount: '2000', labor: '0', material: '0' };
  assert.equal(run(x).pendingCredits, 200000n);
  const r = run({ ...x, status: 'confirmed' });
  assert.equal(r.revenue, 1800000n);
  assert.equal(r.total, 20000n);
  assert.equal(r.outstanding, 0n);
});
test('household margin can cap the discount more tightly than the individual order', () => {
  const row = run({}, { contract: '100', pending: '99999' }).stages[0]
    .changes[0];
  assert.equal(row.required, 1072353n);
  assert.equal(row.room, 126147n);
});
test('reject duplicate signed references across different stages', () => {
  const s = {
    name: 'A',
    labor: line,
    material: line,
    changes: [{ ...order, status: 'confirmed' }],
  };
  assert.throws(() => run({}, { stages: [s, { ...s, name: 'B' }] }), /重复/);
});
test('invalid signature, collection, status and discount fail closed', () => {
  for (const item of [
    { status: 'confirmed', reference: ' ' },
    { status: 'confirmed', scope: '' },
    { received: '0.01' },
    { status: 'confirmed', received: '11985.01' },
    { status: 'wrong' },
    { discount: '11985.01' },
  ])
    assert.throws(() => run(item), RangeError);
});
