# 精选（Featured）统一管理与四端接入

## 1. 目标

技能、MCP、插件、专家四个目录都提供同一套精选能力：

- 一个精选位（shelf）可以是**单项**（`kind=item`，只放 1 个条目），
  也可以是**集合**（`kind=collection`，放多个条目并按顺序展示）；
- Admin 可以创建、编辑、排序、删除精选位，并选择/排序成员；
- 消费端读取同一份精选数据，单项与集合用同一套 `FeaturedShelfRecord` 渲染。

## 2. 统一契约

复用 `sdkwork-featured-contract`：

```text
FeaturedShelfRecord { shelfCode, scope, kind, title, description,
                      titleLocales, descriptionLocales, artworkUrl,
                      sortOrder, items[] }
FeaturedShelfItemRecord { itemKey, sortOrder, installWithCollection,
                          displayName, displayDescription }
```

- `scope`: `plugin | skill | mcp | expert`
- `kind`: `item | collection`
- `itemKind=item` 时服务端强制恰好 1 个成员；`collection` 至少 1 个成员。
- 成员 `itemKey` 由目录自己解析：插件 `pluginKey`、技能 `packageKey`、
  MCP `serverKey`、专家 `expertAgentId`。

## 3. 统一后台接口

每个目录的后台 API 暴露同一组路由：

```text
GET    /backend/v3/api/featured_shelves?scope=<scope>
PUT    /backend/v3/api/featured_shelves/{scope}/{shelfCode}
DELETE /backend/v3/api/featured_shelves/{scope}/{shelfCode}
```

- `PUT` body 为 `UpsertFeaturedShelfCommand`：`kind/title/description/
  titleLocales/descriptionLocales/artworkUrl/sortOrder/visibility/
  allowedRoleCodes/members[]`；
- 全量替换成员，重复提交幂等；
- 权限复用各目录后台管理权限，租户隔离；
- 响应统一 `data.item` / `data.items`。

消费端精选读取沿用各目录既有 App API；MCP 需新增
`GET /app/v3/api/featured_shelves?scope=mcp`。

## 4. 存储现状与缺口

| 目录 | 存储 | 后台写接口 | 管理 UI |
|---|---|---|---|
| 插件 | `ai_featured_shelf` + item | 已有 | **缺** |
| 技能 | `skills_featured_shelf` + item | **缺** | **缺** |
| MCP | 只有 `ai_mcp_catalog_entry.featured` 布尔 | **缺** | **缺** |
| 专家 | `ai_expert_collection` + item | **缺** | **缺** |

### 4.1 技能

- 复用 `skills_featured_shelf` / `skills_featured_shelf_item`；
- 新增仓储 upsert/delete 与后台路由；
- 管理页读取技能包列表作为成员候选。

### 4.2 MCP

- 新增迁移 `mcp_featured_shelf` / `mcp_featured_shelf_item`
  （字段与技能一致：scope 固定 `mcp`、kind、排序、可见性、角色）；
- 仓储/服务/路由按统一接口实现；
- 管理页读取 MCP server 列表作为成员候选。

### 4.3 插件

- 后端与 SDK 已具备 `featuredShelves` 后端接口；
- 只需新增 Admin 精选页并复用 `pluginsAdminService`。

### 4.4 专家

- 复用 `ai_expert_collection` / `ai_expert_collection_item`；
- 为支持单项，给 `ai_expert_collection` 增加 `kind`
  （`item|collection`，默认 `collection`）；
- 新增后台 upsert/delete 路由与管理页；
- 成员候选来自专家列表（`expert_agent_id`）。

## 5. Admin 交互

每个目录新增“精选管理”页：

1. 精选位列表：标题、类型（单项/集合）、成员数、排序、可见性；
2. 新建/编辑抽屉：
   - 类型切换：单项 / 集合；
   - 标题、描述、封面、排序、可见范围、可见角色；
   - 单项：选择 1 个条目；
   - 集合：多选条目、上下移动、每项覆盖名称/描述、是否随集合安装；
3. 删除需二次确认；
4. 保存后刷新列表，消费端读取同一数据。

## 6. 验收

- 四端均可创建“单项”和“集合”精选；
- 单项保存时服务端拒绝 0 个或 >1 个成员；
- 集合成员的顺序、覆盖文案、随集合安装标记持久化；
- 重复 PUT 幂等，删除后成员一并删除；
- Admin 列表与消费端读取一致。
