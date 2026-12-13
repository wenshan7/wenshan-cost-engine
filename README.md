# Wenshan Cost Engine · 文山装修成本测算

A small, offline cost calculator for residential renovation teams. Compare labor and material forecasts against independent trade budgets, allocate monthly overhead and check whether an agreed contract can cover the target margin. The calculator has a Chinese interface, no network requests and no third-party dependencies.

**[在线试算 / Live demo](https://wenshan7.github.io/wenshan-cost-engine/)** · [Download ZIP / 下载工具](https://github.com/wenshan7/wenshan-cost-engine/archive/refs/heads/main.zip) · MIT · v0.2.0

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

## English walkthrough

Open the demo or extract the ZIP and open `index.html`. Use the selector for a renovation example, a loss scenario or a blank worksheet. All fixtures are fictional.

1. **合同与分摊** — enter contract, approved changes, overhead, duration and margin target.
2. **工序成本** — expand a trade. Switch from lump sum to quantity mode with **按量计算后续**. Labor uses remaining quantity × unit rate. Material orders round up to the nearest pack after waste. Use a price per unit of area for area-based packing, not a price per box.
3. **客户报价** — prepare a separate itemized quote. Preview with **预览客户单**, then print or save as PDF. Quotes never modify revenue.
4. **保存文件 / 导入** — save or restore the complete internal worksheet as unencrypted JSON (v2, up to 1 MB). Keep it private. There is no autosave or server sync. For confidential projects, use the downloaded version offline.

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
