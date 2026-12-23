# 模型路由与分组模型访问规则（Cloud Router）

适用：`/admin/upstream/account-groups` 分组模型配置、OpenAI 兼容 `/v1/*` 与 provider-native 媒体路由。
本文描述**实际代码路径**，不是设计草案；对应实现见文件末尾索引。

## 1. 一次请求的完整路由流程

```text
请求
 │
  ├─1. 认证与主体
  │    API Key / Auth Token → tenant / organization / api_key / 默认分组
  │    登录作用域由服务端从已验证凭据解析：TENANT → organization_id=0；
  │    ORGANIZATION → 该组织自身 id（不得回退到 0 或其他组织）
 │
  ├─2. 选择账号分组候选列表
  │    ① 请求头显式分组覆盖（只在 API Key 已绑定分组内收窄）
  │    ② API Key 的多条 route 绑定：按 priority 升序 → weight 降序组成候选列表
  │    ③ 会话默认分组：按 modality 命中的 is_default → 混合默认 → code=default → 唯一分组
  │    （以上按运行时解析的 organization_id 精确过滤：0 只匹配租户级分组，
  │     正数只匹配该组织分组；多组且无匹配时 fail closed）
 │
 ├─3. 解析模型身份
 │    请求模型（可为别名/冒号/斜杠 wire 写法）
 │      → 模型映射规则 → catalog key（vendor/model）
 │      → vendor code、规范裸模型名、全部可匹配拼写
 │    两段式：先按 vendor/model 目录键；无路由时按裸模型 ID 唯一回退
 │
  ├─4. 模型优先的分组筛选（模型 → 支持该模型的分组列表）
  │    对候选列表逐个分组判定，判定顺序即下面的 4.1 → 4.3：
  │    4.1 禁止模型（黑名单）：vendor + model 命中 → 淘汰该分组（原因 blacklist）
  │    4.2 支持模型：非空且未覆盖 → 淘汰该分组（原因 whitelist，历史原因码）
  │    4.3 支持范围 supported_vendors / supported_models：
  │        未声明范围 → 该分组保留；
  │        已声明且模型不在范围内 → 淘汰该分组（原因 support_scope）
  │    仍有分组保留 → 只在这些分组里继续第 5 步（顺序不变）；
  │    全部被淘汰 → 403 model_forbidden，报最强原因（禁止模型 > 支持模型 > 支持范围）
 │
  ├─5. 路由规划（selector / planner，只在第 4 步保留下来的分组里）
 │    分组账号绑定 → 模型上游路由 / 账号路由
 │    → 账号可调用性（base_url + 凭据 + 健康）
 │    → 定价门禁（所需计量单位必须能解析出价格）
 │    → 路由策略排序 + fallback 截断 → 候选账号序列
 │
  ├─6. 候选过滤链（账号解析阶段，所有路径共用）
  │    ModelAccessFilter：
  │      分组级禁止模型/支持模型/支持范围 → 整单拒绝（第 4 步已保证选中分组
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

> **2026-12-04 起**：分组表单只提供 **支持模型** 与 **禁止模型（黑名单）**
> 两个清单。「支持范围」不再单独编辑，而是**由支持模型派生**后随分组保存（
> `supportedVendors = 支持模型里的 vendor 集合`，`supportedModels = 支持模型条目`）。
> 因此对运营而言「这个分组卖什么」只有一个入口；`supported_*` 列保留为路由
> 索引与价格页签输入，不作为第二个人工配置面。
> **2026-12-12 起术语统一**：分组允许侧一律称「支持模型」（不再称白名单）；
> wire 字段 `modelWhitelist` 是同一份支持模型清单的历史字段名，与
> `supportedModels` 为同一声明的两种入参，服务端以支持模型清单为单源派生
> 供应范围并写入访问允许条目（双向同源，见 §8 第 18 项）。

| 配置 | 存储 | 语义 | 命中效果 |
| --- | --- | --- | --- |
| 支持模型（`modelWhitelist` 历史字段名 / `supportedModels`） | `ai_model_access_policy`（scope=account_group, allow）+ `ai_upstream_account_group.supported_*` | 分组唯一的允许侧声明（就叫支持模型），非空时分组只中转清单内模型；**保存时单源派生供应范围与访问允许条目** | 未覆盖 → 403 |
| `modelBlacklist`（禁止模型） | `ai_model_access_policy`（scope=account_group, deny） | 禁止整个分组访问；空 `models` = 禁该厂商全部模型 | 403，禁止优先 |
| `supportedVendors` / `supportedModels` | `ai_upstream_account_group.supported_*` | 由支持模型派生的供应声明，驱动「模型→候选分组」索引；空 = 不限制 | 声明外模型不派发到该分组 |

供应商级、账号级各有独立黑白名单（scope=supplier / account），粒度：
`account > supplier > group`；供应商/账号命中只淘汰该候选，故障转移仍可落到其它账号。

**支持范围 vs 禁止**：支持范围是“供应声明”，未配置时不影响历史行为；一旦配置，
固定分组不再派发范围外模型。禁止是安全边界，禁止模型永远优先于支持模型与支持范围。
自 2026-12-04 起两者在 UI 上合一（支持模型派生支持范围），但**路由语义并未合并**：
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

- `/v1/vendors`（分组作用域模型列表）：先过滤分组禁止模型/支持模型，再过滤支持范围；
  只展示“可达 + 允许 + 在供应范围内”的模型。
- Auth Token 模型列表：`narrow_candidates_to_declared_support` 使用同一份支持范围判定。
- 管理端分组列表「模型范围」列：以**支持模型**为准汇总支持的
  厂商/模型数与「全部模型」条目，旧数据只写了 `supported_*` 镜像时才回退到镜像；
  同时显示禁止条数。配置入口是分组编辑弹窗的「支持模型」页签——按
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
| 组织登录（`organization_id > 0`）没有可用的组织范围分组 | 503 `organization_account_group_unavailable`（message 含组织 id、能力/模型与配置指引） |
| TENANT 登录（`organization_id = 0`）没有可用的租户级分组 | 503 `account_group_unavailable`（message 含 `organization_id=0` 与配置指引） |
| 组织登录选中的分组缺少账号/账号不可调用/资源未授权 | 503 `upstream_route_not_available`，message 追加组织 scope 与分组原因 |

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

## 8. 2026-12-10 回归检查与打磨

对 §1 链路逐条回归后修复的偏差（均有测试钉住）：

1. **SQL 目录的「模型 → 分组」索引漏查厂商索引**：`supported_groups_by_vendor`
   已构建却从未被查询，整厂商声明（`supported_vendors` 无模型条目、或
   `models: []` 条目）的分组在会话路径的收窄中被误排除（结果为空 → 503）。
   现厂商索引只收录**整厂商**声明（被模型条目收窄的厂商不进厂商索引，
   否则厂商级查询会把未声明模型放进候选池），查询按目录键的厂商段咨询它。
2. **声明拼写敏感**：运营按目录键 `openai/gpt-4o` 配置、请求以裸名 `gpt-4o`
   到达（反之亦然）时，内存目录与 SQL 索引均不命中，与 API Key 路径的
   「全部拼写」判定分叉。现 `lists_model` 在同厂商条目内按裸段等价匹配，
   SQL 索引同时登记原写法、裸段与目录键，三条路径同口径。
3. **显式选组被绑定列表重建丢弃**：`x-sdkwork-account-group` 头部覆盖把
   目标组写进上下文，但选路器重建 API Key 绑定上下文时只按绑定优先级
   排序，头部选组形同虚设。现选定组（与 Key 默认组不同）提前到候选列表
   首位，其余绑定保持优先级作故障转移；普通流量（上下文组即默认组）
   不插队，绑定优先级序不变。路由解释接口同受其益。
4. **厂商解析缺口**：分组筛选与 sticky 校验只从目录键取厂商，目录键不在
   目录（如 provider-native 预置键）时厂商为 `None`，黑名单条目永远不
   命中。现在三处（选路筛选、过滤链、sticky）共用
   `resolve_model_vendor_code`：目录键 → 请求名唯一解析 → 键前缀。
5. **会话路径错误语义**：可达分组存在但全部未声明该模型时，此前选组返回
   空 → 503「没有默认分组」。现直接返回 403 `model_forbidden`，与 API Key
   路径一致；目录无可用路由仍回退默认组让规划报精确缺口。
6. **服务端派生强制执行**：支持模型派生支持范围此前只是控制台约定，直接调
   API 可写出互相矛盾的两份声明被路由同时执行。现后端在请求显式携带
   `modelWhitelist` 时从其派生 `supportedVendors`/`supportedModels`
   （创建与更新同口径）；未携带时保持显式 `supported_*` 语义（2026-12-12 起
   只写 `supportedModels` 也单源派生访问允许条目，见第 24 项）。
7. **筛选重复解析与会话候选重算**：模型拼写集与厂商代码改为请求级一次
   提取后逐组复用；`model_supported_group_ids` 的可调用路由按分组分桶
   一次计算，不再逐组重扫全量路由。
8. **管理端显式性**：分组列表「模型范围」列展示厂商代码（并集，超 3 个
   折叠）；「价格」页签的模型条目改为跟随白名单当前编辑实时派生，此前是
   打开弹窗时的初始快照，增删模型后切页签仍见旧条目。

同日第二轮回归（B1–B6）修复：

9. **展示面查支持范围**（B1）：模型分组索引预计算每组支持声明，
   `group_supports_model` 增加支持范围判定——`/v1/models/{id}/groups`、
   `/v1/vendors` 的分组列表与控制台默认标记不再列出声明不支持该模型的组。
10. **故障转移候选组身份**（B2）：账号路由的 failover 候选此前误标凭据
    主体组（默认组），多绑定入选组≠默认组时过滤链按错组复核可整单误拒，
    且故障转移计价按错组归属。现与主候选同用入选组（端到端测试钉住）。
11. **快照指纹补四表**（B3）：`load_routing_config_version` 补
    `ai_upstream_account_group`、`ai_model_access_policy`、
    `ai_user_account_group_route`、`cloudrouter_group_resource_price` 的
    `MAX(updated_at)` 片段；app 端设置用户路由规则的写事务补 bump
    `ai_config_version`，规则在下一次探测（默认 5s）内对路由生效。
12. **删最后一个模型不再静默翻转**（B4）：白名单卡片删模型 chip 在仅剩
    一条时禁用——清空条目即「该厂商全部模型」，须走显式的「允许全部」。
13. **预览合并语义**（B5）：`initialization_preview` 对已有条目的厂商
    原样返回（删除不复活、整厂商不展开），目录只为新厂商初始化；目录
    拉取分页拉全，不再受单页 200 截断。
14. **无模型名时以定价模型兜底筛选**（B6）：账号路由与过滤链在
    `requested_model` 缺失、但定价目录键已解析出模型时以其模型段筛选，
    不再整体跳过分组门禁；多组失败报错保留首组（最高优先级）原因；
    绑定全部解析失败回退时写 warn 留痕。
15. **停用分组的快照绑定残留**（第三轮）：`load_upstream_account_routes`
    的成员绑定与账号存在性子查询未 join 分组状态，停用组的绑定仍进快照
    （仅靠选路时组不存在才失败，报错含糊）。现两处子查询均 join
    `ai_upstream_account_group` 且要求 `status = 1`；App 端分组列表
    查询补 `g.status = 1`，停用组不再出现在选择面。
16. **指纹再补两表**（第三轮）：`ai_model_video_profile`、
    `ai_model_api_endpoint` 的 `MAX(updated_at)` 片段补入路由指纹，
    至此快照全部源表均在指纹覆盖内（兜底全量刷新仍保留）。
17. **通用黑白名单编辑器的整厂商语义显式化**（第三轮）：
    `ModelAccessListEditor` 在选中供应商且模型为空时显示「留空 = 整厂商」
    警告（此前仅供应商侧占位符提及，分组侧完全缺失）；同时补齐分组侧
    access 命名空间缺失的 vendor/models/empty 等键（此前界面会显示键名）。
18. **会话选组先应用模型映射**（第四轮）：Auth Token 渠道此前按未映射
    的请求名解析目录模型，仅存在于映射规则中的别名会选错组（单选组无
    处可换，派发时才对映射目标报禁止）。现会话选组（可达计算、规则键、
    厂商集合）与 `/v1/models/{id}` 查询统一走
    `resolve_effective_catalog_model`（全局映射→厂商映射，与运行时派发
    同序），无映射时回退原名解析。
19. **Invocation 路径的映射上下文错位**（第五轮）：模型候选的账号级映射
    解析此前用凭据主体（默认）组做分组上下文，且缺供应商/端点维度——
    多绑定入选组≠默认组时按错组解析映射、按供应商/端点绑定的规则永不
    命中。现与 openai_runtime 路径同口径：组取入选组，并补供应商/端点。
20. **路由解释显式首选组**（第五轮）：选路查询新增 `preferred_group_id`，
    路由解释显式填路径组（即使恰为 Key 默认组也提前），不再靠与默认组
    的启发式差异识别；普通流量不设此字段，绑定优先级序不变。
21. **标签字典删除后的分组保存兼容与价格草稿收敛**（第五轮）：更新分组
    时已挂标签（字典已删/退役）继续通过子集校验，不再 forced 先摘标签；
    白名单收窄时同步裁剪对应价格草稿并标脏，避免不可达价格行静默留存。
22. **商业交付门禁收口**（第六轮）：usage-logs 测试对齐现行信封
    （`data.items`）与错误码 `50001`（处理器线码同步）；mock 派发用例
    显式设定测试环境并恢复；sticky 失效用例消除等权随机 flaky
    （被测账号降优先级）；流式中继错误体改按 `error_body_bytes` 附件
    断言；公开操作数随 recharge 四条新操作漂移至 224（金样已刷新，
    可售计数 218/224）；生成 schema 按注册表物化与基线对齐。
23. **模态口径双渠道不一致是设计**（确认项）：模态范围
    （`group_type`/`modalities`）只约束会话渠道的选组（头部/用户规则/
    默认组都要求组服务该模态），API Key 渠道只看黑白名单+支持范围。
    理由：绑定是运营的显式路由配置、支持模型是精确声明，粗粒度模态不应
    否决显式绑定；会话渠道的模态池语义服务于「为用户挑默认池」。支持模型
    才是跨渠道一致的硬约束，两渠道结论以支持模型/支持范围为准。
24. **支持模型单源与术语统一**（2026-12-12）：分组允许侧不再称白名单，
    统一称「支持模型」；`modelWhitelist`（历史字段名）与 `supportedModels`
    是同一份清单的两种入参，backend-api 创建/更新改为**双向单源派生**——
    任一入参给出支持模型清单时，供应范围（`supported_*`）与路由访问允许
    条目都由这份清单派生（只写 `supportedModels` 不再留下访问控制放行
    的不一致镜像）；整 vendor-only 声明（只给 `supportedVendors`）保持原样。
    管理端编辑器、价格页与本文档口径同步（页签「支持模型」、编辑器
    `ModelSupportEditor`）；禁止模型（黑名单）仍是独立硬禁止，供应商/账号
   级黑白名单为各自访问控制语义，不在此次术语统一范围内。
25. **API 面快照刷新对齐路由指纹**（2026-12-23）：app runtime 快照刷新此前
    只监听 `cloudrouter_catalog_generation`，而该计数器只由价格表触发器递增；
    保存上游 API Key 只更新 `ai_config_version` / 凭据 `updated_at`，导致网关
    已经可路由但 `/pricing` 仍使用“无可用凭据”的旧成员快照。现 app 与网关
    共用 `load_routing_config_version` 全量路由指纹和共享
    `CatalogRefreshDecisionState`：指纹变化立即重载、探测失败回退重载、
    指纹不变时每 12 次探测兜底全量重载（按默认间隔约 3–12 分钟）。
    回归覆盖全部 28 张时间戳源表及 `ai_config_version`，任一写入都必须移动
    指纹；`postgres_pricing_catalog_loader` 集成测试同步补齐缺失的临时表，
    避免测试依赖相邻套件遗留的数据库对象。

## 9. 登录作用域与组织资源隔离（2026-12-17）

当前 SaaS 有 `TENANT` 与 `ORGANIZATION` 两类登录。作用域只从服务端验证过的凭据解析，
客户端不得通过路由、Host、请求字段或默认值指定租户/组织。

| 登录作用域 | 已验证凭据事实 | 解析后 `organization_id` | 可读取/路由的分组 |
| --- | --- | --- | --- |
| `TENANT` | `login_scope = "TENANT"`，组织缺省或 `0` | 哨兵 `0` | 仅 `organization_id = 0` 的租户级分组 |
| `ORGANIZATION` | `login_scope = "ORGANIZATION"`，组织 id 为正且绑定租户/用户成员关系 | 该组织 id | 仅 `organization_id` 等于该组织 id 的分组 |

- **分组精确归属**：`upstream_account_group_in_subject_scope` 要求分组的
  `organization_id` 与解析后的组织 id 完全相等。安装器写入的
  `organization_id = 0` 默认混合组（`default-group`）只服务 `TENANT` 登录，
  **不再是该租户所有组织的共享兜底**。`tenant_id = 0` 仅保留平台全局租户维度，
  不放大组织维度。
- **账号随组织分组受限**：路由快照的组成员子查询要求
  `member.organization_id = account.organization_id = group.organization_id`
  （`load_upstream_account_routes` SQL），所以组织登录选中的组织分组只能包含
  该组织拥有的账号。API Key 的绑定组解析与 `x-sdkwork-account-group` 覆盖同样
  按上述精确组织谓词过滤；绑定到 `organization_id = 0` 或其他组织的残留组对
  组织登录不可达。
- **不回退**：组织登录没有自己的分组、或分组不服务请求的能力/模型时，fail closed。
  不得回退到租户默认组、其他组织的组或任意第一个组。
- **租户全局 `0` 的回退边界**：`organization_id = 0` 是租户级全站共享桶（同一租户的
  所有用户共享），不是组织登录的默认数据，也不是仅属于 TENANT 登录的私有数据。按
  `API_SPEC.md` §10.4.2，组织登录默认禁止 `organization_id IN (:org, 0)`；只有支付、
  存储、短信、邮箱、模型定价、基础数据等在模块/API 契约中显式声明的白名单领域可以
  回退。**账号分组、上游账号、凭据、模型路由授权、成员、权限、配额等路由资源不在
  白名单内，绝不回退到 `0`。** 计费/模型定价读取仅可按声明回退，且不得扩大权限或授权。
- **会话与 API Key 同口径**：auth-token（会话）选组、API Key 绑定组解析、
  控制台模型分组目录共用同一作用域谓词；API Key 的归属组织视为该主体的等效
  作用域。`/v1/models` 例外：它返回 `sdkwork-models` 目录中所有 vendor 的模型
  （默认 `llm` 通道，媒体/embedding 通道需显式 `channel` 参数），并按 admin
  「模型管理」中启用/停用的模型（`ai_model.status`）过滤（数据库读取 + 15 分钟
  缓存，目录同步后主动失效；定时同步会保留 admin 的停用状态），不按调用方账号
  分组裁剪。IAM auth-token 通道还会
  拒绝 `login_scope` 与 `organization_id` 相互矛盾的凭据（40103 语义）。

### 9.1 客户端错误契约

- `/v1/*` 继续使用 OpenAI 兼容错误信封
  `{ "error": { "type", "code", "message" } }`（外部协议豁免，不套用 SDKWork
  `ProblemDetail`）；日志与 trace 只保留可关联的诊断信息。
- 组织登录无可用分组：HTTP `503`，`type = "server_error"`，
  `code = "organization_account_group_unavailable"`。message 明确写出
  `organization login scope`、请求能力（及已知时的模型），
  并指出需要为该组织配置组织范围分组，或把该组织的分组设为能力默认/配置模型路由规则；
  没有组织分组时同时提示租户级 `organization_id = 0` 分组不会被组织登录使用。
- `TENANT` 登录（`organization_id = 0`）无可用分组：HTTP `503`，
  `code = "account_group_unavailable"`；message 明确写出
  `tenant-level login scope` 与需要的租户级默认/混合组。
- 分组已解析但账号数据不足（组织分组没有绑定账号、账号不可调用、资源授权不覆盖、
  无可用定价候选）：HTTP `503`，沿用 `upstream_route_not_available`
  （或 `upstream_route_snapshot_empty`）等既有码；组织登录的 message 追加
  `; loginScope=ORGANIZATION`，并保留分组身份与具体原因。
- 客户端 message 不包含 `tenant_id` / `organization_id` / `api_key_id` / `user_id`
  等内部标识字段；解析后的组织 id 只进入服务端日志与 trace（既有脱敏契约）。
  客户端通过稳定的 `code`、登录作用域文案与分组身份获得足够明确的修复指引。
- 模型被分组/供应商/账号策略拒绝：HTTP `403`，`code = "model_forbidden"`，保持既有语义。
- 所有“组织相关数据不足”的场景必须返回上述明确错误，不得以空列表、200 成功或
  含糊的“服务暂不可用”掩盖；失败时不得跨组织读取、借用或自动创建无关资源。

### 9.2 回归验证（2026-12-17）

- `upstream_account_group_in_subject_scope` 单测：租户级分组只命中
  `organization_id = 0`；组织分组只命中自身组织；其他组织与租户级登录均 fail closed。
- auth-token 选组单测：组织登录不回退租户默认组、跨组织隔离、能力不匹配时给出
  `organization_account_group_unavailable` 与登录作用域/能力/数量；`TENANT` 登录只读
  `organization_id = 0` 分组；`x-sdkwork-account-group` 不能逃逸组织作用域。
- 路由快照 SQL 契约：成员与账号/分组的 `organization_id` 相等条件保持在快照查询内。
- 验证命令：`cargo test -p sdkwork-cloudrouter-router-service --lib upstream_account_group_selection`
  与 `cargo test -p sdkwork-cloudrouter-router-service --lib api::openai_auth_token`。

### 9.3 本仓库已声明的 `organization_id = 0` fallback（API_SPEC §10.4.2）

按 `API_SPEC.md` §10.4.2，只有支付、存储、短信、邮箱、模型定价、基础数据等白名单领域
可以在模块/API 契约显式声明后回退租户全局 `0`。本仓库路由相关声明：

- [organization-global-fallback.json](../../services/sdkwork-cloudrouter-router-service/specs/organization-global-fallback.json)
  （router-service）：仅 **model-pricing** 只读；覆盖模型价格、计费方案/规则/rate card
  读取与默认分组定价方案解析。解析顺序为组织自有 → 同租户 `organization_id = 0` →
  平台全局 `tenant_id = 0, organization_id = 0`，单次查询取一个最高优先级层级。
- [organization-global-fallback.json](../../crates/sdkwork-cloudrouter-edge-runtime/specs/organization-global-fallback.json)
  （edge-runtime）：仅 **model-pricing** 只读；覆盖网关 `settlementMode` / `chargeMode`
  的计费方案 metadata 读取。
- [organization-global-fallback.json](../../crates/sdkwork-cloudrouter-http/specs/organization-global-fallback.json)
  （sdkwork-cloudrouter-http）：仅 **base-data** 只读；覆盖部署作用域的 `stg_cors_policy`
  运行时策略读取（先读取部署租户作用域，缺失时才读取平台全局 `tenant_id = 0` 行）。
- 除以上声明外，管理分析、数据中心、监控、AI 能力集合（taxonomy/items/releases）、服务节点、
  仪表盘配置节点与模型限流的分组解析均已精确绑定解析后的组织 id；不再通过 SQL 的
  `OR organization_id = 0` / `organization_id IN (..., 0)` 扩大组织登录可见范围。
- 账号分组、上游账号、凭据、成员、权限、配额与账号路由选择 **没有** fallback 声明，
  继续按精确 `organization_id` fail closed。

## 10. 代码索引

- 分组选择：`services/sdkwork-cloudrouter-router-service/src/domain/upstream_account_group_selection.rs`
- 模型解析/拼写：`application/upstream_route_selector.rs`、`domain/model_request_alias.rs`
- 模型优先的分组筛选：`application/upstream_route_selector.rs`
  （`screen_model_supporting_contexts` / `group_model_rejection` /
  `resolve_model_vendor_code` / `route_contexts` 显式选组提前）
- 分组门禁判定原语：`application/upstream_route_selector.rs`（`account_group_support_rejection`）
- 过滤链：`application/invocation/routing_filter.rs`（`ModelAccessFilter`）
- sticky 校验：`application/invocation/route_planning.rs`（`sticky_route_invalid_reason`）
- 支持范围领域模型：`domain/account_group_support.rs`
- 目录读取：`infrastructure/sql/catalog.rs`、`infrastructure/in_memory_pricing_catalog.rs`
- 对外模型列表：`api/openai_vendors.rs`
- 会话选组与组织错误契约：`api/openai_auth_token.rs`、`application/route_selection_diagnostics.rs`
- IAM auth-token 作用域校验：`crates/sdkwork-cloudrouter-edge-runtime/src/iam_auth_token_authenticator.rs`
- 组织全局 fallback 声明：`services/sdkwork-cloudrouter-router-service/specs/organization-global-fallback.json`、
  `crates/sdkwork-cloudrouter-edge-runtime/specs/organization-global-fallback.json`
- 管理端：`apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudrouter-pc-admin-upstream/src/accountGroupsPage.tsx`
