# Wenshan Cost Engine · 文山装修成本测算

A small, offline cost calculator for residential renovation teams. Compare labor and material forecasts against independent trade budgets, allocate monthly overhead and check whether an agreed contract can cover the target margin. The calculator has a Chinese interface, no network requests and no third-party dependencies.

**[Download ZIP / 下载工具](https://github.com/wenshan7/wenshan-cost-engine/archive/refs/heads/main.zip)** · MIT · v0.1.0

## 快速使用

1. 下载 ZIP 并完整解压。用现代浏览器打开 `index.html`，不需要账号或服务器。
2. 替换虚构示例。填合同、已确认增减项、月固定开支、同期户数和工期。没有的费用填 0。
3. 每道工序分别填写工费和材料费。已发生栏含已承诺的支出，预计后续栏只填剩余部分。
4. 先看整户利润余量，再核对每项超限。通过打印菜单保存 PDF。页面不存档，刷新将回到示例。

**示例**　一户合同 180,000 元，已确认增项 6,000 元、减项 2,000 元。另有 4,000 元待确认，暂不计入收入。

| 口径 | 结果 |
| --- | ---: |
| 调整后合同额 | 184,000 元 |
| 工料预计支出 | 119,000 元 |
| 固定开支分摊（36,000 × 3 个月 ÷ 6 户） | 18,000 元 |
| 其他成本 | 12,000 元 |
| 预计利润 | 35,000 元 |
| 距 15% 利润目标的余量 | 7,400 元 |

即使整户达标，安装与收尾工费仍超限 1,000 元。应核对工程量和变更单。测算出的收入缺口不自动产生客户应付款。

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

## Contributing

Issues and pull requests are welcome. Use fictional examples only. Include expected and actual results, and add tests for changes to arithmetic. Do not post customer records, addresses, quotes or credentials. See [MIT license](LICENSE).
