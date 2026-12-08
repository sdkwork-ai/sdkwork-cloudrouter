# 天使会员（投资资格）订阅体系设计

状态：已实现（membership `0008_membership_angel_qualification` + 管理端 `/admin/memberships/plans`）

本文是天使会员的权威设计说明，补充 [`catalog-audience-purchase-model.md`](catalog-audience-purchase-model.md)
中「受众 × 购买方式」的分类模型。个人订阅与企业订阅仍按原文执行；本文只定义第三种受众
`angel` 的领域语义、权益/资格模型与履约规则。

## 1. 领域定位

天使会员不是算力会员，也不按坐席授权。它售卖的是**天使投资人的出资资格**：

| 维度 | 个人订阅 | 企业订阅 | 天使会员 |
| --- | --- | --- | --- |
| `audience` | `personal` | `team` | `angel` |
| `category` | `token` / `community` | `token` | `investment` |
| 订阅主体 | `subject_type='user'` | `subject_type='organization'` | `subject_type='user'` |
| 坐席 | 隐含 1 | 显式 `membership_seat_assignment` | 无 |
| 核心交付 | 算力/功能权益 | 组织算力 + 企业能力 | 出资资格（+ 可选赠送额度） |
| 是否进入「当前算力会员」 | 是 | 组织维度 | **否** |

`angel` 订阅不会成为 `GET /app/v3/api/memberships/current` 的当前算力会员，也不会解锁
`check_feature_access` 的等级门槛；否则一次出资资格购买会意外覆盖用户的个人算力会员。

## 2. 数据模型

### 2.1 方案（plan）

- `membership_plan.audience = 'angel'`、`category = 'investment'`。
- `gift_quota_amount BIGINT NOT NULL DEFAULT 0`：随购买赠送的平台 AI 额度。
  `0` 表示不赠送，是天使会员的默认值。
- 多档套餐由多个 plan 表达（等级仍用 `rank` 排序），每个 plan 可挂多个
  `membership_package`（年度续费 / 单次购买）。
- 套餐分组与套餐的 `audience` 必须与方案一致，服务端写入时校验。

### 2.2 资格（qualification）

资格是「状态/能力授予」，不是可消耗余额。三层模型：

| 表 | 作用 |
| --- | --- |
| `membership_qualification_definition` | 资格字典：`code`、名称、类型、描述、状态 |
| `membership_plan_qualification` | 方案版本授予哪些资格（版本化，随方案编辑整体替换） |
| `membership_qualification_grant` | 购买后发给主体的资格快照：主体、来源订阅、生效/到期、状态 |

资格类型：`investor`（投资资格）、`enterprise`（企业能力）、`membership`（会员资格）、
`service`（服务资格）。

天使三档默认授予：

| 方案 | 资格 |
| --- | --- |
| 天使会员·启航 | `angel_investor_qualification` |
| 天使会员·领投 | 天使投资人资格 + `angel_co_invest_right` |
| 天使会员·合伙人 | 天使投资人资格 + 跟投资格 + `angel_lead_invest_right` |

企业订阅同时补齐企业资格：`enterprise_workspace_admin`、`enterprise_invoice`、
`enterprise_sso`、`enterprise_audit_log`、`enterprise_dedicated_support`。

### 2.3 权益（benefit）

既有 `membership_plan_benefit` 继续承载可展示、可发放的权益；企业方案新增
`ai_quota` 与 `priority_speed_up` 实际额度（履约时按坐席数放大）。

## 3. 履约规则

已支付订单履约时：

1. 方案受众为 `angel` 时创建 `subject_type='user'` 的订阅，不创建坐席。
2. 按 `membership_plan_qualification` 写入 `membership_qualification_grant`，初始
   `status='pending'`；订阅激活时同步转为 `active`，到期扫描时转为 `expired`。
3. `gift_quota_amount > 0` 时，额外写入一笔 `ai_quota` 权益发放（独立 slot
   `gift_quota`，不会与方案自身的 `ai_quota` 权益冲突）；默认 0 时不产生任何额度。
4. 续费/升级必须与当前订阅处于**同一受众**，且仍按 `rank` 校验；天使方案不能续费/升级
   成个人或企业方案。

## 4. 管理端信息架构

`/admin/memberships/plans` 保持「受众 × 购买方式」主轴，扩展为 3 × 2 = 6 个象限：

- 受众筛选：全部 / 个人 / 企业 / 天使。
- 方案表新增「资格数」「赠送额度」两列；0 额度显示为 `—`。
- 抽屉表单新增受众卡片「天使（出资人资格）」、方案体系「投资业务」、
  「赠送额度」（0 = 不赠送）与可增删的资格编辑器。
- 天使方案复用既有套餐页面维护年度/单次价格，不新增菜单入口。

## 5. 不变量

| 不变量 | 保障方式 |
| --- | --- |
| 天使会员默认不赠送额度 | 列默认 0；未配置时不写额度发放 |
| 天使订阅不污染算力会员 | 当前会员查询排除 `angel`；续费/升级按受众隔离 |
| 资格按购买快照 | grant 保存 code/type/来源订阅，后续改方案不改历史 |
| 方案/分组/套餐受众一致 | 服务端写套餐时校验 |
| 资格与权益分离 | 资格不写权益账户，权益仍走 entitlement account/ledger |

## 6. 管理端开关与人数上限

管理端 `/admin/memberships/packages` 顶部提供租户级「天使会员」设置卡：

- 「开启天使会员」：对应 `membership_angel_program.enabled`。关闭后天使套餐不可购买，
  app 目录的 `GET /app/v3/api/memberships/angel_program` 返回 `enabled=false`，
  `/token-plan` 隐藏天使页签。
- 「人数上限」：对应 `membership_angel_program.max_members`，`0` 表示不限制。
  读模型同时返回 `member_count`（未过期天使订阅的去重主体数），剩余名额为
  `max_members - member_count`。

契约：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/backend/v3/api/memberships/angel_program` | 管理端读取开关、上限、已加入人数 |
| `PATCH` | `/backend/v3/api/memberships/angel_program` | 写 `enabled`（必填）与 `maxMembers`（0 = 不限制） |
| `GET` | `/app/v3/api/memberships/angel_program` | 购买页读取开关、上限、已加入人数与 `purchasable` |

履约校验在购买事务内执行，并以租户级 advisory lock 串行化，避免并发超卖：

- `enabled=false`：返回 `409 angel_program_disabled`。
- `max_members > 0` 且已加入人数（排除购买者本人）达到上限：返回
  `409 angel_program_full`；已持有天使订阅的用户续费不被计入新增名额。
- 未保存过设置的租户按「开启、不限制」读取，保持既有天使目录行为。

前端购买页把个人订阅、团队订阅、天使会员做成三个页签；天使页签按
`investment` + `audience=angel` 读取目录，名额已满时按钮置为不可购买并展示
剩余名额。
