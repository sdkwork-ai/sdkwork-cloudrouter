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
 ├─2. 选择账号分组（固定作用域）
 │    ① 请求头显式分组覆盖
 │    ② API Key 绑定的 default_account_group_id
 │    ③ 会话默认分组：按 modality 命中的 is_default → 混合默认 → code=default → 唯一分组
 │    （以上均受 tenant/organization 作用域过滤；多组且无匹配时 fail closed）
 │
 ├─3. 解析模型身份
 │    请求模型（可为别名/冒号/斜杠 wire 写法）
 │      → 模型映射规则 → catalog key（vendor/model）
 │      → vendor code、规范裸模型名、全部可匹配拼写
 │    两段式：先按 vendor/model 目录键；无路由时按裸模型 ID 唯一回退
 │
 ├─4. 分组级门禁（固定分组，硬拒绝）
 │    4.1 黑名单：vendor + model 命中 → 403 model_forbidden（黑名单优先）
 │    4.2 白名单：非空且未覆盖 → 403 model_forbidden
 │    4.3 支持范围 supported_vendors / supported_models：
 │        未声明范围 → 放行；
 │        已声明且模型不在范围内 → 403 model_forbidden（"not declared ... supported model list"）
 │
 ├─5. 路由规划（selector / planner）
 │    分组账号绑定 → 模型上游路由 / 账号路由
 │    → 账号可调用性（base_url + 凭据 + 健康）
 │    → 定价门禁（所需计量单位必须能解析出价格）
 │    → 路由策略排序 + fallback 截断 → 候选账号序列
 │
 ├─6. 候选过滤链（账号解析阶段，所有路径共用）
 │    ModelAccessFilter：
 │      分组级黑名单/白名单/支持范围 → 整单拒绝（作用域是分组）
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
- 管理端分组列表新增「模型范围」列：运行中（厂商/模型数）与禁止条数，配置入口为
  分组编辑弹窗「允许模型（白名单）/ 禁止模型（黑名单）」两个页签。

## 5. 错误语义

| 场景 | 错误 |
| --- | --- |
| 分组黑名单命中 / 白名单未覆盖 | `ModelForbidden`（403 `permission_error`） |
| 模型不在分组支持范围 | `ModelForbidden`（403，message 指明 not declared） |
| 供应商/账号黑白名单淘汰全部候选 | `ModelForbidden`（403，message 指明 supplier/account） |
| 支持范围内但无可用账号/无价 | `UpstreamRouteUnavailable` / `PricingUnavailable` |
| sticky 失效 | 回退常规规划；常规规划再按上表报错 |

## 6. 本次审计修复的问题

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

## 7. 代码索引

- 分组选择：`services/sdkwork-cloudrouter-router-service/src/domain/upstream_account_group_selection.rs`
- 模型解析/拼写：`application/upstream_route_selector.rs`、`domain/model_request_alias.rs`
- 分组门禁：`application/upstream_route_selector.rs`（`account_group_support_rejection`）
- 过滤链：`application/invocation/routing_filter.rs`（`ModelAccessFilter`）
- sticky 校验：`application/invocation/route_planning.rs`（`sticky_route_invalid_reason`）
- 支持范围领域模型：`domain/account_group_support.rs`
- 目录读取：`infrastructure/sql/catalog.rs`、`infrastructure/in_memory_pricing_catalog.rs`
- 对外模型列表：`api/openai_vendors.rs`
- 管理端：`apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudrouter-pc-admin-upstream/src/accountGroupsPage.tsx`
