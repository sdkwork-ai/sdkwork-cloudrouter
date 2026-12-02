# 峰谷计费与分组计费测试（Phase 1 已落地 / Phase 2 设计）

状态：Phase 1 已实现并通过测试；Phase 2（持久化与真实扣费）待实施。
适用页面：`/admin/upstream/account-groups`、分组「资源定价」、分组「计费测试」。

## 1. 已落地（Phase 1）

- **计费引擎**：`apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudrouter-pc-admin-upstream/src/billingPolicy.ts`
  - 12 位定点十进制运算（BigInt），金额展示 6 位四舍五入。
  - 峰谷时段判定：IANA 时区、工作日高峰窗口、法定节假日全天谷时、跨午夜窗口。
  - 倍率口径：`uniform_peak`（任意时刻都用高峰倍率）与 `time_window`（按命中时段取峰/谷倍率）。
  - 计费优先级：官方/计划解析价 → 分组资源价（命中即替换分组销售倍率）→ 峰谷倍率 → 数量/计量单位。
  - 单测：`billingPolicy.test.ts`（12 例，含边界 18:00、周末、节假日、跨午夜、四舍五入）。
- **分组计费测试**：分组行操作新增「计费测试」按钮，打开抽屉：
  - 选择运行中的模型、计量/区域、计费时间（可一键模拟高峰/空闲）、用量；
  - 实时解析官方价目 + 定价计划规则（`pricing.priceSettings.retrieve`，与运行时同一套选择器）；
  - 展示基础价 → 分组定价 → 峰谷倍率 → 最终单价/总价的拆解；
  - 展示「统一高峰 vs 峰谷自由」两种口径的金额对比。
- **运行中的模型价格**：分组「资源定价」弹窗内新增价格表：
  - 官方基础价、峰时价、谷时价、当前分组售价一屏可见；
  - 「定价」直接追加一条可编辑的分组资源价；已有定价显示「已定价」；
  - 分组售价复用计费引擎计算，避免表格与测试两套算法。
- 计费测试与价格表全部走生成 SDK（`pricing.officialRates.list`、`pricing.priceSettings.retrieve`、分组价格/资源列表），无 raw HTTP。

## 2. Phase 2：策略持久化 + 真实扣费

### 2.1 数据模型

供应商与分组各增加一个 JSONB 列（避免拆散多字段）：

```sql
ALTER TABLE ai_upstream_supplier
  ADD COLUMN billing_policy JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE ai_upstream_account_group
  ADD COLUMN billing_policy JSONB NOT NULL DEFAULT '{}'::jsonb;
```

`billing_policy` 结构（与前端 `BillingPolicy` 对齐，分组多一个 `inherit`）：

```json
{
  "mode": "inherit | uniform_peak | time_window",
  "peakMultiplier": "1",
  "offPeakMultiplier": "0.5",
  "timeZone": "Asia/Shanghai",
  "peakWindows": [
    { "windowCode": "peak_weekday_morning", "daysOfWeek": [1,2,3,4,5],
      "startTime": "09:00:00", "endTime": "12:00:00", "endDayOffset": 0 }
  ],
  "holidayDates": ["2026-10-01"]
}
```

约束：
- `mode != inherit` 时倍率必须 > 0；`peakWindows` 的星期 1–7、时间 `HH:mm:ss`；
- 分组 `inherit` 表示使用所属供应商策略；供应商不允许 `inherit`（缺省按 `time_window` + 默认倍率）；
- 供应商策略变更需要让分组的生效策略缓存失效（与现有上游缓存失效路径合并）。

### 2.2 API 与 SDK

1. `docs/schema-registry/frontend-field-contracts.yaml`：给 `UpstreamSupplier`、`Create/UpdateUpstreamSupplierRequest`、`UpstreamAccountGroup`、`Create/UpdateUpstreamAccountGroupRequest` 增加 `billingPolicy`。
2. 生成链：`python -B -m tools.api_contract_manifest` → `python -B -m tools.cloudrouter_openapi_generator` → 三个 `generate-sdk.mjs` → `cloudrouter_sdk_guardian`。
3. `crates/sdkwork-routes-cloudrouter-backend-api`：路由 DTO 增加 `billing_policy`，写入 `SaveAdminUpstream*Command`，SQL upsert/read 同步；校验逻辑与前端同一套规则（倍率、窗口、时区、节假日）。
4. 分组/供应商响应回填 `billingPolicy`；列表接口只回填摘要（或按需详情），避免列表膨胀。

### 2.3 扣费接入

两条路径必须同源，否则管理端试算与实际扣费会分叉：

- **模型目录服务（sdkwork-models）**：`PricingResolver` 在应用分组销售倍率/分组资源价之后，读取
  account group → supplier 的 `billing_policy`，按 `occurred_at` 计算窗口倍率并乘到 `customer_charge`；
  在 `ResolvedModelPrice` 上记录 `billing_window`、`billing_multiplier`，结算 JSON 同步落这两个字段。
- **网关管理层**：`InvocationPricingQuote` / settlement snapshot 增加 `billingWindow`、`billingWindowMultiplier`，
  让账单和路由解释可以回答“为什么这笔是谷时价”。

预扣（preflight）与结算（settlement）必须使用同一个 `occurred_at` 口径：异步任务按**请求受理时刻**取窗口，
不按回调完成时刻，否则跨窗口任务会换价。

### 2.4 灰度与回滚

- 迁移只加列、默认 `{}`，历史分组按 `inherit` + 供应商缺省策略（等价于当前只乘 `sale_multiplier`），行为不变。
- 先上「计费测试 + 管理端配置」并观察 1 个发布周期，再打开扣费开关（配置项 `billing.peakWindow.enabled`）。
- 列表/详情、计价、结算、账单快照四处断言同一组字段，回归用例覆盖：
  工作日高峰、午间空闲、周末、法定节假日、跨午夜窗口、统一高峰、分组继承/覆盖、分组资源价替换倍率。

## 3. 测试矩阵（Phase 1 已覆盖）

| 场景 | 期望 |
| --- | --- |
| 工作日 10:00 | 高峰倍率 |
| 工作日 13:00 / 18:00 | 空闲倍率（右开区间） |
| 周末 | 空闲倍率 |
| 法定节假日 10:00 | 空闲倍率 + holiday 标记 |
| 跨午夜窗口 | 次日凌晨仍命中 |
| 统一高峰 | 任意时刻高峰倍率 |
| 分组资源价 multiplier/markup/unit_price/free | 替换分组销售倍率 |
| 每百万 token | 数量 ÷ 计量单位后计价 |
| 金额边界 | 12 位中间精度、6 位展示四舍五入 |

## 4. 待确认

- 供应商策略缺省值：`time_window` + 峰 1/谷 0.5，还是要求显式配置后才生效？
- 分组 `inherit` 时是否允许分组倍率覆盖供应商倍率（当前设计为先取供应商窗口倍率，再乘分组售价，不额外覆盖窗口倍率）。
- 法定节假日日历来源：管理端手动维护，还是后续接官方日历同步。
