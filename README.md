# Wenshan Cost Engine · 文山装修成本测算

A small, offline cost calculator for residential renovation teams. Compare labor and material forecasts against independent trade budgets, allocate monthly overhead and check whether an agreed contract can cover the target margin. The calculator has a Chinese interface, no network requests and no third-party dependencies.

**[老板看板 / Monthly planning](https://wenshan7.github.io/wenshan-cost-engine/#shop)** · [定制柜补差 / Change orders](https://wenshan7.github.io/wenshan-cost-engine/#cabinet) · [工序成本 / Project costs](https://wenshan7.github.io/wenshan-cost-engine/) · [下载 / Download](https://github.com/wenshan7/wenshan-cost-engine/releases/tag/v0.4.0) · MIT · v0.4.0

![Desktop calculator showing a fictional renovation project](preview-1200.png)

[手机预览 / Mobile preview](preview-390.png) · [更新记录 / Changelog](CHANGELOG.md) · [反馈问题 / Issues](https://github.com/wenshan7/wenshan-cost-engine/issues/new)

## 快速使用

1. 下载 ZIP 并完整解压。用现代浏览器打开 `index.html`，不需要账号或服务器。
2. 替换虚构示例。填合同、已确认增减项、月固定开支、同期户数和工期。没有的费用填 0。
3. 每道工序分别填写工费和材料费。已发生栏含已承诺的支出，预计后续栏只填剩余部分。
4. 先看整户利润余量，再核对每项超限。选择“保存文件”下载内部 JSON，下次使用“导入”恢复。刷新将回到示例。
5. 报价时切换“客户报价”，将默认示例全部替换后，选择“预览客户单”再打印 PDF。客户单与内部表独立，报价不会自动写进合同。不要把内部表或 JSON 发给客户。

**示例**　一户合同 180,000 元，已确认增项 6,000 元、减项 2,000 元。另有 4,000 元待确认，暂不计入收入。

| 口径 | 结果 |
| --- | ---: |
| 调整后合同额 | 184,000 元 |
| 工料预计支出 | 120,220 元 |
| 固定开支分摊（36,000 × 3 个月 ÷ 6 户） | 18,000 元 |
| 其他成本 | 12,000 元 |
| 预计利润 | 33,780 元 |
| 距 15% 利润目标的余量 | 6,180 元 |

即使整户达标，安装与收尾工费仍超限 1,000 元。应核对工程量和变更单。测算出的收入缺口不自动产生客户应付款。

**铺砖试算**　净铺 100 ㎡，按 55 元/㎡ 付工费，共 5,500 元。预计损耗 8%，每箱 1.44 ㎡，采购 75 箱共 108 ㎡。材料进价按 90 元/㎡ 算，共 9,720 元。将损耗改为 9%，要采购 76 箱，材料费涨至 9,849.60 元。采购步长为 1 时按整数件购买，可散买到百分位时填 0.01。单位进价与净用量单位必须匹配。

**示例 B**　把调整后合同额降到 139,000 元，成本仍为 150,220 元。即使有 25,000 元增项待确认，当前仍预亏 11,220 元。核实变更及实际成本后再更新已确认金额。

## 示例 C · 定制柜补差

[手机操作图](orders-390.png) · [桌面操作图](orders-1200.png)

打开“增减项”，选定工序。只填相对原合同的变化，额外费用在该工序预留一次。历史增减项与台账不要重复记账。示例均为虚构。

| 阶段 | 核对结果 |
|---|---|
| 柜体实测 45 ㎡，合同含 30 ㎡ | 超出 15 ㎡ × 799 元 = 11,985 元，低于合同面积不自动退款 |
| 工费 1,200 元，材料 7,800 元 | 待签期间已预留 9,000 元，整户预测利润 24,780 元 |
| 目标利润率 15% | 单项底价 10,588.24 元，其他金额不变时最多再让 1,396.76 元。整户要求更严时按整户算 |
| 不优惠，线下签认后录入唯一单号 | 调整后合同 195,985 元，预测利润 36,765 元，尚未收款 |
| 财务累计实收 5,000 元 | 本单待收 6,985 元，暂缓下单 |

预览变更单前写明对外范围、附加项组成和计价依据，不要填写内部信息。签认后锁定条款，已有实收的单据不能直接撤回。减项签认仅扣收入，原工序确实避免的支出需手动核减。已承诺的支出不得随意冲回。整户及单项底价都假定其余成本不变，折扣、收款、签认、退款须在线下核实。本地文件可编辑，不提供电子签名、审批、资金托管或防篡改审计。

## 示例 D · 门店经营

[手机看板](shop-390.png) · [桌面看板](shop-1200.png)

按全店持续交付同类项目试算。计算单户分摊前贡献时，从调整后合同额中扣除工料和其他随项目变化的成本。每月贡献合计再扣一次月固定开支。月保本户数向上取整，月利润目标是金额，与单户的目标利润率分别测算。单户贡献不为正时，无法靠增加交付覆盖正的固定开支。同期在建按月交付量乘以工期估算。不能直接把签单计为已交付或已收款。

虚构示例：184,000 − 120,220 − 12,000 = 51,780 元/户。每月固定开支 50,000 元，月交付 1 户余 1,780 元，2 户余 53,560 元，3 个月工期需约 6 户同时在建。现金情景独立输入，月初 30,000、到账 100,000、变动支出 90,000、固定开支 50,000，月末为 −10,000，若要留存 20,000 则还差 30,000。空白表示未测算。

标准价库：请使用同规格、同单位、同税运口径的内部核定价。工序切到按量模式，选择工费或材料标准价。只比较后续支出，未关联项目单列。材料按含损耗和整包取整后的采购量计算。差额只作提醒，不叠加到实际支出。同类型、同名且同单位的标准价在合并时跳过。价库文件不含项目明细，但单价属于内部资料。

## English walkthrough

Open the demo or extract the ZIP and open `index.html`. Use the selector for a renovation example, a loss scenario or a blank worksheet. All fixtures are fictional.

1. **合同与分摊** — enter contract, approved changes, overhead, duration and margin target.
2. **工序成本** — expand a trade. Switch from lump sum to quantity mode with **按量计算后续**. Labor uses remaining quantity × unit rate. Material orders round up to the nearest pack after waste. Use a price per unit of area for area-based packing, not a price per box.
3. **客户报价** — prepare a separate itemized quote. Preview with **预览客户单**, then print or save as PDF. Quotes never modify revenue.
4. **增减项** — record one change per signed reference. Pending changes reserve costs against the original trade without increasing revenue. Confirm only after obtaining external approval. Enter cumulative receipts separately. Discounts must respect both the trade change and household margin targets. Credits do not erase costs.
5. **老板看板** — model steady-state monthly completions from a representative job. Fixed costs are deducted once. Enter cash movements separately. No collections are inferred from signatures or sales.
6. **标准价库** — compare like-for-like rates for future units. Reuse a price list by exporting and merging into another worksheet. Local rates win on matching category, name and unit.
7. **保存文件 / 导入** — save or restore the complete internal worksheet as unencrypted JSON (writes v4, reads v2–v4, up to 1 MB). Keep it private. There is no autosave or server sync. For confidential projects, use the downloaded version offline.

Run `node bundle.cjs` to build a standalone HTML copy in the current folder. It opens example D and refuses to overwrite an existing copy.

## Assumptions / 口径与边界

- Revenue = contract + confirmed additions − confirmed reductions. Pending work contributes no revenue. Include its expected costs when evaluating an at-risk scenario.
- Direct cost = sum of committed and remaining labor and materials. Budget caps are compared independently and never added to costs.
- Overhead = fixed monthly expenses × months ÷ concurrent projects. This assumes a constant project count and equal shares. Use consistent tax treatment and include commissions, taxes and contingencies once.
- Target margin is a fraction of adjusted revenue. Direct cost ceiling = revenue − target profit − overhead − other costs. Minimum revenue assumes unchanged costs.
- 工期按正整数月填，目标利润率范围为 0 至不足 100%。固定开支、目标利润和最低合同额向上取整至分。等额分摊可能有分币尾差。模型不跟踪回款、实际税负或现金流。

## JavaScript API

Unzip and open `index.html` in a current browser, or use the calculation module directly with Node.js 22+. Run `node --test` from this folder. No install step.

```js
const { estimate } = require('./engine');
const result = estimate({
  contract: '100000', additions: '0', reductions: '0', pending: '2500',
  monthly: '24000', concurrent: 4, months: 2, other: '8000', targetPercent: '15',
  stages: [{
    name: 'Installation',
    labor: { limit: '30000', spent: '12000', remaining: '16000' },
    material: { limit: '35000', spent: '18000', remaining: '14000' }
  }]
});
console.log(result.profit); // 2000000n fen = 20,000 yuan
```

Amounts and percentages are decimal strings with up to two fractional digits. Monetary results are BigInt values in fen (1/100 yuan). Convert to strings before serializing to JSON.

An optional `measure` object replaces only the remaining estimate. The existing `spent` amount stays included. Quantity and ordered quantity are returned in hundredths of the selected unit. Amounts round up to the next cent per line. Use 0–100 percent waste and a positive purchase increment.

```js
const { quote } = require('./engine');
const material = { limit: '10000', spent: '0',
  measure: { quantity: '100', price: '90', loss: '8', pack: '1.44' } };
const labor = { limit: '6000', spent: '0', measure: { quantity: '100', price: '55' } };
// In estimate(), use stages: [{ name: 'Tile', material, labor }].
const customer = quote([{name:'Tile installation',unit:'m²',quantity:'100',price:'198'}]);
console.log(customer.total); // 1980000n
```

## Contributing

Issues and pull requests are welcome. Use fictional examples only. Include expected and actual results, and add tests for changes to arithmetic. Do not post customer records, addresses, quotes or credentials. See [MIT license](LICENSE).
