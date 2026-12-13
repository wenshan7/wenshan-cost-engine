'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { monthlyPlan, estimate, benchmark, mergeRates } = require('./engine');
function job() {
  return {
    contract: '184000',
    additions: '0',
    reductions: '0',
    pending: '99999',
    monthly: '50000',
    other: '12000',
    targetPercent: '15',
    months: '3',
    concurrent: '6',
    plan: {
      volume: '2',
      goal: '50000',
      opening: '30000',
      incoming: '100000',
      outgoing: '90000',
      reserve: '20000',
    },
    rates: [
      { id: '1', kind: 'labor', name: 'Tile', unit: 'm²', price: '50' },
      { id: '2', kind: 'material', name: 'Tile', unit: 'm²', price: '85' },
    ],
    stages: [
      {
        name: 'Tiling',
        labor: {
          limit: '6000',
          spent: '45000',
          measure: { quantity: '100', price: '55', rateId: '1' },
        },
        material: {
          limit: '10000',
          spent: '60000',
          measure: {
            quantity: '100',
            price: '90',
            loss: '8',
            pack: '1.44',
            rateId: '2',
          },
        },
      },
    ],
  };
}
test('break-even uses pre-overhead contribution and ignores pending sales', () => {
  const input = job(),
    r = monthlyPlan(input);
  assert.equal(r.contribution, 5178000n);
  assert.equal(r.breakEven, 1n);
  assert.equal(r.target, 2n);
  assert.equal(r.projection.profit, 5356000n);
  assert.equal(r.projection.active, 6n);
  assert.equal(r.requiredPerHome, 5000000n);
  input.concurrent = '2';
  assert.equal(monthlyPlan(input).projection.profit, r.projection.profit);
});
test('cash balance, safety reserve and profit remain separate', () => {
  const input = job(),
    r = monthlyPlan(input);
  assert.equal(r.cash, -1000000n);
  assert.equal(r.cushion, -3000000n);
  input.plan.incoming = '';
  assert.equal(monthlyPlan(input).cushion, null);
  assert.equal(monthlyPlan(input).projection.profit, r.projection.profit);
});
test('loss-making jobs cannot cover rent by adding volume', () => {
  const input = job();
  input.contract = '120000';
  assert.equal(monthlyPlan(input).breakEven, null);
  assert.equal(monthlyPlan(input).target, null);
  input.plan.volume = '0';
  assert.equal(monthlyPlan(input).projection.profit, -5000000n);
  assert.equal(monthlyPlan(input).requiredPerHome, null);
});
test('break-even and per-project goal round conservatively', () => {
  const input = job();
  input.monthly = '51780.01';
  assert.equal(monthlyPlan(input).breakEven, 2n);
  assert.equal(monthlyPlan(input).requiredPerHome, 5089001n);
  input.plan.volume = '1.5';
  assert.throws(() => monthlyPlan(input), RangeError);
});
test('differences include packaging but cannot offset each other or modify actual costs', () => {
  const input = job(),
    before = estimate(input);
  assert.equal(benchmark(input).excess, 104000n);
  input.rates[1].price = '95';
  assert.equal(benchmark(input).excess, 50000n);
  assert.deepEqual(estimate(input), before);
});
test('missing reference is unpriced, a wrong kind is invalid', () => {
  const input = job();
  delete input.stages[0].material.measure.rateId;
  assert.equal(benchmark(input).unmatched, 1);
  input.stages[0].material.measure.rateId = '1';
  assert.throws(() => benchmark(input), RangeError);
});
test('library merge preserves links, remaps key collisions, strips unrelated fields', () => {
  const rates = job().rates;
  const merged = mergeRates(rates, [
    { ...rates[0], price: '999' },
    { ...rates[1], name: 'Paint', customer: 'private' },
  ]);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].price, '50');
  assert.equal(merged[2].id, '3');
  assert.equal(merged[2].customer, undefined);
  assert.equal(rates.length, 2);
  assert.throws(
    () => mergeRates(rates, [{ ...rates[0], price: '-1' }]),
    RangeError,
  );
});
