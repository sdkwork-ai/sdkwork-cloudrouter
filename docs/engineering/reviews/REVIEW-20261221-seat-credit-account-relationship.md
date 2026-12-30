# REVIEW-20261221: 席位额度、运行时扣费与账户关联完整梳理

> 历史记录（2026-12-30 更新）：文中 `iam_gateway_membership` 成员投影已退役并由
> migration `0087_retire_iam_gateway_membership` 删除；当前计费主体与席位准入直接读取
> 权威 IAM `iam_organization_membership`，见 `REVIEW-20261230-iam-membership-billing-subject-authority.md`。

本文基于当前 `main` 上 `sdkwork-cloudrouter`、`sdkwork-membership`、`sdkwork-account`、
`sdkwork-order` 的实际代码与数据库 schema，按“席位是什么 → 席位如何产生额度 →
运行时如何使用额度 → 钱记到哪个账户 → 哪些情况会回收额度”的顺序梳理。

## 0. 结论摘要

1. **席位不是钱包，也不是计费账户。** 席位是
   `membership_subscription`（团队订阅）+ `membership_seat_assignment`（具体成员占用的席位）
   提供的商业授权许可。`membership_subscription` 本身不是 `acct_account`。
2. **一个组织订阅只有一个共享的团队额度池。** 组织级 Token Bank 账户（`acct_account`，
   `owner_type='ORGANIZATION'`, `owner_id=organization_id` 的数值 scope）由该组织下所有
   持有效席位的成员共用。不存在「每个席位一个钱包」或「每个成员一个团队钱包」。
3. **席位数量决定每月发放多少额度。** 周期额度基准是
   `seats_purchased × membership_team_term.seat_credit_monthly_amount`；不是
   `seats_used`，也不是“每次调用临时乘以席位”。
4. **使用期的真实扣费发生在 Cloud Router 的组织 Token Bank 钱包上。** 席位只负责
   准入与 usage 归属；真正扣费的是组织 Token Bank lot：
   席位准入 → 团队 Credits/BYOK 闸门 → 预扣（hold 或 postpaid/direct precharge）→
   实际用量结算（capture / release / overage）→ `acct_ledger_entry` 记账并从 lot 扣减。
5. **个人（非席位）流量不经过团队席位/团队 Credits 闸门。** 它使用
   `owner_type='USER'`、`owner_id=user_id` 的个人 Token Bank 钱包，按同样的定价与
   hold/settle 机制扣费；它与团队额度池是两套账户归属。
6. **团队额度是“按订阅周期发放、周期结束过期”的额度。** 团队 base/expansion
   发布额度的 `expires_at` 取「订阅到期时间、周期结束时间（扩容再加报价周期结束时间）」
   的最早值；未用额度不跨周期滚存。
7. **已用掉的额度不回收；缩容/退款只 cap 尚未使用且未被 hold 冻结的额度。**
   cap 只作用于 `cap_eligible` 的 `team_seat_credit` lot，自购 top-up、其他来源 lot
   不受影响。
8. **席位被撤销、换人、暂停、重新分配，不产生账户入账或退款。** 它只影响
   `membership_seat_assignment` 和运行时准入；credits 由组织订阅/周期与席位购买数
   决定，和具体哪个成员占用席位无一一对应关系。

---

## 1. 标识与账户关联关系

### 1.1 三套组织标识及投影

| 标识 | 形式 | 主要出现位置 |
| --- | --- | --- |
| 原始 IAM 组织 subject | 文本，常见 `iamorg-<uuid>`；旧组织也可能是数值文本 | `membership_subscription.subject_id` / `organization_id`、`membership_team_term.organization_id`、`membership_seat_assignment.organization_id`、`membership_team_credit_*` 的审计 `organization_id` |
| 数值组织 scope | `organization_scope_id(Some(raw))` 后的 63-bit 正整数 | `acct_account.organization_id` / `owner_id`、`acct_token_bank_lot.organization_id` / `owner_id`、`iam_gateway_membership.organization_id`、`ai_metering_usage.billing_organization_id`、Cloud Router `GatewayBillingContext.organization_id` |
| 组织展示名快照 | 字符串 | `iam_gateway_membership.organization_name_snapshot`、usage attribution 快照 |

原始 IAM 组织 subject 与数值 scope 之间没有数据库 FK，只有
`sdkwork_utils_rust::organization_scope_id` 这一**单向投影**：

- 数值文本原样通过；
- 字符串型通过确定性映射得到非 0 的 63-bit 正整数（`organization_scope_id`）；
- 不能从数值反推出原始字符串。

团队 membership 行在 `organization_id` 与 `subject_id` 上都保存原始组织 subject。
Cloud Router 的 gateway 投影与 API key 上下文只带数值 scope，所以：
- 席位准入在 Rust 侧把 membership 原始组织 id 投影到数值 scope 后比较；
- LOGIN 席位触发先通过 membership 的
  `resolve_team_organization_subject_by_scope` 把数值 scope 解析回原始 subject，再调用
  membership 的 trusted LOGIN trigger。这就是本轮修复的
  `2f822b3` / `5cdc1366f`。

### 1.2 账户唯一键

`acct_account` 的唯一键是：

```text
(tenant_id, organization_id, owner_type, owner_id,
 asset_code, currency_code, account_purpose)
```

团队钱包的固定组合：

```text
tenant_id       = 数值 tenant
organization_id = organization_scope_id(raw org)
owner_type      = 'ORGANIZATION'
owner_id        = organization_scope_id(raw org)
asset_code      = 'token_bank'
currency_code   = 'TOKEN_BANK'
account_purpose = 'GENERAL'
```

个人钱包：

```text
tenant_id       = 数值 tenant
organization_id = 0
owner_type      = 'USER'
owner_id        = user_id
asset_code      = 'token_bank'
currency_code   = 'TOKEN_BANK'
account_purpose = 'GENERAL'
```

Cloud Router 的 `PostgresGatewayBillingStore.account()` 用
`GatewayBillingContext.wallet_owner_type()` / `wallet_owner_user_id()` 决定查哪一类钱包；
`billing_context()` 对 `BillingOwnerKind::Organization` 使用
`billing_organization_id`，对 `BillingOwnerKind::Personal` 使用 personal 的
organization scope（0）和当前 `user_id`。

---

## 2. 实体关系总图

```text
IAM organization (原始 subject: iamorg-…)
   │ 单向投影 organization_scope_id()
   ▼
数值 organization scope
   │
   ├── membership_subscription (tenant_id text, organization_id/subject_id raw)
   │      ├── membership_period (current_period_id)
   │      ├── membership_team_term
   │      │     ├── seat_unit_price_minor / currency_code     (席位售价快照)
   │      │     ├── seat_floor / seat_ceiling                (可扩范围)
   │      │     └── seat_credit_monthly_amount               (每席每月 Credits)
   │      │         + seat_credit_policy_version
   │      ├── membership_seat_assignment (状态: active / suspended / revoked)
   │      │     └── seat_no, user_id, subscription_id, membership_id
   │      └── membership_team_credit_schedule
   │            └── membership_team_credit_cycle  (月末锚定, cycle_key = YYYY-MM)
   │                  └── membership_team_credit_posting
   │                        (kind: monthly_base / expansion;
   │                         status: pending → posted / failed / voided)
   │                        │ AccountTokenBankLotPort.grant_token_bank_lot
   │                        ▼
   │                  acct_account  (ORGANIZATION / token_bank / GENERAL)
   │                        ├── acct_token_bank_lot
   │                        │     source_type = 'team_seat_credit'
   │                        │     source_id   = '{subscription_id}:{cycle_key}'
   │                        │     cap_eligible = true
   │                        │     granted_amount / remaining_amount / reserved_amount
   │                        │     expires_at / cap_target_remaining
   │                        │     └── acct_token_bank_lot_posting
   │                        │            grant / debit / expire / cap_forfeit
   │                        ├── acct_hold
   │                        │     └── acct_token_bank_lot_reservation
   │                        │            (hold → 多个 lot 的预留明细)
   │                        └── acct_ledger_entry (CREDIT grant / DEBIT 实际消费)
   │
   └── ai_metering_usage / ai_metering_request_trace
          ├── billing_organization_id = 数值 scope
          ├── billing_wallet_id = acct_account.uuid
          ├── commerce_subscription_id
          ├── usage_attribution_snapshot.membershipSubscriptionId
          ├── usage_attribution_snapshot.membershipSeatAssignmentId
          └── request_id / api_key_id / user_id
```

### 2.1 关键外键/逻辑关联表

| 起点 | 终点 | 关联键 |
| --- | --- | --- |
| `membership_seat_assignment.subscription_id` | `membership_subscription.id` | 直接 id；席位只属一个订阅 |
| `membership_team_term.subscription_id` / `period_id` | `membership_subscription.id` / `membership_period.id` | 订阅价格与额度政策快照 |
| `membership_team_credit_posting.subscription_id` / `cycle_id` | `membership_subscription.id` / `membership_team_credit_cycle.id` | 周期额度义务 |
| `membership_team_credit_posting.account_organization_id` | `acct_account.organization_id` (同时 owner_id) | 团队钱包定位；不是原始 `iamorg-…` |
| `membership_team_credit_posting.posting_ref` | `acct_token_bank_lot_posting.posting_ref` | 唯一业务引用；重放不重复入账 |
| `membership_team_credit_posting.subscription_id` + `cycle_key` 计算出的 source id | `acct_token_bank_lot.source_id` | `{subscription_id}:{cycle_key}`，base 与 expansion 同池 |
| `membership_team_credit_posting.account_id` / `account_lot_id` / `account_ledger_entry_id` | account 收款回执 | 入账成功后写回 receipt；是实际落账证据 |
| `acct_token_bank_lot.account_id` | `acct_account.id` | lot 属于哪个钱包 |
| `acct_token_bank_lot_reservation.hold_id` / `lot_id` | `acct_hold.id` / `acct_token_bank_lot.id` | hold 对每个 lot 的冻结明细 |
| `ai_metering_usage.billing_wallet_id` | `acct_account.uuid` | usage 记录钱包 |
| `ai_metering_usage.commerce_subscription_id` + attribution snapshot | `membership_subscription.id` / `membership_seat_assignment.id` | usage 证据，不是扣费账户 FK |
| Cloud Router hold `business_no` / idempotency | `cloudrouter:{request_id}:precharge` | 请求级关联；`acct_hold.source_id` 存的是**发起用户 id** |
| `acct_hold.owner_type` / `owner_id` | 团队为 `ORGANIZATION` / 数值组织 scope；个人为 `USER` / user_id | 钱包属主；不是 usage seat 的归属 |

---

## 3. 席位本身如何收费（license price）

“席位费用”和“模型使用 Credits”是两条不同的账：

- **席位费用**在购买/扩容时通过 order/payment 支付；
- **团队 Credits**是订阅附带的、按周期发放到组织 Token Bank 的额度，用来支付模型调用。

### 3.1 管理端开通（运营 grant）

`grant_admin_team_subscription`：

- 由组织管理员/运营调用后台接口开通；
- 写 `membership_subscription`、`membership_period`、`membership_team_term`；
- 使用与付费团队套餐相同的生命周期与 team term 快照，但订单号是合成的
  `admin-grant:{requestId}` / `ADMIN-GRANT-{requestId}`，**没有真实 order/payment**；
- 席位数量在 `seats_purchased`，受套餐 `seat_min` / `seat_max` 校验；
- 激活阶段 `ensure_team_credit_cycle_in_tx(...)` 生成当前周期 base 义务；
- 提交事务后调用 `settle_team_credit_obligation`，在返回前把 base posting 结算到
  account Token Bank；replay 路径也会再次结算，所以下一次席位分配能立即看到 Credits。

### 3.2 管理员扩容席位（运营免费扩容）

`expand_admin_team_subscription_seats`：

- 入口：后台 `teamSubscriptions.expandSeats`，权限 `commerce.memberships.manage`；
- 校验组织 active、当前 active bound 团队订阅/current term、总席位不超过
  `seat_ceiling`；
- `seats_purchased += seats`，写 `membership_change_log`：
  `action='seat_purchase'`、`reason='admin_team_seat_expansion'`；
- **没有 order、没有 payment**（这是运营赠送/扩容，不是销售订单）；
- 通过 `record_team_expansion_credit_in_tx` 按当前周期剩余时间发放**按比例当前周期额度**；
- 事务提交后立即 `settle_team_credit_obligation`；
- 同 `request_id` 重放不重复加席位/额度；同 key 不同 seats 返回冲突。

### 3.3 付费购买/付费扩容

- 付费团队套餐购买、续费、升级通过 order 域完成，再调用 membership fulfillment；
  团队 term 捕获 `seat_unit_price_minor`、货币、席位上下限、每席月度 Credits 等；
- 付费 add seats（`action=add_seats`）有不可变的 order quote：
  `seat_unit_price_minor` 来自当前 team term；
  `quoted_amount_minor = ceil(seat_unit_price_minor × added_seats × remaining_time / total_time)`，
  任何正剩余时长至少 1 minor unit；
  见 `sdkwork-order-repository-sqlx::membership_seat_quote::prorated_seat_charge_minor`；
- quote 冻结 `requested_at`、`valid_until`、`subscription_version`、`term_version`；
  fulfillment 校验 quote 仍对应当前订阅/term，且 `paid_at` 落在报价有效期；
- 成功后增加 `seats_purchased`，并按 `quote_requested_at` 到周期结束的剩余时间生成
  expansion Credits posting，见 `record_team_expansion_credit_in_tx`。

### 3.4 席位分配/撤销/暂停

- 分配：`membership_seat_assignment`，记录 `seat_no`、`user_id`、
  `subscription_id`、状态 `active`；
- 登录策略自动分配：membership trusted `trigger_system_team_seat_login` 根据政策/容量
  分配；Cloud Router 的 `TeamSeatLoginTriggerBillingSubjectResolver` 在组织流量进入时调用；
- 暂停：`state='suspended'` 仍占用席位（唯一索引覆盖 active/suspended），但
  Cloud Router `ACTIVE_SEAT_ROWS_SQL` 只读 `state='active'`，所以 suspended 不能通过
  运行时席位准入；
- 撤销：`state='revoked'`，保留历史行并释放唯一占用；
- **这些动作不写 account lot、不产生 Credits 或扣费**；席位只是授权与 usage 归属依据。
  撤销/换人不会重新发放或退还组织额度；额度只跟订阅的购买席位数与周期有关。

---

## 4. 团队 Credits 的发放逻辑（membership）

核心文件：
`sdkwork-membership/crates/sdkwork-membership-repository-sqlx/src/team_credit.rs`。

### 4.1 月度周期

- 每个团队订阅一条 `membership_team_credit_schedule`，`anchor_at = subscription.starts_at`；
- 时区只支持 `UTC`；
- 周期按锚点加自然月计算，且每次都从原始 anchor 计算，月末截断不漂移
  （Jan 31 → Feb 28 → Mar 31）；
- `cycle_key = YYYY-MM`；`cycle_id = team-credit-cycle:{tenant}:{subscription}:{cycle_key}`；
- 只处理包含本次 `at` 的周期；历史错过周期不补发（`lapsed cycles are never replayed`）。

### 4.2 基础月度额度（monthly_base）

- 读取当前 active bound 订阅的 current `membership_team_term`；
- 只有 `seat_credit_monthly_amount` 与 `seat_credit_policy_version` 都已配置才生成额度；
  **未配置的团队套餐不会产生团队 Credits**；
- `base_credit_amount = seats_purchased × seat_credit_monthly_amount`；
- 在周期内第一次 ensure 时插入一条 `kind='monthly_base'` 的
  `membership_team_credit_posting`；
- 当前周期已有 cycle 行时不重算 base `seats_basis` / `base_credit_amount`
  （已有周期保持当时快照）；下一周期再按当时 `seats_purchased` 计算；
- base posting 过期时间：
  `min(subscription.expires_at, cycle_end)`。

### 4.3 扩容额度（expansion）

`record_team_expansion_credit_in_tx`，输入来自付费扩容 quote 或管理员扩容：

```text
remaining_micros = quote_requested_at → cycle_end
cycle_micros     = cycle_start → cycle_end
amount = floor(
    added_seats × monthly_rate_per_seat × remaining_micros / cycle_micros
)
```

- 整数向下取整（floor）；`amount == 0` 时不创建 posting；
- 周期以报价请求时间（admin 为操作 requested_at）所属周期为准；
- 使用 quote 冻结的 `term_version` 取当时的 `seat_credit_monthly_amount`，避免价格漂移；
- 过期时间取以下最早值：`subscription.expires_at`、报价周期结束时间、`cycle_end`；
  已过期则不发放；
- posting key 包含 `cycle_key` 与 `order_id`（admin 使用合成
  `admin-seat-expansion:{requestId}`），同订单同周期唯一；
- 同一个订阅同一周期的 base 与所有 expansion 的 `source_id` 都是
  `{subscription_id}:{cycle_key}`，因此进入 account 后共用一个可 cap 的 lot 池。

### 4.4 posting → account lot

`grant_command()` 构造 `GrantTokenBankLotCommand`：

```text
tenant_id        = membership tenant text
organization_id  = account 数值组织 scope
account_id       = ""（account 按 owner 定位/初始化钱包）
owner_user_id    = account 数值组织 scope（团队钱包属主）
amount           = posting.amount（Token Bank 整数点）
source_type      = "team_seat_credit"
source_id        = "{subscription_id}:{cycle_key}"
posting_ref      = posting.posting_key（唯一）
expires_at       = posting.expires_at
cap_eligible     = true
owner_type       = "ORGANIZATION"
account_purpose  = "GENERAL"
request/idempotency = 由 posting_key 派生的稳定哈希
```

account 侧 `grant_token_bank_lot` 在一个事务里写：
- `acct_ledger_entry`（CREDIT，`token_bank`，business type 默认 `token_bank_grant`）；
- `acct_token_bank_lot`（按 `(tenant, organization, account, source_type, source_id)`
  唯一，所以同一订阅周期只有一个该来源 lot，base/expansion 追加到该 lot）；
- `acct_token_bank_lot_posting`（`posting_kind='grant'`，唯一 `posting_ref`）；
- 同步更新 `acct_account.available_amount`。

membership 收到 receipt 后把 `account_id`、`account_lot_id`、
`account_ledger_entry_id`、`posted_at` 等写回
`membership_team_credit_posting`，并把 posting 状态改为 `posted`。
账号侧幂等重放 + membership posting 唯一键保证重试不会重复发额度。

### 4.5 立即结算与后台 worker

- 管理员 grant/expand 在业务事务提交后调用
  `settle_team_credit_obligation` / `settle_team_credit_postings_for_subscription`：
  只针对该订阅，使用与周期 worker 相同的 claim/lease/发放入账栅栏；
- 后台 `process_due_team_credit_postings` 会：
  1. `ensure_due_team_credit_cycles` 扫描 active/bound 团队订阅创建当前周期 base；
  2. claim `pending/failed` posting（advisory lock + 120s lease + `FOR UPDATE SKIP LOCKED`）；
  3. 调用 account grant；成功 `posted`，失败 `failed` 并按
     `30s × 2^attempts`（最长 1 小时）重试；
  4. 处理 cap posting、处理到期 lot 过期；
- 订阅级 advisory lock 让 grant 与 refund/cap 串行化：退款要么看到已 posted 的额度并
  cap，要么先 void posting 让 worker 跳过。

---

## 5. 运行时扣费全链路（Cloud Router）

### 5.1 解析计费主体

`PostgresBillingSubjectResolver`（`billing_subject_resolver.rs`）：

1. `tenant_id<=0` 或 `user_id<=0` → personal；
2. 读取 `iam_gateway_membership` 中 active 的成员关系（API key 的 `organization_id` 是数值 scope）；
3. API key 显式绑定组织（`organization_id != 0`）：
   - 必须有该数值组织的 active 成员投影，否则 `MembershipRequired`；
   - 组织流量 → `BillingOwnerKind::Organization` / `billing_organization_id=数值 scope`；
4. API key 未绑定组织：
   - 0 个 active 组织 → personal；
   - 1 个 → 该组织（`SingleMembership`）；
   - 多个 → 取 `is_primary`；多个且无 primary → 告警并回退 personal。

装饰器顺序（`billing_subject_resolver_for_pool`）：

```text
基础 resolver
  → TeamSeatLoginTriggerBillingSubjectResolver  (仅 Organization)
  → TeamSeatAdmissionBillingSubjectResolver     (仅 Organization)
```

- 登录 trigger：组织流量先调用 membership LOGIN 触发命令，可能按登录策略分配
  `dept_login` 席位；随后准入从席位账本读取，确保本次分配可见；
- 准入：`PostgresTeamSeatAdmissionResolver`：
  - 校验 tenant/org/user 都是正数；
  - `iam_gateway_membership` 中组织成员必须 active；
  - 读取 active 席位（`membership_seat_assignment.state='active'`）
    及订阅（`subject_type='organization'`、绑定状态 `bound`、同 tenant/org、
    status `pending_activation`/`active`/`grace_period` 且未过 expires/grace）；
  - 原始 IAM 组织 id 与数值 scope 通过 `organization_scope_id` 匹配；
  - 返回 `TeamSeatAdmission { subscription_id, seat_assignment_id, seat_no, subscription_status }`。

任何组织流量没有有效席位 → `TeamSeatRequired` → HTTP 403 `team_seat_required`；
resolver/store 不可用 → 503 `team_seat_unavailable`。显式组织绑定 API key 的
映射不可用时 fail closed，不降级到个人计费。

### 5.2 席位通过后再过 Credits / BYOK 闸门

`TeamServiceCreditInterceptor::before` 的顺序（在 `invocation_router.rs` 的调用管线里，
位于 `BillingPolicyInterceptor` 之后、路由选择/定价/预扣/上游调用之前）：

1. personal 流量直接跳过；
2. Organization 必须有已解析的 `team_seat_admission` evidence，否则 `TeamSeatRequired`
   （即使钱包有额度也不能绕过席位）；
3. 服务端显式非计费路由（Free 管理操作等）在通过 seat 后放行，不再要求 Credits；
   延迟/异步 Free create 必须并要求 async usage registration 持久化服务端 billing context；
4. `admit_team_service_credit`：
   - 读 `acct_billing_policy`（服务端 policy，scope 可按 API key/user/org/tenant/platform）；
   - `ChargeMode::Byok` → `ByokExempt`，设置 `charging.waived`；
   - 其他 charge mode（prepaid / postpaid / credit-line / plan allowance / free trial）
     → 查 `GatewayBillingStore.team_service_credit_usable_points`；
   - `usable_points > 0` 才通过；否则 `Required` → 403 `team_credits_required`；
   - store 缺失/读取错误 → `Unavailable` → 503 `team_credits_unavailable`；
5. 通过后进入路由选择、定价与结算；BYOK 请求跳过 hold/debit，usage 标记 waived/settled。

可用额度定义（`gateway_billing_account.rs`）：

```sql
SELECT 钱包:
acct_account
WHERE tenant_id = ? AND organization_id = ?
  AND owner_type = 'ORGANIZATION'
  AND owner_id = organization_id
  AND asset_code = 'token_bank'
  AND account_purpose = 'GENERAL'

可用值:
SUM(acct_token_bank_lot.remaining_amount)
WHERE account_id = 钱包.id
  AND status = 1
  AND remaining_amount > 0
  AND (expires_at IS NULL OR expires_at > now())
```

- `remaining_amount` 已是「未被 hold 冻结」的余额；`reserved_amount` 不在可用值里；
- 过期或非 active lot 即使还没被 sweep 也不计入；
- 一个 lot 都没有时保留 legacy 回退：使用 `acct_account.available_amount`；
- 没有组织钱包 → 返回 0（不是报错）；
- 读 wallet/lot 出错 → 返回错误 → 503 fail closed。

> 注意：闸门判断的是“存在正的可用 Credits”，不等于“当前预扣金额一定够”。
> 预扣阶段还会按定价估算做 `authorize_charge` / hold，余额不足会拒绝或由 account
> 的 admission 决定可 hold 的金额。

### 5.3 预扣、定价与结算

`BillingTransactionInterceptor` / `billing_transaction.rs`：

- `BillingMode::Free` 或不需要结算 → 跳过；
- 已 `waived`（BYOK/AdmitFree）→ 跳过预扣与结算；
- 根据 `cloudrouter_pricing_plan` 的 `settlementMode`（Synchronous/Async）与
  `chargeMode`；若 invocation account 已知 billing mode，Prepay/Postpay 优先覆盖为
  `PrepaidAdjustment` / `Postpaid`；
- `PrepaidAdjustment` + Synchronous：
  - 从模型价格和（若有）输出上限估算预扣金额；
  - `authorize_charge`（account policy/admission）可 `Reject` / `AdmitFree` /
    `AdmitDeferred` / `Admit { hold_points }`；
  - 实际创建 hold（`precharge_hold`）：账户 `available_amount -= H`，
    `frozen_amount += H`，**此时不写 ledger**；
  - 同事务写 `acct_hold`（`business_no=cloudrouter:{requestId}:precharge`，
    `owner_type/owner_id=团队 ORGANIZATION/组织 scope`，
    `source_id=调用用户 user_id`），
  - 并对该组织的 `acct_token_bank_lot` 逐 lot 预留：
    `remaining_amount -= take`，`reserved_amount += take`，
    插入 `acct_token_bank_lot_reservation`（`hold_id, lot_id, reserved_amount, ...`）； 
  - lot 选择顺序：`expires_at ASC NULLS LAST, created_at ASC, id ASC`
    （先用最早过期的额度）。
- `PrepaidAdjustment` + Async：保留 legacy 的 `precharge(context, amount)` **直接预扣
  ledger**（不是 hold），由 usage settlement worker 后续对账；
- `Postpaid`：不创建 hold，实际用量产生后扣款（sync 在响应后，async 由 worker）；
- 同步结算（`BillingSettlementInterceptor`，在使用量记录之后）：
  - 实际金额 `actual` 来自 pricing settlement（已按 cash→Token Bank 换算规则换成
    Token Bank 整数点）；
  - `actual == 0` → 释放 hold（不写 ledger）；
  - `actual <= hold` → `settle_hold`：账户冻结减 hold 金额、可用为「本次 hold 多冻结
    的部分」退回；lot reservation 的 capture=actual，剩余 release/forfeit；
    只写一条 `acct_ledger_entry` 实际消费 debit，不写“先扣再退”；
  - `actual > hold` → 先 `settle_hold(hold 全额)`，再把差额
    `charge_postpaid(context, overage)` 作为单独的幂等 debit；两者都记账，避免
    hold API 不允许 capture 超过冻结额导致漏收；
  - hold 已过期/已释放 → 将实际消费按 `hold-expired-capture` 后付费 debit；
  - 写 usage settled 标志；
  - 如果 provider 失败：保留席位准入状态但 `release_hold` 释放预扣，不产生 ledger 消费；
  - 如果 usage 事实持久化失败：保留/不释放 hold，fail closed 等待对账。
- 异步结算：不使用同步 `settle_hold`，由异步 usage worker 以同一套
  `ai_metering_usage` + `GatewayBillingContext` 做最终结算；worker 需要启用
  `SDKWORK_CLOUDROUTER_BILLING_SETTLEMENT_MODE`/结算 worker 配置，否则异步模式报错。

### 5.4 异步完成时重新校验

`async_usage_settlement.rs`（`ReplayAsyncUsageSettler::billing_decision`）：

- 从持久化的 server-authored `AsyncUsageBillingContext` 读 org/user/seat/subscription；
- 重新调用 `current_team_seat_admission`：
  - 当前席位必须仍是同一 subscription + seat_assignment（`matches_admission`）；
  - 撤销/换席/换订阅 → fail closed，不扣费；
- 再读取当前 account policy/Credits：
  - 已持久化 `byok waived` 的任务：仍重验席位，但保留历史 waived 决定，后续 policy
    变更不能改回收费；
  - 已持久化非 waived 任务：不再因后来改 BYOK 而免扣；
  - 未决定任务：`admit_team_service_credit` 失败则拒绝结算（不会扣费）；
- BYOK waived 任务结算时 usage 标 `settled` / zero debit；普通团队任务扣组织钱包；
- 伪造的异步 metadata/classification 不能 waiver 或绕过 completion gate。

### 5.5 个人（非席位）计费

- `BillingOwnerKind::Personal`：`GatewayBillingContext.organization_id=0`，
  `wallet_owner_type='USER'`、`wallet_owner_user_id=user_id`；
- `TeamSeatAdmissionBillingSubjectResolver` 和 `TeamSeatLoginTriggerBillingSubjectResolver`
  对非 Organization 直接透传，不调用团队席位 resolver/LOGIN trigger；
- `TeamServiceCreditInterceptor` 直接返回，不查询组织额度；
- 个人 Token Bank 钱包仍走同一套预扣/结算：hold → settle，只是 owner 是 USER、
  organization_id=0；
- 个人也可以有 `acct_billing_policy`（含 BYOK），但不是团队 Credits；
- 未绑定组织的 API key 如果只有 1 个组织成员关系，resolver 会选团队（SingleMembership）；
  只有 0 个或 ambiguous 多组织无 primary 才回退个人；显式绑定组织不可解析时 fail closed。

---

## 6. 额度过期、缩容与退款回收

### 6.1 过期

- Team credit posting 的 `expires_at` 在发放时确定：
  - base：`min(subscription.expires_at, cycle_end)`；
  - expansion：`min(subscription.expires_at, quote period end, cycle_end)`；
- 周期结束通常是该周期额度到期时间；未用额度**不会滚存**到下一周期；
- worker 扫描 `posted` 且 `expires_at <= now` 且未处理的 posting，按 tenant/org 调用
  account `expire_token_bank_lots`；account 只移除**未预留的 remaining_amount**；
  已用/正在 hold 里的金额不回收；
- membership 对该批 due postings 写 `expiry_processed_at`，防止重复 sweep；
- 过期 lot 即使没被 sweep，也不会被 team usable 查询计入。

### 6.2 缩容 cap

`enqueue_team_credit_cap_in_tx`（`membership_team_credit_cap_posting`）：

```text
target_remaining = floor(
    target_seats × monthly_rate_per_seat × remaining_cycle_micros / cycle_micros
)
```

- 对象：`source_type='team_seat_credit'`，`source_id='{subscription_id}:{cycle_key}'`
  的整个 cycle 额度池；
- 写入绝对上限 `target_remaining_amount`；
- account `cap_token_bank_lot_source`：
  - 只处理 `cap_eligible=TRUE` 的 source-scoped lot；
  - 只降低 unreserved `remaining_amount` 到绝对目标；`reserved_amount` 不动；
  - 已有 `cap_target_remaining` 与新目标取较小值，cap 只能继续收紧；
  - 实际扣走的部分（`granted - remaining - reserved`）视为已使用 Credits，不追回；
  - 自购 top-up 使用的是其他 `source_type`/来源，不会被团队 cap 触及。

### 6.3 退款回收（membership `apply_team_credit_refund_in_tx`）

| 退款对象 | 处理 |
| --- | --- |
| `purchase`（整个首次购买） | 该订阅所有 cycles 标记 `cancelled`、schedule `closed`、所有 postings（pending/failed/posted）`voided`；每个有 posting 的 cycle 入队 target=0 的 cap posting |
| `renew` / `upgrade` | 只处理 `period_id = 被退款 period` 的 cycles：取消这些周期、void 对应 postings、target=0 cap；上一期恢复的周期不动 |
| `add_seats` | 只 void `kind='expansion' AND source_order_id=退款订单` 的 postings；对受影响的 cycle 重新计算 `allowed_amount = 仍为 posted 的 base/其他 expansion 之和`，写入该 cycle 的绝对 cap target，保留基础额度与其他扩容额度 |
| 防御性 late grant cap | 如果 grant 在 refund void 后仍到达 account（竞态），receipt mark 失败时重新计算合法 target 并追加 cap，避免退款后又可用 |

- 这些 membership 事务与 worker grant 用同一个 per-subscription advisory lock 串行；
- 退款 cap 不追回已消费额度，不动 hold 的 reserved 部分；
- `membership_purchase_refunded` 写入 posting `last_error` 作为审计说明。

### 6.4 席位缩减与席位撤销不是同一件事

- **缩减购买席位**（shrink，走 order/quote）：减少 `seats_purchased`，按上面的
  `target_seats` 公式 cap 当前周期未使用团队额度，可能生成退款/额度回收义务；
- **撤销/暂停某个席位分配**：只改 `membership_seat_assignment`，不改购买席位、
  不改 cycle/posting、不改 account；不会回收额度（额度是组织共享池，由订阅购买数决定）；
- **管理员扩容**：增加 `seats_purchased`，不收费但按剩余周期发 expansion credits；
- **管理员 grant**：不收费（运营赠送）但同样激活 standard term 与发放 base credits。

---

## 7. 关键不变量、幂等与安全检查

1. **seat before credits**：团队请求的 `team_seat_admission` evidence 必须先存在，
   否则即使钱包有钱也 403 `team_seat_required`；`TeamServiceCreditInterceptor`
   和 `resolve_billing_subject_or_personal` 都有 defense-in-depth。
2. **BYOK 仍需 seat**：`ChargeMode::Byok` 只跳过 Credits 可用性查询与 hold/debit，
   不能跳过席位；只认服务端 `acct_billing_policy`，不认客户端字段/header。
3. **个人流量不查团队闸门**：`billing_owner != Organization` 在登录 trigger、seat
   admission、team credit interceptor 各处直接透传。
4. **客户端不能指定计费主体/席位**：billing subject 来自 API key 鉴权上下文和
   `iam_gateway_membership`；usage attribution 的席位来自服务端 admission。
5. **额度发放幂等**：
   - `membership_team_credit_schedule`、cycle 唯一键；
   - `membership_team_credit_posting` 的 `posting_key` / `posting_ref` 唯一；
   - account `acct_token_bank_lot` 的 `(tenant, org, account, source_type, source_id)`
     唯一；
   - account `acct_token_bank_lot_posting.posting_ref` 唯一；
   - account grant/ledger/hold 均有 idempotency key + request hash；
6. **并发保护**：
   - grant worker 与 refund 共用 per-subscription advisory lock；
   - cycle ensure 全局 advisory lock + claim lease 120s；
   - account wallet 乐观锁版本冲突有界重试（4 次、带 jitter）；
7. **过期不得超用**：team usable 查询排除过期/非 active lot；reserve 选 lot 时也按
   `expires_at > now` 过滤；hold settle 时若 backing lot 已过期，未使用预留会
   forfeit 而非返还。
8. **usage attribution 不可篡改**：`GatewayUsageAttribution::apply_membership_team_seat`
   只在字段为空时写入 membership subscription/seat id，并同时填
   `commerce_subscription_id`；不会覆盖已有证据；`ai_metering_usage` 的
   `usage_attribution_snapshot` 保存不可变快照。
9. **失败关闭**：成员投影不可用对显式组织 key 报错；team credit store/policy 读取失败
   为 503；空额度/无 seat 为 403；不静默降级到个人计费。未绑定组织 key 的瞬时失败
   仍保留既有个人降级（设计如此，本次未改变）。
10. **操作审计**：管理员 grant/expand 写 `membership_change_log`
    （`seat_purchase` + reason `admin_team_seat_expansion` 或 grant reason）；account
    入账成功后 membership posting 保存 account receipt（account/lot/ledger ids）。

---

## 8. 端到端数字示例

假设团队订阅：

```text
monthly_rate_per_seat = 2000 Credits
seats_purchased       = 5
period/cycle          = 30 天，当前周期剩余 50%
```

1. **开通/购买或管理员 grant**：当前周期 base posting
   `5 × 2000 = 10000`，expires_at 到本期结束（或订阅到期更早）。
2. **管理员扩容 +3 席/付费 add seats 3 席**（在当前周期 50% 时）：
   Credits expansion = `floor(3 × 2000 × 0.5) = 3000`；
   它和 base 同一 `source_id = "{subscription}:{cycle_key}"`；
   account 里该周期 team_seat_credit lot 会增加 3000 granted（进入同一个 lot，
   或首次 grant 时创建 lot）。
   付费扩容的 **售价** 是另一条公式（ceil，按 seat_unit_price_minor），与 Credits
   发放金额并不要求相等。
3. **运行时调用**：成员 A 持有有效 active seat，请求经 API key 解析到该组织；
   预扣估算 H 从组织钱包 lot 的剩余中预留（先过期先扣）；
   - 实际用量 800：capture 800，hold 剩余额度释放回 available；
   - 实际用量 > H：先 capture H，再对差额 postpaid debit；
   - BYOK 或显式 Free：seat 仍必须有，但不产生 hold/debit。
4. **周期结束**：未用 remaining（tokens 不足或未消耗）到期，worker expire lot；
   已用消耗不回收；下一周期按当时的 `seats_purchased` 重新生成 base posting。
5. **缩容回 5 席**（当前周期剩 25% 时）：target_remaining =
   `floor(5 × 2000 × 0.25) = 2500`；只把该 cycle lot 未预留未使用余额压到 2500；
   已用金额不动，reserved/hold 不动。

---

## 9. 代码入口与测试证据

### Membership / Order / Account

| 文件 | 关键内容 |
| --- | --- |
| `sdkwork-membership/crates/sdkwork-membership-repository-sqlx/src/team_credit.rs` | `cycle_window`、`expansion_credit_amount`、`ensure_team_credit_cycle_in_tx`、`record_team_expansion_credit_in_tx`、`enqueue_team_credit_cap_in_tx`、`apply_team_credit_refund_in_tx`、`grant_command`、`settle_claimed_team_credit_postings`、`process_due_team_credit_postings` |
| `sdkwork-membership/crates/sdkwork-membership-repository-sqlx/src/team_term.rs` | team term / seat expansion quote 类型及读取 |
| `sdkwork-membership/crates/sdkwork-membership-repository-sqlx/src/postgres.rs` | `grant_admin_team_subscription`、`expand_admin_team_subscription_seats`、paid expansion fulfillment、周期/结算调用 |
| `sdkwork-membership/crates/sdkwork-membership-repository-sqlx/src/team_seat_claims.rs` 等 | LOGIN 分配/席位账本；`resolve_team_organization_subject_by_scope` 在 `postgres.rs` |
| `sdkwork-order/crates/sdkwork-order-repository-sqlx/src/membership_seat_quote.rs` | `prorated_seat_charge_minor`：付费扩容 quote 的 ceil 定价 |
| `sdkwork-account/crates/sdkwork-account-repository-sqlx/src/postgres_token_bank_lots.rs` | `grant_token_bank_lot`、`cap_token_bank_lot_source`、`reserve_token_bank_lots`、`plan_token_bank_reservations`、`expire_token_bank_lots` |
| `sdkwork-account/crates/sdkwork-account-repository-sqlx/src/postgres_hold.rs` | `create_account_hold`、`settle_account_hold`、`release_account_hold` |
| `sdkwork-account/database/ddl/baseline/postgres/0001_account_baseline.sql` | `acct_account`、`acct_hold`、`acct_ledger_entry`、`acct_token_bank_lot*` schema |
| `sdkwork-membership/database/migrations/postgres/0017_membership_team_term.up.sql` / `0018_*team_credit_issuance*` / `0019_*seat_shrink*` | team term / credit schedule, cycle, posting / cap posting schema |

### Cloud Router

| 文件 | 关键内容 |
| --- | --- |
| `services/sdkwork-cloudrouter-router-service/src/infrastructure/sql/postgres/billing_subject_resolver.rs` | 组织/个人 billing subject，raw/numeric scope bridge，登录 trigger + seat admission wiring |
| `.../infrastructure/sql/postgres/team_seat_admission.rs` | active seat/subscription 准入 SQL、数值组织 scope 投影匹配、有效/宽限期判断 |
| `.../infrastructure/sql/postgres/team_seat_login.rs` | LOGIN 触发 raw subject 解析与 membership trusted trigger 调用 |
| `.../application/team_service_credit.rs` | `TeamServiceCreditInterceptor`、BYOK/Free/deferred 语义、team credits required/unavailable |
| `.../application/team_seat_admission.rs` | `TeamSeatAdmissionBillingSubjectResolver`（personal 跳过、组织 fail closed） |
| `.../application/team_seat_login.rs` | `TeamSeatLoginTriggerBillingSubjectResolver` |
| `.../application/async_usage_settlement.rs` | 异步完成 revalidation、persisted BYOK decision、seat/credits 失败关闭 |
| `.../application/invocation/billing_transaction.rs` | 预扣 hold/async precharge、结算 capture/release/overage、waived |
| `crates/sdkwork-cloudrouter-edge-runtime/src/gateway_billing_account.rs` | `TEAM_TOKEN_BANK_WALLET_SQL`、`TEAM_TOKEN_BANK_USABLE_LOT_SQL`、`create_hold`、`settle_hold` |
| `services/sdkwork-cloudrouter-router-service/src/ports/gateway_usage_recorder.rs` | `GatewayUsageAttribution`，membership subscription/seat 快照写入 |
| `services/sdkwork-cloudrouter-router-service/src/api/openai_usage.rs` | `openai_usage_attribution(..)` 将 admission 写入 usage attribution |
| `database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql` | `ai_metering_usage` / `ai_metering_request_trace` attribution 列与 `usage_attribution_snapshot` |
| `docs/engineering/reviews/REVIEW-20261221-seat-admission-and-billing-regression.md` | 本轮 seat admission/billing 回归与 raw-org e2e |

### 本轮已运行回归

- Cloudrouter `--lib team_`：50 passed
- Cloudrouter `--lib team_seat_admission`：14 passed
- `async_usage_team_billing`：10 passed
- `billing_token_bank_flow` / `invocation_billing_policy` /
  `invocation_billing_contract` / `gateway_billing_contract`：5 + 13 + 5 + 16 passed
- live PostgreSQL seat e2e：2 passed（数值组织全链路 + 字符串
  `iamorg-930003-seat-e2e` 原始组织准入）
- membership repository `--lib`：56 passed

---

## 10. 仍需注意的边界

1. **管理员扩容是免费赠送式，不是订单**：它没有 order/payment，只增加席位与
   按比例额度；不要把 admin expand 与付费 `add_seats` 的扣款/退款逻辑混用。
2. **团队额度的共享性**：任何持有效 seat 的成员都消耗同一个组织 Token Bank 钱包；
   单个席位的消耗上限不是由 seat 单独控制，而是由组织共享余额与请求级 hold/
   并发版本保护控制。
3. **同步请求的席位/额度只在 dispatch 前校验**：请求一旦开始调用上游，随后席位被
   撤销不会中断在途调用或追溯取消；异步任务在完成结算时会重新校验并 fail closed。
4. **使用额度不是退款权益**：已用 Credits 不因席位撤销/退款/缩容恢复；只 cap 未使用
   未预留的额度 lot。
5. **LOGIN trigger 的 raw 组织解析**：每次组织请求会读 membership 订阅读取来解析
   raw subject；功能正确，但大规模租户可后续加缓存（不影响本次正确性）。
6. **现有 legacy 行为**：未绑定组织的 API key 在成员投影瞬时不可用时仍保留个人
   降级设计；显式绑定组织则 fail closed。这是本次未改变的设计边界，不是新增缺陷。
7. 额度发放遵循 membership team term 的 credit policy 配置；没有配置
   `seat_credit_monthly_amount` / `seat_credit_policy_version` 的团队套餐不会获得
   团队 Credits，只能依靠 BYOK 或另行配置政策。
