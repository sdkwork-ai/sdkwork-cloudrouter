# 天使会员（出资资格）等级与权益体系设计

状态：已实现（membership `0008_membership_angel_qualification` + `0009_membership_angel_program` + `0010_membership_angel_tiers` + `0011_membership_private_board`；管理端 `/admin/memberships/packages`）

本文是天使会员的权威设计说明，补充 [`catalog-audience-purchase-model.md`](catalog-audience-purchase-model.md)
中「受众 × 购买方式」的分类模型。个人订阅与企业订阅仍按原文执行；本文定义第三、第四种
受众中的 `angel` 等级、权益、限员与履约规则。`board`（私董会会员）见
[`private-board-membership.md`](private-board-membership.md)。

## 1. 领域定位

天使会员不是算力会员，也不按坐席授权。它售卖的是**天使投资人的出资资格**，并按等级
约定可退出轮次与跟投/回购权益：

| 维度 | 个人订阅 | 企业订阅 | 天使会员 |
| --- | --- | --- | --- |
| `audience` | `personal` | `team` | `angel` |
| `category` | `token` / `community` | `token` | `investment` |
| 订阅主体 | `subject_type='user'` | `subject_type='organization'` | `subject_type='user'` |
| 坐席 | 隐含 1 | 显式 `membership_seat_assignment` | 无 |
| 核心交付 | 算力/功能权益 | 组织算力 + 企业能力 | 出资资格 + 等级权益 |
| 是否进入「当前算力会员」 | 是 | 组织维度 | **否** |

`angel` / `board` 订阅不会成为 `GET /app/v3/api/memberships/current` 的当前算力会员，也不会解锁
`check_feature_access` 的等级门槛；否则一次出资资格购买会意外覆盖用户的个人算力会员。

## 2. 等级（方案）

天使会员只有**一次性购买**，没有「单次 / 连续包年」的购买方式之分。等级由方案
（`membership_plan`）表达，`rank` 决定从低到高：

| 等级 | `plan_no` | rank | 可退出轮次 | 下一轮跟投资格 | 公司优先回购权 | 赠送额度（默认） | 名额（默认） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 普通天使会员 | `angel-standard` | 10 | 可在 A 轮退出（非强制） | 无 | 无 | 0 | 100 |
| 黄金天使会员 | `angel-gold` | 11 | 可在 B 轮退出（非强制） | 无 | **有** | 20,000 | 50 |
| 钻石天使会员 | `angel-diamond` | 12 | 可在 C 轮退出（非强制） | **有** | **有** | 100,000 | 20 |

> A/B/C 轮是**允许退出的窗口，不是强制退出**。持有人可以选择在对应轮次退出，也可以按
> 约定继续持有；公司优先回购权（黄金/钻石）是退出时的公司权利，不等于强制赎回。

> 需求只显式给出普通/黄金两档；钻石档作为最高等级，继承「更长退出窗口」并增加
> 「下一轮跟投资格」与「公司优先回购权」。名额、价格、有效期均为可配置默认值，
> 由管理端按批次调整。

- 每个等级只对应一个方案；每个方案只挂一个一次性套餐（`recurrence_cycle='once'`）。
- 套餐有效期是**最长持有窗口**（默认 1095 / 1460 / 1825 天），权益正文以可退出轮次为准，
  由运营按批次调整。
- 套餐分组只有一个「天使会员」分组，购买页不再显示年度/单次周期切换。

### 2.1 资格（qualification）

资格是「状态/能力授予」，不是可消耗余额：

| 资格 | 等级 |
| --- | --- |
| `angel_investor_qualification` | 全部 |
| `angel_company_priority_repurchase` | 黄金、钻石 |
| `angel_next_round_co_invest_right` | 钻石 |
| `private_board_community_access` | 全部（可加入私董会社群） |

旧的 `angel_co_invest_right` / `angel_lead_invest_right` 仅保留历史定义；历史资格发放
按购买快照保留，不因等级调整而改写。

### 2.2 权益（benefit）

等级差异同时以方案权益展示，购买页直接读取：

| `benefit_code` | 值 | 展示 |
| --- | --- | --- |
| `angel_exit_round` | `A` / `B` / `C` | 可在 A 轮退出 / 可在 B 轮退出 / 可在 C 轮退出 |
| `angel_next_round_co_invest` | `none` / `included` | 无下一轮跟投资格 / 可跟投下一轮 |
| `angel_priority_repurchase` | `none` / `included` | 无优先回购权 / 公司优先回购权 |
| `private_board_community_access` | `included` / `none` | 可加入私董会社群 / 不含私董会社群 |

`gift_quota_amount` 仍由方案列承载，独立于以上展示权益。

### 2.3 各等级限员

- 每个方案在 `membership_plan.max_members` 上配置人数上限；`0` 表示该等级不限。
- `member_count` = 该方案下未过期的天使订阅去重主体数（`pending` / `pending_activation`
  / `active` / `grace_period`）。
- 某档满员只关闭该档，不阻塞其他等级。
- 全局开关在 `membership_catalog_program.enabled`（`audience='angel'`）；关闭后所有等级不可购买，
  购买页隐藏天使页签。

## 3. 履约规则

已支付订单履约时：

1. 方案受众为 `angel` 时创建 `subject_type='user'` 的订阅，不创建坐席。
2. 按 `membership_plan_qualification` 写入 `membership_qualification_grant`，初始
   `status='pending'`；订阅激活时同步转为 `active`，到期扫描时转为 `expired`。
3. `gift_quota_amount > 0` 时，额外写入一笔 `ai_quota` 权益发放（独立 slot
   `gift_quota`，不会与方案自身的 `ai_quota` 权益冲突）；默认 0 时不产生任何额度。
4. 购买校验在事务内执行，并按「租户 + 等级」加 advisory lock：
    - 全局关闭：`409 membership_program_disabled`。
    - 该等级人数（排除购买者本人）达到 `max_members`：`409 membership_tier_full`。
   - 已持有该等级订阅的用户续费/升级不计新增名额。
5. 续费/升级必须与当前订阅处于**同一受众**，且仍按 `rank` 校验；天使方案不能续费/升级
   成个人或企业方案。

## 4. 管理端信息架构

`/admin/memberships/packages` 保持「受众 × 购买方式」主轴；页头「设置会员开启」按钮打开
「会员项目设置」弹窗：

- 弹窗内切换到「天使会员」页签，开启/关闭天使会员。
- 按等级列出「已加入 / 人数上限」：每个等级独立输入上限，`0` = 不限制，一次保存写入
  所有等级。
- 企业微信联系方式：二维码地址、企业微信号、备注，展示在购买页「添加企业微信，直接联系」。
- 方案表继续展示「资格数」「赠送额度」；套餐表维护各等级的一次性价格与有效期。
- 购买页不再需要维护年度/单次两个分组，只保留一个「天使会员」分组。

契约：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/backend/v3/api/memberships/programs/angel` | 读取开关、等级上限/人数、企业微信联系方式 |
| `PATCH` | `/backend/v3/api/memberships/programs/angel` | 写 `enabled`、`tiers[{planId,maxMembers}]` 与 `contact` |
| `GET` | `/app/v3/api/memberships/programs/angel` | 读取开关、每个等级的 `planRank` / `maxMembers` / `memberCount` / `purchasable` 与 `contact` |

## 5. 购买页信息架构

`/token-plan` 的「天使会员」页签：

- 三个等级卡片一次展示，不再有年度/单次周期切换。
- 页面底部展示管理员配置的企业微信二维码/微信号，用户可直接添加联系。
- 每张卡片展示：等级名称、价格、该等级剩余名额/上限、可退出轮次、下一轮跟投资格、
  公司优先回购权、赠送额度与「立即购买」。
- 某档满员时该卡片按钮变为「名额已满」，其他等级仍可购买；全局关闭时整页隐藏。

## 6. 不变量

| 不变量 | 保障方式 |
| --- | --- |
| 天使会员默认不赠送额度 | 普通档默认 0；未配置时不写额度发放 |
| 天使/私董会订阅不污染算力会员 | 当前会员查询排除 `angel`、`board`；续费/升级按受众隔离 |
| 资格按购买快照 | grant 保存 code/type/来源订阅，后续改方案不改历史 |
| 方案/分组/套餐受众一致 | 服务端写套餐时校验 |
| 资格与权益分离 | 资格不写权益账户，权益仍走 entitlement account/ledger |
| 等级限员互不影响 | 上限在方案级；购买校验按「租户 + 等级」加锁与计数 |
| 天使不按年度续费 | 套餐统一 `recurrence_cycle='once'`，页面无周期切换 |
