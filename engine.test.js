'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { estimate } = require('./engine');

const item = (limit,spent,remaining) => ({limit,spent,remaining});
const base = {
  contract:'180000', additions:'6000', reductions:'2000', pending:'4000',
  targetPercent:'15', monthly:'36000', concurrent:6, months:3, other:'12000',
  stages:[
    { name:'Rough-in', labor:item('32000','17000','13000'), material:item('36000','20000','13000') },
    { name:'Finish', labor:item('18000','5000','14000'), material:item('40000','23000','14000') }
  ]
};
test('contract changes, overhead and full cost', () => {
  const r = estimate(base);
  assert.equal(r.revenue,18400000n);
  assert.equal(r.overhead,1800000n);
  assert.equal(r.total,14900000n);
  assert.equal(r.profit,3500000n);
  assert.equal(r.ceiling,12640000n);
  assert.equal(r.headroom,740000n);
});
test('pending changes cannot cover a loss', () => {
  const r = estimate({...base,contract:'100000',pending:'999999'});
  assert.equal(r.profit,-4500000n);
  assert.equal(r.minimumRevenue,17529412n);
});
test('an overrun cannot be hidden by savings elsewhere', () => {
  const r = estimate(base);
  assert.equal(r.stages[1].labor.available,-100000n);
  assert.equal(r.stages[1].material.available,300000n);
  assert.ok(r.headroom > 0n);
});
test('cent precision and conservative rounding', () => {
  const r = estimate({...base,monthly:'0.01',months:1,contract:'180000.01',additions:'0.02'});
  assert.equal(r.revenue,17800003n);
  assert.equal(r.overhead,1n);
  assert.equal(r.targetProfit,2670001n);
});
test('exact target boundary', () => {
  const r = estimate({...base,contract:'182250',targetPercent:'20'});
  assert.equal(r.headroom,0n);
  assert.equal(r.minimumRevenue,r.revenue);
});
test('reject invalid data', () => {
  for (const patch of [{contract:'0.001'},{reductions:'186000'},{other:'-1'},
    {contract:'1e6'},{pending:''},{concurrent:0},{months:1.2},{targetPercent:'100'},{stages:[]}]) {
    assert.throws(() => estimate({...base,...patch}),RangeError);
  }
});
