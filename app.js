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
  additions: '已确认增项',
  reductions: '已确认减项',
  pending: '待确认增项',
  targetPercent: '目标利润率 (%)',
  other: '其他成本',
  monthly: '公司月固定开支',
  concurrent: '同期户数',
  months: '本户工期（月）',
};
function sample(id) {
  if (id === 'empty')
    return {
      version: 2,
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
  return {
    version: 2,
    contract: risk ? '135000' : '180000',
    additions: '6000',
    reductions: '2000',
    pending: risk ? '25000' : '4000',
    targetPercent: '15',
    other: '12000',
    monthly: '36000',
    concurrent: '6',
    months: '3',
    stages: [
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
  for (const button of buttons) {
    const active = button.dataset.panel === id;
    byId(button.dataset.panel).hidden = !active;
    button.setAttribute('aria-pressed', String(active));
  }
  byId('print').hidden = id === 'sales';
  byId('summary').hidden = id === 'sales';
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
  data.stages.forEach((s, i) => addStage(s, i === 0));
  data.sales.forEach(addQuote);
  render();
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
  const box = byId('summary');
  box.replaceChildren();
  views.forEach((v, i) => {
    v.name.textContent = data.stages[i].name || '未命名工序';
    v.del.disabled = views.length === 1;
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
};
function validate(input) {
  if (
    input.version !== 2 ||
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
  estimate(input);
  if (input.sales.length) quote(input.sales);
}
byId('save').onclick = () => {
  try {
    validate(data);
  } catch (e) {
    alert(e.message || '请检查工序和报价');
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  link.download = '文山内部测算-' + Date.now() + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
byId('open').onclick = () => byId('file').click();
byId('file').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  try {
    if (file.size > 1000000) throw Error();
    const input = JSON.parse(await file.text());
    validate(input);
    if (canReplace()) load(input, 'custom');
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
        money(x.forecast),
        money(x.available),
      ]);
    }
  table(
    printout,
    ['工序', '类型', '限额', '已发生', '后续', '预计', '余量'],
    rows,
  );
  element(printout, 'p', byId('summary').innerText);
  window.print();
};
window.addEventListener('afterprint', () => printout.replaceChildren());
load(sample('tile'), 'tile');
