# 注册链路缺陷登记表（2026-12）

来源：对 `platform.birdcoder.com` 用户注册（用户名/邮箱/手机）的线上实测，
以及本仓库与 `sdkwork-iam` 的代码回归审计。每一项都标注了证据等级：

- **实测**：由真实 HTTP 请求或服务端产物验证
- **代码**：由源码逐行确认，未在运行环境复现

## 已在本次修复（sdkwork-cloudrouter）

| # | 缺陷 | 证据 | 位置 |
| --- | --- | --- | --- |
| F-1 | 数字码 `40901` 无法匹配「账号已存在」专用文案，所有注册失败都退化为通用冲突提示 | 实测（线上错误体为数字码 + `detail`，无 `message`/`msg`） | `packages/sdkwork-cloudroutes-pc-commons/src/problem-message.ts`、`src/auth/cloudRouterAuthRuntime.ts` |
| F-2 | 适配层把 `ProblemDetail` 压成 `Error(detail)` 时丢失 `code`/`i18nKey`，新增 `attachSdkProblem` 保留 | 代码 | 同上 |
| F-3 | 注册成功后 hydrate 失败或本地写入失败，会把「服务端已注册」变成前端报错 | 代码 | `packages/sdkwork-cloudroutes-pc-commons/src/iam-runtime-session-projection.ts` |
| F-4 | 桥接层无条件要求 `username`，邮箱/手机注册被本地拦下 | 代码 | `src/auth/cloudRouterAuthRuntime.ts` |

验证：`node scripts/typecheck-owned-sources.mjs` 通过；
`problem-message.test.ts` 13/13、`auth-runtime.test.ts` 65/65 通过。

## 生产环境阻塞（需服务器权限）

| # | 缺陷 | 证据 | 说明 |
| --- | --- | --- | --- |
| P-1 | 页面加载的 bootstrap 脚本内嵌 `exp: 0`、`token_class: "application"` 的公开令牌，导致所有注册/登录 401 | 实测：脚本与 `.env.standalone.production` 中 `SDKWORK_ACCESS_TOKEN` 逐字节相同 | 构建产物自带该令牌，会随每次发布持续复现，不是一次性故障 |
| P-2 | 注册返回 `50001`，但**账号实际已创建成功**（响应阶段失败） | 实测：同一请求第 1 次 500，第 2/3 次 409 `account already exists`；用该账号登录返回 200 | `50001` 是框架兜底码（`client_safe_problem_detail`）。用户看到失败后重试 → 撞真实 409，即用户报告的"新账号刚填就报已存在" |
| P-3 | `50001` 掩盖真实失败，客户端无法自助定位 | 实测 | 建议服务端保留 `failedStage`/`reason` 扩展字段，与 40101 的形态一致 |
| P-4 | 409 只有通用文案「请求与当前资源状态冲突」，无法表达"账号已存在" | 实测 + 代码 | 平台语义键按平台错误码命名，故新增业务专用键 `business.auth.accountAlreadyExists`（中/英），供 IAM 以 `i18nKey` 携带 |

### P-2 的定位进展

注册 handler 的末尾动作 `create_authenticated_session_response`（IAM `handlers.rs:1914`）
在账号写入后执行，各失败分支均显式返回 `appbase_error`，理论上不产生 `50001`。
因此未捕获错误来自其上游：IAM 内嵌路由（`sdkwork-cloudrouter` 依赖该 crate）
或本仓库装配层。后者已核对：`provision_accounts_after_registration` 在
`bootstrap.rs:772-795` 主动把已成功的注册响应替换为硬编码 502，同样属于
「响应阶段吞掉成功结果」的同类缺陷。

## 待评审（`sdkwork-iam` 兄弟仓，改动认证行为）

| # | 缺陷 | 证据 | 风险 |
| --- | --- | --- | --- |
| I-1 | `identity_exists` 用一条 SQL 混检 `username/email/phone` 三列 | 代码 | 历史账号 username 为邮箱形态时，新用户用该邮箱注册必报 409 |
| I-2 | 注册 handler 未读取 `channel` 字段，三条通道走同一落库路径 | 代码 | 通道语义丢失，无法给出字段级冲突提示 |
| I-3 | 注册整体非事务：`set_user_password` 之后还有 10+ 条独立 INSERT | 代码 | 中途失败产生孤儿账号，重试永久 500 |
| I-4 | 唯一索引并发冲突（23505）未捕获，映射为 500 而非 409 | 代码 | 并发同名注册报服务错误 |
| I-5 | phone 通道跳过验证码校验 | 代码 | 手机注册可绕过验证 |
| I-6 | 限流 key 仅按 username，无 IP 维度 | 代码 | 随机用户名可绕过注册限流 |

修复 I-1/I-2 必须先决定「注册身份是 username 还是 email/phone」的契约，
这会改变对外行为，按 `AGENTS.md` 的 Human Review Rules 需人工评审。

## 已排除（经实测确认无缺陷）

| 面 | 结论 |
| --- | --- |
| CORS 预检 | 陌生 origin 不回显 `Access-Control-Allow-Origin`；允许 origin 回显自身且 `credentials=true`；`access-token` 在允许头列表中 |
| 后端校验顺序 | 无令牌时 40101 先于参数校验；有令牌时依次为账号必填 → 密码确认 → 密码策略 |
| 前端错误文案映射 | 已修复（F-1/F-2） |
| 游客/匿名会话 | IAM app-api 把所有会前请求（注册、登录、密码重置、OAuth 提供方/扫码模式）声明为 `RouteAuth::CredentialEntryBootstrap`，**不存在匿名通道**；注册必然依赖 bootstrap 令牌 |
| 装配层响应转发 | `bootstrap.rs` 的 `to_bytes` 失败分支受 `may_buffer_whole` 守卫，进入时上界已知且合规，`50001` 不来自此分支 |

## 前端配置兜底（待评审，非阻塞）

`src/auth/cloudRouterAuthConfig.ts:41-62` 在获取认证配置失败时，静默回落到
`DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG`：三种注册通道全开、且不要求验证码。
配置服务不可用时，运营已关闭的注册方式仍会呈现。建议回落为保守值
（`registerMethods: []`），或在界面上明确提示配置未加载。
