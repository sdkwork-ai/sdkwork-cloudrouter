# 角色化数据可见性策略（DATA_VISIBILITY_POLICY）

状态：Active  
适用范围：技能、MCP、插件、Agent 等所有可分角色的能力目录  
统一实现：`sdkwork_utils_rust::data_visibility`（共享 Rust 语义）+ IAM 会话角色投影

## 1. 目标与非目标

目标：

- 每个目录按租户配置一个“按角色显示”开关。关闭时所有登录用户看到同一份已发布数据；开启时由服务端按登录用户的 IAM 角色强制过滤。
- 角色来自 IAM 角色绑定（`iam_role_binding`），由身份适配器解析到请求主体，客户端**不能**通过 query/header 指定角色。
- 角色授予规范化存储、可索引、可扩展；新增目录只需加表并调用共享谓词，不复制语义。
- 管理端统一提供：开关、可见范围（private/organization/tenant/public）、可见角色、列表可见性列。
- 消费端无需传角色即可实现千人千面。

非目标：

- 不保留 `allowed_role_codes` JSON/JSONB 列与旧的 `role_codes` 客户端过滤（不要求兼容）。
- 不把授权内容写进 JWT / 请求头（`IAM_SPEC.md` §5.2）。
- 不以客户端传入的角色列表作为安全边界。

## 2. 分层与数据流

```
登录/刷新 ── IAM 角色绑定 ──► IamAppContext.standard_role_codes
                                   │
请求 ── IAM 适配器解析会话 ──► WebRequestPrincipal.scopes.role_codes
                                   │
目录 App-API ──► 每次读取租户策略 ──► VisibilityFilter（仅用服务端角色）
                                   │
                        SQL: role_restricted 标志 + 授予表 EXISTS
                                   │
                             千人千面的列表/详情
```

- 角色解析：`sdkwork-iam-web-adapter` 在 `project_context` 中调用
  `resolve_standard_role_codes`，带 5 秒有界缓存；解析失败按“无角色”处理（只会收窄，不会放宽）。
- 角色投影：`WebScopeContext.role_codes`，规范化（trim/lowercase/sort/dedupe）。
- 目录策略：每个目录数据库一张 `*_visibility_policy`（按租户），消费请求每次读取主键行；不使用进程内 TTL 缓存，使策略开关在同进程与多实例下一次读取即生效。
- 目录授予：每个目录数据库一张 `*_visibility_grant`，主键 `(tenant_id, resource_id, role_code)`，反向索引 `(tenant_id, role_code, resource_id)`。
- 记录表：保留 `visibility` 受众范围；新增 `role_restricted BOOLEAN NOT NULL DEFAULT FALSE`，与授予同事务维护。

## 3. 数据库设计（每个目录库一致）

```sql
CREATE TABLE <catalog>_visibility_policy (
  tenant_id                BIGINT PRIMARY KEY,
  role_restriction_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  version                  BIGINT  NOT NULL DEFAULT 1,
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by               BIGINT  NOT NULL DEFAULT 0
);

CREATE TABLE <catalog>_visibility_grant (
  tenant_id   BIGINT NOT NULL,
  resource_id BIGINT NOT NULL,
  role_code   VARCHAR(128) NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, resource_id, role_code)
);

CREATE INDEX <catalog>_visibility_grant_role_idx
  ON <catalog>_visibility_grant (tenant_id, role_code, resource_id);

ALTER TABLE <catalog>_record
  ADD COLUMN role_restricted BOOLEAN NOT NULL DEFAULT FALSE;
```

迁移不保留旧列：先建表，再把 `allowed_role_codes` 回填为授予行并设置
`role_restricted`，最后 `DROP COLUMN allowed_role_codes`。

## 4. 过滤语义（唯一权威）

`VisibilityPolicy.role_restriction_enabled = false`：

- 忽略授予表，所有查看者看到相同结果（仍受租户与 `visibility` 受众范围约束）。

`true`：

- `role_restricted = false`：对所有角色开放。
- `role_restricted = true`：仅当查看者持有至少一个授予角色时可见。
- 查看者角色为空：只能看到开放记录，永远看不到受限记录。

空角色数组是“没有任何 IAM 角色”，不是消费者侧的“全部数据”视图。安全谓词不得复用
`CatalogViewQuery` 的 `role_codes`（其空值表示全量）语义，也不得写成
`cardinality(roles) = 0 OR ...`；该短路会把受限记录暴露给无角色调用者。开放记录由
`role_restricted = FALSE` 放行，受限记录必须真正命中 `EXISTS`。

SQL 谓词由 `data_visibility::role_restricted_predicate` 生成：

```sql
(p.role_restricted = FALSE
 OR EXISTS (
   SELECT 1 FROM <catalog>_visibility_grant g
   WHERE g.tenant_id = p.tenant_id
     AND g.resource_id = p.id
     AND g.role_code = ANY($n::text[])
 ))
```

策略关闭时该谓词**不拼入 SQL**，避免子查询成本；开启时 `role_restricted`
让开放行直接短路，受限行走 `(tenant_id, role_code, resource_id)` 索引。

## 5. 统一 API 契约

### 5.1 管理端（每个目录的 backend-api）

`GET /backend/v3/api/<catalog>/visibility_policy`

```json
{ "code": 0, "data": { "item": {
  "roleRestrictionEnabled": false,
  "version": 1,
  "updatedAt": "2026-11-30T00:00:00Z",
  "updatedBy": "0"
} }, "traceId": "..." }
```

`PUT /backend/v3/api/<catalog>/visibility_policy`

```json
{ "roleRestrictionEnabled": true, "expectedVersion": 1 }
```

- 需要该目录的管理权限。
- `expectedVersion` 冲突返回 `409`（`ProblemDetail`）。
- 成功后 `version + 1`；下一次消费读取立即使用新值（策略不缓存）。

记录创建/更新命令保留 `allowedRoleCodes: string[]`：

- 服务端规范化后整体替换授予行；
- 同事务写 `role_restricted = allowedRoleCodes 非空`；
- 列表/详情返回 `allowedRoleCodes`（由授予表聚合）与 `visibility`。

### 5.2 消费端（每个目录的 app-api）

- 列表/详情不再读取 `role_codes` 查询参数；角色只来自
  `WebRequestPrincipal.scopes.role_codes`。
- 目录记录读取必须同时满足既有受众/发布状态与角色谓词；分页总数、搜索、精选/
  集合成员、推荐、建议与安装/调用入口使用同一过滤后的集合。
- 精选架/集合同时校验架子自身与每个成员的 grant；过滤后再计算总数，成员全部不可见时
  不返回空架。管理端保持全量。
- 响应不暴露其他用户的角色配置；`allowedRoleCodes` 仅管理端返回。

## 6. 安全与性能

- 角色来源单一：IAM 会话 → 适配器 → principal；query/header 的角色一律忽略。
- 解析失败 fail-closed：按无角色处理。
- 目录策略不缓存，写后下一次消费读取立即生效；角色缓存 TTL 5s，角色解析失败
  按空角色处理。
- 列表过滤是索引化 `EXISTS`，开放行由 `role_restricted` 标志短路。
- 授权写入与 `role_restricted` 同事务，任何一侧失败整体回滚。
- 管理端列表是管理视图，不因查看者角色隐藏记录；消费端才应用策略。
- 精选架、集合和按 ID 的子资源同样是安全边界，不能只在主列表上过滤。

## 7. 管理端体验

- 每个目录页顶部（或设置抽屉）提供“按角色显示”开关与说明：
  - 关闭：“所有用户看到一致的数据”；
  - 开启：“仅授予角色可见；未授予角色的记录对所有角色开放”。
- 列表展示“可见性”和“可见角色”；编辑抽屉复用统一角色选择器。
- 角色选择器由宿主动态注入 IAM 角色目录（租户角色码 + 显示名），不再硬编码。
- 角色与用户关系在 IAM 人员/角色页维护；目录页只负责“哪些角色可见”。

## 8. 目录接入清单

技能、MCP、插件三个目录必须完成完整的规范化接入：

1. 迁移：策略表、授予表、`role_restricted` 列、回填旧授予、删除旧列。
2. 仓储：列表/详情策略谓词；授予替换与聚合；策略读写。
3. 应用层：消费端使用 principal 角色；管理端命令写授予；策略 API。
4. OpenAPI + SDK：新增策略两个操作；记录 DTO 字段对齐。
5. 管理端 UI：开关、可见范围、可见角色、列。
6. 测试：策略关闭/开启、空角色、授予命中/未命中、跨租户隔离、并发版本冲突。

Agent 目录按“对齐行为”接入：

- 已有 `ai_agent.allowed_role_codes` 继续作为授予存储（保留 GIN 索引）；
- 新增 `agent_visibility_policy` 租户开关；
- 消费列表按开关决定是否应用角色过滤，管理端列表与 owner 列表不受影响；
- 后续如需要，可沿用本文件第 8 节的迁移模式把 Agent 授予迁移到规范化表。

应用（Appstore listing）目录沿用统一模型，但该模块的租户/资源 ID 是 TEXT：

- 表为 `appstore_listing_visibility_policy`、`appstore_listing_visibility_grant`，
  记录表 `appstore_application_listing` 增 `role_restricted`；
- 管理端 `GET/PUT /backend/v3/api/appstore/catalog/visibility_policy` 与
  `PUT /backend/v3/api/listings/{listingId}/role_grants`；
- 消费端 listing 搜索/详情、首页、精选、集合、榜单、推荐、建议、相似/编辑、
  安装与下载入口按同一谓词过滤；已安装 library 历史不被目录隐藏。

## 9. 验收

- 策略关闭：两个不同角色的用户看到相同目录集合。
- 策略开启：仅被授予角色的用户看到受限记录；无角色用户只看到开放记录。
- 客户端伪造 `role_codes` 不影响结果。
- 角色变更后 ≤5s 生效；策略变更后立即生效。
- 列表分页的 `totalItems` 按过滤后的集合计数。

## 10. 真实数据库验证

以下验证在独立 PostgreSQL 16 实例上执行（`initdb` + 隔离 schema），
环境变量分别使用各模块的 `SDKWORK_*_POSTGRES_URL`：

| 目录 | 验证内容 | 结果 |
|---|---|---|
| 技能 | 基线 + `0005` 迁移 + 仓储契约（策略/授予/列表） | 通过 |
| MCP | 基线 + `0005` 迁移 + 策略默认值/开关/版本冲突 | 通过 |
| 插件 | 基线 + `0009` 迁移 + 插件创建/读取 + 来源迁移 | 通过 |
| Agent | 基线 + `0014` 迁移 + 列表/计数在开关开/关下的过滤 | 通过 |

真库验证同时暴露并修复了：

- 技能安装 `enabled` 的 `bool` → `SMALLINT` 绑定错误；
- 插件/MCP 授权聚合 `jsonb_agg(...)::text` 与 JSONB 解码不匹配；
- 插件种子仍写入已删除的 `allowed_role_codes_json`。
