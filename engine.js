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

// All orders are differences to the original scope. Costs count even before
// approval. A signature changes revenue, but never implies a payment.
function priceChange(row, targetPercent = '0') {
  const rate = decimal(targetPercent, '目标利润率');
  if (rate >= 10000n) throw new RangeError('目标利润率须低于 100%');
  if (!['extra', 'cabinet', 'credit'].includes(row.kind))
    throw new RangeError('变更类型无效');
  const name = row.name.trim();
  if (!name) throw new RangeError('请填写变更项目名称');
  const read = (key, label) => decimal(row[key], name + ' · ' + label);
  const labor = read('labor', '新增工费');
  const material = read('material', '新增材料费');
  const credit = row.kind === 'credit';
  const cabinet = row.kind === 'cabinet';
  const extraArea = cabinet
    ? read('actual', '实测面积') - read('included', '合同包含面积')
    : 0n;
  const area = extraArea > 0n ? extraArea : 0n;
  const unitPrice = cabinet ? read('rate', '超出单价') : 0n;
  const areaFee = ceilDiv(area * unitPrice, 100n);
  const amount = read('amount', '差价');
  const gross = amount + areaFee;
  const discount = read('discount', '优惠');
  if (discount > gross || (credit && discount))
    throw new RangeError(name + ' · 优惠金额无效');
  const delta = credit ? -gross : gross - discount;
  const signed = row.status === 'confirmed';
  if (!signed && row.status !== 'pending')
    throw new RangeError('未知的变更状态');
  if (signed && (!row.reference.trim() || !row.scope.trim()))
    throw new RangeError(name + ' · 请先写清变更范围和签认单号');
  const received = read('received', '实收款');
  if (received > 0n && (!signed || credit || received > delta))
    throw new RangeError(name + ' · 实收款须在签认后填写，不能超过本单应收');
  const cost = labor + material;
  const floor = ceilDiv(cost * 10000n, 10000n - rate);
  return {
    name,
    area,
    areaFee,
    unitPrice,
    amount,
    discount,
    delta,
    labor,
    material,
    cost,
    signed,
    recognized: signed ? delta : 0n,
    received,
    outstanding: signed && !credit ? delta - received : 0n,
    floor,
    impact: delta - cost,
  };
}

function estimate(input) {
  const rate = decimal(input.targetPercent, '目标利润率');
  if (rate >= 10000n) throw new RangeError('目标利润率须低于 100%');
  let revenue =
    decimal(input.contract, '合同') +
    decimal(input.additions, '已确认增项') -
    decimal(input.reductions, '已确认减项');
  let pending = decimal(input.pending, '待确认增项');
  let pendingCredits = 0n,
    outstanding = 0n,
    exposed = 0n;
  const references = new Set();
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
    const changes = (row.changes ?? []).map((entry) => {
      const change = priceChange(entry, input.targetPercent);
      if (change.signed) {
        const key = entry.reference.trim().toUpperCase();
        if (references.has(key))
          throw new RangeError('签认单号重复，请每笔变更使用独立编号');
        references.add(key);
        revenue += change.recognized;
        outstanding += change.outstanding;
      } else {
        exposed += change.cost;
        if (change.delta < 0n) pendingCredits -= change.delta;
        else pending += change.delta;
      }
      return change;
    });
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
      const incremental = changes.reduce(
        (acc, change) => acc + change[key],
        0n,
      );
      const forecast =
        decimal(line.spent, field + '已发生') + remaining + incremental;
      direct += forecast;
      budget += limit;
      return {
        limit,
        forecast,
        available: limit - forecast,
        incremental,
        remaining,
        detail,
      };
    }
    return {
      name,
      changes,
      labor: category('labor', '工费'),
      material: category('material', '材料'),
    };
  });
  if (revenue <= 0n) throw new RangeError('调整后合同额必须大于零');
  const total = direct + overhead + other;
  const profit = revenue - total;
  const targetProfit = ceilDiv(revenue * rate, 10000n);
  const ceiling = revenue - targetProfit - overhead - other;
  const minimumRevenue = ceilDiv(total * 10000n, 10000n - rate);
  // Only this order changes. Other pending orders never subsidize a discount.
  for (const stage of stages)
    for (const c of stage.changes) {
      const householdFloor = minimumRevenue - (revenue - c.recognized);
      c.required = householdFloor > c.floor ? householdFloor : c.floor;
      c.room = c.delta - c.required;
    }
  return {
    revenue,
    pending,
    pendingCredits,
    exposed,
    outstanding,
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

// Model repeated identical jobs at steady state. Use contribution BEFORE
// overhead, otherwise the same monthly expense would be deducted twice.
function monthlyPlan(input, result = estimate(input)) {
  const plan = input.plan;
  const fixed = decimal(input.monthly, '月固定开支');
  const months = count(input.months, '工期');
  const concurrent = count(input.concurrent, '同期户数');
  const goal = decimal(plan.goal, '月利润目标');
  const volume = plan.volume === '0' ? 0n : count(plan.volume, '月计划交付');
  const contribution = result.revenue - result.direct - result.other;
  const needed = (amount) =>
    amount === 0n
      ? 0n
      : contribution > 0n
        ? ceilDiv(amount, contribution)
        : null;
  const breakEven = needed(fixed);
  const target = needed(fixed + goal);
  const forecast = (n) => ({
    volume: n,
    active: n * months,
    revenue: n * result.revenue,
    profit: n * contribution - fixed,
  });
  const projection = forecast(volume);
  const requiredPerHome = volume ? ceilDiv(fixed + goal, volume) : null;
  const amounts = ['opening', 'incoming', 'outgoing', 'reserve'].map((k) =>
    plan[k] === '' ? null : decimal(plan[k], '现金计划'),
  );
  const cash = amounts.includes(null)
    ? null
    : amounts[0] + amounts[1] - amounts[2] - fixed;
  const cushion = cash === null ? null : cash - amounts[3];
  const scenarioVolumes = new Set([0n, 1n, 2n, 3n, volume, breakEven, target]);
  return {
    fixed,
    months,
    goal,
    requiredPerHome,
    contribution,
    breakEven,
    target,
    projection,
    concurrent,
    cash,
    cushion,
    scenarios: [...scenarioVolumes]
      .filter((n) => n !== null)
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      .map(forecast),
  };
}

// Compare the same ordered quantities, including loss and whole packs.
// No matching benchmark means unknown, never a zero-cost benchmark.
function priceIndex(rates) {
  const prices = new Map();
  const names = new Set();
  for (const item of rates) {
    if (
      !['labor', 'material'].includes(item.kind) ||
      ![item.id, item.name, item.unit, item.price].every(
        (s) => typeof s === 'string' && s.length <= 60,
      ) ||
      !item.id ||
      prices.has(item.id) ||
      !item.name.trim() ||
      !item.unit.trim()
    )
      throw new RangeError('请核对标准库的类型、名称、单位和编号');
    const price = decimal(item.price, item.name + '标准价');
    if (!price) throw new RangeError(item.name + '标准价必须大于零');
    const identity = JSON.stringify([
      item.kind,
      item.name.trim(),
      item.unit.trim(),
    ]);
    if (names.has(identity))
      throw new RangeError(item.name + ' · 同类型同单位的标准价重复');
    names.add(identity);
    prices.set(item.id, { ...item, rawPrice: item.price, price, identity });
  }
  return prices;
}

function mergeRates(current, imported) {
  const known = new Set(
    [...priceIndex(current).values()].map((x) => x.identity),
  );
  const ids = new Set(current.map((x) => x.id));
  const rates = current.slice();
  let next = 1;
  for (const item of priceIndex(imported).values()) {
    if (known.has(item.identity)) continue;
    while (ids.has(String(next))) next++;
    rates.push({
      id: String(next++),
      kind: item.kind,
      name: item.name.trim(),
      unit: item.unit.trim(),
      price: item.rawPrice,
    });
  }
  return rates;
}

function benchmark(input, result = estimate(input)) {
  const prices = priceIndex(input.rates);
  const rows = [];
  let excess = 0n,
    unmatched = 0;
  result.stages.forEach((s, i) => {
    for (const key of ['labor', 'material']) {
      const { detail, remaining } = s[key];
      const id = input.stages[i][key].measure?.rateId;
      const rate = prices.get(id);
      if (id && (!rate || rate.kind !== key))
        throw new RangeError(s.name + '的标准价引用无效');
      if (!rate) {
        if (remaining > 0n || detail?.ordered) unmatched++;
        continue;
      }
      const reference = ceilDiv(detail.ordered * rate.price, 100n);
      const variance = remaining - reference;
      if (variance > 0n) excess += variance;
      rows.push({
        i,
        key,
        name: s.name,
        rate,
        variance,
        actual: detail.price,
        quantity: detail.ordered,
        reference,
      });
    }
  });
  return { rows, excess, unmatched };
}

if (typeof module !== 'undefined')
  module.exports = {
    estimate,
    quote,
    priceChange,
    monthlyPlan,
    benchmark,
    mergeRates,
  };
