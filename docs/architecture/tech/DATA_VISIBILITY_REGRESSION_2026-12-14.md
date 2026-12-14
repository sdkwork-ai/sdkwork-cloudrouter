# 目录角色可见性（千人千面）回归审查与完整逻辑方案

- 日期：2026-12-14
- 范围：专家（`sdkwork-agents`）、技能（`sdkwork-skills`）、插件（`sdkwork-plugins`）、连接器（`sdkwork-mcp` 的 MCP Server）、应用（`sdkwork-appstore` 的 Listing）
- 口径：本方案中的“千人千面”指 **同一租户内按服务端解析的 IAM 角色显示不同目录数据**，即 `DATA_VISIBILITY_POLICY` 的现行定义；不是推荐排序，也不是客户端按角色筛选。若产品要行为推荐，应作为独立能力叠加，不能改变这里的授权判定。
- 方法：基于当前各仓工作树做静态回归检查，核对了共享工具、IAM 主体投影、迁移、仓储 SQL、HTTP Handler、测试和 OpenAPI；本次未修改业务代码，也未声称全量测试通过。

> **修复实施状态（2026-12-14 晚）**：本报告第 7 节识别的各目录真实消费路径 P0/P1 缺陷已完成修复，并补齐了 Appstore 的 Rust 后端、OpenAPI/SDK、企业管理前端和回归测试。下文第 1–10 节保留为修复前审查基线；共享插件路由的跨 scope 兼容读面、Appstore 历史读面等剩余边界见第 11.3 节。

## 1. 结论

现有实现**不能按“五个目录都已实现千人千面”验收**。

| 目录 | Rust 后端实现度 | 当前结论 |
| --- | --- | --- |
| 专家 / Agents | 策略表、授予字段、策略接口、读路径均已有代码 | **有阻断缺陷**：专家读面把权限 Scope 当 IAM 角色；Agent 应用列表信任客户端 `role_codes` 且空角色会 fail-open；精选架/专家集合未执行自身授予 |
| 技能 / Skills | 策略表、规范授予表、策略接口、列表/详情/包内资源校验齐全 | **核心路径可用**；精选架未执行角色过滤，跨实例策略缓存不具备“立即生效”保证 |
| 插件 / Plugins | 策略表、规范授予表、策略接口、列表/详情/安装同步校验齐全 | **核心路径可用**；策略更新未失效缓存（同进程也会最多 30 秒 stale）；精选架、非角色可见范围下的总数有缺陷 |
| 连接器 / MCP | 策略表、规范授予表、策略接口、Server 列表/详情/子资源校验齐全 | **核心路径可用**；精选架未执行角色过滤，跨实例策略缓存最多 30 秒 stale |
| 应用 / Appstore | **无角色授予、无目录策略、无消费端角色过滤** | **未实现**；前端当前显示“不可用”是诚实状态，不能视为功能已完成 |

阻断问题集中在 Agent/专家目录，属于**越权可见和授权对象错误**，优先级高于 Appstore 缺口。

## 2. 目标逻辑

### 2.1 三个必须相互独立的概念

1. **受众范围（audience / visibility）**：`private`、`organization`、`tenant`、`public`，以及上下架状态、组织、所有者、地区、平台、购买/安装关系。决定数据在哪个业务范围出现。
2. **角色授予（role grants）**：某目录记录对哪些 IAM 角色可见。只做进一步收窄，不能扩大受众范围。
3. **权限 Scope（permission scope）**：如 `ai.agents.read`、`ai.agents.manage`，决定调用者可以执行什么管理/读取操作。它不能替代 IAM 角色，也不能用于目录可见性匹配。

目录消费者看到的集合应是：

```text
可访问集合 =
    tenant 隔离
  ∩ 生命周期/发布状态
  ∩ 受众范围（组织、所有者、visibility、地区/平台、购买/安装等）
  ∩ 查询条件（分类、关键词等）
  ∩ 角色可见性（仅当该目录的租户策略开启）
```

管理和所有者视图不受目录角色策略影响：管理员必须能看全量以配置授予；所有者必须能管理自己的记录。这里只讨论**消费端目录发现/读取**。

### 2.2 唯一判定式

设 `P` 为某租户某目录的 `role_restriction_enabled`：

- `P = false`：忽略角色授予，所有消费者看到同一份满足受众/状态/查询条件的数据。
- `P = true`：
  - 记录无角色授予（空列表）：所有角色可见，包括无角色调用者。
  - 记录有角色授予：仅当调用者的 IAM 角色集合与授予集合有交集时可见。
  - 调用者没有 IAM 角色：只能看到无角色授予的记录，**不能看到受限记录**。
  - 角色解析失败：按空角色处理，不能放宽。

判定式：

```text
visible =
  !P
  || grants is empty
  || viewerRoles ∩ grants ≠ ∅
```

SQL 等价形式（只有 `P=true` 时才把这段拼入；不能使用 `cardinality(:roles)=0 OR ...`）：

```sql
p.role_restricted = FALSE
OR EXISTS (
    SELECT 1
    FROM <catalog>_visibility_grant g
    WHERE g.tenant_id = p.tenant_id
      AND g.resource_id = p.id
      AND g.role_code = ANY($roles::text[])
)
```

空数组与 `EXISTS` 自然得到 false；`role_restricted = FALSE` 保证开放记录继续可见。角色码统一 `trim → lowercase → sort → dedupe`，SQL 和外层内存判断使用同一规则。

### 2.3 角色来源

- 只能来自已验证会话的 `WebRequestPrincipal.role_codes()`；该字段由 IAM 适配器从 `iam_role_binding` 解析并带短缓存。
- 不能来自 query、body、header、前端 Store、权限 Scope 或 JWT 客户端解码结果。
- App API 的 `role_codes` 查询参数不得参与安全判定。若保留，只能作为角色策略**已经执行后的可选收窄**，且空值不能取消策略过滤。
- 后端管理列表可以保留“按角色范围预览”的视图过滤，但该过滤器与消费端安全判定必须分开命名、分开类型、分开 SQL 函数。
- IAM 角色投影失败/为空时按空角色 fail-closed。角色变更按 IAM 适配器的 5 秒缓存上界传播，这一点应写入验收口径。

## 3. 数据模型（统一模板）

每个目录一份策略表、一份规范授予表，记录表保留冗余标记：

```sql
<catalog>_visibility_policy (
  tenant_id PRIMARY KEY,
  role_restriction_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  version BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL,
  updated_by BIGINT NOT NULL DEFAULT 0
)

<catalog>_visibility_grant (
  tenant_id,
  resource_id,
  role_code,
  created_at,
  PRIMARY KEY (tenant_id, resource_id, role_code)
)
-- 反向索引 (tenant_id, role_code, resource_id)

ALTER TABLE <catalog_record>
  ADD COLUMN role_restricted BOOLEAN NOT NULL DEFAULT FALSE;
```

约束：

- 无策略行按“关闭、版本 1”处理。
- `role_restricted` 必须与“该行是否存在授予”在同一事务维护；授予整体替换时先删后插再更新标记，失败整体回滚。
- 授予写入：空数组 = 清除全部授予、开放给所有角色；非空 = 规范化为 lowercase + 去重 + 排序，最多 64 个，校验目录的 role-code 字母表。
- 检索和删除都必须带 `tenant_id`；授予表不能跨租户按 `resource_id` 匹配。
- ID 类型遵从目录现有模型。Skills/Plugins/MCP/Agents 使用数值 Snowflake；Appstore 的表主键/租户是 TEXT，因此 Appstore 的 `tenant_id`、`listing_id` 必须使用 TEXT，不能照搬 BIGINT。
- Appstore 的 `storefront_visibility`、发布/审核/地区/平台等规则仍是独立前置条件，角色表不能替代它们。

## 4. 消费端执行规则

### 4.1 所有读取入口共用同一个判定

必须覆盖：列表、计数、搜索、详情、分类/聚合计数、推荐/榜单/首页、相似应用、开发者其他应用、编辑精选、精选架/集合、站内事件、搜索建议/热榜、安装/调用/下载入口。列表的 `totalItems`、`totalPages`、`hasMore` 必须由**同一过滤后的集合**计算，不能从租户全量状态表反推。

隐藏资源在详情/按 key 查询时返回与“不存在”相同的 404，避免通过 403/404 差异枚举受限记录。

### 4.2 精选架/集合是安全边界，不是纯展示

精选架本身存储了 `visibility` 和 `allowed_role_codes`，成员又可能是受限资源。必须同时检查：

1. 架子自身的角色策略（`P` 开启时）；
2. 每个成员资源自身的受众和角色策略；
3. 先过滤成员与架子，再计算架子的总数、分页和空状态；
4. 所有成员都不可见时不返回空架子，管理端保留原 curation 供编辑。

**当前缺口**：共享精选架查询`list_featured_shelves`不读取/不判断架子自身的 `allowed_role_codes` 和 `visibility`；平台 App API 只在 `scope=plugin` 时按插件可见性过滤成员，技能、MCP、专家 scope 甚至不解析成员资源。技能 App API 的精选读取仍直接返回全部 shelf；MCP 和专家精选读取同样如此；专家集合列表只过滤成员，不检查集合自己的授予。这会让受限架子标题、成员 key、甚至隐藏专家的标签泄漏给不该看到的角色。

### 4.3 子资源与动作

- Skills：`ensure_app_package_visible` 已被安装、技能包内 artifacts/capabilities 等路径复用，方向正确。
- MCP：`ensure_sub_resource_server_visible` 已被 tools/resources/prompts/调用等作用域路径复用，方向正确。
- Plugins：安装同步使用 viewer visibility，方向正确。
- 专家：团队详情会过滤成员，但团队自身可见性依赖错误角色来源；集合自身可见性缺失。
- Appstore：新安装、下载、`listings/{id}` 隐式访问都必须检查目录可见性。

**策略变化对已安装数据的影响**：目录角色限制控制“发现和新增安装”。用户自己的库/历史属于既有个人数据，不应因目录隐藏而被批量删除或无条件消失；但是隐藏后的再次安装、升级、下载必须重新校验。若产品要求连带禁止已安装项继续运行，需要单独的产品和安全决策，不能隐藏在目录过滤器里。

## 5. 缓存与生效

- **角色**：IAM 适配器已做 5 秒有界缓存；角色撤销/变更的最坏生效时间为 5 秒，解析失败为空角色。可以接受，但必须测试和写入 SLA。
- **策略**：应以数据库为唯一权威。策略读取是一次主键查询，最稳妥的实现是消费端每次读取，不做进程内长期缓存；或做共享失效（数据库版本/通知/集中缓存）。
- 现有的 30 秒进程内缓存只在同一进程写后主动失效时有效：
  - Skills：写路径 `update_visibility_policy` 会失效共享静态缓存，但多实例仍最多 stale 30 秒。
  - MCP：同上。
  - Plugins：App API 的静态缓存在 app crate；Backend API 的更新 Handler 没有任何失效调用，**同一进程也最多 stale 30 秒**。开启限制后受限插件仍会暂时外露。
  - Agents/专家：策略每请求查询；无策略 TTL 问题，但角色来源/查询过滤有问题。

开启角色限制是收紧操作，不能长时间继续按旧“关闭”状态放行。修复优先级：去掉策略缓存，或把缓存放进共享层并在所有写路径失效 + 用版本号做跨进程校验；不能只再加一个本地 invalidate。

## 6. 管理端与接口契约

统一管理接口（已有目录）：

| 目录 | 策略读取/更新接口 | 授予写入 |
| --- | --- | --- |
| 专家 / Agents | `GET/PUT /backend/v3/api/ai/agents/visibility_policy` | Agent/专家记录 `allowedRoleCodes`；专家团队 `PUT .../expert_teams/{teamId}/roles`；精选架 upsert |
| 技能 | `GET/PUT /backend/v3/api/skills/visibility_policy` | 技能包创建/更新 `allowedRoleCodes`；精选架 upsert |
| 插件 | `GET/PUT /backend/v3/api/plugins/visibility_policy` | 插件创建/更新 `allowedRoleCodes`；精选架 upsert |
| 连接器 | `GET/PUT /backend/v3/api/mcp/visibility_policy` | MCP Server 创建/更新 `allowedRoleCodes`；精选架 upsert |
| 应用 | **缺失，需新增** | **缺失，需新增** |

策略 DTO（沿用现有目录，版本号按 int64 线上字符串规则）：

```json
{
  "item": {
    "roleRestrictionEnabled": false,
    "version": "1",
    "updatedAt": "2026-12-14T00:00:00Z",
    "updatedBy": "0"
  }
}
```

更新请求 `{ "roleRestrictionEnabled": true, "expectedVersion": "1" }`；版本不匹配返回 409 `ProblemDetail`；成功后版本 +1。需要该目录的管理权限。

管理端列表必须返回 `allowedRoleCodes` 供“设置可见角色”回填。消费端不返回其他用户的授权配置；消费端只读自己的过滤结果。

### 6.1 Appstore 所需新契约

在 `sdkwork-appstore` 增加：

1. `appstore_listing_visibility_policy`（TEXT `tenant_id`）与 `appstore_listing_visibility_grant`（TEXT `tenant_id`、TEXT `listing_id`、`role_code`），listing 增加 `role_restricted BOOLEAN`。
2. 管理端：`GET/PUT /backend/v3/api/appstore/catalog/visibility_policy`（最终路径和 operationId 由该仓 OpenAPI 权威确认）。
3. 管理列表 projection 增加 `allowedRoleCodes`；新增或扩展现有 listing 可见性更新，推荐独立操作 `PUT /backend/v3/api/listings/{listingId}/role_grants`，请求 `{allowedRoleCodes, expectedVersion}`，避免把“店面上下架/可见性”和“角色授予”混成一次语义不清的写入；若复用现有 `listings.admin.visibility.update`，`allowedRoleCodes` 必须是可选、独立的字段。
4. App API 在 listing 的**所有发现/读取/推荐/安装入口**执行同一角色谓词。覆盖：首页、分类、集合、精选、榜单、listing search、推荐、最近更新、事件、搜索建议/热榜、listing 详情/相似/开发者其他/编辑精选、安装与下载入口。精选/集合返回前要过滤掉受限 listing，空集合按产品规则隐藏或保留但不泄露隐藏项。
5. 管理端仍返回全部 listing 和授予，用于治理；不因角色策略隐藏管理记录。
6. 更新 OpenAPI 权威，再通过 `sdkgen.js` 重生成 App SDK；前端只调用生成 SDK，不能本地拼过滤或手改生成产物。

## 7. 五个目录 Rust 实现核对

### 7.1 专家 / Agents（`sdkwork-agents`）

已有：

- `agent_visibility_policy` 策略表/API、`ai_agent.allowed_role_codes`、团队与精选架的角色字段；
- 专家读面、团队、集合、策略管理 Handler 都存在；
- 专家页面内部有 `ExpertViewer`、SQL 角色条件、角色码/条目上限校验。

当前**不可验收**：

1. **P0：把权限 Scope 当 IAM 角色。** `agent_request_context_from_web_request` 只写 `principal.scopes.permission_scope` 到 `AgentRequestContext.roles`，没有写 `principal.role_codes()`。`ExpertViewer` 从 `context.roles` 取角色，所以 `allowedRoleCodes=["org_finance"]` 会拿 `org_finance` 和管理员权限码（如 `ai.agents.read`）比较；真实登录用户即使有 `org_finance` 也可能看不到被授予的专家/团队，反之如果某个权限码碰巧等于角色码会产生错误匹配。单测直接 `with_roles(["org_finance"])`，走不到真实 Web 注入，掩盖了缺陷。
2. **P0：Agent 应用列表信任客户端 `role_codes`。** `AppListAgentsQueryParams` 仍接受 `role_codes`，`execute_list` 把它放进 `ListAgentsRequestDto`；只有租户策略开启时才加 SQL 条件，但这个条件匹配的“角色”是客户端传来的数组。调用者只要在 query 里写已授予角色就能看到受限 Agent，绕过登录角色的限制。后端管理列表可以做预览过滤，但 App API 不能把它当安全边界。
3. **P0：空角色 fail-open。** `SQL_LIST_AGENT` / `SQL_COUNT_AGENT` 的条件包含 `cardinality($roles::text[]) = 0 OR ...`。策略开启且调用者没有角色时，该条件把所有受限 Agent 也放出来；与 `DATA_VISIBILITY_POLICY` “无角色只看到开放记录”正好相反。现有真库测试只覆盖了非空角色 `["org_finance"]` / `["org_admin"]`，没有空数组用例。
4. **P1：精选架/集合自身授予未执行。** 专家集合列表只在成员上做 `viewer.visible`，没有判断 `collection.allowed_role_codes`；专家精选架读取直接返回 store 里的全部记录；共享精选架也没有按架子 grant 过滤。
5. **P2：角色比较未统一规范化。** `ExpertViewer.visible` 直接`role == code`，应复用共享 `VisibilityViewer` 的规范化与大小写不敏感比较，并测试 legacy 混合大小写记录。

需要修：把“权限 Scope”和“IAM 角色”在 `AgentRequestContext` 中拆成两个字段；App API 只使用服务端 `viewer_role_codes` 执行策略，管理员视图过滤另做类型；删除空数组放行分支；把专家/团队/集合/精选架都接到共享判定；用真实 `WebRequestPrincipal` 场景补测试。不能只改 SQL 或只改 role injection 其中一处。

### 7.2 技能 / Skills（`sdkwork-skills`）

已有：

- `skills_visibility_policy`、`skills_visibility_grant`、`role_restricted`；创建/更新写授予并维护标记；
- 策略 GET/PUT、乐观版本；App context 直接投影 `principal.role_codes()`；
- hub、marketplace 列表/详情、包内资源校验都走 `VisibilityFilter`；开放记录和空角色语义符合统一模板；
- 列表/计数大多把 predicate 放在 LIMIT 前，读模型有策略开启时的降级路径。

缺口：

- 精选架/共享 Featured 路由未按架子的 `allowed_role_codes`/visibility 过滤；技能 App API 的精选 helper 仍直接列全量。
- 策略缓存是 30 秒进程内缓存，跨实例只能靠 TTL；开启限制后不能保证立即生效。
- 需确认技能包的角色授予更新确实是记录版本/整体替换语义（当前已有 `allowedRoleCodes` 字段和仓储替换逻辑，应继续以测试约束避免局部更新误清空）。

### 7.3 插件 / Plugins（`sdkwork-plugins`）

已有：

- 策略/规范授予表、`role_restricted`、创建/更新/策略接口；
- 列表、详情、安装同步都接收 `VisibilityFilter`；App context 取 `principal.role_codes()`；角色为空时受限插件不可见，开放记录可见；
- 策略开启时总数回退到同一 predicate 的 COUNT，避免用全量 state。

缺口：

- **P1：策略缓存未失效。** 静态 cache 位于 app API，TTL 30 秒；Backend API 更新策略没有 invalidate。开启后最多 30 秒仍可能按旧 false 放行（同进程也一样）。
- **P1：精选架未按架子/成员完整过滤。** 共享 handler 仅对 `scope=plugin` 做成员检查，而且没过滤架子自身的角色授予/可见性；技能/MCP/专家 scope 直接返回。
- **P2：总数不一致（非角色策略路径）。** `plugin_catalog_state.item_count` 统计租户内所有目录可见插件，不包含组织/所有者受众范围。若没有关键词、分类或角色策略，页面会使用该 state 总数，但调用者的 organization/private scope 可能已隐藏部分 items，导致 `totalItems` 大于实际可见集合。应该按调用者受众范围计算总数，或把组织/所有者纳入 state key/降级条件。

### 7.4 连接器 / MCP（`sdkwork-mcp`）

已有：

- `mcp_visibility_policy`、`mcp_visibility_grant`、`role_restricted`、策略 API；
- App context 从 `principal.role_codes()` 取角色；Server 列表/详情走 `VisibilityFilter`；tools/resources/prompts/invoke 等子资源有 `ensure_sub_resource_server_visible` 父级门禁；
- 策略更新会失效共享静态 cache。

缺口：

- 精选架读取不按架子和成员的 Server 可见性过滤（MCP 专用 App route 和共享 Featured route 都存在）；MCP 精选不应只返回 curation key。
- 缓存跨实例最多 stale 30 秒；若采用多副本，需全局失效或去掉策略缓存。
- 确认“连接器目录条目”（`McpCatalogEntryRecord`）与“MCP Server”是两种模型：角色授予现落在 Server；如果消费端实际使用的是 `McpCatalogEntryRecord`，必须把它映射到同一个受控 Server 或另建授予，不能只过滤 Server 而让 catalog entry 绕过。

### 7.5 应用 / Appstore（`sdkwork-appstore`）

当前仓库中没有 `visibility_policy`、`role_restricted`、`allowed_role_codes`、`allowedRoleCodes` 的新目录合同；现有只有店面上架/状态与集合的 `audienceScope`。因此：

- 管理列表没有可回填/可写的角色授予；
- App API 的首页、搜索、推荐、榜单、详情等只按既有店面/受众条件过滤，没有 IAM 角色过滤；
- 不能通过“前端把不可用改成可编辑”来补齐，必须按第 6.1 节先做 Rust 表和契约；
- 现有专家 roster（`appstore_expert_catalog`）是另一条历史读面；若产品“专家”入口实际读它而不是 Agents 专家目录，需要同时补角色过滤。本文按 enterprise-admin 当前专家页使用 Agents 的情况划分。

## 8. 回归测试矩阵（每个目录都应有）

| 场景 | 期望 |
| --- | --- |
| 策略关闭，管理员关/开授予 | 角色 A/B/无角色看到同一发布集合；授予可保存但不生效 |
| 策略开启，无角色 | 只返回无授予记录；受限记录列表无、详情 404、计数不计 |
| 策略开启，角色无交集 | 同上 |
| 策略开启，角色有交集 | 返回开放记录 + 交集记录，分页计数准确 |
| App query 伪造 `role_codes` | 不改变结果（尤其 Agents 必须反例测试） |
| 权限 Scope 与 IAM 角色不同 | 专家读面按 IAM 角色判定，不按 permission scope |
| 角色变更 | 在 IAM 5 秒上界内生效；解析失败 fail-closed |
| 策略开启/关闭 | 同实例立即生效；多实例按既定 SLA 不出现长期外露 |
| 精选架自身受限 / 成员受限 | 授权角色可见；其他角色看不到架子标题、成员 key 和总数；空成员架不泄漏 |
| 跨租户授予 | 不能匹配其他租户资源 |
| 管理视图 | 管理/所有者能看到全部，能回填授予，不显示成消费端过滤 |
| 总数 | items、`totalItems`、`totalPages`、`hasMore` 都来自同一过滤后集合 |
| 子资源/安装/调用 | 父资源不可见时，隐藏与不存在同语义；不可通过子资源或 ID 直达 |
| DTO | 授予码上限/格式/去重/大小写；版本冲突返回 409；int64 版本线上为十进制字符串 |

必须使用真实 PostgreSQL 跑一次 SQL 契约，尤其是 Agents 的空角色场景和精选架；纯内存 `InMemory*` 或直接 `with_roles` 的测试不能替代 Web 主体注入测试。当前 Agents 测试使用 `AgentRequestContext::new(...).with_roles(["org_finance"])`，不能证明生产行为正确。

## 9. 推荐实施顺序

1. **先堵 Agents 漏洞**：拆开权限 Scope 与 IAM Viewer Roles；App 列表改服务端角色；移除空数组放行；加真实 Principal 注入测试。此步完成前不要对租户开启 Agents 目录策略。
2. **统一并修复精选架**：为五个目录的 shelf/collection 查询增加自身 + 成员双重过滤；共享 Featured 路由不能只用 `scope=plugin` 特殊判断；修正专家集合。
3. **修策略缓存**：Plugins 写路径必须失效/移除缓存；对 Skills/MCP 的多实例策略选择统一方案（无缓存或 DB version/共享失效）。
4. **补插件总数**：让 state 总数字典包含调用者受众范围，或在存在组织/私有行时强制按过滤集合 COUNT。
5. **实现 Appstore Rust 合同**：迁移 → 仓储 → 策略/授予接口 → 消费端所有入口 → OpenAPI/SDK → 前端切回共享 picker。
6. **回归和发布**：按第 8 节矩阵跑真库 + HTTP/SDK 合同测试；确认五目录的 `policy=false/true`、`roles=[]/交集/无交集`、伪造 query、shelf/collection、子资源和多实例失效全部通过后再宣称“五个目录千人千面”。

## 10. 关键证据索引

- 共享语义：`sdkwork-utils/packages/sdkwork-utils-rust/src/data_visibility.rs`（判定式、空角色语义）；`.../src/catalog_view.rs`（历史“空角色=all data”的视图过滤语义）。
- IAM 主体：`sdkwork-web-framework/crates/sdkwork-web-core/src/request_context.rs:215-226,395-401`；`sdkwork-iam/crates/sdkwork-iam-web-adapter/src/viewer_roles.rs:83-124`。
- Agents：
  - `sdkwork-agents/crates/sdkwork-routes-agents-http-shared/src/web_bootstrap.rs:364-383`（`permission_scope` 被写入 `roles`）。
  - `.../sdkwork-intelligence-agents-service/src/http.rs:5289-5299,7084-7105,15088-15142`（App 接受并传递客户端 `role_codes`）。
  - `.../src/persistence/sql.rs:8,23`（空 viewer role fail-open）。
  - `.../src/http/expert_catalog.rs:393-479,571-629,694-774,784-846,1199-1218`（专家角色来源、集合/精选过滤缺口）。
  - `.../src/http.rs:21171-21174,21295-21315`（测试直接注入角色码掩盖真实主体问题）。
- 技能：`sdkwork-skills/crates/sdkwork-intelligence-skills-repository-sqlx/src/postgres.rs:1129-1243`；`sdkwork-routes-skills-common/src/service_ops.rs:50-76,132-239,368-391,668-692`。
- 插件：`sdkwork-plugins/crates/sdkwork-routes-plugins-app-api/src/handlers.rs:14-40,83-113`；`sdkwork-plugins/crates/sdkwork-routes-plugins-backend-api/src/lib.rs:355-408`；`sdkwork-plugins/crates/sdkwork-intelligence-plugins-repository-sqlx/src/postgres.rs:303-323,420-489,1209-1293`。
- MCP：`sdkwork-mcp/crates/sdkwork-routes-mcp-shared/src/service_ops.rs:222-255,398-424,851-921`；`sdkwork-routes-mcp-app-api/src/lib.rs:832-857`；`sdkwork-routes-mcp-shared/src/service_ops.rs:257-296`（子资源门禁）。
- Appstore：`sdkwork-appstore/database/ddl/baseline/postgres/0001_appstore_baseline.sql:233-271`（TEXT id/tenant 的 listing 模型）；`sdkwork-appstore/apis` 与迁移无角色可见性合同；`sdkwork-enterprise-admin/docs/engineering/reviews/REVIEW-20261214-catalog-role-visibility-design.md:103-122`（已记录 Appstore 缺口）。
- 现有设计文档：`docs/architecture/tech/DATA_VISIBILITY_POLICY.md`。

## 11. 修复交付记录（2026-12-14）

### 11.1 已完成的代码修复

| 仓库 / 模块 | 修复内容 |
| --- | --- |
| `sdkwork-agents` | `AgentRequestContext` 拆分权限 Scope 与 IAM `viewer_role_codes`；真实 Web 注入只从 `WebRequestPrincipal.role_codes()` 取可见性角色。App 列表移除客户端 `role_codes`，消费 SQL 分离管理角色预览与安全策略判定，移除了空角色 `cardinality(...)=0` fail-open。专家 divisions/experts/teams/collections/featured shelves 统一按服务端角色与共享规范化匹配；集合/架子执行自身和成员双重授予。生成 App SDK 同步移除客户端角色参数。 |
| `sdkwork-skills` | 移除 30 秒消费端策略缓存；新增消费级精选架查询，按策略、服务端角色、架子自身 visibility/role grants 与成员包可见性过滤后再计算分页和总数。新增真实 IAM 注入测试与仓储级角色契约断言。 |
| `sdkwork-mcp` | 移除消费端策略缓存；专用 `/app/v3/api/mcp/featured_shelves` 接入服务端角色，按架子自身和成员 Server 的可见性过滤，空架隐藏；补真实主体、策略开关、角色匹配与分页测试。修复陈旧 live 测试重复套用已折叠迁移的问题。 |
| `sdkwork-plugins` | 移除 30 秒策略缓存；plugin scope 精选架执行架子自身受众/角色和成员插件可见性；`totalItems` 改用与列表相同的完整受众/关键词/分类/角色谓词 COUNT；补实库角色策略/精选架测试。 |
| `sdkwork-appstore` | 新增迁移 `0014_appstore_listing_role_visibility`（TEXT id 兼容）、策略/授予仓储与事务、管理端策略及 role grants 接口、管理列表 `allowedRoleCodes`。消费端从 principal 角色取 IAM 角色并按统一谓词过滤列表、搜索、详情、首页、精选、集合、榜单、推荐、建议、事件、相似/编辑、安装与下载门禁；已安装历史不误删。OpenAPI 和 backend SDK 已重新生成。 |
| `sdkwork-enterprise-admin` | 应用页接入真实生成 SDK：列表/详情展示角色可见性，行内设置角色使用 IAM 角色选择器、`expectedVersion`/409 处理；政策页可读取并切换 `roleRestrictionEnabled`；组合根传入 `roleOptionsPort`；补中英文 i18n、服务层及页面测试。 |

### 11.2 本轮已执行的验证

- 五个 Rust 仓库：`cargo check --workspace --all-targets` 全部 exit 0；`cargo metadata --locked --no-deps` 全部 exit 0。
- Agents：真实 Web 主体/专家目录测试 19 项通过；`agent_visibility_policy_live` 在隔离 PostgreSQL 16.4 上 2 项通过（含策略开关和真实角色判定）。
- Skills：`sdkwork-routes-skills-common` 20 项、app-api 22 项、service 22 项、assembly 8 项通过。
- MCP：service 25 项、app-api 14 项、shared 26 项通过；`visibility_policy_live` 在隔离 PostgreSQL 16.4 上 2 项通过。
- Plugins：service 27 项、app-api 37 项通过；新增 `role_policy_audience_and_featured_access_match_the_consumed_sets` 在隔离 PostgreSQL 16.4 上通过。
- Appstore：SQLite 真实 SQL 集成 `listing_role_visibility` 6 项通过；listing-service 可见性测试 4 项通过；伪造角色 query 拒绝测试通过；后端 workspace 测试和 SDK 生成校验通过。
- Enterprise Admin：应用包 node 测试 38 项通过、Vitest UI 31 项通过、包 typecheck 通过。

### 11.3 仍保留的边界与发布说明

- 本机验证使用临时隔离 PostgreSQL（测试后已停止）；CI/正式环境仍应把上述 live 测试纳入必跑流水线。
- Skills 的 live 测试套件在本机仍受既有测试夹具问题影响（多测试并行安装 `pg_trgm`、以及重复套用已折叠 baseline 时引用已删除列）；这不是本轮可见性实现回归，新增单测通过，但需要后续单独修正测试夹具才能把 live 套件作为门禁。
- MCP 原始 live 测试会重复套用已折叠迁移 `0005`，已改为由当前 baseline 提供该结构后运行；迁移历史文件本身未改。
- 共享 Featured 路由由 `sdkwork-plugins` App API 持有，其 `?scope=skill|mcp|expert` 仍是对插件仓 `ai_featured_shelf` 表的通用读面，不能读取其他目录的租户策略；各目录的真实消费路由已分别按各自表/策略实现（MCP 专用路由、Agents 集合、Plugins 市场；Skills 没有独立 App Featured 路由）。该通用跨 scope 读面应在后续版本限制为 `scope=plugin` 或建立跨服务可见性协调契约，避免被误用为其他目录的消费者入口。
- Appstore 的 `user_store` 分享卡片和旧 `appstore_expert_catalog` 展示面未纳入 listing 角色策略；它们不是本轮企业应用管理页的 listing 目录入口，若要作为“应用/专家”消费面发布，需要另行接入同一可见性谓词。
- 全仓既有测试/校验仍存在与本轮无关的失败：Agents 全 lib 测试中的模型/provider 基线失败、Skills/MCP/Plugins 部分 API operation 命名校验失败，以及工作树里其他未提交改动引起的 i18n 目录校验失败。本轮针对性测试和编译检查均通过，交付不含对这些既有问题的修复。

## 12. 修复后二次回归（2026-12-14 22:50）

### 12.1 结论

核心目录记录行（Expert、SkillPackage、Plugin、MCP Server、Appstore Listing）的
角色可见性已经修复并有测试覆盖；但按**最终用户消费入口**重新走查后，仍有以下
未被前面记录行测试覆盖的边界：

| 目录 | 当前状态 | 结论 |
| --- | --- | --- |
| 专家 | Agents 专家目录/团队/集合已按角色过滤；Appstore 仍另有一套 `appstore_expert_catalog` 花名册，没有角色字段 | Agents 面可用；如果 Appstore AI Hub 的“专家”是产品专家页，则该面未实现 |
| 技能 | 技能包、技能目录、包内资源的消费读取已按角色过滤；技能专有精选架没有注册独立 App 路由，平台共享 Featured 路由的 `scope=skill` 不读取技能策略 | 主目录可用；精选架消费面不能宣称完整 |
| 插件 | plugin scope 记录和精选架过滤已修复，总数一致；共享 Featured 路由的 `scope=mcp/expert/skill` 仍直接返回插件仓内的对应行 | plugin 主面可用；共享跨 scope 读面仍是缺口 |
| 连接器 | MCP Server 记录、详情、子资源、MCP 专用精选架已按角色过滤；但消费端“连接器市场”主要调 `/app/v3/api/mcp/catalog/entries` 及 `catalog/snapshot`，该 CatalogEntry 模型没有角色策略/授予 | **连接器消费主路径仍不满足千人千面**，是商业验收阻断项 |
| 应用 | Listing 列表、搜索、详情、推荐、榜单、精选、安装/下载门禁均已按角色过滤；`user_store` 分享卡片不按 listing 角色过滤 | Listing 主目录可用；分享卡片仍可能泄漏受限 listing 信息 |

### 12.2 现有代码的直接证据与影响

1. **连接器 CatalogEntry 没有角色可见性（P1，连接器阻断）**
   - `sdkwork-mcp/.../sdkwork-routes-mcp-app-api/src/lib.rs` 的
     `list_catalog_entries_handler` / `get_catalog_entry_handler` 只传 tenant、organization
    、query，不传 viewer roles 或 VisibilityFilter。
   - `sdkwork-intelligence-mcp-repository-sqlx/src/postgres.rs` 的
     `list_catalog_entries` / `get_catalog_entry` 只按发布状态、组织、分类、关键词过滤；
     `ai_mcp_catalog_server` 挂载和 `catalog/snapshot` 也没有角色过滤。
   - 实际消费者：`sdkwork-agents` 的 PC/H5/小程序 ConnectorService 调用
     `mcp.listCatalogEntries`（如 `sdkwork-agents-mini-program/.../ConnectorService.ts:207`、
     `sdkwork-agents-h5/src/bootstrap/ports.ts:1207`）。因此把角色授予放在 MCP Server 上，
     并不能保护用户实际看到的连接器市场条目。
   - 需要选定唯一归属：如果“连接器”产品对象是 CatalogEntry，就给
     `ai_mcp_catalog_entry` 增加同样的策略/授予/role_restricted 并过滤 list、detail、
     snapshot 及嵌套 mount；若 Entry 只是 Server 的展示壳，就在 Entry 查询里按
     Server 可见性过滤 mount，剔除全部 mount 不可见的 Entry，并让 snapshot 按角色
     重算而不是共享租户级缓存。

2. **Appstore `user_store` 分享卡片绕过 listing 角色策略（P1）**
   - `sdkwork-appstore/.../user_store_repository.rs` 的
     `SqlxListingCardProvider::resolve_listing_cards` 只检查 listing 的 active、
     storefront visible、deleted，不检查 `role_restricted`/grant。
   - 分享 token 可能是匿名/跨用户能力，不能用“分享者能看”替代“访问者角色能看”。
     必须把访问者的服务端 IAM roles 传入卡片查询/分享读取；不可见 listing 的卡片和
     对应条目不能返回（不能只把标题置空而保留可枚举 ID）。
   - 只影响共享视图；所有者自己的个人 store/library 历史仍保留。

3. **Appstore 旧 `appstore_expert_catalog` 花名册未接入角色策略（按产品入口判定）**
   - Appstore PC/H5/Mini Program 的 AI Hub 专家页使用 `catalog.listExperts`，数据来自
     `appstore_expert_catalog`；该表没有 policy/grant，消费端也没有角色过滤。
   - 若产品“专家”指这个列表，则上述 Agents 专家修复不能代表该页面已千人千面。
     应二选一：把它迁到/代理到 Agents 专家目录，或给 `appstore_expert_catalog` 增加
     独立策略、授予与管理入口。不要让两个专家目录长期拥有不同可见性语义。

4. **共享 Featured 路由仍跨目录无策略（P2）**
   - `sdkwork-plugins/.../sdkwork-routes-plugins-app-api/src/handlers.rs` 只在
     `scope == "plugin"` 时执行自身/成员过滤；`scope=skill|mcp|expert` 直接返回插件仓
     `ai_featured_shelf` 中的行。插件仓读不到其他目录的 tenant policy，不能正确判断。
   - `sdkwork-skills` App API 没有声明 `/app/v3/api/featured_shelves`，因此技能专项
     精选架的 App 消费没有独立受控路由；如果产品要展示精选架，需要由技能自己
     提供消费路由（避免与网关同路径冲突）或让共享路由拿到技能策略解析器。
   - 推荐收敛：共享插件路由只服务 `scope=plugin`；其余目录走自己已实现的专用路由
     （MCP 已有，专家已有 collections），技能若需要则补自己的路由。不要把 `scope`
     当作跨目录授权捷径。

5. **Skills/Plugins/MCP App API 契约仍暴露 `role_codes`，但服务端已忽略（P2 契约债）**
   - 三个 App OpenAPI 仍声明 `role_codes` 查询参数（例如
     `sdkwork-skills/apis/app-api/skills/skills-app-api.openapi.json:83`、
     `sdkwork-plugins/apis/app-api/plugins/plugins-app-api.openapi.json:88`、
     `sdkwork-mcp/apis/app-api/mcp/mcp-app-api.openapi.json:513`），描述为调用者 IAM
     角色 scope；但消费者 catalog SQL 已不用该参数，角色只取 principal。
   - 这不是当前越权漏洞（忽略不会放宽），但会让 SDK 消费者误以为传入角色会生效，
     也与“角色只来自会话、客户端不能指定”的目标合同不一致。Agents 已移除 App
     参数；其余三个目录应按同一方式更新 OpenAPI/SDK，或显式标记 deprecated/ignored。

### 12.3 完整落地判定与顺序

1. **先修连接器 CatalogEntry**：这是用户实际连接器市场入口，未修则不能说
   “连接器已千人千面”。迁移策略表、入口授予、查询谓词、snapshot 角色化，并补
   list/detail/snapshot/无角色/命中/不命中/跨租户测试。
2. **修 Appstore 分享卡片**：把 viewer roles 传到 user-store 的卡片读取；共享视图
   过滤、个人库保留；补匿名分享 + 受限 listing + 撤销角色场景。
3. **产品确认专家名录归属**：若 Appstore AI Hub 是目标“专家”，补独立策略或合并到
   Agents；否则在接口/产品文档中明确该陈列不是“专家目录”。
4. **收敛 Featured 路由与 App API 角色参数合同**，分别补技能/跨 scope 的回归测试。
5. 上述完成后，按第 2–6 节的统一判定式和第 8 节矩阵重跑：任意记录可见性都只能由
   tenant + 受众/生命周期 + `role_restriction_enabled` + `principal.role_codes()`
   决定；列表、计数、详情、搜索、推荐、精选、分享和安装入口必须同源。

### 12.4 本次二次回归已确认的修复（未发现回退）

- 五个 Rust 仓库工作树在提交后保持干净（除用户自身其他未提交改动）；最近提交为
  `e47b189`（Agents）、`0ea573c`（Skills）、`0402945`（Plugins）、`0f65c4f`（MCP）、
  `89c7b936`（Appstore）。
- 代码扫描确认：四个目录不再使用 `VisibilityPolicyCache`；Agents 消费 SQL 不再有
  `cardinality(...)=0 OR` fail-open；各目录 App context 均从
  `principal.role_codes()` 投影，不使用权限 Scope 或客户端 query 角色。
- 上轮验证结果仍适用于该代码状态：五仓 `cargo check --workspace --all-targets`
  通过；Agents/MCP/Plugins 的真库专项测试通过；Appstore 全 workspace 测试通过；
  企业管理应用包 node/Vitest/typecheck 通过。
