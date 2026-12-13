'use strict';
const byId = (id) => document.getElementById(id);
function element(parent, tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  parent.append(node);
  return node;
}
function money(n) {
  const abs = n < 0n ? -n : n;
  return (
    (n < 0n ? '−' : '') +
    (abs / 100n).toLocaleString('zh-CN') +
    '.' +
    String(abs % 100n).padStart(2, '0')
  );
}
function sum(r, key) {
  return r.stages.reduce((a, b) => a + b[key].forecast, 0n);
}
function line(limit = '0', spent = '0', remaining = '0') {
  return { limit, spent, remaining };
}
function stage(name = '') {
  return { name, labor: line(), material: line() };
}
function sale(name = '', unit = '项', quantity = '1', price = '0') {
  return { name, unit, quantity, price };
}
const labels = {
  contract: '合同原价',
  additions: '历史已确认增项',
  reductions: '历史已确认减项',
  pending: '历史待确认增项',
  targetPercent: '目标利润率 (%)',
  other: '其他成本',
  monthly: '公司月固定开支',
  concurrent: '同期户数',
  months: '本户工期（月）',
};
function sample(id) {
  if (id === 'empty')
    return {
      version: 4,
      contract: '0',
      additions: '0',
      reductions: '0',
      pending: '0',
      targetPercent: '0',
      other: '0',
      monthly: '0',
      concurrent: '1',
      months: '1',
      stages: [stage('第一道工序')],
      sales: [],
    };
  const risk = id === 'risk';
  const cabinet = id === 'cabinet';
  return {
    version: 4,
    contract: risk ? '135000' : '180000',
    additions: '6000',
    reductions: '2000',
    pending: cabinet ? '0' : risk ? '25000' : '4000',
    targetPercent: '15',
    other: '12000',
    monthly: id === 'shop' ? '50000' : '36000',
    concurrent: '6',
    months: '3',
    stages: [
      ...(cabinet
        ? [
            {
              name: '定制木作',
              labor: line('1500'),
              material: line('8000'),
              changes: [
                {
                  ...newOrder('cabinet'),
                  name: '全屋柜体超面积',
                  scope: '仅含超出部分柜体，灯带和玻璃门另计',
                  included: '30',
                  actual: '45',
                  rate: '799',
                  labor: '1200',
                  material: '7800',
                },
              ],
            },
          ]
        : []),
      {
        name: '瓷砖铺贴',
        labor: { ...line('6000'), measure: { quantity: '100', price: '55' } },
        material: {
          ...line('10000'),
          measure: { quantity: '100', price: '90', loss: '8', pack: '1.44' },
        },
      },
      {
        name: '基础施工',
        labor: line('32000', '17000', '12000'),
        material: line('30000', '18000', '10000'),
      },
      {
        name: '安装与收尾',
        labor: line('18000', '5000', '14000'),
        material: line('32000', '18000', '11000'),
      },
    ],
    sales: [
      sale('地砖铺贴（含工料）', '㎡', '100', '198'),
      sale('过门石安装', '处', '3', '150'),
    ],
  };
}
let data,
  exampleId,
  dirty = false;
const views = [];
const buttons = [...document.querySelectorAll('nav button')];
function panel(id) {
  if (id === 'changes') drawOrders();
  for (const button of buttons) {
    const active = button.dataset.panel === id;
    byId(button.dataset.panel).hidden = !active;
    button.setAttribute('aria-pressed', String(active));
  }
  byId('print').hidden = ['sales', 'rates', 'shop'].includes(id);
  byId('summary').hidden = byId('print').hidden;
}
for (const button of buttons)
  button.onclick = () => panel(button.dataset.panel);
function change() {
  dirty = true;
  byId('example').value = exampleId = 'custom';
  render();
}
function field(parent, obj, key, label, mode = 'decimal') {
  const input = element(element(parent, 'label', label), 'input');
  input.inputMode = mode;
  input.autocomplete = 'off';
  input.value = obj[key];
  input.maxLength = mode === 'text' ? 60 : 15;
  input.oninput = () => {
    obj[key] = input.value.trim();
    change();
  };
  return input;
}
function remove(parent, arr, item, node) {
  const button = element(parent, 'button', '移除', 'remove');
  button.onclick = () => {
    if (!confirm('确定移除此项及其数据？')) return;
    const i = arr.indexOf(item);
    arr.splice(i, 1);
    if (arr === data.stages) views.splice(i, 1);
    node.remove();
    change();
  };
  return button;
}
function group(parent, key, row) {
  const wrap = element(parent, 'div', '', 'group');
  const top = element(wrap, 'div', '', 'head');
  const material = key === 'material';
  const label = material ? '材料' : '工费';
  element(top, 'h3', label);
  const toggle = element(top, 'button', '', 'switch');
  const grid = element(wrap, 'div', '', 'grid');
  const status = element(wrap, 'small');
  const item = row[key];
  function draw() {
    grid.replaceChildren();
    field(grid, item, 'limit', '限额（元）');
    field(grid, item, 'spent', '已发生（元）');
    const m = item.measure;
    toggle.textContent = m ? '改为手填总额' : '按量计算后续';
    if (m) {
      field(grid, m, 'quantity', material ? '后续净用量' : '后续工程量 / 工日');
      field(grid, m, 'price', material ? '单位进价（元）' : '单位工费（元）');
      if (material) {
        field(grid, m, 'loss', '损耗率（%）');
        field(grid, m, 'pack', '采购步长 / 每箱量');
      }
      connectRate(grid, m, key);
    } else field(grid, item, 'remaining', '预计后续（元）');
  }
  toggle.onclick = () => {
    if (item.measure) {
      try {
        const amount = measure(item.measure, label, material).amount;
        item.remaining = money(amount).replaceAll(',', '');
      } catch {
        alert('请先修正工程量和单价');
        return;
      }
      delete item.measure;
    } else {
      item.measure = { quantity: '1', price: item.remaining };
      if (material) Object.assign(item.measure, { loss: '0', pack: '1' });
    }
    draw();
    change();
  };
  draw();
  return status;
}
function addStage(row, open) {
  const node = element(byId('stages'), 'details');
  node.open = open;
  const summary = element(node, 'summary');
  const name = element(summary, 'b');
  const amount = element(summary, 'span');
  const flag = element(summary, 'small');
  const top = element(node, 'div', '', 'head edit');
  const title = field(top, row, 'name', '工序名称', 'text');
  const del = remove(top, data.stages, row, node);
  const labor = group(node, 'labor', row);
  const material = group(node, 'material', row);
  views.push({ name, amount, flag, del, labor, material });
  return title;
}
function addQuote(row) {
  const node = element(byId('lines'), 'article', '', 'grid');
  const title = field(node, row, 'name', '报价项目', 'text');
  field(node, row, 'unit', '单位', 'text');
  field(node, row, 'quantity', '数量');
  field(node, row, 'price', '对外单价（元）');
  element(node, 'strong');
  remove(node, data.sales, row, node);
  return title;
}
function load(input, id) {
  data = input;
  prepareManagement(data, id);
  byId('example').value = exampleId = id;
  dirty = false;
  views.length = 0;
  for (const k of ['base', 'stages', 'lines']) byId(k).replaceChildren();
  for (const [key, label] of Object.entries(labels))
    field(
      byId('base'),
      data,
      key,
      label,
      ['months', 'concurrent'].includes(key) ? 'numeric' : 'decimal',
    );
  drawManagement();
  data.stages.forEach((s, i) => addStage(s, i === 0));
  data.sales.forEach(addQuote);
  byId('target').replaceChildren();
  drawOrders();
}
function renderQuote() {
  const costs = document.querySelectorAll('#lines strong');
  costs.forEach((n) => (n.textContent = ''));
  byId('preview').disabled = true;
  try {
    const q = quote(data.sales);
    q.items.forEach((x, i) => (costs[i].textContent = '¥' + money(x.amount)));
    byId('subtotal').textContent = '报价合计 ¥' + money(q.total);
    byId('preview').disabled = false;
  } catch (e) {
    byId('subtotal').textContent = e.message;
  }
}
function render() {
  renderQuote();
  renderOrderNotes();
  byId('alerts').replaceChildren();
  const box = byId('summary');
  box.replaceChildren();
  views.forEach((v, i) => {
    v.name.textContent = data.stages[i].name || '未命名工序';
    v.del.disabled = views.length === 1 || !!data.stages[i].changes?.length;
    v.del.title = data.stages[i].changes?.length
      ? '请先处理关联变更单'
      : '至少保留一道工序';
    v.amount.textContent =
      v.flag.textContent =
      v.labor.textContent =
      v.material.textContent =
        '';
  });
  let r;
  byId('print').disabled = true;
  try {
    r = estimate(data);
  } catch (e) {
    element(box, 'strong', e.message, 'warn');
    showManagementError(e.message);
    element(box, 'p', '请检查合同与分摊、工序成本。修正后将自动重算。');
    return;
  }
  byId('print').disabled = false;
  let over = 0;
  r.stages.forEach((row, i) => {
    const view = views[i];
    view.amount.textContent =
      '¥' + money(row.labor.forecast + row.material.forecast);
    const alerts = [];
    for (const key of ['labor', 'material']) {
      const { available, detail, remaining, forecast } = row[key];
      const negative = available < 0n;
      if (negative) {
        alerts.push(key === 'labor' ? '工费' : '材料');
        over++;
      }
      const note =
        detail && key === 'material'
          ? '采购 ' +
            money(detail.ordered) +
            ' 单位（' +
            detail.batches +
            ' 份 × ' +
            data.stages[i].material.measure.pack +
            '） · '
          : '';
      view[key].className = negative ? 'warn' : '';
      view[key].textContent =
        note +
        '后续 ' +
        money(remaining) +
        (row[key].incremental
          ? ' · 变更新增 ' + money(row[key].incremental)
          : '') +
        ' · 预计 ' +
        money(forecast) +
        (negative ? ' · 超限 ' : ' · 余量 ') +
        money(negative ? -available : available);
    }
    view.flag.textContent = alerts.length
      ? alerts.join('、') + '超限'
      : '限额内';
    view.flag.className = alerts.length ? 'bad' : 'good';
  });
  const comparison = renderManagement(r);
  renderAlerts(r, comparison);
  r.stages.forEach((s, i) =>
    s.changes.forEach((c, j) => {
      const entry = data.stages[i].changes[j];
      if (entry.kind === 'credit' || c.signed) return;
      const view = orderViews.get(entry);
      if (!view) return;
      element(
        view.note,
        'div',
        c.room >= 0n
          ? '同时满足整户和单项利润率，还可优惠 ' + money(c.room) + ' 元'
          : '要同时满足整户和单项目标，差价还需增加 ' + money(-c.room) + ' 元',
        c.room < 0n ? 'warn' : '',
      );
      element(
        view.note,
        'small',
        '仅模拟本单签认，其余金额不变。优惠仍须审批。',
      );
    }),
  );
  const result = element(box, 'div', '', 'metrics');
  const percent =
    (r.profit * 10000n + (r.profit < 0n ? -1n : 1n) * (r.revenue / 2n)) /
    r.revenue;
  for (const [label, amount] of [
    ['预计利润', r.profit],
    ['调整后合同额', r.revenue],
    ['预计总成本', r.total],
    ['目标利润余量', r.headroom],
  ]) {
    const m = element(result, 'div', label);
    element(m, 'b', money(amount), amount < 0n ? 'warn' : '');
  }
  const distribution = element(box, 'div', '', 'distribution');
  const bar = element(distribution, 'div', '', 'bar');
  const legend = element(distribution, 'div', '', 'legend');
  for (const [label, value] of [
    ['工费', sum(r, 'labor')],
    ['材料', sum(r, 'material')],
    ['分摊', r.overhead],
    ['其他', r.other],
  ]) {
    const part = element(bar, 'span');
    part.style.flexGrow = String(value);
    element(legend, 'span', label + ' ' + money(value));
  }
  if (!r.total) bar.hidden = true;
  const gap = r.minimumRevenue - r.revenue;
  const warn = r.headroom < 0n || over || r.budget > r.ceiling;
  element(
    box,
    'p',
    (r.profit < 0n ? '预计亏损 · ' : '') +
      '预计利润率 ' +
      money(percent) +
      '% / 目标 ' +
      data.targetPercent +
      '%　' +
      (gap > 0n
        ? '成本不变，达标还需收入 ' + money(gap) + ' 元。'
        : '预计达标。') +
      ' 工料超限 ' +
      over +
      ' 项。' +
      (r.budget > r.ceiling ? '各项限额之和超出上限。' : ''),
    warn ? 'warn' : '',
  );
  element(
    box,
    'small',
    '工料费 ' +
      money(r.direct) +
      ' / 上限 ' +
      money(r.ceiling) +
      '　·　达标最低合同额 ' +
      money(r.minimumRevenue) +
      '　·　待确认 ' +
      money(r.pending) +
      ' 未计收入',
  );
  if (r.stages.some((s) => s.changes.length))
    element(
      box,
      'small',
      '待签成本 ' +
        money(r.exposed) +
        ' 已预留 · 待签减项 ' +
        money(r.pendingCredits) +
        ' · 新单待收 ' +
        money(r.outstanding),
    );
}
byId('add').onclick = () => {
  const row = stage();
  data.stages.push(row);
  const title = addStage(row, true);
  change();
  title.focus();
};
byId('addQuote').onclick = () => {
  const row = sale();
  data.sales.push(row);
  const title = addQuote(row);
  change();
  title.focus();
};
function canReplace() {
  return !dirty || confirm('未保存的改动将会丢失，继续替换？');
}
byId('example').onchange = (e) => {
  if (!canReplace()) {
    e.target.value = exampleId;
    return;
  }
  load(sample(e.target.value), e.target.value);
  if (exampleId === 'shop') panel('shop');
  else if (exampleId === 'empty') panel('contract');
};
function validate(input) {
  if (
    ![2, 3, 4].includes(input.version) ||
    !Array.isArray(input.stages) ||
    !Array.isArray(input.sales)
  )
    throw Error();
  const check = (obj, keys) => {
    for (const key of keys) {
      if (
        !Object.hasOwn(obj, key) ||
        typeof obj[key] !== 'string' ||
        obj[key].length > 60
      )
        throw Error();
    }
  };
  check(input, Object.keys(labels));
  for (const row of input.stages) {
    check(row, ['name']);
    if (row.changes !== undefined) {
      if (!Array.isArray(row.changes)) throw Error();
      for (const entry of row.changes)
        check(entry, Object.keys(newOrder('extra')));
    }
    for (const k of ['material', 'labor']) {
      check(row[k], ['limit', 'spent', 'remaining']);
      if (row[k].measure)
        check(
          row[k].measure,
          k === 'labor'
            ? ['price', 'quantity']
            : ['price', 'quantity', 'loss', 'pack'],
        );
    }
  }
  for (const row of input.sales)
    check(row, ['name', 'unit', 'quantity', 'price']);
  const result = estimate(input);
  validateManagement(input, result);
  if (input.sales.length) quote(input.sales);
}
byId('save').onclick = () => {
  try {
    validate(data);
  } catch (e) {
    alert(e.message || '请检查工序和报价');
    return;
  }
  downloadJson('文山内部测算', data);
};
function downloadJson(name, object) {
  const link = document.createElement('a');
  const file = new Blob([JSON.stringify(object, null, 2)], {
    type: 'application/json',
  });
  if (file.size > 1000000) return alert('文件超过 1 MB，请拆分后再保存。');
  link.href = URL.createObjectURL(file);
  link.download = name + '-' + Date.now() + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
byId('open').onclick = () => byId('file').click();
byId('file').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  try {
    if (file.size > 1000000) throw Error();
    const input = JSON.parse(await file.text());
    if (input.version === 2 || input.version === 3)
      prepareManagement(input, 'legacy');
    validate(input);
    if (canReplace()) {
      load(input, 'custom');
      panel('cost');
    }
  } catch {
    alert('导入失败。请使用本工具保存的有效 JSON 文件（不超过 1 MB）。');
  }
};
function table(parent, columns, lines) {
  const t = element(parent, 'table');
  const head = element(t, 'tr');
  for (const col of columns) element(head, 'th', col);
  for (const line of lines) {
    const tr = element(t, 'tr');
    for (const cell of line) element(tr, 'td', cell);
  }
}
const paper = byId('paper');
byId('preview').onclick = () => {
  const q = quote(data.sales);
  paper.replaceChildren();
  element(paper, 'h2', '装修报价单');
  table(
    paper,
    ['项目', '单位', '数量', '单价', '金额'],
    q.items.map((row) => [
      row.name,
      row.unit,
      money(row.quantity),
      money(row.price),
      money(row.amount),
    ]),
  );
  element(paper, 'h3', '报价合计 ¥' + money(q.total));
  element(paper, 'p', '人民币元 · 仅供报价参考，以双方最终签订的清单为准。');
  byId('dialog').showModal();
};
byId('close').onclick = () => byId('dialog').close();
const printout = element(document.body, 'div', '', 'printout');
byId('customerPrint').onclick = () => {
  printout.replaceChildren(paper.cloneNode(true));
  printout.firstChild.removeAttribute('id');
  window.print();
};
byId('print').onclick = () => {
  const r = estimate(data);
  printout.replaceChildren();
  element(printout, 'h2', '内部成本测算 · 请勿外发');
  table(
    printout,
    ['项目', '金额 / 参数'],
    Object.entries(labels).map(([k, label]) => [label, data[k]]),
  );
  const rows = [];
  for (const [i, s] of r.stages.entries())
    for (const k of ['labor', 'material']) {
      const x = s[k];
      rows.push([
        s.name,
        k === 'labor' ? '工费' : '材料',
        money(x.limit),
        data.stages[i][k].spent,
        money(x.remaining),
        money(x.incremental),
        money(x.forecast),
        money(x.available),
      ]);
    }
  table(
    printout,
    ['工序', '类型', '限额', '已发生', '后续', '变更新增', '预计', '余量'],
    rows,
  );
  const orders = r.stages.flatMap((s, i) =>
    s.changes.map((c, j) => [
      s.name,
      c.name,
      c.signed ? data.stages[i].changes[j].reference : '待签',
      money(c.delta),
      money(c.cost),
      money(c.received),
      money(c.outstanding),
    ]),
  );
  if (orders.length)
    table(
      printout,
      ['工序', '变更', '签认单号', '拟调金额', '新增成本', '实收', '待收'],
      orders,
    );
  element(printout, 'p', byId('summary').innerText);
  window.print();
};
window.addEventListener('afterprint', () => printout.replaceChildren());
const orderViews = new Map();
const kindNames = { extra: '普通增项', credit: '减项', cabinet: '定制柜' };
function newOrder(kind) {
  return {
    kind,
    status: 'pending',
    name: '',
    scope: '',
    reference: '',
    received: '0',
    included: '0',
    actual: '0',
    rate: '0',
    amount: '0',
    discount: '0',
    labor: '0',
    material: '0',
  };
}
function orderPreview(entry) {
  const c = priceChange(entry, data.targetPercent);
  paper.replaceChildren();
  element(paper, 'h2', '工程变更单 · ' + kindNames[entry.kind]);
  element(paper, 'h3', c.name);
  element(paper, 'p', entry.scope);
  const items = [];
  if (entry.kind === 'cabinet') {
    items.push(
      ['合同内 / 实测面积', entry.included + ' / ' + entry.actual + ' ㎡'],
      ['超出面积 × 单价', money(c.area) + ' ㎡ × ' + money(c.unitPrice)],
      ['面积补差', money(c.areaFee)],
    );
  }
  items.push([
    entry.kind === 'cabinet' ? '附加项' : '调整金额',
    money(c.amount),
  ]);
  if (c.discount) items.push(['优惠', money(c.discount)]);
  table(paper, ['说明', '金额（元）'], items);
  element(
    paper,
    'h3',
    (c.signed ? '合同调整 ¥' : '合同拟调整 ¥') + money(c.delta),
  );
  element(
    paper,
    'p',
    c.signed ? '签认单号 ' + entry.reference : '待双方签字确认，未计入合同。',
  );
  element(
    paper,
    'p',
    '业主签字 ______________　经办人 ______________　日期 __________',
  );
  byId('dialog').showModal();
}
function drawOrders() {
  const target = byId('target');
  const current = target.value;
  target.replaceChildren();
  data.stages.forEach(
    (stage, i) =>
      (element(target, 'option', stage.name || '未命名工序').value = String(i)),
  );
  if (current && data.stages[current]) target.value = current;
  const list = byId('orders');
  list.replaceChildren();
  orderViews.clear();
  for (const stage of data.stages)
    for (const entry of stage.changes || []) {
      const node = element(list, 'details');
      node.open = orderViews.size === 0;
      const top = element(node, 'summary');
      const title = element(top, 'b');
      const value = element(top, 'span');
      const signed = entry.status === 'confirmed';
      const credit = entry.kind === 'credit';
      element(
        top,
        'small',
        signed ? '已签认' : '待签认',
        signed ? 'good' : 'bad',
      );
      element(node, 'h3', stage.name + ' / ' + kindNames[entry.kind]);
      const grid = element(node, 'div', '', 'grid orderFields');
      const name = field(grid, entry, 'name', '变更项目', 'text');
      field(grid, entry, 'scope', '对外说明 · 原合同范围与本次变化', 'text');
      if (entry.kind === 'cabinet') {
        field(grid, entry, 'included', '合同包含（㎡）');
        field(grid, entry, 'actual', '实测总面积（㎡）');
        field(grid, entry, 'rate', '超出单价（元/㎡）');
      }
      field(
        grid,
        entry,
        'amount',
        entry.kind === 'cabinet'
          ? '附加项合计（元）'
          : credit
            ? '核准减免额（填正数）'
            : '增项差价（元）',
      );
      if (!credit) field(grid, entry, 'discount', '优惠（元）');
      field(grid, entry, 'labor', '新增工费（元）');
      field(grid, entry, 'material', '新增材料费（元）');
      field(grid, entry, 'reference', '签认单号（每笔唯一）', 'text');
      if (signed)
        for (const input of grid.querySelectorAll('input'))
          input.disabled = true;
      if (signed && !credit)
        field(grid, entry, 'received', '财务累计实收（元）');
      const note = element(node, 'div', '', 'orderNote');
      const actions = element(node, 'div', '', 'orderTools');
      const preview = element(actions, 'button', '预览变更单');
      preview.onclick = () => orderPreview(entry);
      const toggle = element(
        actions,
        'button',
        signed ? '撤回签认' : '登记已签认',
        'primary',
      );
      const refresh = () => {
        drawOrders();
        change();
        const v = orderViews.get(entry);
        if (v) v.node.open = true;
      };
      toggle.onclick = () => {
        if (signed && decimal(entry.received, '实收') > 0n)
          return alert('已有收款，请先线下核实退款并更新实收金额。');
        if (
          !confirm(
            signed
              ? '确认撤回本条签认记录？新增成本将继续保留。'
              : '已取得真实签字凭据并核对金额？登记后调整合同额，单据内容将锁定。',
          )
        )
          return;
        const old = entry.status;
        entry.status = signed ? 'pending' : 'confirmed';
        try {
          estimate(data);
        } catch (e) {
          entry.status = old;
          alert(e.message);
          return;
        }
        refresh();
      };
      if (!signed)
        element(actions, 'button', '移除草稿', 'remove').onclick = () => {
          if (
            !confirm(
              '移除后该单成本也将移除。若已发生支出，请先转入工序成本。确认移除？',
            )
          )
            return;
          stage.changes.splice(stage.changes.indexOf(entry), 1);
          refresh();
        };
      orderViews.set(entry, {
        node,
        title,
        value,
        note,
        name,
        toggle,
        preview,
      });
    }
  if (!orderViews.size)
    element(
      list,
      'p',
      '还没有变更单。选择归属工序后新增，或切换至示例 C 查看定制补差。',
    );
  render();
}
function renderOrderNotes() {
  for (const [entry, v] of orderViews) {
    v.title.textContent = entry.name || kindNames[entry.kind];
    v.value.textContent = '';
    v.preview.disabled = v.toggle.disabled = true;
    v.note.replaceChildren();
    try {
      const c = priceChange(entry, data.targetPercent);
      v.value.textContent = '¥' + money(c.delta);
      if (entry.kind === 'cabinet')
        element(
          v.note,
          'div',
          '超出 ' +
            money(c.area) +
            ' ㎡ × ' +
            money(c.unitPrice) +
            ' 元 = ' +
            money(c.areaFee) +
            ' 元',
        );
      element(
        v.note,
        'div',
        '新增成本 ' +
          money(c.cost) +
          ' 元 · 相对无此变更，签认后利润变化 ' +
          money(c.impact) +
          ' 元',
      );
      if (entry.kind !== 'credit') {
        const gap = c.floor - c.delta;
        element(
          v.note,
          'div',
          '按目标利润率，单项最低补差 ' +
            money(c.floor) +
            ' 元' +
            (gap > 0n
              ? '，还差 ' + money(gap) + ' 元'
              : '（仅计本单新增成本）'),
          gap > 0n ? 'warn' : '',
        );
      } else
        element(
          v.note,
          'div',
          '减项不会自动冲销成本。已避免的费用请在原工序核减一次。',
        );
      element(
        v.note,
        'strong',
        !c.signed
          ? '待签认 · 已预留新增成本，暂不调整合同'
          : entry.kind === 'credit'
            ? '已从合同中扣减，请核对尾款'
            : c.outstanding
              ? '待收 ' + money(c.outstanding) + ' 元 · 暂缓下单'
              : c.delta === 0n
                ? '本单零收费 · 请复核让利审批与成本'
                : '按登记已收齐 · 仍须复核现场与图纸',
      );
      v.preview.disabled = !entry.scope.trim();
      v.toggle.disabled = false;
    } catch (e) {
      element(v.note, 'strong', e.message, 'warn');
    }
  }
}
for (const button of document.querySelectorAll('[data-kind]'))
  button.onclick = () => {
    const stage = data.stages[byId('target').value];
    const entry = newOrder(button.dataset.kind);
    (stage.changes ??= []).push(entry);
    drawOrders();
    change();
    for (const [item, view] of orderViews) view.node.open = item === entry;
    orderViews.get(entry).name.focus();
  };
function renderAlerts(r, comparison) {
  const box = byId('alerts');
  const issues = [];
  const orders = [];
  r.stages.forEach((s, i) => {
    for (const key of ['labor', 'material']) {
      const { available, forecast, limit } = s[key];
      const label = s.name + ' · ' + (key === 'labor' ? '工费' : '材料');
      const price = comparison?.rows.find((x) => x.i === i && x.key === key);
      if (price?.variance > 0n)
        issues.push({
          i,
          key,
          label,
          text: '高于标准 ' + money(price.variance) + ' 元',
          gap: price.variance,
        });
      if (available < 0n || (forecast === 0n && limit > 0n)) {
        issues.push({
          i,
          key,
          label,
          text:
            available < 0n
              ? '超限 ' + money(-available) + ' 元'
              : '已设限额，费用为零，请核对漏项',
          gap: -available,
        });
      }
    }
    for (const [j, c] of s.changes.entries()) {
      const entry = data.stages[i].changes[j];
      if (
        !c.signed ||
        c.outstanding ||
        (entry.kind !== 'credit' && c.floor > c.delta)
      )
        orders.push({
          entry,
          label: c.name,
          text: !c.signed
            ? '待签认'
            : c.outstanding
              ? '待收 ' + money(c.outstanding) + ' 元'
              : '低于目标补差',
        });
    }
  });
  issues.sort((a, b) => (a.gap > b.gap ? -1 : a.gap < b.gap ? 1 : 0));
  const items = [...orders, ...issues];
  if (!items.length) return;
  const wrap = element(box, 'div', '', 'review');
  element(wrap, 'strong', '优先核对 · ' + items.length + ' 项');
  const more = element(wrap, 'details');
  element(more, 'summary', '其余 ' + (items.length - 3) + ' 项');
  more.hidden = items.length <= 3;
  items.forEach((issue, i) => {
    const button = element(i < 3 ? wrap : more, 'button', '', 'reviewRow');
    element(button, 'span', issue.label);
    element(button, 'b', issue.text + ' ›');
    button.onclick = () => {
      let target;
      if (issue.entry) {
        panel('changes');
        target = orderViews.get(issue.entry).node;
      } else target = views[issue.i][issue.key].parentElement;
      target.closest('details').open = true;
      target.scrollIntoView({ block: 'center' });
    };
  });
  wrap.append(more);
}
const initial =
  location.hash === '#cabinet'
    ? 'cabinet'
    : location.hash === '#shop' ||
        (!location.hash && document.body.dataset.example === 'shop')
      ? 'shop'
      : 'tile';
load(sample(initial), initial);
if (initial === 'cabinet') panel('changes');
if (initial === 'shop') panel('shop');
