# 认证链路前后端对齐核对表

日期：2026-12
范围：sdkwork-cloudrouter（PC 渲染进程）/ sdkwork-iam（app-api + auth-pc-react）

每一条都经过**两个方向**核对：前端实际发送什么、后端实际读取什么。
标注「已验证」的条目由 `apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudroutes-pc-commons/src/*.test.ts` 锁定。

## 1. 接口路径

| 能力 | 前端 | 后端 | 结论 |
| --- | --- | --- | --- |
| 注册 | `/auth/registrations` | `/app/v3/api/auth/registrations` | 已验证（`registration-contract`） |
| 登录 | `/auth/sessions` | `/app/v3/api/auth/sessions` | 已验证（`login-grant-contract`） |
| 账号配置 | `/iam/auth/runtime` | `/app/v3/api/iam/auth/runtime` | 已验证（`auth-runtime-config-contract`） |
| 登录身份选择 | `/auth/sessions/login_context_selection` | 同左 | 已验证（`login-continuation-contract`） |
| 组织选择 | `/auth/sessions/organization_selection` | 同左 | 已验证 |
| 刷新 | `/auth/sessions/refresh` | 同左 | 已验证 |
| 登出 | `/auth/sessions/current/logout` | 同左 | 已验证（`auth-flow-alignment`） |
| 忘记密码（申请） | `/auth/password_reset_requests` | 同左 | 已验证 |
| 忘记密码（重置） | `/auth/password_resets` | 同左 | 已验证 |
| 扫码登录 | `/oauth/device_authorizations/*` | 同左 | 已验证 |

## 2. 登录身份模型

平台只有两种登录身份，二者共用**同一次密码校验**：

| 身份 | `loginScope` | `organizationId` | 产品含义 |
| --- | --- | --- | --- |
| 租户管理 | `TENANT` | `0`（平台组织） | 租户后台 |
| 组织成员 | `ORGANIZATION` | 真实组织 id | 进入具体组织 |

约束：
- `ORGANIZATION` 作用域下 `organizationId = 0` 被拒绝，提示改用 `TENANT`。
- 平台组织 `0` 不会出现在可选组织列表中。

已验证：`login-context-contract`。

## 3. `grantType` 支持矩阵

| grantType | 前端发送 | 后端处理 | 说明 |
| --- | --- | --- | --- |
| `password` | 是 | 是 | 常规登录 |
| `email_code` | 是 | 是 | 邮箱验证码登录 |
| `phone_code` | 是 | 是 | 手机验证码登录 |
| `session_bridge` | 是 | **否**（`400 iam_unsupported_grant_type`） | 后端**有意**拒绝（`iam_local_app_router_test.rs`: "Grants outside the supported set stay rejected up front"）。前端仅在 URL 带 `bridgeToken` 的嵌入宿主中使用，常规登录页会过滤掉该方法。 |

已验证：`login-grant-contract`。

## 4. 请求字段对齐

| 接口 | 前端发送 | 后端读取 | 结论 |
| --- | --- | --- | --- |
| 注册 | `username` / `email` / `phone` / `password` / `confirmPassword` / `channel` / `verificationCode` | `username,email,phone,password,confirmPassword,verificationCode,tenantId`（**不读 `channel`**） | 账号名按 `username → email → phone` 推断；`channel` 为前端提示性字段 |
| 登录 | `grantType`,`username`,`password` | 同名 | 对齐 |
| 登录身份选择 | `continuationToken`,`loginScope`,`organizationId` | 同名（兼容 snake_case） | 对齐 |
| 刷新 | `refreshToken` | `refreshToken`（兼容 `refresh_token`） | 对齐 |
| 登出 | `refreshToken` | `refreshToken`（兼容 `refresh_token`） | 对齐 |
| 忘记密码申请 | `account`,`channel` | `resolve_password_reset_account`（接受 `account`） | 对齐 |
| 忘记密码重置 | `account`,`code`,`newPassword`,`confirmPassword` | 优先 `newPassword`，其次 `password`/`new_password` | 对齐 |

已验证：`registration-contract`、`auth-flow-alignment`。

## 5. 响应字段

`session_to_json` 输出：`accessToken`、`authToken`、`sessionId`、`context`、`user`、`refreshToken`（非空时）、`deviceId`（绑定时）。

前端 `toAuthSession` 要求 `accessToken` 与 `authToken` 同时存在，缺一即抛错。字段名完全对齐。

## 6. 鉴权分类

| 分类 | 接口 | 说明 |
| --- | --- | --- |
| `credential_entry_bootstrap` | 注册、登录、验证码、密码重置、登录身份选择、组织选择、扫码 | 需 bootstrap Access-Token（会话前请求） |
| `dual_token` | `sessions/current`、账号绑定、授权完成 | 需 authToken + accessToken |
| `refresh_token` | `sessions/refresh` | 需 refreshToken |
| `public` | `sessions/current/logout`、`device_authorizations` 创建与轮询 | 登出为幂等设计：无有效会话返回 `204`；access token 过期后仍可用 refreshToken 登出 |

## 7. 本次修复

| # | 缺陷 | 位置 | 影响 |
| --- | --- | --- | --- |
| A-1 | 登录续期（continuation）归还时使用 `continuation.tenant_id` 作 key，而读取/删除使用 `LOCAL_EPHEMERAL_SCOPE`。两者永不相等，归还写到了下次读取不会查询的位置。 | `sdkwork-iam` `handlers.rs::release_rejected_login_continuation` | 选区任何一次拒绝都会永久丢失续期令牌 → 用户被弹回登录页且无法重试 |
| A-2 | `take_login_continuation_for_context_selection` 内部 5 处拒绝在取出令牌后直接返回，不归还。 | 同上 | 同上 |

已验证：`login-continuation-contract`（6 条）。

## 8. 已知但不属本仓库修复范围

| 项目 | 现状 |
| --- | --- |
| 注册返回 `50001` 但账号已创建 | 由框架兜底码掩盖真实错误，需生产日志定位 |
| `auth.runtime` 生产返回 401 | 当前代码中该路由为 `public`，与生产行为不符，疑似部署版本落后 |
| IAM 后端 6 项注册缺陷 | 三列混检、`channel` 未读、非事务、并发冲突映射、phone 跳过验证码、限流维度 |
