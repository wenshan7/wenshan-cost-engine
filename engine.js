'use strict';

// All input amounts are decimal strings in yuan. Return monetary values in fen.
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
function ceilDiv(a, b) {
  return (a + b - 1n) / b;
}

// Quantity and pack size use hundredths of the selected unit.
function measure(line, label, material) {
  const quantity = decimal(line.quantity, label + '数量');
  const price = decimal(line.price, label + '单价');
  const loss = material ? decimal(line.loss, label + '损耗率') : 0n;
  const pack = material ? decimal(line.pack, label + '采购步长') : 1n;
  if (loss > 10000n) throw new RangeError(label + '损耗率不可超过 100%');
  if (!pack) throw new RangeError(label + '采购步长必须大于零');
  const batches = ceilDiv(quantity * (10000n + loss), 10000n * pack);
  const ordered = batches * pack;
  return {
    quantity,
    price,
    ordered,
    batches,
    amount: ceilDiv(ordered * price, 100n),
  };
}

// Keep customer pricing separate from internal costs and contract changes.
function quote(lines) {
  if (!Array.isArray(lines) || !lines.length)
    throw new RangeError('至少添加一个报价项目');
  const items = lines.map((row, i) => {
    const name = row.name.trim();
    const unit = row.unit.trim();
    if (!name || !unit)
      throw new RangeError('请填写第 ' + (i + 1) + ' 项名称和单位');
    const { quantity, price, amount } = measure(row, name, false);
    if (!quantity) throw new RangeError(name + '报价数量必须大于零');
    return { name, unit, quantity, price, amount };
  });
  return { items, total: items.reduce((sum, row) => sum + row.amount, 0n) };
}

function estimate(input) {
  const rate = decimal(input.targetPercent, '目标利润率');
  if (rate >= 10000n) throw new RangeError('目标利润率须低于 100%');
  const revenue =
    decimal(input.contract, '合同') +
    decimal(input.additions, '已确认增项') -
    decimal(input.reductions, '已确认减项');
  if (revenue <= 0n) throw new RangeError('调整后合同额必须大于零');
  const pending = decimal(input.pending, '待确认增项');
  const overhead = ceilDiv(
    decimal(input.monthly, '月固定开支') * count(input.months, '工期'),
    count(input.concurrent, '同期户数'),
  );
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
      const line = row[key];
      const detail = line.measure
        ? measure(line.measure, field, key === 'material')
        : null;
      const remaining = detail
        ? detail.amount
        : decimal(line.remaining, field + '预计后续');
      const forecast = decimal(line.spent, field + '已发生') + remaining;
      direct += forecast;
      budget += limit;
      return {
        limit,
        forecast,
        available: limit - forecast,
        remaining,
        detail,
      };
    }
    return {
      name,
      labor: category('labor', '工费'),
      material: category('material', '材料'),
    };
  });
  const total = direct + overhead + other;
  const profit = revenue - total;
  const targetProfit = ceilDiv(revenue * rate, 10000n);
  const ceiling = revenue - targetProfit - overhead - other;
  const minimumRevenue = ceilDiv(total * 10000n, 10000n - rate);
  return {
    revenue,
    pending,
    overhead,
    other,
    budget,
    direct,
    total,
    profit,
    targetProfit,
    ceiling,
    headroom: ceiling - direct,
    minimumRevenue,
    stages,
  };
}

if (typeof module !== 'undefined') module.exports = { estimate, quote };
