# 私董会会员（社群会员）设计说明

状态：已实现（membership `0011_membership_private_board`；管理端 `/admin/memberships/packages`；
购买页 `/token-plan` 的「私董会会员」页签）

本文定义第四种目录受众 `board`（私董会会员）：它售卖的是**私董会社群会员资格**，与天使
会员的出资资格并列，但不属于算力会员。天使会员的出资资格详见
[`angel-membership.md`](angel-membership.md)。

## 1. 领域定位

| 维度 | 天使会员 | 私董会会员 |
| --- | --- | --- |
| `audience` | `angel` | `board` |
| `category` | `investment` | `community` |
| 订阅主体 | `subject_type='user'` | `subject_type='user'` |
| 坐席 | 无 | 无 |
| 核心交付 | 出资资格 + 退出/跟投/回购权益 | 私董会社群准入 + 闭门活动/同侪顾问/资源对接 |
| 是否进入「当前算力会员」 | 否 | **否** |

`board` 订阅不会成为 `GET /app/v3/api/memberships/current` 的当前算力会员，也不会解锁
`check_feature_access` 的等级门槛。

## 2. 套餐与权益

私董会会员只有一个层级（单档），由方案 + 一个一次性年度套餐表达：

| 项 | 值 |
| --- | --- |
| 方案 | `plan-board` / `plan_no='board-member'` / `rank=20` |
| 套餐 | `package-board-annual`（外部 ID 811，分组 `package-group-board-annual` / 801） |
| 价格 | 29,800 CNY（默认，可由管理端调整） |
| 有效期 | 365 天，`recurrence_cycle='once'` |
| 默认名额 | 50（`membership_plan.max_members`，0 = 不限） |
| 赠送额度 | 0（`gift_quota_amount`，可按批次调整） |

有效期采用一年期一次性购买：到期后重新购买，不自动续费；这样与天使会员的一次性履约保持
同一模型，购买页也不会出现「续费」与「新购」两套语义。

### 2.1 资格（qualification）

| 资格 | 说明 |
| --- | --- |
| `private_board_member` | 私董会会员身份（`qualification_type='membership'`） |
| `private_board_community_access` | 私董会社群准入（`service`）；私董会会员与**全部天使等级**都会获得 |

社群能力（例如社群入口、活动报名）按 `private_board_community_access` 判定，而不是直接
判断订阅方案，这样天使会员与私董会会员共用同一能力。

### 2.2 权益（benefit）

| `benefit_code` | 展示 |
| --- | --- |
| `private_board_community_access` | 可加入私董会社群 |
| `private_board_closed_door` | 私董会闭门活动 |
| `private_board_peer_advisory` | 同侪私董顾问 |
| `private_board_resource_network` | 资源对接网络 |
| `private_board_dedicated_service` | 专属会员服务 |

以上权益在方案上均为 `grant_quantity='included'`；购买页按方案权益直接渲染。

### 2.3 天使会员的私董会社群权益

所有天使等级（普通/黄金/钻石）都增加：

- 资格 `private_board_community_access`；
- 展示权益 `private_board_community_access`（`included`）。

购买页天使卡片会展示「可加入私董会社群」，与私董会会员使用同一社群能力。

## 3. 限员与开关

- 每个方案在 `membership_plan.max_members` 上配置人数上限；私董会会员默认 50，`0` 表示不限。
- `member_count` = 该方案下未过期的私董会订阅去重主体数（`pending` /
  `pending_activation` / `active` / `grace_period`）。
- 全局开关在 `membership_catalog_program.enabled`（`audience='board'`）；关闭后购买页隐藏
  私董会会员页签，购买返回 `409 membership_program_disabled`。
- 满员返回 `409 membership_tier_full`；购买者本人已持有该方案时不重复计数。

## 4. 企业微信联系方式

天使会员与私董会会员都属于高价值人工服务，购买页需要提供直接联系通道：

- 管理端在项目卡上维护 `contact`：`wecomQrUrl`（企业微信二维码地址）、`wecomId`
  （企业微信号）、`note`（备注）。
- 数据存放在 `membership_catalog_program` 的 `wecom_qr_url` / `wecom_id` / `contact_note`
  列，按 `audience` 分别配置。
- 购买页在对应页签底部展示「添加企业微信，直接联系」：二维码、企业微信号（可复制）与备注；
  未配置时整块隐藏。

## 5. 管理端信息架构

`/admin/memberships/packages`：

- 受众筛选新增「私董会会员」；方案/套餐/分组表单的受众选项新增 `board`。
- 页头「设置会员开启」按钮打开「会员项目设置」弹窗；弹窗内切换「天使会员 / 私董会会员」，
  每个页签包含：
  - 开关；
  - 每个等级的「已加入 / 人数上限」；
  - 企业微信二维码地址/微信号/备注；
  - 保存按钮。
- 方案表、套餐表沿用现有编辑能力：私董会会员方案可配置权益/资格，套餐可配置价格、有效期、
  上架状态。

契约（通用项目资源，`audience` ∈ `angel` | `board`）：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/backend/v3/api/memberships/programs/{audience}` | 读取开关、等级上限/人数、企业微信联系方式 |
| `PATCH` | `/backend/v3/api/memberships/programs/{audience}` | 写 `enabled`、`tiers[{planId,maxMembers}]`、`contact` |
| `GET` | `/app/v3/api/memberships/programs/{audience}` | 读取开关、每个等级的 `planRank` / `maxMembers` / `memberCount` / `purchasable` 与 `contact` |

## 6. 购买页信息架构

`/token-plan` 的「私董会会员」页签：

- 顶部说明私董会社群与名额限制；名额满时展示提示。
- 套餐卡展示：名称、描述、价格/一年期、剩余名额/上限、权益列表、赠送额度与「立即加入」。
- 满员/关闭时按钮变为「名额已满」/「暂未开放」。
- 底部展示管理员配置的企业微信联系卡。

## 7. 不变量

| 不变量 | 保障方式 |
| --- | --- |
| 私董会订阅不污染算力会员 | 当前会员查询排除 `angel`、`board` |
| 社群能力只由资格判定 | 天使与私董会都授予 `private_board_community_access` |
| 名额按方案独立 | `membership_plan.max_members` + 方案维度计数 |
| 企业微信联系按受众独立 | `membership_catalog_program` 按 `audience` 唯一 |
| 不自动续费 | 套餐 `recurrence_cycle='once'`，到期后重新购买 |

## 8. 部署

- 迁移：`0011_membership_private_board`（包含 `board` 受众、私董会目录、天使社群权益、
  通用项目表兼容）。
- 种子：`database/seeds/common/003_angel_catalog.sql` 已包含私董会目录与天使社群权益；
  中英文 locale 已同步。
- 回滚：`0011...down.sql` 在存在私董会订阅或社群/私董会资格发放时拒绝执行，避免删除已发放权益。
