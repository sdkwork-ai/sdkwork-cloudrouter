# Mock Vendor 框架

状态：已实现  
适用：`sdkwork-cloudrouter` 网关全部 open-api 操作  
更新：2026-12-03

## 1. 目标与边界

上游账号可以按账号开启 **Mock vendor**：开启后，该账号不再访问真实厂商，而是由进程内的模拟厂商返回**与 open-api 契约形状一致的响应**。真实调用与 Mock 调用共享同一条网关流水线 —— 鉴权、路由选择、定价、预扣、计费、用量落库、异步任务对账都照常执行，只替换了“厂商 HTTP 一跳”。

这样可以在开发/测试环境跑通完整业务逻辑（尤其是视频、音乐、图片等按次计费的高成本调用），而不产生真实费用。

安全约束：

- `ai_upstream_account.mock_enabled` **默认 false**；管理端创建的任何账号在显式勾选前都走真实厂商。
- 内置种子只在 `development` / `test` / `staging` / `demo` 环境为默认账号开启 Mock；生产类环境保持关闭。
- 每次 Mock 响应携带 `x-mock-vendor: true`、`x-mock-operation`、`x-mock-account` 诊断头，便于区分 Mock 流量与真实流量。
- Mock 只替换出站调用，不会跳过计费：Mock 响应按正常用量链路结算，因此计费规则、余额、账单对账同样被验证。

## 2. 模块划分（高内聚、低耦合）

```text
tools/generate-mock-vendor-catalog.mjs        契约 → 目录生成器
crates/sdkwork-cloudrouter-mock-vendor/       纯运行时引擎（无网关/数据库依赖）
  src/catalog.rs                              内嵌目录（OnceLock 解析）
  src/matcher.rs                              路径模板匹配（含 {model}:generateContent）
  src/engine.rs                               响应合成：ID、回显、usage、二进制
  src/semantics.rs                            成功语义归一：状态词、错误码、批量结果文件
  src/sse.rs                                  SSE / 分块 JSON 数组流
crates/sdkwork-cloudrouter-edge-runtime/src/mock_dispatcher.rs
                                              装饰器：mock 标记 → 本地响应
services/sdkwork-cloudrouter-router-service/  mock_enabled 的领域/持久化/路由传播
```

`mock-vendor` crate 只认识 HTTP 方法、路径、查询串、JSON body 和账号身份；它不知道 Axum、SQLx、计费或租户。网关侧通过 `InvocationDispatch.mock` 标记决定是否短路，因此新增供应商协议不需要改领域模型。

## 3. 请求链路

1. `RoutePlanningInterceptor` 为候选账号写入 `mock_enabled`（来自路由快照 `account_mock_enabled`）。
2. `AccountResolutionInterceptor` / `DispatchExecutor` 把标记写入 `invocation.dispatch.mock`。
3. 网关 dispatcher 是 `MockAwareInvocationDispatcher`：无标记 → 原样转发真实出站；有标记 → 调用 `MockVendorEngine::respond`。
4. 响应回填为 `InvocationDispatchResponse`（JSON / 字节流 / SSE / JSON 数组流），后续响应归一化、用量抽取、结算逻辑无需感知 Mock。
5. 异步任务轮询同样经过该 dispatcher：`AsyncPollRequest.mock_enabled` 由账号目录解析，因此创建任务后的轮询也命中 Mock 目录。

## 4. 契约覆盖

目录由 `apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json` 生成，当前覆盖 **224 个操作、21 个 vendor 命名空间**。生成器对每个操作：

1. 取 2xx 响应（优先 200/201/202/204）；
2. 解析 `$ref` / `allOf` / `oneOf` / `anyOf`，按深度与循环保护合成示例 JSON；
3. 识别二进制响应（`application/octet-stream` / `audio/mpeg` / `application/sdp`）；
4. 标记请求 schema 支持 `stream` 的操作。

运行时再补齐业务语义：

- 匹配使用两条键：网关对 OpenAI 兼容面按完整路径（`/v1/...`）派发，对厂商原生面会先剥离 vendor 命名空间（`/kling/v1/videos/generations` 实际拨号 `/v1/videos/generations`），因此目录同时登记完整路径与剥离路径；剥离路径存在跨厂商歧义时（`/v1/files`、`/v1/videos/generations`、`/api/v3/contents/generations/tasks` 等 14 组）按 `supplier_code → vendor` 精确消歧。
- 标识字段生成确定性 `mock_<field>_<hash>`；路径参数（如 `GET /v1/videos/{video_id}`）回填请求 ID；
- `model`、`prompt`、`size`、`duration` 等请求字段回显到响应；
- token 类操作注入 `usage`（`prompt_tokens` / `completion_tokens` / `total_tokens` 或 `usageMetadata`），保证计费链路有可结算用量；
- 流式操作输出 OpenAI chat / completions / responses、Anthropic messages、Gemini JSON 数组等协议帧，末帧携带 usage。
- **成功语义归一**：schema 示例会填满可空错误字段，而网关把“2xx + 非空 `error` / 非零 `ErrCode` / 失败状态词”视为业务失败并**免单**。Mock 在返回前统一清理 `error`/`Error`/`last_error`/`failure*`，把 `code`/`ErrCode`/`base_resp.status_code` 归零，并按厂商真实终态词写状态（OpenAI `completed`、Anthropic `ended`、Kling `succeed`、Vidu `success`、Runway `SUCCEEDED`、Luma `completed`、PixVerse `Resp.status=1`、Ark `succeeded`）。
- **异步任务可对账**：批量/异步创建响应带厂商字段中的任务 ID；轮询响应返回终态；OpenAI batch 的 `output_file_id` 与 Anthropic `results_url` 指向 Mock 生成的 JSONL 结果文件，能被网关的 `sum_openai_batch_usage` / `sum_anthropic_batch_usage` 解析出 token 行；向量库文件批次返回 `completed` 与非零 `usage_bytes`。

回归检查：

```bash
node tools/generate-mock-vendor-catalog.mjs --check
cargo test -p sdkwork-cloudrouter-mock-vendor
```

`contract_coverage.rs` 直接读取 authored 契约，断言：

- 契约里的每个操作都有目录项，目录里没有契约外操作；
- 每个操作都能合成响应（JSON/二进制/空体）且不残留 `<mock:` 标记；
- 声明 `stream` 的操作一定产生流；
- 未发布的路径返回 `404 + x-mock-vendor: unmatched`；
- 相同请求产生完全相同的响应体（确定性）。

## 5. 账号开关与默认账号

- 数据库：`ai_upstream_account.mock_enabled BOOLEAN NOT NULL DEFAULT FALSE`，迁移 `0062_upstream_account_mock`；部分索引只覆盖开启 Mock 的行。
- 后端 API：`UpstreamAccount.mockEnabled`，创建/更新请求接受 `mockEnabled`（更新缺省保持原值）。
- 管理端：`/admin/upstream` 账号表单新增 “Mock 调用” 开关，列表用 `MOCK` 徽标标记。
- 种子：`import_postgres_default_vendor_upstream_accounts` 与 relay 账号在同一 dev-like 环境判断下写入 `mock_enabled`，并在 metadata 记录 `initialMockStatus`。重新导入种子只允许 `false → true` 收敛，不会把运营人员手动关闭的 Mock 再打开。

Mock 账号不需要真实厂商凭据或 Base URL：路由可调用性判定对 mock 账号只要求账号健康（领域模型仍保留原有“Base URL + 凭据”规则给真实账号）。因此新建的 Mock-only 账号即使不填 API Key 也能被选中；模型列表、分组供应商列表与 `/v1/models` 使用同一判定。

> 说明：种子指纹已提升到 `v15`，已有开发库会在下次 `ensure_bootstrap_data` 时重新导入并开启默认账号的 Mock。

开发者数据库的验收口径（`tests/ai_routing_seed_idempotency.rs` 在隔离 schema 中真实执行）：

1. 每个种子账号都满足 `mock_enabled = true` 且 metadata 带有 `extra.initialMockStatus = enabled`；
2. `ai_upstream_account_group_member` 中所有启用成员账号都开启了 Mock，且没有空成员分组；
3. 运营手动关闭某个种子账号的 Mock 后，再次导入不会反转该决定，启动完整性检查也不会因此永久报 `UpgradeRequired`；
4. 功能上线前写入的旧账号（没有 `initialMockStatus`）会在下一次导入时自动补写标记并开启 Mock。

## 7. 调试与可观测

- 每个 Mock 响应带 `x-mock-vendor: true`、`x-mock-operation`、`x-mock-account`，调用方可以一眼区分 Mock 与真实流量；未命中目录时状态码 `404`，响应头 `x-mock-vendor: unmatched`。
- 指标 `sdkwork_cloudrouter_mock_vendor_requests_total{supplier,matched}` 统计 Mock 调用；`matched="false"` 表示账号已开启 Mock 但请求路径不在目录中（路由或目录缺陷）。
- 管理端账号详情中的“连接验证”对 Mock 账号直接返回成功并提示 `mock vendor enabled: vendor verification skipped`，不会用占位密钥去撞真实厂商。
- 批量结果文件需要可定价的模型名。默认 `gpt-4o-mini` / `claude-3-5-sonnet-latest`，可用环境变量覆盖：`SDKWORK_CLOUDROUTER_MOCK_BATCH_MODEL`、`SDKWORK_CLOUDROUTER_MOCK_ANTHROPIC_BATCH_MODEL`。同一账号最近一次请求的 `model` 会被优先用于结果文件，因此常见调试路径无需配置。

## 6. 扩展指南

新增 open-api 操作后：

1. 更新 authored 契约并重生成 OpenAPI；
2. 运行 `pnpm api:mock-vendor-catalog:write`（`node tools/generate-mock-vendor-catalog.mjs --write`）；
3. 运行 `cargo test -p sdkwork-cloudrouter-mock-vendor`；`contract_coverage` 会因目录缺失而失败；
4. 若该 vendor 需要特殊状态/字段语义，在 `sse.rs` 或目录生成器的字段启发式中补充，而不是在网关里加供应商分支。

Mock 引擎不读取数据库、不读取环境配置、不发起网络请求，可在任意宿主（网关、测试、回放工具）复用。
