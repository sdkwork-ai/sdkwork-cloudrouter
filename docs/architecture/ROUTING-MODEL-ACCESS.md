# 模型路由与分组模型访问规则（Cloud Router）

适用：`/admin/upstream/account-groups` 分组模型配置、OpenAI 兼容 `/v1/*` 与 provider-native 媒体路由。
本文描述**实际代码路径**，不是设计草案；对应实现见文件末尾索引。

## 1. 一次请求的完整路由流程

```text
请求
 │
 ├─1. 认证与主体
 │    API Key / Auth Token → tenant / organization / api_key / 默认分组
 │
  ├─2. 选择账号分组候选列表
  │    ① 请求头显式分组覆盖（只在 API Key 已绑定分组内收窄）
  │    ② API Key 的多条 route 绑定：按 priority 升序 → weight 降序组成候选列表
  │    ③ 会话默认分组：按 modality 命中的 is_default → 混合默认 → code=default → 唯一分组
  │    （以上均受 tenant/organization 作用域过滤；多组且无匹配时 fail closed）
 │
 ├─3. 解析模型身份
 │    请求模型（可为别名/冒号/斜杠 wire 写法）
 │      → 模型映射规则 → catalog key（vendor/model）
 │      → vendor code、规范裸模型名、全部可匹配拼写
 │    两段式：先按 vendor/model 目录键；无路由时按裸模型 ID 唯一回退
 │
  ├─4. 模型优先的分组筛选（模型 → 支持该模型的分组列表）
  │    对候选列表逐个分组判定，判定顺序即下面的 4.1 → 4.3：
  │    4.1 黑名单：vendor + model 命中 → 淘汰该分组（原因 blacklist）
  │    4.2 白名单：非空且未覆盖 → 淘汰该分组（原因 whitelist）
  │    4.3 支持范围 supported_vendors / supported_models：
  │        未声明范围 → 该分组保留；
  │        已声明且模型不在范围内 → 淘汰该分组（原因 support_scope）
  │    仍有分组保留 → 只在这些分组里继续第 5 步（顺序不变）；
  │    全部被淘汰 → 403 model_forbidden，报最强原因（黑名单 > 白名单 > 支持范围）
 │
  ├─5. 路由规划（selector / planner，只在第 4 步保留下来的分组里）
 │    分组账号绑定 → 模型上游路由 / 账号路由
 │    → 账号可调用性（base_url + 凭据 + 健康）
 │    → 定价门禁（所需计量单位必须能解析出价格）
 │    → 路由策略排序 + fallback 截断 → 候选账号序列
 │
  ├─6. 候选过滤链（账号解析阶段，所有路径共用）
  │    ModelAccessFilter：
  │      分组级黑名单/白名单/支持范围 → 整单拒绝（第 4 步已保证选中分组
  │      支持该模型，这里是同一条规则的兜底复核）
 │      供应商级黑名单/白名单 → 只淘汰该候选，保留其它供应商账号
 │      账号级黑名单/白名单   → 只淘汰该候选，保留其它账号
 │    HealthFilter → 不健康账号剔除
 │    EntitlementFilter → 资源授权不覆盖的账号剔除
 │    StickyRouteFilter → sticky 绑定失效则放弃固定账号
 │
 ├─7. 最终账号 + failover 序列
 │    首个候选为最终账号；其余候选按 fallback_mode 在 5xx/超时等场景重试
 │
 ├─8. 计费
 │    预检报价（同一次请求的 occurred_at）→ 派发 → 用量提取 → 结算
 │    （峰谷倍率接入见 PEAK-VALLEY-BILLING.md，Phase 2）
```

## 2. 模型列表的语义

> **2026-12-04 起**：分组表单只提供 **白名单（允许模型）** 与 **黑名单（禁止模型）**
> 两个清单。「支持范围」不再单独编辑，而是**由白名单派生**后随分组保存（
> `supportedVendors = 白名单里的 vendor 集合`，`supportedModels = 白名单条目`）。
> 因此对运营而言「这个分组卖什么」只有一个入口；`supported_*` 列保留为路由
> 索引与价格页签输入，不作为第二个人工配置面。

| 配置 | 存储 | 语义 | 命中效果 |
| --- | --- | --- | --- |
| `modelWhitelist` | `ai_model_access_policy`（scope=account_group, allow） | 分组唯一的「允许清单」，非空时只服务清单内模型；**保存时派生 `supported_*`** | 未覆盖 → 403 |
| `modelBlacklist` | `ai_model_access_policy`（scope=account_group, deny） | 禁止整个分组访问；空 `models` = 禁该厂商全部模型 | 403，黑名单优先 |
| `supportedVendors` / `supportedModels` | `ai_upstream_account_group.supported_*` | 由白名单派生的供应声明，驱动「模型→候选分组」索引；空 = 不限制 | 声明外模型不派发到该分组 |

供应商级、账号级各有独立黑白名单（scope=supplier / account），粒度：
`account > supplier > group`；供应商/账号命中只淘汰该候选，故障转移仍可落到其它账号。

**支持范围 vs 禁止**：支持范围是“供应声明”，未配置时不影响历史行为；一旦配置，
固定分组不再派发范围外模型。禁止是安全边界，黑名单永远优先于白名单与支持范围。
自 2026-12-04 起两者在 UI 上合一（白名单派生支持范围），但**路由语义并未合并**：
支持范围仍参与选组索引（`narrow_candidates_to_declared_support`）与价格页签。

## 3. 匹配规则细节

- **模型名**：按全部拼写匹配——原始请求名、分隔符归一化名、catalog key、规范裸模型名；
  大小写不敏感。避免 `anthropic:claude-opus-4.5` 绕过黑名单或被白名单误拒。
- **vendor**：大小写/空白不敏感；请求 vendor 未知时先按目录名唯一解析，解析失败才放弃
  规则判定（支持范围 fail-open，禁止列表 fail-closed 依据条目结构）。
- **空列表**：黑/白名单条目 `models: []` = 该 vendor 全部模型；支持范围条目 `models: []`
  = 该厂商全部模型；整组支持范围为空 = 不限制。
- **sticky 路由**：固定账号在派发前重新校验，分组黑/白名单、支持范围、供应商/账号黑名单、
  绑定关系、健康、可调用性、定价任一失效都会放弃 sticky，回退常规规划。

## 4. 对外可见性（与路由同源）

- `/v1/vendors`（分组作用域模型列表）：先过滤分组黑名单/白名单，再过滤支持范围；
  只展示“可达 + 允许 + 在供应范围内”的模型。
- Auth Token 模型列表：`narrow_candidates_to_declared_support` 使用同一份支持范围判定。
- 管理端分组列表「模型范围」列：以**白名单**（真正的访问控制）为准汇总允许的
  厂商/模型数与「全部模型」条目，旧数据只写了 `supported_*` 镜像时才回退到镜像；
  同时显示禁止条数。配置入口是分组编辑弹窗的「允许模型（白名单）」页签——按
  厂商逐条增删模型，空列表明确显示为「该厂商全部模型」，「禁止模型（黑名单）」
  是另一个页签。

## 5. 错误语义

| 场景 | 错误 |
| --- | --- |
| **全部**候选分组都用黑名单/白名单拒绝该模型 | `ModelForbidden`（403 `permission_error`，报最强原因） |
| **全部**候选分组都未声明该模型（支持范围） | `ModelForbidden`（403，message 指明 not declared） |
| 只有部分分组拒绝 | 不算错误：拒绝的分组被跳过，请求在保留的分组里继续路由 |
| 供应商/账号黑白名单淘汰全部候选 | `ModelForbidden`（403，message 指明 supplier/account） |
| 支持范围内但无可用账号/无价 | `UpstreamRouteUnavailable` / `PricingUnavailable` |
| sticky 失效 | 回退常规规划；常规规划再按上表报错 |

单分组请求（最常见的情况）在语义上与旧实现一致：唯一的分组拒绝该模型就是
整单 403。差别只出现在一个 API Key 绑定多个 route 分组时——旧实现会把
第一个分组的"不服务"当成整单拒绝，模型明明由第二个分组供应也会失败。

## 6. 历史审计修复的问题（2026-12-04）

1. **支持范围此前只影响目录展示，不影响路由**：selector、过滤链、sticky、`/v1/vendors`
   均未执行 `supported_models` 约束。现已统一按 `AccountGroupSupportScope` 判定。
2. **vendor 比较大小写敏感**：历史/混合大小写条目可能漏命中黑名单或误拒白名单。现统一
   `eq_ignore_ascii_case` + trim。
3. **provider-native 请求 vendor 解析缺失**：过滤上下文只从 catalog key 取 vendor，
   provider-native 路径在过滤时可能拿不到 key → 黑白名单失效。现按请求名唯一解析补全。
4. **供应商/账号级限制过度拒绝**：原实现命中一个候选就整单 403，即便同组其它账号可用。
   现改为淘汰该候选、保留故障转移；全部淘汰才 403。
5. **sticky 只校验分组黑白名单**：现补支持范围、供应商/账号黑名单、绑定/健康/定价校验。
6. **`/v1/vendors` 未过滤支持范围**：现与路由同源。

## 7. 2026-12-09 变更：模型优先的分组筛选

`UpstreamRouteSelector::select_model_route_plan` /
`select_account_route` 在进入账号路由之前，先执行
`screen_model_supporting_contexts`：

- 输入是 API Key 的 route 绑定列表（`route_contexts`），输出是**支持该模型
  的分组列表**，顺序沿用绑定优先级；
- 每个分组的判定收敛到一个纯函数 `group_model_rejection`（黑名单 →
  白名单 → 支持范围），返回结构化原因 `blacklist` / `whitelist` /
  `support_scope`；
- 分组不服务模型只淘汰该分组，不再短路整单；只有列表为空才返回
  `ModelForbidden`，并挑最强原因（黑名单 > 白名单 > 支持范围），错误里
  的分组身份来自真正拒绝的分组；
- 淘汰结论写入 debug 日志（`model-first account group screening excluded
  bound groups`，含每个分组的 `code#id=reason`），便于排查"为什么换了池"
  或"为什么被拒"；
- 无模型的 API 资源调用跳过该阶段，保持原分组顺序。

会话（Auth Token）路径本来就在选组阶段做模型收敛
（`model_supported_group_ids` + `narrow_candidates_to_declared_support`），
本次变更把同一口径补到 API Key 的多分组绑定路径上，两条路径结论一致。

## 8. 代码索引

- 分组选择：`services/sdkwork-cloudrouter-router-service/src/domain/upstream_account_group_selection.rs`
- 模型解析/拼写：`application/upstream_route_selector.rs`、`domain/model_request_alias.rs`
- 模型优先的分组筛选：`application/upstream_route_selector.rs`
  （`screen_model_supporting_contexts` / `group_model_rejection`）
- 分组门禁判定原语：`application/upstream_route_selector.rs`（`account_group_support_rejection`）
- 过滤链：`application/invocation/routing_filter.rs`（`ModelAccessFilter`）
- sticky 校验：`application/invocation/route_planning.rs`（`sticky_route_invalid_reason`）
- 支持范围领域模型：`domain/account_group_support.rs`
- 目录读取：`infrastructure/sql/catalog.rs`、`infrastructure/in_memory_pricing_catalog.rs`
- 对外模型列表：`api/openai_vendors.rs`
- 管理端：`apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudrouter-pc-admin-upstream/src/accountGroupsPage.tsx`
