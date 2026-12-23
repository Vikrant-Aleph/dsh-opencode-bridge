# T-0010 审查问题台账

- 当前候选：C2，`main@a066ee7de30337e3ffbd9dbed13bed42138cad6a` 上的未提交、未暂存工作区改动；工作区 `D:\project\opencode-free-model-dsh`。差异仅在此工作区可访问，跨分支、worktree 或远程不可访问；`lib/` 未重建。
- 来源：[REVIEW-001](REVIEW-001.md)（001 轮，有条件通过）及 [REVIEW-002](REVIEW-002.md)（002 轮独立复审，通过）。原始审查报告、[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与 [REVIEW-001](REVIEW-001.md) 保持原文不覆盖；本台账只维护当前状态、核实结果和后续证据。
- 有效依据：[SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)（`APPROVED`，处理本轮审查发现且不扩大原需求）。C1 的 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 保留历史；其退避精确值表述由 SPEC-002 与本轮证据更正。
- 状态：`OPEN`、`CONFIRMED`、`FIXED_PENDING_REVIEW`、`VERIFIED`、`REJECTED`、`DEFERRED`。主开发不自行标 `VERIFIED`；R-001、R-002 已由独立复审 [REVIEW-002](REVIEW-002.md) 核对为 `VERIFIED`，审查循环结束。

## 发现项汇总

| ID | 首次轮次 / 原级别 | 实际优先级 | 核实结论 | 当前状态 | 根因与修复摘要 | 验证证据与复审依据 |
|---|---|---|---|---|---|---|
| R-001 | 001 / P2 | P2 | 属实；C1 上 3 个负对照复现 `calls=3` 而应为 1 | `VERIFIED`（REVIEW-002） | `catch` 把全部非 `LlmError` 普通异常归为可重试的 `STREAM_FAILED`。C2 在 `proxy-pool.ts` 新增 `TransportFailure`，只包装真正的 `doFetch` 失败与响应 reader 的非取消失败；`adapter.ts` 解包后仅将此类归为 `STREAM_FAILED`，其他本地异常归为不可重试 `UNKNOWN`，并保留 `LlmError`/Timeout/`EgressCoolingError`/取消原语义。 | 修复前负对照与探针见下文；REVIEW-002 独立重算 11 项指纹、复跑定向 160 项与全量 616 项（615 pass、1 既有可选 skip、0 fail），并以重复工具本地失败与 `127.0.0.1` 半流探针分别确认 `UNKNOWN` 单次及 `PARTIAL_STREAM_ERROR` 重试成功。候选指纹见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)。 |
| R-002 | 001 / P2 | P2（证据保真度，影响验收判断） | 属实；C1 模拟器与实施报告只写名义基数，未采用 DSH 抖动公式 | `VERIFIED`（REVIEW-002） | 测试辅助函数没有读取 `random()`，将等待固定为 [2000,4000]；报告把固定值称作真实等待。C2 将 `normalContract` 改为 DSH `localDelay` 公式，默认种子 0.5，新增 `random()=0/1` 端点断言 [1600,3200] / [2400,4800] ms，并更正 SPEC-002 / IMPLEMENTATION-002 的范围与名义值表述；生产代码不改。 | DSH `0.3.0-rc.4` `dsh-llm-retry/src/index.ts:60-64,217-238` 核对；REVIEW-002 对照公式并独立复跑 C2 新测试第 17、18 条，定向与全量通过；旧 `IMPLEMENTATION-001` 与 REVIEW-001 保留原文。 |

## R-001 详情与验证

- 首次发现：REVIEW-001 第 001 轮，原级别 P2，实际优先级 P2。第一轮用户指令和 review 均要求在现有授权内修复，不需要新的范围批准。
- 核实：C1 的 `src/adapter.ts` catch 将非 `EgressCoolingError`、非 `LlmError`、非 TimeoutError 的普通异常统一写作 `STREAM_FAILED`；该码已在 `RETRYABLE_CODES`。REVIEW-001 的重复工具探针得到 `fetchCalls=0`、`STREAM_FAILED`、`retryable=true`。本轮在 C1 隔离构建 `%TEMP%\t0010-issue8-staging` 上运行新增负对照，重复调用方工具名、发请求前回调异常、dispatcher 配置异常均出现 `calls=3`（应为 1），确认是真实重试面扩大。
- 根因：传输失败和本地准备/回调/配置异常共用可重试的 `STREAM_FAILED` 类别；把该码加入策略后，严格错误边界缺失导致本地异常也被 DSH 重新运行。
- 修改位置：
  - [proxy-pool.ts](../../../src/proxy-pool.ts#L383-L392) 新增 `TransportFailure` 与 `asTransportFailure`；[fetchWithPool 的无池路径](../../../src/proxy-pool.ts#L416-L423) 和[有池 `doFetch` 路径](../../../src/proxy-pool.ts#L459-L474) 只包装真正的 fetch 失败；dispatcher 准备/缺失错误保持原类型与原轮换/吞并行为，取消时不包装并继续抛原信号原因。
  - [adapter.ts](../../../src/adapter.ts#L642-L668) 解开 `TransportFailure` 取原始错误与消息；只有 `transportFailure` 为真或识别到的官方断流进入 `STREAM_FAILED`/`PARTIAL_STREAM_ERROR`/`TOOL_BRIDGE_INCOMPLETE`；其他普通异常为 `UNKNOWN`；[响应读取](../../../src/adapter.ts#L833-L840) 的非取消 reader 异常包装为 `TransportFailure`，用户/超时取消保持原信号原因。
  - [stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs#L258-L318) 新增重复工具、回调、dispatcher 负对照与真实 `fetch` 传输拒绝正对照；[228-256](../../../tests/stream-drop-retry.test.mjs#L228-L256) 覆盖工具块开始后的 `TransportFailure`。TECHNICAL/CHANGELOG 中英补充 `UNKNOWN` 边界。
- 验证：
  - C1 修复前：17 项新测试中 13 pass、4 fail；3 项 R-001 负对照 `actual 3 !== expected 1`；第 4 项为 `random()=1` 浮点表示（2400.0000000000005）与整数断言比较失败，随后测试按毫秒取整修正，不属于生产代码回归。
  - C2 修复后：`node --test tests/stream-drop-retry.test.mjs` → 18 pass、0 fail；定向 160 pass、0 fail；全量 616 项 → 615 pass、1 既有可选 pnpm 夹具 skip、0 fail；`tsc --noEmit` 与隔离 `tsc` 构建 exit 0。
  - 本机 HTTP 半流探针（`%TEMP%\t0010-reviewfix-loopback.log`）：请求 2 次；第一次 `PARTIAL_STREAM_ERROR`，保留 `local-fragment`，策略可重试；第二次 `stop`、`recovered`。
- 复验方法：重跑重复工具/回调/dispatcher 负对照，预期零 `fetch`、一次尝试、`UNKNOWN` 不可重试；重跑本机 HTTP 半流探针与 `tests/stream-drop-retry.test.mjs`、`tests/bridge-stream.test.mjs`、`tests/retry-integration.test.mjs`、`tests/proxy-pool.test.mjs`，确认真正传输失败仍可重试、工具块后不重试；全量用隔离已构建副本。主开发不自行将状态改为 `VERIFIED`。

## R-002 详情与验证

- 首次发现：REVIEW-001 第 001 轮，原级别 P2，实际优先级 P2。属于测试模拟与验收报告保真度问题，不是生产代码少算或多算 DSH 等待。
- 核实：只读核对的 `%TEMP%\dsh-issue8-ref\@deepseek-ai\dsh-llm-retry\src\index.ts` 显示 `localDelay` 使用 `Math.min(initialDelayMs * 2 ** Math.min(retry-1,1024), maxDelayMs)` 乘以 `1 - jitterRatio + 2 * jitterRatio * random()`，并再次取 `min(..., maxDelayMs)`；`original` 的 `providerRetryAfterMs` 在有效且不超过 `maxDelayMs` 时直接使用、不加抖动，超过上限时 normal 模式不重试。C1 `tests/stream-drop-retry.test.mjs` 的 `normalContract` 固定返回 `Math.min(initialDelayMs * 2 ** delays.length, maxDelayMs)`，未使用 `random()`；C1 `IMPLEMENTATION-001` 与 `SPEC-001` 将名义基数写成精确等待 2000/4000 ms。按真实公式，前两次本地退避在 `random()=0` 为 1600/3200 ms，在 `random()=1` 为约 2400/4800 ms（JS 浮点为 2400.0000000000005/4800.000000000001），中点为 2000/4000 ms。
- 修改位置：[stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs#L31-L58) 的 `normalContract` 采用 DSH 公式并可注入 `random`（默认 `() => 0.5`）；[第 17、18 条](../../../tests/stream-drop-retry.test.mjs#L320-L329) 分别断言 `random()=0` 与 `random()=1` 的毫秒取整结果。SPEC-002、IMPLEMENTATION-002 更正名义基数、抖动范围和旧报告适用性；未修改 `REVIEW-001.md`、`IMPLEMENTATION-001.md`、`SPEC-001.md` 历史原文，生产代码未为 R-002 改动。
- 验证：C2 新测试第 17、18 条通过且全量/定向通过；本机 Node `v24.18.0`、TypeScript `5.9.3`。复验方法：对照 DSH `localDelay` 公式，运行 `random()=0`、`random()=1` 和默认种子三条断言，并确认报告不再把固定值称为真实等待。主开发不自行标 `VERIFIED`。

## 002 轮独立复审记录

- 报告：[REVIEW-002](REVIEW-002.md)。复审对象 C2，`main@a066ee7d…` 的未提交、未暂存工作区差异，关联 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)。
- R-001：`VERIFIED`。独立探针在真实源码构建上复现重复工具名得到 `UNKNOWN`、`retryable=false`、零 `fetch`；同一构建的本机 HTTP 半流首请求仍得到可重试 `PARTIAL_STREAM_ERROR`，第二请求 `stop`。原有取消、超时、工具块、协议和代理正负对照随定向及全量测试通过。
- R-002：`VERIFIED`。测试模拟与 DSH `localDelay` 抖动公式一致；`random()=0`、`1` 和默认 `0.5` 的断言通过，SPEC-002 / IMPLEMENTATION-002 的范围更正已核对。生产策略没有新增参数。
- 本轮无新阻断发现。兼容边界：公开入口导出的 `fetchWithPool` 在真实传输拒绝时改抛 `TransportFailure`（消息和 `cause` 保留），而该类未从包根入口导出；仓库适配器已解包，其他内部调用方只依赖消息。该影响已在实施报告披露，不妨碍本轮通过；后续整理公开 API 时需明确异常契约。
- 结论：审查循环结束，R-001、R-002 关闭为 `VERIFIED`；任务仍 `IN_REVIEW`，待正式验收。真实 DSH 桌面轮次、真实上游、profile 安装和 GUI 仍未验证，正式验收须明确补验或由有权人接受剩余风险。

### 发布与归档（2026-12-23）

- 用户在复审通过后指令“结束审查，归档任务，发布新版”；正式验收 [REPORT-001](REPORT-001.md)，生命周期转 `DONE`，集成 / 发布 `MERGED` / `RELEASED`（`v1.4.2`，发布提交 `88e6635`）。R-001、R-002 继续为 `VERIFIED`，无重开项。
- 本地候选验证与 GitHub tag 工作流均成功；未发布 npm，未安装 profile。发布提交、运行、资产校验和归档见 [PROGRESS](PROGRESS.md) 与 [REPORT](REPORT-001.md)；真实 DSH 宿主体验仍属发布剩余风险。

## 本轮范围与剩余风险

- 两项均真实、属现有授权范围，C2 已修复并经 REVIEW-002 复验为 `VERIFIED`；无 `REJECTED` 或 `DEFERRED` 项。无 P0/P1，审查循环结束。
- 未验证：真实 DSH 桌面端到端轮次、真实上游、profile 安装或 GUI；宿主源码结论不等于现场验收；`package.json` 开发依赖仍为 `0.2.2-rc.3`，本轮未做干净安装或打包发布。
- 工作区 `lib/` 未重建，运行中的插件未获得 C2；构建、集成、安装、发布需另行授权。原审查报告、旧实施报告与用户既有 `AGENTS.md` 差异保持不改。
