'use strict';

// All input amounts are decimal strings in yuan. Return monetary values in fen.
function estimate(input) {
  function decimal(value, label) {
    if (typeof value !== 'string' || !/^\d{1,12}(?:\.\d{1,2})?$/.test(value)) {
      throw new RangeError(label + '：请输入非负数，最多两位小数');
    }
    const [whole, fraction = ''] = value.split('.');
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  }
  function count(value, label) {
    if (!/^\d{1,4}$/.test(String(value)) || Number(value) < 1) {
      throw new RangeError(label + '：请输入 1 至 9999 的整数');
    }
    return BigInt(value);
  }
  function ceilDiv(a, b) { return (a + b - 1n) / b; }
  const rate = decimal(input.targetPercent, '目标利润率');
  if (rate >= 10000n) throw new RangeError('目标利润率须低于 100%');
  const revenue = decimal(input.contract, '合同') + decimal(input.additions, '已确认增项')
    - decimal(input.reductions, '已确认减项');
  if (revenue <= 0n) throw new RangeError('调整后合同额必须大于零');
  const pending = decimal(input.pending, '待确认增项');
  const overhead = ceilDiv(decimal(input.monthly, '月固定开支') * count(input.months, '工期'),
    count(input.concurrent, '同期户数'));
  const other = decimal(input.other, '其他成本');
  if (!Array.isArray(input.stages) || input.stages.length === 0) {
    throw new RangeError('至少保留一道工序');
  }
  let direct = 0n;
  let budget = 0n;
  const stages = input.stages.map((row, i) => {
    const name = String(row.name ?? '').trim();
    if (!name) throw new RangeError('请填写第 ' + (i + 1) + ' 道工序名称');
    function category(key, label) {
      const field = name + ' · ' + label;
      const limit = decimal(row[key].limit, field + '限额');
      const forecast = decimal(row[key].spent, field + '已发生')
        + decimal(row[key].remaining, field + '预计后续');
      direct += forecast;
      budget += limit;
      return { limit, forecast, available: limit - forecast };
    }
    return { name, labor: category('labor', '工费'), material: category('material', '材料') };
  });
  const total = direct + overhead + other;
  const profit = revenue - total;
  const targetProfit = ceilDiv(revenue * rate, 10000n);
  const ceiling = revenue - targetProfit - overhead - other;
  const minimumRevenue = ceilDiv(total * 10000n, 10000n - rate);
  return { revenue, pending, overhead, other, budget, direct, total, profit, targetProfit,
    ceiling, headroom: ceiling - direct, minimumRevenue, stages };
}

if (typeof module !== 'undefined') module.exports = { estimate };
