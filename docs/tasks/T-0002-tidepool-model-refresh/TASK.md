# T-0002 Tidepool Alpha Free 模型不可用与模型刷新排查

- 日期：2026-12-01（Asia/Shanghai）。
- 类型：缺陷调查 / 模型目录迁移。
- 生命周期：**DONE**（原地归档）。[REVIEW-005](REVIEW-005.md) 通过，用户于 2026-12-02 确认验收，见 [REPORT-001](REPORT-001.md)。集成 / 发布：`MERGED` / `RELEASED`（GitHub `v1.3.0`；npm 由用户手动发布）。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `3b374889d02b0459527ec5c100460fb28bc93d1c`；仓库包版本 `1.2.4`。取证轮 profile 安装版本为 `1.2.3`，本轮未检查或变更运行环境；候选叠在含 T-0003/T-0004 文档提交的工作区上。
- 最新授权：用户先要求“迁移到V2，行为保持和官方客户端一致，不做可用性探测”，后明确批准“补齐：缓存、单轮重试和 User-Agent，尽量和官方完全对齐”，并要求逐项核实审查发现、修复真实缺陷；仍不调用真实网关、不安装、不提交、不发布。
- 有效规格：[SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md) 的 V2 边界，以及用户为 R-007 批准的 [SPEC-003](SPEC-003.md) / [PLAN-003](PLAN-003.md)。[SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md) 和探测候选材料仅供历史追溯。
- 当前候选：本工作区未提交的 V2 迁移，以 [IMPLEMENTATION-003](IMPLEMENTATION-003.md#L54-L75) 为实施基准，叠加 [FIXES.md 的 REVIEW-004 局部修复](FIXES.md#review-004-局部修复)：仅目录自动等待、周期调度及对应测试。其他分支或 worktree 不会自动取得这些差异。

## 结论（2026-12-01 真实服务取证后）

1. **根因确认：上游目录与推理网关不一致。** `tidepool-alpha-free` 仍由 `https://models.opencode.ai/api.json` 以免费、非 deprecated 条目提供（`release_date` 2026-11-18，`cost.input=0`、`cost.output=0`、`status=null`、`provider.api=opencode.ai`），但推理网关已不服务它：

   - 网关模型列表 `GET https://opencode.ai/inference/v1/models`（与 `/inference/openai/v1/models` 返回相同，HTTP 200，109 个模型）**不含** `tidepool-alpha-free`，**含** `seaglass-alpha-free`。
   - 最小合成 POST 返回 HTTP 400 `{"error":{"type":"server_error","message":"Upstream request failed: Model is unavailable."}}`（`x-opencode-log-id: 01a23053-5570-7de9-a3b4-6e2b699f1cc3`）；**同一请求体换 `seaglass-alpha-free` 返回 200 并产出文本**。
   - 同日生产脱敏日志 05:08:34Z、05:09:33Z 两组共 4 次 tidepool 请求（auxiliary/chat 各 2）均 `PROVIDER_HTTP_ERROR` / HTTP 400 / `upstreamType=server_error`，`outputStarted=false`、`retryEligible=false`。

   → 用户所见文案来自上游，本插件原样透传；**不是插件生成，也不是模型刷新漏删**。

2. **插件列表不陈旧，刷新正常。** 06:31:15Z `[catalog] ready {"freeModels":11,"changed":false,"ids":"beam-free,big-pickle,deepseek-v4.1-flash-free,flint-40b-free,hy4-flash-free,iceman-free,mimo-v2.6-flash-free,nemotron-3.5-lightning-free,nemotron-3.5-super-vl-free,seaglass-alpha-free,tidepool-alpha-free"}`。目录当前 146 个模型、55 个免费，其中 44 个 `deprecated`，**非 deprecated 免费恰为 11 个，与插件快照逐项一致**。11-30 04:38–05:58Z 与 12-01 06:17–06:25Z 的 `refresh failed; keeping cached models {"error":"fetch failed","cached":11}` 是网络抓取失败按设计保留旧快照；其后刷新成功且内容正确，**不是本次症状原因**。

3. **H-006 证实：目录没有可用性字段。** 条目字段仅 `id/name/description/attachment/reasoning/reasoning_options/tool_call/interleaved/temperature/release_date/last_updated/modalities/open_weights/limit/provider/cost`；`status` 为 `null` 而非 `deprecated`。插件只按“成本为 0 且非 deprecated”过滤，无法从目录识别该不可用模型。`catalog.ts` 注释“availability signal already lives in the catalog's status field”在该条目上**不成立**：目录 `status` 不代表推理可用性。

4. **假设判定**：H-001 **证实（推理侧不可用，目录仍在）**；H-002 **排除**；H-003 **排除**；H-004 **环境已观察但不是本次根因**；H-005 **排除**（插件配置只有 `trimCompletedReasoning: false`）；H-006 **证实**；H-007 **排除**（同一请求体 seaglass 成功）；H-008 **属实、非阻塞、本轮未改**。

5. **版本差异影响范围**：profile `C:\Users\Vikrant\.dsh\profiles\desktop` 安装 `dsh-opencode-bridge@1.2.3`（仓库 1.2.4）。逐文件 SHA-256 比对 `catalog.js`/`adapter.js`/`index.js`/`proxy-pool.js` **完全相同**；`http-errors.js` 仅差 `FreeUsageLimitError` 是否独立分类（1.2.4 新增），与本问题无关。**上述结论对 1.2.3 同样成立。**

6. **当前列表就是目录当前值，不是 DSH 外层缓存。** 插件快照 = 目录当前 11 个非 deprecated 免费模型；因此“刷新后仍显示 Tidepool”是因为**目录仍发布它**，不是缓存未刷新。

## 证据（脱敏，2026-12-01 14:06–14:42 +08:00）

- 环境：DSH profile `desktop`；插件 1.2.3；`cordis.patch.yml` 中该插件配置仅 `trimCompletedReasoning: false`（其余为 schema 默认：`modelRefreshIntervalMs=300000`、`extraModels=[]`、`includeDeprecated=false`、`providers=['opencode-bridge']`、`logLevel=warn`）；无自定义 `provider.api`。
- 目录探测（plain fetch）：HTTP 200、6,616,883 字节、146 个模型、55 个免费（44 deprecated / 11 非 deprecated）；`tidepool-alpha-free` 与 `seaglass-alpha-free` 均存在且字段形状一致。
- 网关探测：`GET /inference/v1/models` HTTP 200、109 个模型；tidepool 缺失、seaglass 存在。
- 最小合成 A/B（真实 `OpenCodeFreeAdapter`；官方 UA/头；单条合成消息 `Reply with the single word: pong`；无真实对话）：

  | 传输 | `tidepool-alpha-free` | `seaglass-alpha-free` |
  |---|---|---|
  | Bun 形状（生产路径，wreq-js） | 400 `PROVIDER_HTTP_ERROR`，message 原样，0 输出 | 200，`kind=stop`，54 字符 |
  | plain fetch | 400 同上 | 429 `FREE_USAGE_LIMIT`（配额） |

- 网关原始响应（tidepool）：
  ```json
  {"error":{"type":"server_error","message":"Upstream request failed: Model is unavailable."}}
  ```
- 生产脱敏日志：tidepool 400 ×2（`01a23001-450c…`、`01a23001-455e…`、`01a23002-2743…`、`01a23002-29d8…` 共 4 条请求 id，均为 auxiliary/chat）；seaglass 05:13/05:14Z 为 `STREAM_FAILED`/`TRANSPORT_ERROR`（当时网络抖动），与本轮探针成功不矛盾。
- 版本比对：`catalog.js`/`adapter.js`/`index.js`/`proxy-pool.js` 相同；`http-errors.js` 差一处 `FreeUsageLimitError` 分类。
- 探测副作用：每次探测各发 1 条最小合成请求；seaglass 成功 1 次、tidepool 失败 2 次、plain 通道 1 次 429；**消耗少量免费额度**，未发送任何真实对话、凭据或附件。

## 当前调用链（V2 候选）

- [catalog.ts](../../../src/catalog.ts) 只读取官方 V2 目录，按 [SPEC-002](SPEC-002.md) 筛选 `opencode` 的免费聊天模型。自动刷新使用 ETag；无探测、无 V1 回退。
- [index.ts](../../../src/index.ts) 只在模型快照变化时替换宿主路由；[adapter.ts](../../../src/adapter.ts) 只在用户发起推理时使用目录中的 API 基址。模型 ID、错误映射、重试策略不变。

## 根因假设与判定

| ID | 假设 | 判定 | 证据 |
|---|---|---|---|
| H-001 | `tidepool-alpha-free` 已不可用 | **证实（推理侧）；目录仍在** | 网关 `/models` 无该 id；最小 POST 400；seaglass 同请求成功 |
| H-002 | 目录刷新漏掉删除/更新 | **排除** | 目录仍发布该条目；插件快照与目录 11 项一致；43 项回归 + 全量 486/487 |
| H-003 | 文案由本插件生成 | **排除** | 全仓搜索无该文案；上游响应体原样 |
| H-004 | 目录抓取失败导致旧列表 | **环境已观察；非本次根因** | 11-30 与 12-01 多次 `fetch failed cached:11`；其后 `catalog ready` 与目录一致 |
| H-005 | `extraModels` 或 DSH 外层缓存 | **排除** | 插件配置仅 `trimCompletedReasoning`；目录本身含该条目 |
| H-006 | 未知状态未过滤 | **证实** | 条目无可用性字段，`status=null`；插件只过滤 deprecated |
| H-007 | 请求形状/路由导致 | **排除** | 同一 adapter、同一请求体、同一 egress，seaglass 成功 |
| H-008 | 未特判 model-unavailable | **属实，非阻塞，未改** | `reason()` 只识别固定 `Endpoint is unavailable` |

## 实施决定与验证

- 当前候选采用 V2 单源目录，移除未发布的网关探测和开关。模型仍由上游目录决定是否展示；若目录仍刊载 Tidepool 而网关拒绝推理，错误照常返回，不自动隐藏或切换模型。
- V2 实施自检见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)；REVIEW-002 修复轮当时仅补条件刷新边界测试和更新记录，生产代码与校验包未变（历史）。R-007 对齐及 REVIEW-003 修复见 [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 和 [FIXES.md](FIXES.md)。取证及探测方案的原始证据保留在 [TEST-001](TEST-001.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 和 [REVIEW-001](REVIEW-001.md)，不作为 V2 验收结果。

## 待确认 / 剩余风险

- 不知道上游为何在网关拒绝时仍保留目录条目，也不能从旧取证判定永久下线。V2 迁移不改变这一点；H-008 诊断分类不在本轮范围。
- V2 路径为上游实验接口。不回退 V1；缓存和内置快照失效且取源失败时，自动发现可能暂时为空。R-007 的缓存、单轮重试和显式 `User-Agent` 已按批准范围实现，见 [FIXES.md 的 R-007](FIXES.md#r-007与官方客户端对齐的范围)。
- 本轮为离线验证，未调用真实服务，也未在运行中的 DSH profile 安装、重启或验证；线上目录与缓存写入仅由本地快照和模拟响应覆盖。

## 归档与发布

[REVIEW-005](REVIEW-005.md) 已复验 R-011、R-014，并确认可结束审查循环。正式验收和回退边界见 [REPORT-001](REPORT-001.md)。
- [发布提交](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/commit/4a932192c643a6c190787d9f5b2f98e1956ac369) 已进入 `main`，标签 `v1.3.0` 指向同一提交。[普通检查](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/46839317776)与[标签发布](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/46839317714)均成功。
- [GitHub Release v1.3.0](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.3.0) 于 2026-12-02 16:14:02 +08:00 发布。重新下载的包通过 80 文件归档校验及 `SHA256SUMS` 核验，SHA-256 为 `6d1a59d06365e9b3202706d5e32279f7a70d75bc612528f066197d37d0492eaa`。发版前，隔离副本的类型检查、构建、离线测试（含真实打包夹具）及本地包校验均通过；本地 npm 打包与 GitHub pnpm 打包分别校验。
- 未执行 npm 发布或 DSH 安装。
