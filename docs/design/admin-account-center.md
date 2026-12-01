# Admin 账户中心（Account Center）规划与集成说明

状态：已实现并集成
Owner：`sdkwork-account`（能力面）+ `sdkwork-cloudrouter`（admin host）
关联规格：`API_SPEC.md` §4.5/§14–16、`PAGINATION_SPEC.md`、`IAM_SPEC.md`、
`FRONTEND_SPEC.md`、`APP_PC_REACT_UI_SPEC.md`、`I18N_SPEC.md`、`AGENTS.md`（本仓库）

---

## 1. 结论先行：是"直接集成"还是"先补后用"

**结论：后端直接集成，前端先补后用。**

| 层 | 评估 | 处置 |
| --- | --- | --- |
| 后端台账（`sdkwork-account` backend-api） | **已完善**：28 个 operation 覆盖账户、流水、预留、调账、额度批次、计费策略、outbox、健康检查；`acct_account` / `acct_ledger_entry` / `acct_hold` / `acct_points_lot` / `acct_billing_policy` 表真实存在 | 直接集成，不改合约 |
| 前端 admin 包（`@sdkwork/account-pc-admin-accounts`） | **不完善**：`sdkwork.status = scaffold`，6 个裸表单页，无设计系统、无状态可视化、无运维写操作能力 | 重建后集成 |
| 管理端入口（Cloud Router admin header） | **缺失**：路由已挂载，但 header 无模块、侧栏无菜单、无权限提示、无 site-settings 条目 | 本次补齐 |

判定依据：如果按现状"直接集成"，用户在 header 上会得到 6 个只有 `<input>` 和裸 `<table>`
的技术调试页，且没有冻结/预留处置、调账、对账运维这些商业化运营必备能力 ——
不能作为商业化交付物。因此后端按 A 方案直接集成，前端按 B 方案补齐后集成。

---

## 2. 现有账户体系对齐

### 2.1 领域事实

账户是**台账真值源（ledger truth source）**，不承接下单、支付渠道执行与结算打款
（见 `sdkwork-account/AGENTS.md`）。据此，账户中心的能力边界固定为：

- **归账户中心**：钱包余额、账本流水、额度批次、预留（hold）结算/释放、
  人工调账、计费策略（资金从哪来/单笔预留多少）、准入试算、健康与 outbox 运维。
- **不归账户中心**：商品价格（pricing）、充值套餐（recharge）、支付渠道（payment）、
  订单生命周期（order）。这些是 admin 里已有的 `pricingCenter` / `rechargeCenter` /
  `paymentCenter` / `tradeCenter` 模块，本模块只做**资金侧**视角，不重复实现。

### 2.2 账户体系映射表

| 业务概念 | 表 / 合约 | 后台 operation | 页面 |
| --- | --- | --- | --- |
| 钱包账户（现金/积分/算力额度） | `acct_account`、`WalletAccountSummary` | `GET /wallet/accounts` | 总览、账户目录 |
| 账本流水 | `acct_ledger_entry`、`WalletLedgerEntry` | `GET /wallet/ledger_entries` | 账本流水 |
| 额度批次（可过期） | `acct_points_lot`、`WalletPointsLot` | `GET /wallet/points_lots`、`POST /wallet/points/lots/expire` | 额度批次、对账运维 |
| 准入预留 | `acct_hold`、`AccountHoldItem` | `POST /wallet/holds`、`/holds/{id}/settle`、`/holds/{id}/release`、`/holds/expire` | 冻结与预留 |
| 人工调账 | `acct_ledger_entry`（追加式） | `POST /wallet/adjustments`、`/adjustments/cash`、`/adjustments/points` | 人工调账 |
| 计费策略 | `acct_billing_policy` | `GET/POST /wallet/billing_policies`、`/activate`、`/deactivate`、`GET /wallet/billing_policy` | 计费策略 |
| 准入试算 | 策略 + 钱包 | `POST /wallet/billing_policy/authorize` | 准入试算 |
| 台账外发事件 | `acct_outbox_event` | `POST /wallet/outbox/dispatch` | 对账运维 |
| 服务健康 | — | `GET /wallet/health` | 对账运维 |

### 2.3 与前台账户页的关系

前台 `/console/wallet`、`/console/account` 使用 `@sdkwork/account-pc-wallet`（app-api，
`/app/v3/api`）。admin 账户中心使用 `@sdkwork/account-pc-admin-accounts`（backend-api，
`/backend/v3/api`），两者**路径前缀与 SDK family 不重叠**，一个后台操作者看他人钱包，
一个用户看自己钱包，权限与数据范围互不相通。

---

## 3. 行业对齐：信息架构设计

### 3.1 对标

- **Stripe Dashboard → Balance / Payouts / Invoices**：余额与"为什么不能花"分离；
  每笔资金变动可下钻到对应对象；不可变账本，冲正靠反向分录。
- **阿里云费用中心 → 资金管理 / 账单**：冻结（预授权）与可用分离，支持"释放冻结"。
- **GCP Billing → Cost table / Billing reports**：按维度切分视角，先归纳再下钻。
- **AWS Billing Conductor**：计费规则（policy）独立于用量，规则可版本化。

账户中心据此确立三条设计原则：

1. **可花与否优先于总额**：可用 / 冻结 / 冻结占比永远同屏，冻结占比 ≥30% 主动告警 ——
   这是线上事故里唯一没人能回答的问题。
2. **预留是一条有终点的状态机**：`open → settled | released | expired`，运维必须能在界面上
   收口，而不是只能写 SQL。
3. **账本只追加**：修正一律反向分录，界面文案明确"不可撤销，只能再补一笔"。

### 3.2 模块在 header 中的位置

```
首页 | 数据中心 | 应用中心 | 身份与访问 | 实时音视频 | ★账户中心 | 商品中心 | ...
```

插入在 `rtc` 之后、`productCenter` 之前：钱归属 IAM 主体，操作者从"某个用户"跳到
"这个用户的钱包"不该横跨整个 header；而它是所有商业中心的**资金底座**，要排在它们前面。

### 3.3 侧栏结构（4 组 8 项 + 1 个直接入口）

| 分组 | 条目 | 路径 | 权限 |
| --- | --- | --- | --- |
| （直接入口） | 账户总览 | `/admin/accounts/overview` | `wallet.accounts.read` |
| 账本与额度 | 账户目录 | `/admin/accounts/directory` | `wallet.accounts.read` |
|  | 账本流水 | `/admin/accounts/ledger` | `wallet.accounts.read` |
|  | 额度批次 | `/admin/accounts/allowances` | `wallet.accounts.read` |
| 资金回收 | 冻结与预留 | `/admin/accounts/reservations` | `wallet.accounts.operate` |
|  | 人工调账 | `/admin/accounts/adjustments` | `wallet.accounts.adjust` |
| 资金规则 | 计费策略 | `/admin/accounts/policy` | `wallet.billing_policies.manage` |
|  | 准入试算 | `/admin/accounts/simulate` | `billing.admission.read` |
| 对账运维 | 对账与运维 | `/admin/accounts/operations` | `wallet.operations.read` |

分组顺序即业务动线：**定位主体 → 读清发生了什么 → 回收卡住的资金 → 改规则并验证 →
确认服务与积压健康**。

---

## 4. 能力规划与实现状态

| 能力 | 状态 | 说明 |
| --- | --- | --- |
| 账户总览（可用/冻结/占比/批次/多币种现金） | ✅ 已实现 | 冻结占比 ≥30% 告警，金额全部 BigInt 精确 |
| 账户目录（按主体/组织/资产定位） | ✅ 已实现 | 深链 `?owner=` 可在总览、目录、流水、批次间传递主体 |
| 账本流水（服务端分页、方向/余额/业务类型/请求号） | ✅ 已实现 | 每行含 `balanceAfter`，支持资产类型过滤 |
| 额度批次（剩余量、到期、临期/过期标记） | ✅ 已实现 | 7 天临期与已过期分别标记 |
| 冻结与预留（结算/释放/批量过期） | ✅ 已实现 | 每次命令独立幂等键 + 请求号，重放单独提示 |
| 人工调账（现金/积分/算力额度，追加式） | ✅ 已实现 | 业务类型枚举受控；业务流水号可复用重试 |
| 计费策略（版本化编辑、生效策略、启停） | ✅ 已实现 | 保存即新版本；比值 0–1×4 位小数前置校验 |
| 准入试算（放行/冻结量/拒绝原因） | ✅ 已实现 | 不产生预留、不扣费 |
| 对账与运维（健康探针、outbox 派发、批次过期） | ✅ 已实现 | "余额为 0"与"服务不可用"可区分 |
| 主体跨范围搜索（无主体 id 的全局账户搜索） | ⛔ 不在本合约范围 | 后端无全局账户目录；页面已明示需要主体/组织 id |
| 预留列表（分页浏览全部 open hold） | ✅ 已实现 | 新增 `GET /wallet/holds`，页面支持状态/资产过滤、分页与行内处置 |
| 提现/退款发起 | ⛔ 不归本模块 | 归 `order`（提现申请）与 `payment`（退款执行） |

---

## 5. 权限模型

权限码对齐 account 服务 operation family，前端仅作导航与可见性提示，**后端仍为最终裁决**：

```
wallet.accounts.read              读账户/流水/批次
wallet.accounts.operate           结算/释放预留、批量过期
wallet.accounts.adjust            人工调账
wallet.billing_policies.read      读计费策略
wallet.billing_policies.manage    写/启停计费策略
billing.admission.read            准入试算
wallet.operations.read            健康探针与 outbox/过期运维
```

设计要点：

- **查询不等于写入**：只授予 `wallet.accounts.read` 的操作者可以进入总览/目录/流水/批次，
  但侧栏里"冻结与预留""人工调账""计费策略"会整体隐藏（有测试锁定该行为）。
- **权限矩阵穷尽化**：`ACCOUNTS_ADMIN_PERMISSION_MATRIX` 以 `SdkworkAccountsAdminScreen`
  作 key，新增页面不声明权限即 TypeScript 编译失败，不会默认落到最弱权限。

---

## 6. 数据与金额契约

- 金额、点数、id **一律是字符串**，前端不做 `Number()` 转换。分组、求和、占比全部走
  `BigInt`（`format.ts`），避免 `2^53` 之后的静默精度丢失。
- 唯一例外：准入试算的 `estimatedPoints` 按 `int64` number 上传，取值远低于安全整数上限。
- 写操作携带 `idempotencyKey` + `requestNo`：超时重试是**重放**而不是二次扣费；
  重放会在界面上单独提示"本次为幂等重放，未重复扣费"。
- 失败统一呈现 `ProblemDetail.detail` + `traceId`，`traceId` 直接给到支持与日志检索。

---

## 7. 遗留与后续（需跨仓库立项）

1. ~~**`GET /backend/v3/api/wallet/holds`（分页）**~~ —— **已补齐**。见 §7.1。
2. **后台账户全局目录/搜索** —— 当前 `accounts.list` 以调用者主体为默认范围。
   若需"按邮箱/手机号找账户"，应由 IAM 提供主体解析后带 id 进入，而不是在本模块
   自建跨主体查询（会绕过 tenant 隔离）。
3. **权限码上线** —— 上述 7 个权限码需要在 IAM 权限目录中登记并分配给运营角色，
   否则 `resolveAdminRoutePermissionHint` 会把整组菜单过滤掉（fail-closed，符合预期）。
4. **既有合约的 camelCase query 参数** —— `wallet/accounts`、`wallet/ledger_entries`、
   `wallet/points_lots` 的 query 参数仍是 camelCase，不符合 `API_SPEC.md` §16.6。
   本次新接口已按规范落地；存量接口的重命名会破坏已发布 SDK 的调用方，需单独做
   版本化迁移（新增 snake_case 名称 + 旧名过渡别名 + 生成器重新出包），不在本次范围。

### 7.1 新增操作：`GET /backend/v3/api/wallet/holds`

补齐前，运维只能凭 `holdId` 结算/释放 —— 没有那个 id 就无法找到客户被卡住的资金。
该操作让"当前有哪些预留仍冻结着余额"变为可查询：

| 项 | 设计 |
| --- | --- |
| `operationId` | `holds.list`（与 `holds.create/settle/release/expire` 同族） |
| 鉴权 | 双令牌 `AuthToken` + `AccessToken`，与 wallet 读族一致 |
| 查询参数 | `organization_id`、`owner_user_id`、`account_id`、`asset_type`、`status`、`page`、`page_size` —— **全部 lower_snake_case**（§16.6），`pageSize` 不作为 query 名 |
| 过滤语义 | `status` 枚举 `held/settled/released/expired`；未知值返回 **400** 而非静默回退到 `held` |
| 归属语义 | 省略 `owner_user_id` 时取当前操作人；`tenant_id` 始终来自令牌，永不接受请求方指定 |
| 响应 | `SdkWorkApiResponse` + `data.items` / `data.pageInfo`；`version` 为 int64 字符串 |
| 兼容别名 | Rust 边界同时接受 camelCase 过滤器别名（`ownerUserId` 等），避免与存量读接口混用时过滤器被静默忽略 |

实现位置：`crates/sdkwork-routes-account-backend-api/src/wallet_read_router.rs`
（`list_account_holds` 复用已存在的仓储方法）、`http_route_manifest.rs`（GET 条目）、
契约 `apis/backend-api/account/account-backend-api.openapi.json`，并重新生成了
`@sdkwork/account-backend-sdk`。

契约守卫：`crates/sdkwork-routes-account-backend-api/tests/wallet_hold_list_contract.rs`
（4 条：双令牌与响应引用、lower_snake_case 参数闭包与 `status` 枚举、分页信封与
int64 字符串、网关路由表中 GET/POST 同路径不同 operation）。

---

## 8. 落地清单（本次改动）

**sdkwork-account**

- `apps/sdkwork-account-pc/packages/sdkwork-account-pc-admin-accounts/`
  - 重建 9 个页面；新增 `format.ts`（精确金额/占比/时区格式化、ProblemDetail 归一化）；
  - `account-admin-service.ts` 扩展 holds（列表 + 结算 + 释放 + 批量过期）/adjustments/
    points-expire/health/outbox；
  - `AdminPageChrome.tsx` 设计系统原语（Section/Metric/Badge/Table/Pager/Failure/Empty）；
  - 双语文案新增 `reservations` / `adjustments` / `operations` 三个 slice；
  - `permissions.ts` 权限矩阵；`contribution.ts` 增加 `ACCOUNTS_ADMIN_PERMISSION_HINTS`；
  - 新增 `tests/account-admin-commands.test.ts`（14 条，含预留列表过滤与分页转发）。
- 后端 `GET /backend/v3/api/wallet/holds`：契约 + 路由 + 路由清单 + 契约守卫测试，
  并重新生成 `@sdkwork/account-backend-sdk`（见 §7.1）。

**sdkwork-cloudrouter**

- `apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudrouter-pc-admin-shell/src/adminModuleRegistry.ts`
  新增 `accountCenter` 模块与 4 组菜单；`admin-route-permission-hints.ts` 接入账户权限提示。
- `packages/sdkwork-cloudroutes-pc-commons/src/admin-modules.ts` 新增目录条目。
- `packages/sdkwork-cloudrouter-pc-i18n/src/resources/admin/business-management.ts`
  与 `site-settings.ts` 补中英文；`packages/sdkwork-cloudrouter-pc-admin-site` 补图标映射。
- `src/admin/accountAdminHostElement.tsx` 重写为 9 屏 + `?owner=` / `?hold=` 深链；
  `src/admin/accountSdkHostWiring.ts` 按 `commerce.wallet` / `commerce.tokenBank` 真实形状适配。
- `src/index.css` 为账户中心包补 `@source`（Tailwind 才能收集其工具类）。
- 新增 `admin-account-center-runtime.test.ts`（9 条）并纳入 `test:admin`。
