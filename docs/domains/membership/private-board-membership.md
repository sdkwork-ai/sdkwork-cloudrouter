# 私董会会员（社群会员）设计说明

状态：已实现（membership `0011_membership_private_board` 起；`0029_membership_private_board_tiers` 起扩展为三档；`0030_membership_private_board_rank_fix_and_benefits` 修复 rank 串档并对齐行业权益）。
管理端：`/admin/memberships/packages`；购买页：`/token-plan` 的「私董会会员」页签。
三档商业化规划、定价、运营与财务测算见 [`private-board-three-tier-plan.md`](private-board-three-tier-plan.md)。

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
| 核心交付 | 出资资格 + 退出/跟投/回购权益 | 私董会社群准入 + 分档的同侪私董小组、私董教练、闭门活动、企业互访、企业工作坊与资源对接；不含投资或融资权益 |
| 是否进入「当前算力会员」 | 否 | **否** |

`board` 订阅不会成为 `GET /app/v3/api/memberships/current` 的当前算力会员，也不会解锁
`check_feature_access` 的等级门槛。

## 2. 套餐与权益

### 2.1 三档方案与套餐

私董会会员为三档，每档一个方案、一个 365 天一次性套餐；三档均不自动续费、不赠送平台额度：

| 档位 | plan ID / plan_no | rank | 套餐 ID（分组 ID） | 外部 ID（套餐/分组） | 价格 | 默认名额 |
| --- | --- | --- | --- | --- | --- | --- |
| 启航会员 | `plan-board-essential` / `board-essential` | 19 | `package-board-essential-annual`（`package-group-board-essential-annual`） | 812 / 802 | 9,800 CNY | 150 |
| 领航会员 | `plan-board` / `board-member`（沿用） | 20 | `package-board-annual`（`package-group-board-annual`，沿用） | 811 / 801 | 29,800 CNY | 50 |
| 远见会员 | `plan-board-vision` / `board-vision` | 21 | `package-board-vision-annual`（`package-group-board-vision-annual`） | 813 / 803 | 98,000 CNY | 20 |

- 三档均为 `category='community'`、`audience='board'`、`duration_days=365`、`recurrence_cycle='once'`、`gift_quota_amount=0`。
- 领航的 plan / package / group ID 保留，存量订阅不迁移；原 `plan-board-v1` 上更新为三档时代的新权益集。
- 领航 `recommended=1`，启航/远见为 0；三档 `original_price_amount` 均为 `NULL`（无真实划线价）。
- 新增启航、远见套餐分组与套餐的 `external_id` 分别为 802/812、803/813；不得与现有目录冲突。
- 三档标签：`board/essential/annual`、`board/navigator/annual`、`board/vision/annual`。
- rank 19/20/21 为私董会预留，不得与其他受众冲突：app benefits 接口按 rank 取数，其他受众已使用 10–13。迁移 0030 将原启航 rank 10、远见 rank 30 修正为 19/21，避免天使普通档的退出轮次等权益串入。
- 三档均不包含任何投资、融资、股权、退出轮次、跟投或回购权益；这些仅属于天使会员。页面展示“不含投资/融资权益”的声明。

### 2.2 资格（qualification）

三档均授予：

| 资格 | 说明 |
| --- | --- |
| `private_board_member` | 私董会会员身份（`qualification_type='membership'`） |
| `private_board_community_access` | 私董会社群准入（`service`）；私董会三档会员与**全部天使等级**都会获得 |

社群能力（例如社群入口、活动报名）按 `private_board_community_access` 判定，而不是直接
判断订阅方案，这样天使会员与私董会会员共用同一能力。

### 2.3 权益（benefit）

现有五个通用权益定义保留用于历史兼容（`private_board_closed_door`、`private_board_peer_advisory`、
`private_board_resource_network` 等），但新档的 plan benefit 以具体能力编码承载；
`private_board_community_access` 与 `private_board_dedicated_service` 继续复用。

新增的权益编码：

| `benefit_code` | 展示 |
| --- | --- |
| `private_board_online_salon` | 线上闭门沙龙 |
| `private_board_summit_seat` | 年度峰会席位 |
| `private_board_peer_group` | 同侪私董小组 |
| `private_board_executive_group` | 远见私董小组/私享晚宴 |
| `private_board_city_salon` | 企业互访/城市闭门活动 |
| `private_board_deep_visit` | 深度企业参访 |
| `private_board_private_advisory` | 1 对 1 私董教练 |
| `private_board_enterprise_workshop` | 核心团队战略工作坊 |
| `private_board_resource_requests` | 资源需求发布 |
| `private_board_resource_matching` | 定向资源撮合 |
| `private_board_deep_matching` | 深度资源推进 |
| `private_board_executive_guest` | 高管观察席 |
| `private_board_brand_feature` | 品牌内容机会（历史定义，当前档位不绑定） |

权益次数通过 `membership_plan_benefit.grant_quantity` 承载：使用带单位的非纯数字文本（如
`6场/年`、`2次/年（每次2小时）`、`工作日24小时内响应`）。当前 board 购买面只读取 API 的
`displayValue`，不读取纯数字对应的 `usageLimit`，因此不要把次数写成纯数字；若未来要按
locale 格式化数值，应同步改造购买面。

三档实际权益集（plan benefit 数量）：

- 启航 6 条：社群、线上闭门沙龙 6 场/年、线上同侪私董小组 8–10 人 6 次/年、年度峰会 1 席/年、资源需求发布 4 次/年、工作日 24 小时内响应。
- 领航 9 条：社群、线上沙龙 6 场/年、峰会 2 席/年、固定同侪私董小组 10–12 人 8 次/年（至少 2 次线下）、企业互访/城市闭门活动 4 次/年、1 对 1 私董教练 2 次/年、资源需求不限次、定向撮合 2 次/年、专属会员经理 4 小时内响应。
- 远见 13 条：社群、线上沙龙 6 场/年、峰会 4 席/年、远见私董小组 8–10 人 6 次/年、企业互访/城市闭门活动 6 次/年、深度企业参访 2 次/年、1 对 1 私董教练 6 次/年（4 首席 + 2 专项）、团队工作坊 1 次/年、资源需求不限次、定向撮合 6 次/年、深度资源推进 2 次/年、高管观察席 2 席、首席顾问/管家 2 小时内响应。

zh-CN locale 同步权益名称与描述；en-US locale 将显示次数覆盖为英文值（如 `6 sessions/year`）。
天使会员仅保留原 `private_board_community_access` 权益与资格，不获得三档新增的具体权益。所有绑定到私董会计划的 benefit_code 必须以 `private_board_` 开头，绝不能出现 `angel_` 或退出轮次、跟投、回购类权益；买卖双方也不得把私董会作为投资产品宣传。

### 2.4 天使会员的私董会社群权益

所有天使等级（普通/黄金/钻石）继续保留：

- 资格 `private_board_community_access`；
- 展示权益 `private_board_community_access`（`included`）。

购买页天使卡片会展示「可加入私董会社群」，与私董会三档会员使用同一社群能力。

## 3. 限员与开关

- 每个方案在 `membership_plan.max_members` 上配置人数上限：启航 150、领航 50、远见 20；`0` 表示不限。
- `member_count` = 该方案下未过期的私董会订阅去重主体数（`pending` /
  `pending_activation` / `active` / `grace_period`）。三档分别计数、互不占用名额。
- 全局开关在 `membership_catalog_program.enabled`（`audience='board'`）；关闭后购买页隐藏
  私董会会员页签，购买返回 `409 membership_program_disabled`。
- 满员返回 `409 membership_tier_full`；购买者本人已持有该方案时不重复计数。
- 购买页按档显示“名额已满”；部分档位满员时提示“部分档位名额已满”，只有全部档位都不可购买时才提示“本期名额已满”。

## 4. 企业微信联系方式

天使会员与私董会会员都属于高价值人工服务，购买页需要提供直接联系通道：

- 管理端在项目卡上维护 `contact`：`wecomQrUrl`（企业微信二维码地址）、`wecomId`
  （企业微信号）、`note`（备注）。
- 数据存放在 `membership_catalog_program` 的 `wecom_qr_url` / `wecom_id` / `contact_note`
  列，按 `audience` 分别配置。
- 购买页在对应页签底部展示「添加企业微信，直接联系」：二维码、企业微信号（可复制）与备注；
  未配置时整块隐藏。
- 三档共用一个 board 联系方式，由销售按适配度分流；分档专属联系方式尚未实现。

## 5. 管理端信息架构

`/admin/memberships/packages`：

- 受众筛选有「私董会会员」；方案/套餐/分组表单的受众选项有 `board`。
- 页头「设置会员开启」按钮打开「会员项目设置」弹窗；弹窗内切换「天使会员 / 私董会会员」，
  每个页签包含开关、每个等级的「已加入 / 人数上限」、企业微信联系方式与保存按钮。
- 方案表、套餐表沿用现有编辑能力：三档方案可配置权益/资格，套餐可配置价格、有效期、上架状态。
- 三档排行：启航 rank 19、领航 rank 20、远见 rank 21；管理端与购买页均按 rank 排序；这三个 rank 为私董会预留，禁止复用其他受众的 rank。

契约（通用项目资源，`audience` ∈ `angel` | `board`）：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/backend/v3/api/memberships/programs/{audience}` | 读取开关、等级上限/人数、企业微信联系方式 |
| `PATCH` | `/backend/v3/api/memberships/programs/{audience}` | 写 `enabled`、`tiers[{planId,maxMembers}]`、`contact` |
| `GET` | `/app/v3/api/memberships/programs/{audience}` | 读取开关、每个等级的 `planRank` / `maxMembers` / `memberCount` / `purchasable` 与 `contact` |

## 6. 购买页信息架构

`/token-plan` 的「私董会会员」页签复用 `@sdkwork/membership-pc-subscription` 的 board 购买面：

- 顶部展示三档会籍说明、各档独立限员的提示；名额状态按档判断；页面明确展示“不含投资、融资、股权、退出/跟投/回购等权益”。
- 卡片按方案 `planRank` 排序；方案名作为卡片标题（`planName`），所以三档方案名必须唯一。
- 宽屏三列、中屏两列、移动单列；每卡展示：档位名、描述、价格/一年期、剩余名额与上限、权益列表、
  「不赠送平台额度」、标签与「立即加入」；领航带「推荐」。
- 权益列表只展示本档包含的权益；显示为 `权益名称 + grant_quantity 文本`。权益加载还会过滤掉非 `private_board_` 前缀的项，作为 rank 冲突的防线。
- 划线价为空的套餐不显示划线价；领航原同价划线已修正。
- 满员/某档不可购买时，对应按钮变为「名额已满」；部分满员提示为「部分档位名额已满」。
- 底部展示管理员配置的企业微信联系卡。
- 尚未实现：远见“申请加入”独立路径、三档权益对比表、升级抵扣的购买页入口。

## 7. 不变量

| 不变量 | 保障方式 |
| --- | --- |
| 私董会订阅不污染算力会员 | 当前会员查询排除 `angel`、`board` |
| 社群能力只由资格判定 | 天使与三档私董会都授予 `private_board_community_access` |
| 名额按方案独立 | `membership_plan.max_members` + 方案维度计数；三档互不占用 |
| 企业微信联系按受众独立 | `membership_catalog_program` 按 `audience` 唯一 |
| 不自动续费 | 三档套餐 `recurrence_cycle='once'`，到期后重新购买 |
| 不赠送平台额度 | 三档 `gift_quota_amount=0` |
| 无真实划线价不展示 | 三档 `original_price_amount=NULL` |
| 三档差异可计量 | 权益次数写入 `membership_plan_benefit.grant_quantity`，购买面显示 `displayValue` |
| 历史快照不因目录更新改写 | 不对已生效订单、已发放资格/权益做自动回写；存量会员服务由运营按“从优不降级”补发 |
| 私董会不含投资/融资权益 | 只管经营学习、同侪小组、私董教练与企业互访；所有档位 benefit_code 以 `private_board_` 开头，页面与合同明示不含退出/跟投/回购等权益 |
| rank 不与其他受众冲突 | 固定使用 19/20/21；app benefits 接口的 rank 查询不再混入天使/团队权益；静态目录测试守卫 |

## 8. 部署

- 迁移：`0011_membership_private_board`（board 受众、初始单档、天使社群权益）、
  `0029_membership_private_board_tiers`（三档目录、权益、分组、套餐）与
  `0030_membership_private_board_rank_fix_and_benefits`（rank 10/30→19/21、启航线上同侪小组、远见移除品牌内容、行业口径权益；均 `reversible: false`，forward-fix）。
- 种子：`database/seeds/common/003_angel_catalog.sql` 包含三档目录；zh-CN/en-US locale 已同步；
  `seed.manifest.json` 的 locale 版本与校验和已更新。
- 基线：`0001_membership_baseline.sql` 末尾追加三档目录终态，保证新装与升级后目录一致。
- 购买页：`sdkwork-membership` 的 `sdkwork-membership-pc-subscription` 共享 board 购买面；
  Cloud Router 通过 workspace 依赖复用，页面文案在其 i18n 资源中维护。
- 回滚：0029/0030 为 forward-fix；删除已被订单/订阅引用的目录行不安全。
- 验证要求：发布前在真实 PostgreSQL 上应用 baseline + seed + migration，并完成购买→权益发放→续费/退费与三档名额独立性的端到端回归。

## 9. 已知边界与后续

- 三档 1 对 1 私董教练、小组、活动、撮合的实际使用次数与排期仍由运营权益台账维护；售卖系统只负责目录与权益发放，不负责行权核销。
- app benefits 接口按 plan rank 取数；私董会通过保留 rank 19/20/21 与 `private_board_*` 前缀过滤避免串档。长期更彻底的做法是给该接口增加 audience 过滤或改用 plan 存储 ID。
- 三档联系方式共用 board 企微；如需远见专属顾问，需要增加分档联系方式或外链。
- 升级抵扣（`purchases/upgrade`）与远见申请制尚未接入购买页；当前 V1 三档均为直接购买。
- 存量领航订阅的新增权益不会自动补发；需要运营按会员名单补发服务权益并留存记录。
- 现有收益测算与商业条款以 [`private-board-three-tier-plan.md`](private-board-three-tier-plan.md) 为准，实施前需业务/财务/法务评审。
