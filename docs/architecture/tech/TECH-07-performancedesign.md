> Migrated from `docs/07-性能设计.md` on 2026-06-24.
> Owner: SDKWork maintainers

## 1. 性能目标

`sdkwork-cloudrouter` 的性能设计以 Rust-first runtime 为基础。目标不是单纯提高 QPS，而是在认证、路由、限流、计费、审计、streaming、fallback 和多部署形态之间保持可解释、可观测和可压测。

| 层 | 指标 | P1 目标 |
| --- | --- | --- |
| Gateway admission | 鉴权 + API key hash + 上下文加载 p95 | < 20ms |
| Routing decision | 模型解析 + 策略快照 + provider 候选 p95 | < 10ms |
| Gateway TTFT overhead | 平台额外 TTFT p95 | < 50ms |
| App/Admin API | 关键读接口 p95 | < 300ms |
| streaming | stream success rate | 可观测并持续提升 |
| usage finalize | 明细可见延迟 | 秒级 |
| billing settlement | 账户结转 | 异步、幂等、可补偿 |

上线前必须提供压测报告，不能仅凭技术栈宣称高性能。

## 2. 热路径原则

Gateway 热路径只做必要工作：

1. request identity and trace span; 2. API key and subject context; 3. quota/rate-limit fast path; 4. model/capability/pricing lookup; 5. compiled routing profile; 6. bounded in-memory or Redis health view derived from canonical `ai_channel` / `ai_channel_credential` facts; 7. route decision; 8. provider adapter execution; 9. bounded usage/decision/attempt writes or outbox enqueue. The hot path never reads or writes `integration_provider_health_snapshot`.

不得进入热路径：

- dashboard 聚合查询。
- 财务对账。
- 长周期结算。
- provider onboarding。
- 大对象扫描。
- 管理端复杂权限列表查询。
- 同步报表生成。

## 3. Rust async 模型

性能基础：

- Tokio multi-thread executor 承载网络和异步任务。
- Axum router 只做协议和 extractor，不承载复杂业务规则。
- Tower middleware 统一 timeout、trace、body limit、compression、CORS。
- Provider HTTP 使用 connection pool，避免每次请求重建 TLS/连接。
- streaming 采用 backpressure-safe 转发，不全量缓存。
- CPU 密集型工作进入专用 blocking pool 或异步 job，不阻塞 executor。

## 4. 缓存设计

缓存由 `RuntimeCacheManager` 统一承载
（`services/sdkwork-cloudrouter-router-service/src/application/cache_runtime.rs`）：desktop 模式使用进程内后端
（`LocalCacheBackend`），server/docker/kubernetes 模式强制使用 Redis 后端（`RedisCacheBackend`，多副本共享缓存
是硬依赖）。每个缓存以一次命名空间注册声明 TTL、scope、failure mode 与 consistency，注册表
（`default_cache_namespace_policies`）是命名空间清单的唯一权威，本表不重复枚举。

| 缓存 | 内容 | desktop | server/docker/kubernetes | 失效 |
| --- | --- | --- | --- | --- |
| API key digest | key hash、状态、subject、scope | 进程内 | 进程内 + Redis | 短 TTL + 主动失效 |
| model catalog | alias、capability、pricing version | 进程内 | 进程内 + Redis | 配置版本 |
| routing snapshot | compiled routing profile/rule/fallback | 进程内 | 进程内 + Redis | snapshot version |
| provider health | latency、error rate、circuit state | 进程内 | Redis + local mirror | 短 TTL |
| rate bucket | token bucket/leaky bucket | 内存 | Redis + local fast path | TTL |
| site settings | 站点设置文档的进程内快照 + 跨副本失效戳 | 进程内快照 | Redis 版本戳 + 进程内快照 | 写入时发布时间戳 |

site settings 一行说明：`/app/v3/api/system/app/runtime` 与 `/backend/v3/api/system/site/settings`
在每次控制台页面加载时都会被读取，因此读路径加了两级缓存。进程内保存文档快照（`SiteSettings` 无
serde 实现，故不落共享 JSON 缓存），跨副本失效依靠 `site.settings.version` 的时间戳比对；写操作清空
本进程快照并发布新戳，其他副本在 `revalidate_interval` 内发现戳变化即淘汰本地快照。同键冷读由每键
异步闸门合并（single-flight），避免改配置后的惊群把连接池打满。

缓存键必须包含 tenant、organization、scope、version，避免跨租户污染。

资金、订单、支付、账户流水、审计不以缓存为真值。

## 5. 路由性能

路由策略必须预编译为 snapshot：

```text
routing_profile_version
  -> model alias map
  -> capability constraints
  -> provider candidate list
  -> channel account health
  -> pricing snapshot
  -> quota/rate policy
  -> weighted strategy
  -> fallback chain
```

请求时只读取 compiled snapshot，不临时拼装复杂规则。

支持策略：

- deterministic priority：稳定优先级。
- weighted random：按权重分流。
- SLO-aware：结合延迟、错误率、容量。
- geo affinity：区域亲和。
- cost-aware：结合供应商价格和客户定价方案。
- fallback chain：上游错误、超时、熔断后的候选链。

route decision 必须记录可解释证据：候选、过滤原因、排序因素、最终选择、fallback 原因。

## 6. streaming 性能

streaming 是 `/v1/**` 的核心能力：

1. SSE/chunk 不全量拼接。
2. 上游 chunk 到下游 chunk 的处理只做必要协议转换和 usage metadata 采集。
3. 支持 client_cancelled、provider_failed、gateway_timeout、fallback_exhausted 状态。
4. 上游 stall 必须有 heartbeat/timeout。
5. usage finalize 不阻塞最后一个 chunk 发送。
6. 中断也必须写 request trace 和 partial usage evidence。

## 7. 写入与 batch writer

高频写入包括：

- `ai_metering_request_trace`
- `ai_routing_decision_log`
- `ai_metering_usage`
- provider attempt
- rate limit event
- audit evidence

写入策略：

| 场景 | 策略 |
| --- | --- |
| desktop | SQLite transaction + local batch writer |
| server | PostgreSQL async batch writer |
| docker | PostgreSQL + optional Redis queue |
| kubernetes | PostgreSQL partition + outbox + worker batch writer |

关键事实可以先轻量同步写入，重型聚合和报表投影异步执行。资金结转必须幂等、可重放、可补偿。

## 8. 数据库容量设计

### 8.1 配置表

Provider、Channel、Model、Pricing、Routing、Quota：

- 读多写少。
- 使用 version 和 published snapshot。
- 高频读取走 moka/Redis。
- 写操作审计并触发主动失效。

### 8.2 明细表

Request trace、decision log、usage fact、audit log：

- 写入高、查询按时间范围。
- PostgreSQL 生产建议按月或按时间分区。
- 高频索引以 `tenant_id`、`organization_id`、`occurred_at` 起始。
- 支持归档和冷热分层。

### 8.3 账户交易表

`plus_account`、`plus_account_history`、`plus_order`、`plus_payment`：

- 沿用 Java-owned 表结构。
- 余额变更必须与流水保持事务一致。
- usage 到资金结转可异步，但结转过程必须幂等。

## 9. 限流和熔断

限流维度：

- tenant
- user
- API key
- channel group
- model
- provider
- channel
- capability family

熔断维度：

- provider 错误率。
- channel account 错误率。
- model timeout。
- 区域不可用。
- 租户异常突增。

策略真值在数据库，运行状态在 Redis/moka。

## 10. 压测计划

P1 上线前至少压测：

1. `/v1/chat/completions` 非流式。
2. `/v1/chat/completions` streaming。
3. `/v1/responses`。
4. `/v1/embeddings`。
5. API key 鉴权高并发。
6. routing snapshot 高并发。
7. provider timeout 和 fallback。
8. usage fact 写入和 finalize。
9. console usage/dashboard 查询。
10. admin monitor 查询。
11. `/app/v3/api/system/app/runtime` 首屏高并发（站点设置读缓存的命中率、跨副本失效延迟，以及冷读合并是否真的把并发降到一次源读取）。

报告必须包含：

- QPS、并发、p50/p95/p99。
- 错误率和取消率。
- 上游延迟分布。
- 网关自身开销。
- database CPU/IO。
- Redis/moka 命中率。
- connection pool 状态。
- batch writer backlog。

## 11. 性能红线

1. 禁止 dashboard SQL 进入 Gateway 热路径。
2. 禁止 streaming 全量缓冲。
3. 禁止无上限重试。
4. 禁止每次请求重新加载全部路由配置。
5. 禁止没有压测证据就宣称高性能。
6. 禁止把 desktop 结果套用到 server/docker/kubernetes。
7. 禁止为性能绕过账户、配额、审计和安全。
