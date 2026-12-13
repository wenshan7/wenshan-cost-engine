'use strict';
const byId = id => document.getElementById(id);
function element(parent, tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  parent.append(node);
  return node;
}
function field(parent, label, initial, mode = 'decimal') {
  const input = element(element(parent, 'label', label), 'input');
  input.value = initial;
  input.inputMode = mode;
  input.autocomplete = 'off';
  return input;
}
const fields = {};
for (const [key, label, value, mode] of [
  ['contract','合同原价',180000], ['additions','已确认增项',6000],
  ['reductions','已确认减项',2000], ['pending','待确认增项',4000],
  ['targetPercent','目标利润率 (%)',15], ['other','其他成本',12000],
  ['monthly','公司月固定开支',36000], ['concurrent','同期户数',6,'numeric'],
  ['months','本户工期（月）',3,'numeric']
]) fields[key] = field(byId('base'), label, value, mode);

const stages = new Map();
function addStage(name, labor, material) {
  const article = element(byId('stages'), 'article');
  const top = element(article, 'div');
  const title = field(top, '工序名称', name, 'text');
  const remove = element(top, 'button', '移除');
  remove.onclick = () => {
    if (stages.size > 1 && confirm('移除这道工序及其成本数据？')) {
      stages.delete(article);
      article.remove();
      render();
    }
  };
  function group(values) {
    const status = element(article, 'strong');
    const grid = element(article, 'div', '', 'grid');
    const inputs = ['限额','已发生','预计后续'].map((key,i) => field(grid,key,values[i]));
    return { status, read() {
      const [limit,spent,remaining] = inputs.map(el => el.value.trim());
      return { limit,spent,remaining };
    }};
  }
  stages.set(article, {title,remove,labor:group(labor),material:group(material)});
  return title;
}

function money(fen) {
  const abs = fen < 0n ? -fen : fen;
  return (fen < 0n ? '−' : '') + (abs / 100n).toLocaleString('zh-CN') + '.' + String(abs % 100n).padStart(2,'0');
}
function render() {
  const summary = byId('summary');
  summary.replaceChildren();
  const rows = [...stages.values()];
  for (const row of rows) {
    row.remove.disabled = rows.length === 1;
    row.labor.status.textContent = '工费';
    row.material.status.textContent = '材料';
  }
  const input = Object.fromEntries(Object.entries(fields).map(([k,v]) => [k,v.value.trim()]));
  input.stages = rows.map(r => ({name:r.title.value,labor:r.labor.read(),material:r.material.read()}));
  let result;
  try { result = estimate(input); }
  catch (error) {
    element(summary,'b',error.message,'warn');
    return;
  }
  let over = 0;
  result.stages.forEach((stage,i) => {
    for (const [key,label] of [['labor','工费'],['material','材料']]) {
      const {available,forecast} = stage[key];
      const out = rows[i][key].status;
      const excess = available < 0n;
      if (excess) over++;
      out.className = excess ? 'warn' : '';
      out.textContent = label + '预计 ' + money(forecast) + (excess ? ' ｜ 超限 ' : ' ｜ 余量 ') + money(excess ? -available : available);
    }
  });
  const r = result;
  const grid = element(summary,'div','','grid');
  for (const [label,amount] of [['调整后合同额',r.revenue],['预计总成本',r.total],['预计利润',r.profit],
      ['工料费上限',r.ceiling],['预计工料费',r.direct],['距目标利润余量',r.headroom]]) {
    element(element(grid,'div',label),'b',money(amount),amount < 0n ? 'warn' : '');
  }
  element(summary,'p','固定开支分摊 ' + money(r.overhead) + ' 元，待确认增项 ' + money(r.pending) + ' 元未计收入。');
  const gap = r.minimumRevenue - r.revenue;
  element(summary,'p',(r.profit < 0n ? '预计亏损。' : '') + (gap > 0n ?
    '成本不变时，收入还需增加 ' + money(gap) + ' 元才能达标。' : '预计达到目标利润率。')
    + '工料超限 ' + over + ' 项。' + (r.budget > r.ceiling ? '各项限额合计超过工料费上限。' : ''),
    gap > 0n || over || r.budget > r.ceiling ? 'warn' : '');
}
addStage('基础施工',[32000,17000,13000],[36000,20000,13000]);
addStage('安装与收尾',[18000,5000,14000],[40000,23000,14000]);
byId('add').onclick = () => {
  const title = addStage('',[0,0,0],[0,0,0]);
  render();
  title.focus();
};
byId('print').onclick = () => window.print();
document.addEventListener('input',render);
render();
