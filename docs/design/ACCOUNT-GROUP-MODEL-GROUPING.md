# 供应商账号分组：终局设计（无兼容层）
> 状态：**已实施完成**。系统尚未上线，不保留任何兼容层或过渡分支。
> 本文是本次改造的权威设计；实现偏差须在此更新。
>
> 核心三件事：
> 1. **分组声明支持范围**（支持哪些 Vendor、哪些模型），选择 Vendor 后初始化模型；
> 2. **路由按「模型 → 候选分组」索引走快路径**，再在分组内选号；
> 3. **计费分层**：进价只在账号维护，售价在分组按模型维护，客户售价与选中账号无关。

## 1. 终局数据模型

### 1.1 `ai_upstream_account_group`（分组）

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `supported_vendors` | `JSONB NOT NULL DEFAULT '[]'` | 支持的 vendor 代码集合，小写去重。`[]` = 未限定 |
| `supported_models` | `JSONB NOT NULL DEFAULT '[]'` | `[{vendorCode, models[]}]`；`models: []` = 该 vendor 全部模型 |
| `sale_multiplier` | `DECIMAL` | **保留**：分组兜底售价倍率（未单独定价的模型用它） |
| `modalities` / `group_type` | 既有 | 保留：模态维度的默认分组选择 |
| `is_default` | 既有 | 保留：分组默认选择 |

**删除的列（技术债）：**

| 列 | 删除理由 |
| --- | --- |
| `cost_multiplier` | 进价属于账号，不属于分组。与 `account.contract_cost_multiplier` 重复，且会与成员覆盖三者相乘，口径不可解释 |
| `vendor_code` | 单值 vendor 锁定，且**从未参与任何过滤逻辑**；被 `supported_vendors` 集合完整取代 |

### 1.2 `ai_upstream_account`（账号）

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `contract_cost_multiplier` | `DECIMAL NOT NULL DEFAULT 1` | **进价的唯一来源**，在账号录入/编辑中维护 |

### 1.3 `ai_upstream_account_group_member`（成员）

**删除列：** `cost_multiplier_override`。理由：同一个账号在不同分组里有不同进价在语义上不成立——进价是账号属性，不是「账号在某个分组里」的属性。

成员只保留**路由属性**：`priority`、`routing_weight`、`enabled`、`effective_from`、`effective_to`。

### 1.4 `ai_group_resource_price`（分组按模型售价）

**已存在，继续使用**，是「分组复制配置每个模型的销售价格」的落地表：

```
account_group_id + catalog_key + operation_code + meter_code + region_code + provider_code
price_mode ∈ { multiplier, markup, unit_price, free }
```

判定：命中即**直接决定**客户售价，**不再**叠乘 `sale_multiplier`；未命中才回落 `sale_multiplier`。
provider 精确匹配优先于通配；同优先级歧义 fail-closed。

### 1.5 sdkwork-models 侧

`UpstreamAccountGroupBinding` **删除** `cost_multiplier_override` 字段与
`with_cost_multiplier_override()` builder。

## 2. 支持范围语义

> **2026-12-04 变更：支持范围已并入支持模型。** UI 上分组只有「支持模型」
> 与「禁止模型（黑名单）」两个清单，分组表单不再单独编辑 `supportedVendors` /
> `supportedModels`。保存时 `supportedVendors` / `supportedModels` 由支持模型
> 清单派生，因此两者永远一致。下面的判定语义保持不变（向量仍由 `AccountGroupSupportScope`
> 表达），只是它的**输入来源**从独立表单改成了支持模型清单。
>
> **2026-12-10：派生改为服务端强制。** 请求显式携带 `modelWhitelist` 时，
> backend-api 的创建/更新命令从支持模型派生 `supported_*`，同请求里矛盾的
> `supported_*` 被忽略；未携带时保持显式 `supported_*` 语义不变。
>
> **2026-12-12：术语统一为「支持模型」，派生改为双向单源。** 分组允许侧不再
> 称白名单，就叫支持模型（`supported_models`）：分组只中转其支持模型清单内
> 的模型。wire 字段 `modelWhitelist` 是同一份支持模型清单的历史字段名，与
> `supportedModels` 为同一声明的两种入参；backend-api 任一入参给出清单时，
> 供应范围与路由访问允许条目都由这份清单派生（只写 `supportedModels` 不再
> 留下访问控制放行的不一致镜像），整 vendor-only 声明（只给 `supportedVendors`）
> 保持原样。管理端编辑器已更名为 `ModelSupportEditor`（页签「支持模型」）；
> 禁止模型（黑名单）仍是独立硬禁止。细则见 `ROUTING-MODEL-ACCESS.md` §8 第 24 项。
> 同日回归修复：SQL 目录索引此前从不查询厂商索引（整厂商声明分组在会话
> 路径被误排除）、声明拼写（目录键 vs 裸名）敏感、头部显式选组被绑定序
> 重建丢弃，细则见 `docs/architecture/ROUTING-MODEL-ACCESS.md` §8。

```
未声明（vendors 与 models 皆空）  → 不限制
supported_vendors 有值            → 只在该 vendor 集合内
supported_models 有值             → 只在该 (vendor, model) 集合内
model_blacklist（deny）           → 最终硬约束，命中断言 ModelForbidden，不尝试其他分组
支持模型（allow，与 supported_models 同源）非空 → 最终硬约束：分组只中转清单内模型（历史字段名 model_whitelist）
```

判定分两个阶段，**不可合并**：

- **候选池阶段**（§3）：不在集合内的分组**静默跳过**——语义是「这个分组不供给该模型」，不是「禁止」。
- **硬约束阶段**（选号前）：黑名单命中 → **`ModelForbidden` 硬失败**——语义是「运营明确禁止」。

合并这两者会让运营误配时得到「模型被禁止」的误导性报错。

## 3. 路由

### 3.1 快照索引

`SqlPricingCatalogSnapshot` 新增（装载时一次构建，查询 O(1)）：

```rust
supported_groups_by_model: HashMap<String, BTreeSet<i64>>,   // 小写 model 名 & 目录键
supported_groups_by_vendor: HashMap<String, BTreeSet<i64>>,
support_scope_by_group: HashMap<i64, AccountGroupSupportScope>,
```

装载规则：

- `models` 非空 → 每个模型同时写 `model` 与 `vendor/model` 两种拼写；
- `models` 为空（= 该 vendor 全部模型）→ **不展开进模型索引**（否则索引规模与目录模型数同阶），
  由 vendor 索引承担；
- JSON 损坏 → 降级为空集合 + warn（一块坏数据不能让整份目录装载失败）。

trait 方法：`supported_group_ids_for_model()` / `account_group_support_scope()`。

### 3.2 两段式选路

```
第 0 段：解析请求模型身份（catalog keys / vendor codes）
第 1 段：候选分组 = 支持该模型的分组集合（索引查询）
         - 候选集为空 → 回退到「全部 in-scope 分组」（无分组声明时的正常路径）
第 2 段：既有优先级，仅在候选集内
         header → model 规则 → vendor 规则 → modality 规则
         → 模态默认 → mixed 默认 → default-group 约定 → 唯一分组
第 3 段：分组内选号（既有 planner：健康 / 资源授权 / 计价 / failover）
```

实现落点是既有 `select_session_account_group_with_user_routing_and_support` 的
`supported_group_ids` 参数——它在 `in_scope` 计算阶段生效，先于所有选择步骤，
因此 header override 与默认分组回退也一并受候选集约束（今天它们不受约束，是漏洞）。

### 3.3 复杂度

| 步骤 | 今天 | 改后 |
| --- | --- | --- |
| 模型 → 分组 | `O(G × R)` 每请求重扫 | `O(1)` 哈希 + `O(|候选|)` |
| 分组内选号 | `O(R)` | `O(|候选| × 组内账号数)` |

## 4. 计费

### 4.1 分层与不变式

| 侧 | 维护位置 | 来源 |
| --- | --- | --- |
| **售价** | 分组，**按模型** | `ai_group_resource_price` 优先，否则 `group.sale_multiplier` |
| **进价** | 账号 | `account.contract_cost_multiplier`（唯一来源） |

```
客户应付 = group_resource_price(...) ?? 基准价 × group.sale_multiplier
         ⇒ 只由「分组 + 模型 + 计量 + 区域 + 时间」决定，与选中账号无关

采购成本 = 账号价格 × account.contract_cost_multiplier    ⇒ 只由选中账号决定
毛利     = 客户应付 − 采购成本
```

**核心不变式：同一分组、同一模型，无论落到哪个账号、走哪家供应商，客户应付金额逐字节相同。**
这是「按分组计费」的确切定义，必须由测试钉死。

### 4.2 移除的耦合

`pricing_resolver.rs` 中三处必须清理：

1. `if raw_upstream_cost.is_some()` 门控整个 `procurement_multipliers` 解析 → 采购倍率只依赖账号；
2. `Err("upstream price and procurement multiplier context must be resolved together")` 短路 →
   删除。**采购侧任何缺失只能让毛利不可算，永远不能让客户应付失败**；
3. `ProcurementMultipliers` 不再含 `account_group_multiplier`；改为
   `account_contract_multiplier`（账号进价）+ `combined_multiplier`（= 账号进价），
   并带 `provisionCostSource` 标注来源。

### 4.3 planner

`build_account_candidate()` 的
`contract_cost_multiplier × (override ?? group.cost_multiplier)` 改为
`contract_cost_multiplier`（仅账号）。

## 5. 管理端

### 5.1 分组表单「支持范围」→ 已并入「支持模型」页签

> **2026-12-04 起**：分组表单右侧只剩两个清单 —— **「支持模型」** 与
> **「禁止模型」（黑名单）**。原「支持范围」编辑器（`AccountGroupSupportEditor`）
> 已删除，支持范围改由支持模型清单派生。2026-12-12 起编辑器更名为
> `ModelSupportEditor`，页签文案统一为「支持模型」（不再称白名单）。

支持模型编辑器的行为：

- **选择供应商 → 自动填入该供应商在当前分组类型下的全部模型**。候选来自
  `initialization_preview`（`groupType` 参数）；后端从 `sdkwork-models` 的
  `ModelCatalogAdminStore` 读取活跃模型目录，不读取 `ai_resource` 的投影
  `resource_type`，前端也不重复实现模型类型词表；
- **模型候选按分组类型过滤**：`llm` 列 `chat`/`embedding`，`image`/`video`/`music`
  各列本类型，`audio` 列 `audio`/`sound-effect`，`mixed` 列全部，`other` 不收窄；
  无法归类的模型类型**保留**（无法判定不隐藏）；
- **分组类型默认 `llm`**：新建分组未选择类型时后端也按 `llm` 创建（`DEFAULT_GROUP_TYPE`）；
- 切换分组类型会作废候选缓存并重新拉取，已选模型不会自动删除（只影响候选列表）；
- 输入框带 `datalist` 补全，另有「全选」按钮把该供应商的候选一次填满。

历史说明（仍有效）：Vendor 多选（数据源：`upstream_resource_catalog` 的 `resourceType==='vendor'`）；
`models: []` 语义在 UI 显式标注为「该 vendor 全部模型」。

### 5.2 分组「模型定价」

与支持范围联动：为已声明支持的模型批量创建/更新 `ai_group_resource_price`；
未定价模型标注「继承分组倍率」。

### 5.3 账号表单

进价 `contractCostMultiplier` 保持在此维护，文案明确「进价（采购成本）」。
分组表单**不再出现**成本倍率字段。

### 5.4 移除的前端依赖

- `pricingGroupMatchesRate` 的 `group.vendorCode` 单值过滤 → 改为 `supportedVendors` 集合语义；
- `toGroupPickerOptions` 的 `vendorCode` → 改为 `supportedVendors`；
- 分组列表/表单的成本倍率列与字段。

## 6. API 契约

新增字段（`UpstreamAccountGroup` / Create / Update）：

| 字段 | 类型 |
| --- | --- |
| `supportedVendors` | `string[]`（≤50，小写） |
| `supportedModels` | `UpstreamAccountGroupModelListEntry[]`（≤100 条目） |

删除字段：`costMultiplier`（分组）、`vendorCode`（分组）、成员 `costMultiplierOverride`。

新增只读 operation（无副作用）：

```
POST /backend/v3/api/ai/upstream_account_groups/initialization_preview
request : { vendorCodes: string[], existingModels?: UpstreamAccountGroupModelListEntry[] }
response: { vendors: string[], models: UpstreamAccountGroupModelListEntry[] }
```

## 7. 迁移

一次性迁移，无兼容分支：

1. 新增 `supported_vendors`、`supported_models`（默认 `'[]'`）；
2. 回填：`vendor_code` → `supported_vendors`（种子数据里已有单值 vendor 的分组）；
3. 删除 `ai_upstream_account_group.cost_multiplier`、`.vendor_code`；
4. 删除 `ai_upstream_account_group_member.cost_multiplier_override`；
5. 同步 `docs/schema-registry/tables/ai-routing.yaml` 并重新编译基线。

## 8. 验证

- 领域：`supports()` 真值表；候选集优先级；候选集为空回退；header 受候选集约束；
  `ModelForbidden` 仍为硬失败。
- 快照：索引构建、空 `models` 不展开、JSON 损坏降级。
- 计费：**核心断言**——同一分组同一模型，`supplier_code`/`account_id` 任意变化，
  客户应付金额逐字节相同；进价只随账号变化。
- 路由纵向：声明支持范围的分组只路由其声明模型；未声明分组行为不变。
- 契约：`check-api-operation-patterns.mjs`、`check-api-response-envelope.mjs`、`api:materialize:check`。
- 数据库：`schema_compiler --check`、`check-database-framework-standard.mjs`。
- 前端：`typecheck`、`lint`、admin-upstream vitest。
- 跨仓库：`sdkwork-models` 的 `pricing_resolver` + planner 用例。

## 9. 交付顺序

`debt-audit` → `design-final` → `db-layer` → `routing-billing` → `api-layer` → `ui-layer` → `regression`


## 10. 实施状态（已落地）

全部十层均已实施并通过验证。系统尚未上线，本次改造不保留任何兼容分支。

| 层 | 状态 | 验证 |
| --- | --- | --- |
| 数据库注册表与基线 | 完成 | `schema_compiler --check` = current；`check-database-framework-standard` 通过 |
| 领域支持范围判定 | 完成 | `account_group_support` 9 cases |
| 计费分层（进价归账号） | 完成（跨 `sdkwork-models`） | catalog 136 cases |
| 模型 → 候选分组索引 | 完成 | 路由与选路用例 |
| 选路接入候选集 | 完成 | `model_group_catalog` 8 cases |
| 存储层 DTO / SQL | 完成 | 编译 + 路由套件 |
| backend-api 字段与预览接口 | 完成 | backend-api 37 cases |
| 契约重生成（manifest / OpenAPI） | 完成 | 两项 `--check` 均 current |
| SDK 重生成 + dist 重建 | 完成 | 286 files；`initializationPreview` 可用 |
| PC 管理端界面 | 完成 | typecheck 0 错、lint 通过、admin-upstream 29 cases |

### 10.4 2026-12-04：白名单成为唯一允许清单

| 层 | 变更 | 验证 |
| --- | --- | --- |
| 后端 | 新建分组默认 `groupType=llm`（`DEFAULT_GROUP_TYPE`）；`initialization_preview` 接受 `groupType` 并按其模态过滤候选模型 | `cargo test -p sdkwork-routes-cloudrouter-backend-api --lib` = **49 passed**（含 5 个新增模态用例） |
| 契约 | `UpstreamAccountGroupInitializationPreviewRequest.groupType` 新增（optional，enum 七值） | `api_contract_manifest --check` / `cloudrouter_openapi_generator --check` = current |
| SDK | 后端 TypeScript SDK 重生成（284 files）；`groupType` 为强类型 | `build-runtime.mjs` 成功产出 `dist` |
| 前端 | 删除 `AccountGroupSupportEditor`；「允许模型」页签只留白名单；选 vendor 自动填充该类型下全部模型；`datalist` 补全 + 「全选」；分组类型默认 `llm` 且可切换重过滤；`supportedVendors/supportedModels` 由白名单派生 | `typecheck` admin-upstream **0 diagnostics**；`check-i18n-standard` passed |
| 校验 | — | `check-api-operation-patterns` / `check-api-response-envelope` 均 passed |

已删除的技术债（不留兼容）：

| 曾存在的字段 | 去向 |
| --- | --- |
| `ai_upstream_account_group.cost_multiplier` | 删除；进价只由 `ai_upstream_account.contract_cost_multiplier` 决定 |
| `ai_upstream_account_group.vendor_code`（单值） | 删除；由 `supported_vendors` 集合取代 |
| `ai_upstream_account_group_member.cost_multiplier_override` | 删除；成员绑定只剩路由属性 |
| `UpstreamAccountGroupBinding.cost_multiplier_override`（`sdkwork-models`） | 删除 |
| `ResolvedModelPrice.account_group_cost_multiplier` | 删除；售价侧本就只读分组 |
| `matchesMultiplierRange` 的成本维度 | 删除；分组不再有成本倍率 |

### 10.5 2026-12-12：术语统一为「支持模型」与双向单源派生（取代 10.4 的命名口径）

10.4 的「白名单」只是当时对支持模型清单的旧称呼，现废止该叫法：

| 面 | 变更 |
| --- | --- |
| 命名 | 分组允许侧统一称「支持模型」（`supported_models`），不再称白名单；管理端页签、编辑器（`ModelSupportEditor`）、i18n 键（`accountGroup.supportedModels.*`）与价格页筛选口径同步。禁止侧仍称禁止模型（黑名单），是独立硬禁止。 |
| backend-api | 创建/更新命令以支持模型清单为单源：`modelWhitelist` 或 `supportedModels` 任一给出清单时，`supported_*` 与访问允许条目都由它派生（此前只写 `supportedModels` 时访问控制不跟随）；两者皆缺时保持既有声明，整 vendor-only 声明不变。 |
| wire 兼容 | `modelWhitelist` 字段名保留为历史名称与 `supportedModels` 同值提交，语义已统一为支持模型清单；后续如需删除该历史字段名，须走契约变更与 SDK 重生成（不在本次范围）。 |
| 路由 | 分组只中转其支持模型清单内的模型：候选池由支持范围索引收窄、选号前由支持模型/禁止模型硬门禁复核（`ROUTING-MODEL-ACCESS.md` §8 第 24 项）。 |

### 10.1 顺带修复的既有技术债

重新生成基线时暴露了两处「生成产物被手工打补丁」的隐患，均已改为正式声明：

- `ai_metering_usage_ledger_link` 从未进入 schema 注册表；
- payment-reconciliation 的 3 张表从未登记，靠手工追加维持在生成的基线里。

两者的共同后果是：任何人重新生成基线，这些表都会静默消失，全新安装随即在用量结算或对账首次读取时失败。
现在它们都在 `docs/schema-registry/tables/` 下有正式定义，基线可无损重新生成。

### 10.2 选路的回退语义（实现要点）

`narrow_candidates_to_declared_support` 只在**有候选分组声明了支持范围**时才收窄。
「没人声明」与「声明了但不含该模型」必须区分：前者保持原有路由，后者才排除该分组。
若把两者合并，一次误配的 vendor 列表会静默抹掉它没列出的模型。

### 10.3 计费不变量

`planner` 的 `effective_cost_multiplier` 现在直接等于 `contract_cost_multiplier`；
`pricing_resolver` 不再读取分组倍率或成员覆盖作为进价。因此：

> 同一分组、同一模型，无论落到哪个账号，客户应付金额逐字节相同；只有毛利随账号进价变化。

采购侧的任何缺失（无上游成本价、无绑定）都只让毛利不可算，不再让定价整体失败。

## 11. 契约与 SDK 的重生成流程

`tools/cloudrouter_openapi_generator.py`、`tools/api_contract_manifest.py` 均为 Python 工具。
本机曾因 WindowsApps 的 `python.exe` 是 0 字节占位而无法运行，已改用独立安装的
Python 3.13（`%LOCALAPPDATA%\Programs\Python\Python313`）。

**注意**：`PATH` 中损坏的 WindowsApps stub 优先于真实解释器，调用时建议显式指定，
或为 SDK 生成器设置 `PYTHON_BIN`：

```bash
python -B -m tools.api_contract_manifest --root .
python -B -m tools.cloudrouter_openapi_generator --root .
PYTHON_BIN=<real-python> node sdks/cloudrouter-backend-sdk/bin/generate-sdk.mjs --language typescript
node sdks/cloudrouter-backend-sdk/cloudrouter-backend-sdk-typescript/custom/build-runtime.mjs
pnpm --dir apps/sdkwork-cloudrouter-pc typecheck
```

**契约条目的前提**：`frontend-field-contracts.yaml` 里的 operation 只有当
`source` 指向的前端源码真的存在该调用时，才会被 manifest 扫描器收录。
先写服务方法、再写契约，否则条目会被静默丢弃。

**生成产物不得手工修改**。本次改造中一处手工编辑曾误删分组 `tags` 字段，
重新生成 SDK 后立刻被 `typecheck` 捕获——这正是保持生成链路可信的价值。
