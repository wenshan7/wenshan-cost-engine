'use strict';

// The same fixed expense drives the worksheet allocation and the shop scenario.
function prepareManagement(input, id) {
  const shop = id === 'shop';
  input.version = 4;
  input.plan ??= {
    volume: '2',
    goal: shop ? '50000' : '0',
    opening: shop ? '30000' : '',
    incoming: shop ? '100000' : '',
    outgoing: shop ? '90000' : '',
    reserve: shop ? '20000' : '',
  };
  input.rates ??= [];
  if (shop) {
    input.rates = [
      {
        id: '1',
        kind: 'labor',
        name: '地砖铺贴 · 常规',
        unit: '㎡',
        price: '50',
      },
      {
        id: '2',
        kind: 'material',
        name: '地砖 · 含运到场',
        unit: '㎡',
        price: '85',
      },
      { id: '3', kind: 'labor', name: '油工点工', unit: '工日', price: '320' },
      {
        id: '4',
        kind: 'material',
        name: '防水涂料 · 18kg',
        unit: '桶',
        price: '240',
      },
    ];
    input.stages[0].labor.measure.rateId = '1';
    input.stages[0].material.measure.rateId = '2';
  }
}
function validateManagement(input, result) {
  const valid = (s) => typeof s === 'string' && s.length <= 60;
  if (
    !['volume', 'goal', 'opening', 'incoming', 'outgoing', 'reserve'].every(
      (k) => valid(input.plan?.[k]),
    ) ||
    !Array.isArray(input.rates) ||
    !input.rates.every((x) =>
      ['id', 'kind', 'name', 'unit', 'price'].every((k) => valid(x[k])),
    )
  )
    throw new RangeError('经营计划或标准价格式有误');
  monthlyPlan(input, result);
  benchmark(input, result);
}
function connectRate(grid, measure, key) {
  const label = element(grid, 'label', '对比标准（同单位）');
  const select = element(label, 'select');
  select.className = 'rateLink';
  select.dataset.kind = key;
  select.onchange = () => {
    measure.rateId = select.value;
    change();
  };
  fillOptions(select, measure.rateId);
}
function fillOptions(select, selected) {
  select.replaceChildren();
  element(select, 'option', '未关联').value = '';
  for (const item of data.rates.filter((r) => r.kind === select.dataset.kind)) {
    element(
      select,
      'option',
      item.name + ' · ' + item.price + ' 元/' + item.unit,
    ).value = item.id;
  }
  select.value = selected || '';
}
function syncOptions() {
  for (const s of document.querySelectorAll('.rateLink'))
    fillOptions(s, s.value);
}
function drawRate(item) {
  const node = element(byId('priceList'), 'div', '', 'rateCard');
  const head = element(node, 'div', '', 'head');
  element(head, 'b', item.kind === 'labor' ? '工费标准' : '材料标准');
  const del = element(head, 'button', '移除', 'remove');
  const grid = element(node, 'div', '', 'grid');
  const name = field(grid, item, 'name', '工种 / 材料规格', 'text');
  const unit = field(grid, item, 'unit', '单位', 'text');
  field(grid, item, 'price', '标准单价（元）');
  const linked = () =>
    data.stages.some((s) => s[item.kind].measure?.rateId === item.id);
  unit.onfocus = () => {
    unit.readOnly = linked();
    if (unit.readOnly) unit.title = '请先解除工序关联，再改单位';
  };
  unit.onclick = () => {
    if (unit.readOnly) alert('请先解除工序关联，再改单位，避免错用单价。');
  };
  grid.oninput = syncOptions;
  del.onclick = () => {
    if (linked()) return alert('此标准已关联工序，请先在工序成本中解除关联。');
    if (!confirm('移除此条标准？')) return;
    data.rates.splice(data.rates.indexOf(item), 1);
    node.remove();
    syncOptions();
    change();
  };
  return name;
}
function drawManagement() {
  const controls = byId('planInputs'),
    cash = byId('cashInputs');
  controls.replaceChildren();
  cash.replaceChildren();
  byId('priceList').replaceChildren();
  const fixed = field(controls, data, 'monthly', '月固定开支（元）');
  const base =
    byId('base').querySelectorAll('input')[
      Object.keys(labels).indexOf('monthly')
    ];
  for (const [a, b] of [
    [fixed, base],
    [base, fixed],
  ])
    a.addEventListener('input', () => {
      b.value = a.value;
    });
  field(controls, data.plan, 'volume', '计划月交付（户）', 'numeric');
  field(controls, data.plan, 'goal', '月利润目标（元）');
  for (const [key, label] of [
    ['opening', '期初可用资金'],
    ['incoming', '本月预计到账'],
    ['outgoing', '本月变动支出'],
    ['reserve', '最低安全留存'],
  ])
    field(cash, data.plan, key, label + '（元）');
  data.rates.forEach(drawRate);
  for (const kind of ['labor', 'material']) {
    byId(kind === 'labor' ? 'newLabor' : 'newMaterial').onclick = () => {
      let i = 1;
      const used = new Set(data.rates.map((x) => x.id));
      while (used.has(String(i))) i++;
      const item = { kind, id: String(i), name: '', unit: '', price: '' };
      data.rates.push(item);
      drawRate(item).focus();
      syncOptions();
      change();
    };
  }
  byId('toContract').onclick = () => panel('contract');
  byId('toCost').onclick = () => panel('cost');
  byId('exportRates').onclick = () => {
    try {
      if (!data.rates.length) return alert('请先建立标准价');
      priceIndex(data.rates);
      const rates = data.rates.map(({ id, name, kind, unit, price }) => ({
        id,
        name,
        kind,
        unit,
        price,
      }));
      downloadJson('文山内部标准价', { type: 'wenshan-rates-v1', rates });
    } catch (error) {
      alert(error.message);
    }
  };
  byId('importRates').onclick = () => byId('rateFile').click();
  byId('rateFile').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 1000000) throw Error();
      const parsed = JSON.parse(await file.text());
      if (parsed.type !== 'wenshan-rates-v1' || !Array.isArray(parsed.rates))
        throw Error();
      const rates = mergeRates(data.rates, parsed.rates);
      const added = rates.length - data.rates.length;
      if (!added) return alert('没有新标准。已保留当前同名同单位的价格。');
      if (
        !confirm(
          '将添加 ' +
            added +
            ' 条标准，跳过 ' +
            (parsed.rates.length - added) +
            ' 条重复项。保留现有价格，继续？',
        )
      )
        return;
      data.rates = rates;
      drawManagement();
      syncOptions();
      change();
    } catch {
      alert('合并失败。请检查价库文件及当前标准，原数据已保留。');
    }
  };
}
function showManagementError(message) {
  for (const id of [
    'shopStats',
    'volumeTable',
    'cashResult',
    'cashFlag',
    'compare',
  ])
    byId(id).replaceChildren();
  for (const id of ['shopStats', 'compare'])
    element(byId(id), 'p', message + '。请检查合同、工序和变更单。', 'warn');
}
function renderShop(result) {
  const box = byId('shopStats'),
    scenario = byId('volumeTable'),
    flag = byId('cashFlag'),
    cash = byId('cashResult');
  for (const node of [box, scenario, flag, cash]) node.replaceChildren();
  const m = monthlyPlan(data, result);
  const metrics = element(box, 'div', '', 'metrics');
  const format = (n) => (n === null ? '不可达' : n + ' 户');
  for (const [label, text] of [
    ['月保本交付', format(m.breakEven)],
    ['达标需交付', format(m.target)],
    ['单户分摊前贡献', money(m.contribution)],
    ['计划月利润', money(m.projection.profit)],
  ]) {
    element(element(metrics, 'div', label), 'b', text);
  }
  const short = m.projection.profit < m.goal;
  const need = m.projection.active - m.concurrent;
  element(
    box,
    'p',
    m.contribution <= 0n
      ? '单户贡献不为正，增加交付无法改善利润。请先复核报价与成本。'
      : (short
          ? '距月利润目标还差 ' + money(m.goal - m.projection.profit) + ' 元。'
          : '计划达到月利润目标。') +
          ' 按 ' +
          m.months +
          ' 个月工期，计划需同时施工 ' +
          m.projection.active +
          ' 户。' +
          (need > 0n
            ? '比当前同期户数多 ' + need + ' 户，请核对班组产能。'
            : '当前设定同期 ' + m.concurrent + ' 户。'),
    short || need > 0n || m.contribution <= 0n ? 'warn' : '',
  );
  if (m.requiredPerHome !== null) {
    const room = m.contribution - m.requiredPerHome;
    element(
      box,
      'small',
      '按计划交付量，每户至少需贡献 ' +
        money(m.requiredPerHome) +
        ' 元。' +
        (room < 0n
          ? '平均每户还需增加贡献 ' + money(-room) + ' 元。'
          : '平均每户可承受额外成本 ' + money(room) + ' 元。'),
    );
  }
  table(
    scenario,
    ['月交付', '同期在建', '对应合同额', '月利润'],
    m.scenarios.map((s) => [
      s.volume + ' 户',
      s.active + ' 户',
      money(s.revenue),
      money(s.profit),
    ]),
  );
  for (const [i, s] of m.scenarios.entries()) {
    const row = scenario.querySelector('table').rows[i + 1];
    if (s.volume === m.projection.volume) row.className = 'planned';
    if (s.profit < 0n) row.lastChild.className = 'warn';
  }
  element(
    scenario,
    'p',
    '单户贡献 = 调整后合同额 − 工料费 − 其他变动成本。月利润 = 单户贡献 × 月交付量 − 月固定开支。按同型户测算，固定开支只扣一次。',
  );
  if (m.cushion === null) {
    flag.textContent = '待录入';
    return;
  }
  flag.textContent =
    m.cushion < 0n
      ? '距留存差 ' + money(-m.cushion)
      : '可用余量 ' + money(m.cushion);
  flag.className = m.cushion < 0n ? 'warn' : '';
  element(
    cash,
    'p',
    '预计月末余额 ' +
      money(m.cash) +
      ' 元。' +
      (m.cash < 0n
        ? '仅付清支出仍缺 ' + money(-m.cash) + ' 元，请复核付款计划。'
        : m.cushion < 0n
          ? '余额低于安全留存。'
          : '满足留存。') +
      ' 月末试算不反映月中付款先后。',
  );
}
function renderManagement(result) {
  try {
    renderShop(result);
  } catch (e) {
    element(
      byId('shopStats'),
      'p',
      e.message + '，请核对经营和现金输入。',
      'warn',
    );
  }
  const box = byId('compare');
  box.replaceChildren();
  try {
    const comparison = benchmark(data, result);
    element(
      box,
      'strong',
      '后续工料高于标准合计 ' + money(comparison.excess) + ' 元',
      comparison.excess ? 'warn' : '',
    );
    element(
      box,
      'p',
      '已比价 ' +
        comparison.rows.length +
        ' 项 · 未比价 ' +
        comparison.unmatched +
        ' 项。仅计后续工程量，材料按实际采购量含整包损耗。低价不抵高价，不重复计入成本。',
    );
    for (const row of comparison.rows) {
      const btn = element(box, 'button', '', 'reviewRow');
      element(
        btn,
        'span',
        row.name +
          ' · ' +
          row.rate.name +
          '（' +
          money(row.quantity) +
          row.rate.unit +
          '）',
      );
      element(
        btn,
        'b',
        money(row.actual) +
          ' / 标准 ' +
          money(row.rate.price) +
          ' · ' +
          (row.variance > 0n
            ? '超出 ' + money(row.variance)
            : row.variance < 0n
              ? '低于 ' + money(-row.variance)
              : '持平') +
          ' ›',
        row.variance > 0n ? 'warn' : '',
      );
      btn.onclick = () => {
        panel('cost');
        const node = views[row.i][row.key].parentElement;
        node.closest('details').open = true;
        node.scrollIntoView({ block: 'center' });
      };
    }
    return comparison;
  } catch (e) {
    element(box, 'p', e.message + '。请完善标准价后重试。', 'warn');
  }
}
