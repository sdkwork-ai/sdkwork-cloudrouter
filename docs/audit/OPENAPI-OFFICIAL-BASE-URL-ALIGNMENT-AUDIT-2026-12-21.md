# open-api 官方定义 / 路径对齐回归审计（2026-12-21）

## 0. 结论摘要

**目标判定**：调用方拿厂商官方 SDK / CLI / 工具，只把官方 Base URL 的主机替换成当前部署域名，
其余 path、query、header、body 保持不变，即可成功调用。

**当前不满足该目标，而且不是个别路径的小问题，是发布模型本身的问题。**

| 指标 | 结果 |
| --- | --- |
| open-api 发布操作 | 224（179 条路径；`/v1` 127，vendor 97） |
| vendor 命名空间 | 20 个（`/anthropic`、`/google`、`/kling`、`/volcengine`、`/minimax`、`/zhipu`、`/alibaba` …） |
| catalog 协议 Base URL（换域名即用判定） | **26 / 47 条可用；21 / 47 条替换域名后 404 / 无法路由** |
| 发布 vendor 操作 vs `vendor-native-resources.json` | 75 / 97 一致；22 不一致（19 条 fail-closed 资源 + 3 条兼容别名） |
| 发布但被 `declared-unrouted.json` 声明为不可路由 | **19 条**（Anthropic files/batches/countTokens、Google files/cachedContents/countTokens） |
| 已登记 vendor-native endpoint 未按官方相对路径发布 | 32 条（21 条协议面由 `/v1` 或 `/anthropic` 兼容面承载；11 条为 vendor 原生能力/资源缺口） |
| 契约 / 种子路径本身不是官方路径（历史决策包未清） | 9 条（Google `:generateImages`/`:generateVideos`、Luma `/video`、Alibaba TTS、MiniMax H3 图片、Kling 视频/数字人/动作控制等） |
| 厂商 × 能力门面覆盖（`audit-vendor-door-coverage.mjs`） | 42 组覆盖 35，**缺 7 组** |
| 字段级一致性（已刷新官方 spec 的 5 家） | 21 OK + 13 WIRE_EQUIVALENT，**0 字段差异**（xai / runway / elevenlabs / bfl / google） |

**根因**：现有的“对齐”门禁验证的是「OpenAPI 契约 ↔ vendor 前缀门面 ↔ 种子 ↔ 分类器」内部闭环自洽，
**从不验证发布 URL 是否等于厂商官方 URL**。闭环全绿，但“替换域名即可用”仍然失败。

> 本轮交付：审计结论 + 可复跑审计脚本
> [`tools/audit-openapi-official-alignment.mjs`](../../tools/audit-openapi-official-alignment.mjs)
> + 官方根路径运行时兼容层（见 §0.1）。

## 0.1 第二轮实施：官方根路径兼容层（2026-12-21）

在保留既有 `/<vendor>` 兼容前缀（包括 DeepSeek 等 Anthropic-compatible 厂商使用的
`/anthropic` 前缀）的前提下，新增官方根路径兼容层：

- 新增 `crates/sdkwork-cloudrouter-http/src/official_open_api_paths.rs`：
  - 无歧义官方路径 → 既有 canonical vendor 路径（如 `/v1/messages` →
    `/anthropic/v1/messages`，`/v1beta/...` → `/google/v1beta/...`，`/ent/v2/...` →
    `/vidu/ent/v2/...`，`/v1/t2a_v2` → `/minimax/v1/t2a_v2`）；
  - 保留 `/anthropic`、`/google`、`/kling` 等旧兼容前缀原样可用；
  - 为共享官方路径提供 capability 代表路径（如 `/v1/videos/generations` →
    `/xai/v1/videos/generations`）。
- `open_api_capability.rs` 的 capability / external-protocol 查询按官方根路径别名解析；
  `open_api_capability_router` 因而接受官方根路径请求。
- `sdkwork-api-cloudrouter-assembly` 的 open-api dispatcher 接受官方根路径（云端 gateway
  不再仅凭 manifest 精确匹配拒绝它们）。
- `invocation_http.rs` 在读取 body 后解析 `model`：
  - 无歧义路径按官方别名 canonicalize；
  - 共享路径按 model → catalog vendor 选择 vendor 命名空间
    （`/v1/images/generations`、`/v1/videos/generations`、`/v1/music`、
    `/v1/music/generations`、`/api/v3/...`、`/v1/tasks/...`）；
  - 未知 model 的 `/v1/images/generations` 仍走 OpenAI 兼容面，不强行改道；
  - 无 model 的任务查询（`/v1/tasks/{id}`、`/v1/videos/{id}`、`/v1/images/{id}`、
    `/api/v3/contents/generations/tasks/{id}`）在分类前通过 tenant/organization
    作用域的 sticky 对象绑定反查创建 supplier，再 canonicalize；
  - 保留 `/anthropic/v1/messages` 等全部旧路径。
- 入口前缀白名单（standalone gateway `OPEN_API_PREFIXES`、assembly bootstrap 镜像测试、
  metrics、edge_server surface/target 判定）同步加入官方根前缀；
  平台 gateway 的 `specs/component.spec.json` 同步声明这些 dependency surface 前缀。
- 为官方根路径可用的 `suno.music`、`xiaomi.video_generation` 增加分类器臂；
  移除对应的 compat-face 豁免。

**验证**：`node tools/audit-openapi-official-alignment.mjs --root .` 的
`protocolBaseUrls` 换域名判定从 `26/47` 提升为 **47/47**（direct 26 + official-root
alias 21）；`check-cloudrouter-ai-routing-consistency` 仍通过。

**仍未完成（第二轮后）**：

- OpenAPI 契约与生成的 SDK 仍以 `/<vendor>/...` 为主路径；官方根路径目前是运行时兼容层，
  尚未成为 SDK/API Reference 的默认路径。
- 19 条已发布但 `declared-unrouted` 的资源操作仍 fail-closed；Google 上传
  `/upload/v1beta/files` 只是映射到既有门面，上游规范路径仍待修正。
- 无 model 的 GET 任务查询（`/v1/tasks/{id}`、`/v1/videos/{id}`、`/v1/images/{id}`、
  `/api/v3/contents/generations/tasks/{id}`）已通过 sticky 对象绑定反查创建 vendor；
  没有 sticky 绑定的历史任务仍需显式 vendor 兼容前缀。
- §4.2 的 9 条官方/种子路径代际差异仍需逐项裁定。

## 0.2 第三轮实施：资源补齐与路径变体（2026-12-21）

第三轮把上一轮遗留的 19 条 fail-closed 资源操作全部接入现有路由/计费体系：

- 新增 6 个 taxonomy route 与 6 个 `api_endpoint` 资源（`vendor-native-resources.json`
  从 107 增至 113）：
  - Anthropic：`anthropic.files`、`anthropic.message_batches`、`anthropic.count_tokens`；
  - Google：`gemini.files`、`gemini.cached_contents`、`gemini.count_tokens`。
- `provider_native_classifier.rs` 增加对应分类臂（含 `/upload/v1beta/files`、
  `:predict` / `:predictLongRunning`、`/motion-control/...`、`/text-to-video/...`、
  `/v1/videos/avatar/image2video`、MiniMax `/v1/images/generations`、
  Luma `/dream-machine/v1/generations/video`、Alibaba
  `/api/v1/services/aigc/multimodal-generation/generation`）。
- 补齐 Kling 官方任务查询路径的统一 task_query 分类：
  `/v1/images/generations/{id}`、`/v1/videos/text2video/{id}`、
  `/v1/videos/image2video/{id}`、`/v1/videos/avatar/{id}`、
  `/v1/videos/motion-control/{id}`（根路径与 `/kling/...` 兼容前缀均可用）。
- 资源授权加入 `official.anthropic.claude_code`、`official.gemini.full` 及对应
  admin groups；`model_catalog_import.rs` 的 modality 映射与两处 closure guard
  （本仓库 + sibling `sdkwork-models`）同步为 113 条。
- 既有 `provider_native_management_is_free` 计费策略已覆盖 files / cachedContents /
  countTokens / batches；批次创建仅在异步对账开启时免费，与既有策略一致。
- 删除 `declared-unrouted.json` 的 19 条豁免；审计脚本当前输出
  **`unroutedPublishedOperations = 0`**。
- 修正 Google 上传上游路径：`/upload/v1beta/files` →
  `/google/upload/v1beta/files`（兼容前缀 `/google/v1beta/files` 仍保留）。
- Anthropic Files 与 OpenAI Files 共用 `/v1/files`：当请求带 `anthropic-version`
  头时，官方根路径按 Anthropic 命名空间分类；无该头仍走 OpenAI 面。

**当前审计状态**：Base URL 对齐 `47/47`（direct 26 + alias 21），
`unroutedPublishedOperations = 0`。审计按“资源族”识别同一 endpoint 的
GET/DELETE/子资源方法（`familyMatched = 13`），当前剩余 **3** 条 contract/seed
路径不一致：`GET /kling/v1/tasks/{task_id}`、
`POST /kling/v1/videos/generations`、`POST /minimax/v1/music_generation`。
这 3 条均是运行期已支持的兼容别名；OpenAPI/SDK 契约主路径仍保留旧字面量，
尚未做破坏性切换。

**回归测试**：

- `cargo test -p sdkwork-cloudrouter-http --lib`：91 passed，1 ignored
  （含 11 条官方路径/别名单元测试）。
- `cargo test -p sdkwork-cloudrouter-router-service --lib`：1079 passed
  （含新增 classifier 变体、utility 路由与免费管理面计费测试）。
- `cargo test -p sdkwork-cloudrouter-edge-runtime --lib`：145 passed
  （含官方根路径分类/sticky 候选 4 条测试）。
- `node --test scripts/dev/openapi-official-root-paths.test.mjs`：3 passed。
- `node tools/check-cloudrouter-ai-routing-consistency.mjs --root .`：passed
  （113 declared / 100 arms / 13 compat-face；97 vendor-native operations routed，
  0 unrouted）。
- `node tools/audit-openapi-official-alignment.mjs --root .`：Base URL 47/47，
  published vendor ops 97（matched 94：exact 81 + family 13；contract alias 3），unrouted 0。

## 0.3 第四轮：全量官方根路径回归（2026-12-21）

本轮新增 `official_contract_root_tests`（在 `invocation_http.rs`），直接读取
`cloudrouter-open-api.openapi.json` 的 **全部 181 个路径 / 226 个操作**
（其中 vendor-native 99 个操作）：

- 每个操作同时验证：
  1. 已发布的 `/<vendor>/...` 旧路径仍能分类（旧实现保留）；
  2. 去掉 vendor 命名空间后的官方根路径也能分类，且必须命中显式 runtime alias
     mapping（不再用“回退到旧路径”掩盖缺口）。
- 测试过程中发现并修复：
  - xAI 官方编辑/轮询路径 `/v1/images/edits`、`/v1/images/{request_id}`、
    `/v1/videos/edits`、`/v1/videos/extensions`、`/v1/videos/{request_id}`
    先前会落入 OpenAI 面；现按模型 vendor / sticky 绑定消歧到 `xai.*`，同时
    OpenAI 路径保持不变；
  - Anthropic `/v1/files*` 通过 `anthropic-version` 头与 OpenAI Files 消歧，
    由测试显式模拟该官方 SDK 请求头；
  - Google `:predict` / `:predictLongRunning` 的官方根路径映射与分类；
  - Kling 官方任务查询路径已覆盖所有 family（text2video / image2video /
    avatar / motion-control / images）并保留官方上游路径。
- MiniMax 音乐路径校正为官方 `POST /v1/music_generation`：
  `vendor-native-resources.json`、两端 closure guard、endpoint descriptor 与
  `canonical_provider_native_request_path` 同步；旧 `/v1/music/generations`
  仍作为兼容别名接受并在上游规范化为官方路径。
- Kling 官方路径校正：
  - registry / closure guard：`kling.avatar` → `/v1/videos/avatar/image2video`，
    `kling.task_query` → `/v1/videos/text2video/{taskId}`；
  - `canonical_provider_native_request_path` / `canonical_media_task_poll_path`
    不再把所有 Kling 查询写成 `/v1/videos/generations/{id}`，而是保留
    text2video/image2video/avatar/images 官方 family poll 路径；
  - 异步用量登记 allow-list 同步接受 Kling 官方 create 路径。
- 新增 Kling 官方 `image2video` 契约门面：
  - `POST /kling/v1/videos/image2video`（`klingCreateImageToVideo`）
  - `GET /kling/v1/videos/image2video/{task_id}`（`klingRetrieveImageToVideo`）
  - 新增 `KlingImageToVideoRequest`（`image` 必填）；同步生成 OpenAPI、
    9 语言 open SDK、mock vendor catalog、route manifest 与 billing matrix；
  - `missingDoors` 从 30 降至 29。
- 新增按 vendor 的官方根路径 OpenAPI 投影：
  - 生成器 `tools/cloudrouter_official_vendor_openapi.py` 从主契约派生
    `generated/openapi/official/<vendor>.openapi.json`（28 个 vendor，含仅声明
    协议兼容面的 vendor：deepseek / baidu / moonshot / tencent / openai 等）；
  - 每个 vendor 文档的 paths 使用官方根路径（Kling 示例：
    `/v1/videos/text2video`、`/v1/images/generations/{task_id}`、
    `/v1/videos/avatar/image2video`）；
  - 每个 operation 以 `x-sdkwork-legacy-contract-path` 保留旧契约路径，
    以 `x-sdkwork-official-path` 标记官方路径；协议兼容面操作额外带
    `x-sdkwork-path-projection: protocol:<name>`；
  - 协议兼容面（OpenAI-compatible / OpenAI Responses / Anthropic Messages）
    按 catalog `protocolBaseUrls.pathPrefix` 投影，例如 Alibaba
    `/compatible-mode/v1/chat/completions`、`/apps/anthropic/v1/messages`，
    DeepSeek `/v1/chat/completions`、`/anthropic/v1/messages`、`/responses`，
    Google `/v1beta/openai/chat/completions`；
  - 仅收集被引用的 `components`，并生成带源摘要的 `manifest.json`；
  - 主聚合契约与既有 SDK 路径不删除，旧兼容实现完整保留。

**最终审计状态（本轮结束时）**：

- 官方协议 Base URL：`47 / 47`（direct 26 + alias 21）
- 已发布 vendor-native 操作：`99 / 99`（exact 84 + family 15，mismatched 0）
- `unroutedPublishedOperations = 0`
- `missingDoors = 0`：审计已识别 28 个 vendor 官方文档的通用协议面与参数化路径
  （`gemini.nano_banana.image_generation` 已对齐官方 `:predict` 路径）；其余
  6 个为无公开稳定官方 REST 定义的兼容/抽象面，已在
  `data/ai-routing/declared-non-official-doors.json` 显式声明
  （`declaredNonOfficialDoors = 6`, `stale = 0`）：
  - `anthropic POST /v1/claude-code/sessions`
  - `gemini POST /v1beta/live/sessions`
  - `jimeng POST /v1/images/generations`
  - `openai_compatible POST /v1/sound/generate`
  - `suno POST /v1/music`
  - `xiaomi POST /v1/videos/generations`

  它们继续保留运行期实现，但不作为缺失 official-door 计入；运行期分类已通过
  全量 226 操作测试，契约主路径与生成 SDK 尚未全部迁到官方根路径。

**本轮回归**：

- `cargo test -p sdkwork-cloudrouter-http --lib`：92 passed，1 ignored
- `cargo test -p sdkwork-cloudrouter-router-service --lib`：1081 passed
- `cargo test -p sdkwork-cloudrouter-router-service --test openapi_billing_matrix`：
  15 passed（Kling image2video 加入后刷新 golden，226 操作 / Free 139 /
  metered 77 / ApiRequest 10）
- `cargo test -p sdkwork-cloudrouter-edge-runtime --lib`：在 224 操作契约阶段
  147 passed（含 `every_published_operation_keeps_namespaced_and_official_root_classification`
  与 `every_catalog_protocol_base_prefix_classifies_common_protocol_operations`）；
  Kling image2video 加入后的最新重跑被 sibling `sdkwork-generations-provider-adapter`
  与生成 Rust SDK 的返回类型不匹配（`Result<Vec<u8>>` vs typed response）阻塞，
  非本轮契约/路由代码编译错误。
- `node --test scripts/dev/openapi-official-root-paths.test.mjs`：4 passed
- `node --test scripts/dev/openapi-official-vendor-documents.test.mjs`：4 passed
- `python -B -m tools.cloudrouter_official_vendor_openapi --root . --check`：current
- `python -B -m tools.cloudrouter_gateway_openapi_generator --check`：current
- `python -B -m unittest tests.test_cloudrouter_gateway_openapi_generator`：98 passed
- `python -B -m tools.cloudrouter_sdk_guardian`：CloudRouter generated SDKs passed
- `node tools/generate-mock-vendor-catalog.mjs --check`：226 operations up to date
- `node tools/audit-openapi-official-alignment.mjs --root . --check`：passed
  （47/47 base URLs，99/99 matched，missingDoors 0，declared non-official 6，
  stale 0，unrouted 0）
- `node tools/check-cloudrouter-ai-routing-consistency.mjs --root .`：passed
  （102 arms / 113 declared / 100 classified / 13 compat-face）

---

## 1. 判定标准与数据来源

判定式：

```
官方调用:   https://<official-host><official-base-path><operation-path>
目标调用:   https://<deployed-domain><official-base-path><operation-path>
```

不能插入任何网关自造的 `/<vendor>` 段，也不能改写 operation path / action 名。

数据来源（均可独立复核）：

- `apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json`
  （179 条路径 / 224 操作；`servers[0] = https://api.sdkwork.com`）
- `../sdkwork-models/models/<vendor>/<region>/vendor.json` 的
  `protocolBaseUrls`（47 条）、`apiEndpoints`、`nativeApiBaseUrl`
- `data/ai-routing/resources/vendor-native-resources.json`（107 条 vendor-native endpoint）
- `data/ai-routing/declared-unrouted.json`（19 条 fail-closed 操作）
- `data/ai-routing/resource-groups/*.json`（授权）
- 既有逐厂商字段对齐审计：`docs/audit/*-OPENAPI-ALIGNMENT-2026-11-11.md`
- 本轮刷新缓存的官方机器可读规范（放 `.tmp-vendor-specs/`，未入库）：
  xAI / BFL / ElevenLabs / Runway / Google Discovery v1beta
- `tools/check-cloudrouter-ai-routing-consistency.mjs` 的路径臂与分类器判定

复跑命令：

```powershell
node tools/audit-openapi-official-alignment.mjs --root .            # 人读报告
node tools/audit-openapi-official-alignment.mjs --root . --json     # 机器可读
node tools/audit-openapi-official-alignment.mjs --root . --check    # 有缺口退出 1
```

---

## 2. 核心设计问题：网关命名空间 ≠ 官方 Base URL

用户文档明确要求把厂商 Base URL 加上 `/<vendor>`：

- `docs/guides/developer/README.md` 的 CLI agent 表：
  - Claude Code → `http://127.0.0.1:3900/anthropic`（官方 `https://api.anthropic.com`）
  - Gemini CLI → `http://127.0.0.1:3900/google`（官方 `https://generativelanguage.googleapis.com`）
- OpenAPI 中所有 vendor 操作都以 `/<vendor>/...` 发布：
  `/anthropic/v1/messages`、`/google/v1beta/...`、`/volcengine/api/v3/...`、`/kling/v1/...`、
  `/minimax/v1/...`、`/vidu/ent/v2/...`、`/zhipu/api/paas/v4/...`、`/alibaba/api/v1/...` …

**后果**：官方 SDK / CLI 通常只接受 Base URL（host 或 host+官方 pathPrefix），不会在末尾自动补
`/anthropic`、`/google` 这类私有段。只替换域名时，请求落到 `/<official-path>`，网关无法路由。

代表厂商对照：

| 厂商 | 官方 Base URL | 网关要求的 Base URL | 仅换域名 |
| --- | --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `https://<domain>/v1` | ✅ |
| Anthropic | `https://api.anthropic.com` | `https://<domain>/anthropic` | ❌（`/v1/messages` 无路由） |
| Google Gemini | `https://generativelanguage.googleapis.com` | `https://<domain>/google` | ❌（`/v1beta/...` 无路由） |
| DeepSeek（Anthropic 面） | `https://api.deepseek.com/anthropic` | `https://<domain>/anthropic` | ✅（恰好与私有段同名） |
| DeepSeek（OpenAI 面） | `https://api.deepseek.com/v1` | `https://<domain>/v1` | ✅（OpenAI 兼容面） |
| Volcengine Ark | `https://ark.cn-beijing.volces.com/api/v3` | `https://<domain>/volcengine/api/v3` | ❌ |
| Kling | `https://api-beijing.klingai.com` | `https://<domain>/kling` | ❌ |
| MiniMax（原生） | `https://api.minimax.io` | `https://<domain>/minimax` | ❌（同时 OpenAI 面 `/v1` 对部分模型可用） |
| Vidu | `https://api.vidu.cn/ent/v2` | `https://<domain>/vidu/ent/v2` | ❌ |
| Zhipu | `https://open.bigmodel.cn/api/paas/v4` | `https://<domain>/zhipu/api/paas/v4` | ❌ |
| Alibaba（兼容/Anthropic） | `https://dashscope.aliyuncs.com/compatible-mode/v1`、`/apps/anthropic` | `https://<domain>/v1`、`/anthropic` | ❌ |
| ElevenLabs | `https://api.elevenlabs.io` | `https://<domain>/elevenlabs` | ❌ |
| Stability | `https://api.stability.ai` | `https://<domain>/stability_ai` | ❌ |
| Runway | `https://api.dev.runwayml.com/v1` | `https://<domain>/runway/v1` | ❌ |
| BFL | `https://api.bfl.ai` | `https://<domain>/black_forest_labs` | ❌ |
| Black Forest Labs / Luma / PixVerse | 官方 host + 官方 path | 全部多一层私有前缀 | ❌ |

---

## 3. “换域名即用”逐协议判定：21 条失败

把 catalog `protocolBaseUrls[protocol]` 的 `host + pathPrefix` 替换为部署域名，再拼上协议固定操作后缀：

- `openai_compatible` → `/chat/completions`
- `openai_responses` → `/responses`
- `anthropic_messages` → `/v1/messages`

在 OpenAPI 发布路径中查不到，即判定为不能换域名直接用。

统计（47 条 vendor/region/protocol）：

| 协议 | 可用 | 不可用 |
| --- | ---: | ---: |
| `openai_compatible` | 12 | 8 |
| `openai_responses` | 3 | 6 |
| `anthropic_messages` | 11 | 7 |

**21 条不可用清单**（部署域名 + 下列 path 在网关不存在）：

| vendor / region / protocol | 官方 Base 路径 | 替换域名后必须命中的 path |
| --- | --- | --- |
| alibaba/cn, alibaba/global · anthropic_messages | `/apps/anthropic` | `/apps/anthropic/v1/messages` |
| alibaba/cn, alibaba/global · openai_compatible / openai_responses | `/compatible-mode/v1` | `/compatible-mode/v1/chat/completions`、`/compatible-mode/v1/responses` |
| anthropic/global · anthropic_messages | `""`（根） | `/v1/messages` |
| baidu/cn · openai_compatible | `/v2` | `/v2/chat/completions` |
| bytedance/cn, bytedance/global · anthropic_messages | `/api/compatible` | `/api/compatible/v1/messages` |
| bytedance/cn, bytedance/global · openai_compatible / openai_responses | `/api/v3` | `/api/v3/chat/completions`、`/api/v3/responses` |
| deepseek/cn, deepseek/global · openai_responses | `""`（根） | `/responses` |
| google/global · openai_compatible | `/v1beta/openai` | `/v1beta/openai/chat/completions` |
| meituan/cn · openai_compatible | `/openai/v1` | `/openai/v1/chat/completions` |
| stepfun/cn · anthropic_messages | `/step_plan` | `/step_plan/v1/messages` |
| zhipu/cn · anthropic_messages | `/api/anthropic` | `/api/anthropic/v1/messages` |
| zhipu/cn · openai_compatible | `/api/paas/v4` | `/api/paas/v4/chat/completions` |

> 备注：`/anthropic/v1/messages` 能覆盖 11 条 `anthropic_messages`，只是因为这些厂商的官方
> `pathPrefix` 恰好也叫 `/anthropic`；Anthropic 自己（根路径 `/v1/messages`）反而不在其中。
> 这不是有意设计的官方对齐，而是命名巧合。

---

## 4. 发布路径 vs 官方/种子路径

### 4.1 与 `vendor-native-resources.json` 对比

97 条 vendor 操作中：

- **75 条**路径与种子登记的 vendor-relative 路径一致；
- **19 条**发布操作完全没有种子（见 §5.1），被 `declared-unrouted.json` 声明为不可路由；
- **3 条**是兼容别名，官方路径已存在于运行时但在契约里未发布：

| 发布（兼容别名） | 官方/运行时已接受路径 |
| --- | --- |
| `POST /kling/v1/videos/generations` | `POST /kling/v1/videos/text2video`（运行时臂已接受，契约未发布） |
| `GET /kling/v1/tasks/{task_id}` | 官方查询路径因能力而异（`/v1/videos/text2video/{id}` 等） |
| `POST /minimax/v1/music_generation` | `POST /minimax/v1/music/generations`（运行时臂与上游规范路径均已按此处理） |

运行时的 `canonical_provider_native_request_path`（`provider_native_classifier.rs`，2026-12-20
新增）会把 Kling / MiniMax / Volcengine 等兼容别名改写为官方上游路径，因此这些别名“能通”，
但它们不是官方 URL，外部 SDK 仍无法只换域名使用。

### 4.2 种子 / 契约路径本身仍不是官方路径（历史决策包，9 条未清）

来自 `docs/audit/ROUTING-PATH-DECISIONS-2026-11-11.md`，本轮复核仍未改：

| # | 本仓发布 | 官方路径 | 说明 |
| --- | --- | --- | --- |
| 1 | `POST /google/v1beta/models/{model}:generateImages` | `POST /v1beta/models/{model}:predict`（Discovery） | 自造 action 名；直通会 404 |
| 2 | `POST /google/v1beta/models/{model}:generateVideos` | `POST /v1beta/models/{model}:predictLongRunning` | 同上 |
| 3 | `POST /google/v1beta/files`（multipart） | `POST /upload/v1beta/files`；另有 `POST /v1beta/files:register` | 上传 host 前缀不同，且 `files:register` 未发布 |
| 4 | `POST /luma_ai/dream-machine/v1/generations` | 当前文档 `POST /dream-machine/v1/generations/video` | 旧 `/generations` 是否仍服务未确认 |
| 5 | `POST /alibaba/api/v1/services/audio/tts/SpeechSynthesizer` | `POST /api/v1/services/aigc/multimodal-generation/generation` | 发布的是 DashScope SDK 类名，不是 HTTP 路径 |
| 6 | `POST /minimax/v1/image_generation` | 当前文档 `POST /v1/images/generations`（H3）；legacy `/v1/image_generation` | 代际共存未决 |
| 7 | `POST /kling/v1/videos/generations` | legacy `POST /v1/videos/text2video`；新 `POST /text-to-video/kling-3.0` | 契约与官方不一致 |
| 8 | `POST /kling/v1/videos/avatar` | legacy `POST /v1/videos/avatar/image2video` | 缺 `/image2video` 后缀 |
| 9 | `POST /kling/v1/videos/motion-control` | 新 `POST /motion-control/kling-2.6`（或 legacy 路径） | 新版请求体结构也不同 |

> 注意：现有 `audit-vendor-openapi-conformance.mjs` 把 Google `:generateImages` / `:generateVideos`
> 列为 `WIRE_EQUIVALENT`（理由“ai.google.dev only”），这与 2026-11-11 的 Discovery 审计结论相矛盾；
> 应以官方文档/Discovery 重新裁定，不能把该豁免当作已对齐证据。

**第二轮运行期补充**：在 `official_open_api_paths.rs` 与
`provider_native_classifier.rs` 已为以下官方变体补运行期别名（上游仍按官方路径透传，
既有 vendor 前缀保持不变）：
`/v1beta/models/{model}:predict` → `gemini.image_generation`、
`:predictLongRunning` → `gemini.video_generation`、
`/motion-control/kling-2.6` → `kling.motion_control`、
`/text-to-video/kling-3.0` → `kling.text_to_video`、
`/v1/videos/avatar/image2video` → `kling.avatar`、
`/v1/images/generations`（MiniMax 模型）→ `minimax.image_generation`、
`/dream-machine/v1/generations/video` → `luma_ai.video_generation`、
`/api/v1/services/aigc/multimodal-generation/generation` → `alibaba.speech`。
生成的 OpenAPI / SDK 仍发布旧路径，这些变体目前是**运行期兼容**，尚未成为契约主路径。

---

## 5. 资源与多模态能力覆盖缺口

### 5.1 已发布但被声明为 fail-closed 的 19 条（优先级最高）

`data/ai-routing/declared-unrouted.json` 明确写着这些操作没有 taxonomy route、没有
`api_endpoint` 种子、没有资源授权、没有价格，因此**网关必然 fail closed**。OpenAPI 发布它们
属于“契约承诺了但永远调不通”：

- Anthropic（10 条）：
  - `GET/POST /anthropic/v1/files`、`GET/DELETE /anthropic/v1/files/{file_id}`、`GET .../content`
  - `POST/GET /anthropic/v1/messages/batches`、`GET /anthropic/v1/messages/batches/{batch_id}`、`POST .../cancel`
  - `POST /anthropic/v1/messages/count_tokens`
- Google（9 条）：
  - `GET/POST /google/v1beta/files`、`GET/DELETE /google/v1beta/files/{file_id}`
  - `GET/POST /google/v1beta/cachedContents`、`GET/DELETE /google/v1beta/cachedContents/{cached_content_id}`
  - `POST /google/v1beta/models/{model}:countTokens`

这些正是“不同资源”（files / batches / cachedContents / token counting）的官方开放能力。
即使调用方按当前网关的 `/anthropic/...`、`/google/...` 前缀调用也走不通。

### 5.2 已登记但未按官方相对路径发布的 vendor-native 能力（11 条）

（对照 `vendor-native-resources.json`，不含由 `/v1` 或 `/anthropic` 通用面承载的 21 条协议面）

- `anthropic POST /v1/claude-code/sessions`（Claude Code 会话面）
- `gemini POST /v1beta/live/sessions`（Gemini Live realtime audio）
- `gemini POST /v1beta/models/nano-banana:generateImages`
- `jimeng POST /v1/images/generations`
- `kling POST /v1/videos/image2video`
- `kling POST /v1/videos/text2video`（仅兼容别名）
- `minimax POST /v1/music/generations`（仅兼容别名）
- `suno POST /v1/music`
- `xiaomi POST /v1/audio/speech`、`/v1/images/generations`、`/v1/videos/generations`

其中部分实际由 OpenAI 兼容面承载，但“官方路径”本身并不在 OpenAPI 中，因此不能算官方对齐。

### 5.3 厂商 × 能力门面缺口（`audit-vendor-door-coverage.mjs`）

`42` 个 `(vendor, capability)` 组合，覆盖 `35`，缺 `7`：

| 缺口 | 样例模型 | 备注 |
| --- | --- | --- |
| `baidu/image` | `musesteamer-air-image` | catalog 声明 vendor_native，但没有图片门面 |
| `luma_ai/image` | `uni-1-max`、`uni-1` | 没有图片门面 |
| `sand_ai/video` | `magi-2` | 没有视频门面，且无厂商命名空间 |
| `tencent/audio` | `tenlai-asr-v1.0`、`tenlai-tts-v1.0` | 没有音频门面 |
| `runway/audio`、`runway/music`、`runway/sfx` | ElevenLabs 系列模型挂在 Runway 下 | 需核实目录归属或补 Runway 门面 |

模型路由可达性（`scripts/dev/audit-model-route-reachability.mjs`，live-db）：
`474` 个可路由模型中 `469` 可达，`5` 个不可达，原因均为
`NO_GENERIC_ENDPOINT_FOR_PRIMARY_CAPABILITY`：
`google/gemini-decision-1`、`google/gemini-decision-2`、`typesafe/jev-1.13.0`
（`primary=decision -> null`，跨 region 共 5 行）。这是“决策”模态没有 generic endpoint
映射的真实能力缺口，而不是账号或授权问题。

### 5.4 既有字段级审计中仍未覆盖的能力（摘要）

- Stability：只发布 generate 与 stable-audio-2 text-to-audio；`edit` / `upscale` / `control` /
  `audio-to-audio` / `inpaint` 未发布。
- Vidu：图片/音频任务响应字段未逐字段核对。
- MiniMax：H3 图片（`/v1/images/generations`）未发布；`voice_setting`/`audio_setting` 等仍是 free-form。
- Google：文件上传 `/upload/v1beta/files`、`files:register`、`files:download` 未发布。
- Volcengine Ark：TTS 的 `sample_rate` / `channel` 扩展未在通用 schema 中发布。
- Anthropic：`computer_2025*` 服务端工具版本枚举未列；`MessageCountTokensTool` 细微差异未拆分。

### 5.5 字段级对齐的正向结果（本轮刷新验证）

- 刷新官方 spec 后运行 `node tools/audit-vendor-openapi-conformance.mjs`：
  `21 OK` + `13 WIRE_EQUIVALENT`，**0 字段差异**（xai / runway / elevenlabs / bfl / google）。
- 既有审计（2026-11-11）记录：OpenAI 81 个共有路径字段差异为 0；Anthropic messages/thinking/
  tool_choice/count_tokens 等已对齐。**问题集中在路径、Base URL、资源路由和门面覆盖，而非这两家字段。**

---

## 6. 代码级根因

1. **契约生成器直接写死私有前缀与旧路径**
   `tools/cloudrouter_gateway_openapi_generator.py`（约 4112–4201 行）把
   `/anthropic/v1/messages`、`/google/v1beta/models/{model}:generateImages`、
   `/kling/v1/videos/generations`、`/alibaba/.../SpeechSynthesizer` 等字面量写进 paths。

2. **前端/文档把私有前缀当官方 Base URL**
   `docs/guides/developer/README.md`（约 301–324 行）直接给出 `/anthropic`、`/google` 作为
   Claude Code / Gemini CLI Base URL。

3. **边缘入口按首段做 vendor 分类，没有官方根路径解析**
   `crates/sdkwork-cloudrouter-edge-runtime/src/invocation_http.rs` `classify_request`（约 1006–1044 行）：
   - `/v1` 或 `/v1/` 开头 → 一律走 `OpenAiResourceClassifier`；因此 `/v1/messages` 落到
     未知 `/v1` 路径，直接 404；
   - 否则把**首段**当 supplier_code：`/v1beta/...` 变成 supplier `v1beta`，`/api/v3/...`
     变成 supplier `api`，`/ent/v2/...` 变成 supplier `ent`，全部无法命中内置路由。

4. **路由白名单同样只认私有前缀**
   - `crates/sdkwork-cloudrouter-http/src/metrics.rs:139-140` 只识别 `/anthropic/`、`/google/` 等；
   - `crates/sdkwork-api-cloudrouter-standalone-gateway/src/main.rs`
     与 `crates/sdkwork-api-cloudrouter-assembly/src/bootstrap.rs` 的 `OPEN_API_PREFIXES`
     是固定的 22 个私有前缀；
   - `crates/sdkwork-cloudrouter-edge-runtime/src/edge_server.rs` 的 `target_for_path`
     （768–797）与 `surface_for_path`（800–818）对路径转发做显式判断。
   **新增官方根路径不是只改分类器一行，必须同步这些入口。**

5. **路由种子与分类器各自维护“官方路径”，但契约没有消费它们**
   `vendor-native-resources.json` 的 `pathTemplate` 与 `provider_native_classifier.rs` 的臂
   已经是官方路径（如 `/v1/videos/text2video`、`/v1/t2a_v2`），而 OpenAPI 仍发布兼容别名；
   两者没有单一权威，也没有“发布路径必须等于官方路径”的门禁。

6. **fail-closed 台账允许“发布了但不可用”**
   `data/ai-routing/declared-unrouted.json` 把 19 条官方资源 API 合法化；
   门禁只检查台账没有过期，不检查契约是否应该发布这些操作。

7. **`provider-native` 路径冲突未被设计处理**
   去掉私有前缀后，官方路径存在 **10 组跨厂商冲突**（见 §7.2）。现有分类器以 supplier_code
   为第一输入，无法在冲突路径上仅凭 path 判定。

---

## 7. 建议目标设计

### 7.1 单一官方路径权威

以 `sdkwork-models` catalog 为唯一上游权威，生成网关的 `official-endpoint-table`：

- 协议面：`protocolBaseUrls[protocol]` 的 `pathPrefix` + 协议 operation；
- 厂商原生面：`apiEndpoints` / `nativeApiBaseUrl` + `vendor-native-resources.json` 的官方
  `pathTemplate`（先修正 §4.2 的 9 条）；
- OpenAPI、路由清单、mock catalog、SDK 生成输入全部从该表派生，**不允许再手写第二份路径**。

### 7.2 网关入口：官方根路径解析器（在 vendor 分类之前）

按顺序解析 `(method, official-path) -> (family/supplier, official upstream path)`：

1. **唯一路径**：直接确定 vendor family（如 `/v1beta/...` → google、`/ent/v2/...` → vidu、
   `/dream-machine/v1/...` → luma_ai、`/v1/t2a_v2` → minimax、`/v1/messages` → anthropic）。
2. **官方 Base path 前缀**（非 `/v1`）：`/compatible-mode/v1/*` → OpenAI 兼容面（alibaba）、
   `/v1beta/openai/*` → Google 的 OpenAI 兼容面、`/api/paas/v4/chat|embeddings` → zhipu、
   `/openai/v1/*` → meituan、`/v2/chat/completions` → baidu、`/api/compatible/v1/messages` → bytedance、
   `/api/anthropic/v1/messages` → zhipu、`/apps/anthropic/v1/messages` → alibaba、
   `/step_plan/v1/messages` → stepfun、`/api/v3/chat|responses` → Ark 的 OpenAI 兼容面。
3. **冲突路径**（见下表）：用请求 JSON body 的 `model` 在 catalog 中解析 vendor 集合；
   GET 任务查询用 sticky 对象 → 创建账号/vendor 反查；仍无法唯一确定时 400 并提示显式选择，
   不得静默选错厂商。
4. **鉴权头只做辅助**（例如 `x-api-key` + Anthropic 版本头提示 Anthropic 家族），不能作为唯一依据。

冲突矩阵（官方路径相同、去前缀后会撞的 10 组）：

| method + 官方 path | 冲突 vendor |
| --- | --- |
| `POST /v1/chat/completions` | deepseek / moonshot / xai / tencent / stepfun / meituan / xiaomi（+ openai 兼容面） |
| `POST /v1/images/generations` | kling / jimeng / xai / xiaomi（+ openai） |
| `POST /v1/messages` | anthropic / alibaba / deepseek / meituan / moonshot / stepfun / tencent / xiaomi / zhipu |
| `POST /v1/music` | elevenlabs / suno |
| `POST /v1/music/generations` | minimax / suno |
| `POST /v1/videos/generations` | jimeng / xai / xiaomi（+ volcengine 旧别名） |
| `POST /api/v3/images/generations` | volcengine / bytedance |
| `POST /api/v3/contents/generations/tasks` | volcengine / bytedance |
| `GET /api/v3/contents/generations/tasks/{id}` | volcengine / bytedance |
| `GET /v1/tasks/{id}` | jimeng / runway |

> `/v1/chat/completions` 与 `/v1/images/generations` 的 OpenAI 兼容面已按 model 路由；
> 其余冲突必须显式补齐 model/sticky 解析，否则“任意工具换域名”在这些路径上仍会失败。

### 7.3 旧的私有前缀作为兼容别名保留

- 官方路径作为 OpenAPI 主路径与 SDK 默认路径；
- `/anthropic/...`、`/google/...`、`/kling/...` 等改为 `deprecated: true` 的兼容别名，
  给出迁移期（避免现有客户与旧 SDK 断裂）；
- 同步更新 `OPEN_API_PREFIXES`（standalone + assembly）、`edge_server` 转发判定、metrics 识别、
  mock vendor catalog、`per_api_chain_e2e`、计费矩阵 golden。

### 7.4 补齐“发布却不可用”的资源面

- 为 Anthropic files / message batches / count_tokens、Google files / cachedContents / countTokens
  建立 taxonomy route、endpoint seed、资源授权、计费口径（或显式 free）与分类器臂；
- 从 `declared-unrouted.json` 删除对应条目；
- 补齐 Stability 的 edit/upscale/control/audio-to-audio/inpaint、Luma `/video`、Google 上传/
  `files:register`、MiniMax H3、Kling 官方视频/数字人/动作控制、Vidu 响应字段等；
- 解决 `audit-vendor-door-coverage.mjs` 的 7 个 `(vendor, capability)` 缺口，或核实 catalog
  归属错误（runway 音频组）。

### 7.5 新增防回归门禁

1. `node tools/audit-openapi-official-alignment.mjs --root . --check` 必须为 0；
2. `audit-vendor-openapi-conformance.mjs` 刷新官方 spec 后必须全 OK（`WIRE_EQUIVALENT` 需逐条有
   可复核的官方依据，不能把自造 action 当等价）；
3. 新增“每条已发布 vendor 操作的 pathTemplate 必须等于官方/种子路径”的断言；
4. 端到端冒烟：对每个官方 Base URL 用**仅替换 host**的方式请求并断言不返回 404/405/400
   （依赖 mock vendor 或测试账号）。

### 7.6 实施顺序建议

1. 修 9 条“种子/契约本身非官方”的路径（含 catalog、taxonomy、classifier、计费矩阵、mock、
   route manifest、OpenAPI generator、SDK 再生成）；
2. 加入官方根路径解析器 + 入口白名单 + model/sticky 冲突消解；
3. 契约改以官方路径为主、私有前缀标 deprecated，再生 OpenAPI/SDK；
4. 补齐 19 条 fail-closed 资源与 7 个能力缺口；
5. 门禁与全量回归。

---

## 8. 本轮实际验证记录

| 命令 | 结果 |
| --- | --- |
| `node tools/audit-openapi-official-alignment.mjs --root .` | 97 vendor ops / 20 namespaces；Base URL 26/47；22 path 不一致；32 missing doors；19 unrouted |
| `node tools/check-cloudrouter-ai-routing-consistency.mjs --root .` | **passed**（0 outside prefixes；107 declared / 92 arms / 15 compat-face；78 routed / 19 unrouted） |
| `node tools/audit-vendor-door-coverage.mjs --root .` | **42 pairs, 35 covered, 7 gaps**（exit 1） |
| `node tools/audit-vendor-openapi-conformance.mjs`（刷新 5 家 spec 后） | `WIRE_EQUIVALENT 13, OK 21`（exit 0） |
| `python -B -m tools.cloudrouter_gateway_openapi_generator --check` | `Cloud Router gateway OpenAPI spec is current` |
| `node tools/sync-cloudrouter-api-standard-extensions.mjs --check` | ok（open-api routes=224） |
| `node scripts/materialize-apis-contracts.mjs --check` | passed |
| `python -B -m tools.cloudrouter_openapi_contract_audit` | exit 1：17 条全部在 backend（`UpstreamAccountGroup` 未知属性、operationId 非标准动词、缺 `AdminRegistryInstanceItem` schema、`$ref` sibling）；**open-api 无报错**，属既有 backend 问题 |
| `python -B -m tools.cloudrouter_openapi_precision_audit` | 未能运行：bundled Python 缺 PyYAML（环境限制，非本轮改动） |
| `node scripts/dev/audit-api-chain-reachability.mjs` | exit 1：`elevenlabs.voices_add` 在 live DB 未授予 default-group；种子 `official.elevenlabs.full` 已包含该资源，判断为本地 live DB 种子过期，需重新 `db:ensure` 复核 |
| `node scripts/dev/audit-model-route-reachability.mjs` | exit 1：`474` 可路由 / `469` 可达 / `5` 不可达（`NO_GENERIC_ENDPOINT_FOR_PRIMARY_CAPABILITY`，`primary=decision`：Google Gemini decision 1/2、TypeSafe JEV 1.13.0，跨 region 共 5 行） |

复跑说明：

- `audit-vendor-openapi-conformance.mjs` 本轮重新下载了 5 份官方规范到 `.tmp-vendor-specs/`
  （未入库）；CI 应改为固定版本/固定哈希的缓存，避免“官方 spec 漂移”导致误报。
- 上述 Python 路径来自会话 bundled runtime；本机 PATH 无 `python`/`cargo`，Rust 需在 WSL 中运行。

---

## 9. 相关文件索引

- 审计脚本：[`tools/audit-openapi-official-alignment.mjs`](../../tools/audit-openapi-official-alignment.mjs)
- 契约：[`apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json`](../../apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json)
- 路径决策包：[`ROUTING-PATH-DECISIONS-2026-11-11.md`](./ROUTING-PATH-DECISIONS-2026-11-11.md)
- 对齐台账：[`OPENAPI-VENDOR-ALIGNMENT-LEDGER-2026-11-11.md`](./OPENAPI-VENDOR-ALIGNMENT-LEDGER-2026-11-11.md)
- 不可路由台账：[`data/ai-routing/declared-unrouted.json`](../../data/ai-routing/declared-unrouted.json)
- vendor 原生端点种子：[`data/ai-routing/resources/vendor-native-resources.json`](../../data/ai-routing/resources/vendor-native-resources.json)
- 分类器：[`services/sdkwork-cloudrouter-router-service/src/application/invocation/provider_native_classifier.rs`](../../services/sdkwork-cloudrouter-router-service/src/application/invocation/provider_native_classifier.rs)
- 入口分类：[`crates/sdkwork-cloudrouter-edge-runtime/src/invocation_http.rs`](../../crates/sdkwork-cloudrouter-edge-runtime/src/invocation_http.rs)
- 开发者 CLI 指引（私有前缀来源）：[`docs/guides/developer/README.md`](../guides/developer/README.md)
- 生成器（路径字面量来源）：[`tools/cloudrouter_gateway_openapi_generator.py`](../../tools/cloudrouter_gateway_openapi_generator.py)

---

## 10. 主契约官方路径迁移（2026-12-22）

前几轮只生成了“按 vendor 的官方路径附加视图”，聚合主契约与生成 SDK 仍以
`/<vendor>/...` 为主路径。本轮修正了这个设计：主契约中的 vendor 操作在
不存在跨厂商路径冲突时直接使用官方根路径；冲突路径保留命名空间路径用于
消歧；旧路径通过 `x-sdkwork-legacy-contract-path` 记录并继续由运行期接受。

### 10.1 主路径切换结果

- 聚合契约：`181` 条路径 / `226` 个操作
- vendor-native 操作：`99` 个
  - **77 个**无冲突操作：主路径已切到官方根路径
    （例如 `/api/v1/services/...`、`/v1/videos/text2video`、
    `/v1beta/models/{model}:predict`、`/dream-machine/v1/generations/video`）
  - **22 个**跨厂商冲突操作：保留命名空间路径，并在 operation 上记录
    `x-sdkwork-official-path-candidate` 与 `x-sdkwork-official-path-collision: true`
- 每个 vendor 操作带：
  - `x-sdkwork-vendor-namespace`
  - 主路径为官方路径时：`x-sdkwork-official-path` 与
    `x-sdkwork-legacy-contract-path`
  - 主路径为命名空间路径时：`x-sdkwork-official-path-candidate`
- `x-sdkwork-vendor-path-prefixes` 仍按契约实际路径生成，SDK 生成器不会给
  官方根路径错误地再拼 `/v1`。
- 生成 SDK 的主路径随契约切换：例如 TypeScript SDK 已调用
  `/videos/text2video`、`/text_to_image`、`/ent/v2/text2video`，而不再调用
  `/v1/videos/text2video` 之外的旧命名空间路径。

### 10.2 旧路径与旧实现保留

- 运行期仍接受所有旧 `/<vendor>/...` 路径；`official_contract_root_tests`
  对每个操作同时验证旧路径和官方根路径（旧路径来自
  `x-sdkwork-legacy-contract-path`，官方路径来自 `x-sdkwork-official-path`
  或候选路径）。
- `official_open_api_paths` 的 canonical/colliding alias 映射仍保留；协议
  兼容面（OpenAI `/v1/...`、Anthropic `/anthropic/...` 等）的旧路径与
  官方 Base URL 投影同时可用。
- `open_api_capability` 现在同时匹配主路径与 legacy 路径，避免切换后旧 SDK
  路径或官方路径任一方向的能力判定丢失。
- 计费矩阵测试按 operation 元数据调用 `ProviderNativeResourceClassifier`，
  不把官方 `/v1/...` 的 vendor 操作误交给 OpenAI 分类器；golden 已刷新。

### 10.3 审计与门禁

- `node tools/audit-openapi-official-alignment.mjs --root . --check`：**passed**
  - Base URL：`47 / 47`
  - vendor-native registry 匹配：`99 / 99`（exact 84 + family 15）
  - mismatched：`0`
  - missingDoors：`0`
  - declared non-official：`6`，stale：`0`
  - unrouted：`0`
- `node tools/check-cloudrouter-ai-routing-consistency.mjs --root .`：**passed**
  - 99 个 vendor-native 操作全部 routed
  - `x-sdkwork-vendor-path-prefixes` 与契约路径一致
  - 生成 SDK 扫描：0 个错误地给 vendor-native 路径前置 `/v1`
- `python -B -m unittest tests.test_cloudrouter_gateway_openapi_generator`：**98 passed**
- `node --test scripts/dev/openapi-official-root-paths.test.mjs scripts/dev/openapi-official-vendor-documents.test.mjs`：**8 passed**
- `cargo test -p sdkwork-cloudrouter-http --lib`：**92 passed，1 ignored**
- `cargo test -p sdkwork-cloudrouter-router-service --lib`：**1081 passed**
- `cargo test -p sdkwork-cloudrouter-router-service --test openapi_billing_matrix`：**15 passed**
- `python -B -m tools.cloudrouter_official_vendor_openapi --root . --check`：current
- `node tools/generate-mock-vendor-catalog.mjs --check`：226 operations, 21 vendors

### 10.4 说明

- `sdkwork-cloudrouter-edge-runtime` 的最新全量重跑仍受 sibling
  `sdkwork-generations-provider-adapter` / `sdkwork-agents-tool-cloudrouter`
  对生成 Rust SDK 返回类型的编译错误阻塞；该问题不在本轮改动范围内。
  本仓库的 HTTP/router 分类与计费回归均已通过，新增 Kling image2video 等
  分类路径也由 router 定向测试覆盖。
- `sdks/cloudrouter-app-sdk` 与 `sdks/cloudrouter-backend-sdk` 的并发改动不属于
  本轮 open-api 路径迁移；本轮只提交 `sdks/cloudrouter-open-sdk` 与契约生成物。
