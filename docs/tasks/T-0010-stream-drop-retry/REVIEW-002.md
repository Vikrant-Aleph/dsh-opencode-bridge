# REVIEW-002 T-0010 审查问题独立复审

- 任务：T-0010。审查轮次：002。日期：2026-12-23（Asia/Singapore）。
- 复审对象：候选 C2，[SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)（`APPROVED`）及 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)；处理 [REVIEW-001](REVIEW-001.md) 的 [R-001](FIXES.md#r-001-详情与验证) 和 [R-002](FIXES.md#r-002-详情与验证)。
- 基准与工作区：`main`，`D:\project\opencode-free-model-dsh`，HEAD `a066ee7de30337e3ffbd9dbed13bed42138cad6a`。C2 仍为未提交、未暂存差异，仅此工作区可访问；`lib/` 保持旧产物。
- 候选绑定：独立重算的 11 个业务、测试和公开文档文件 SHA-256 均与 [实施报告](IMPLEMENTATION-002.md#候选文件与指纹) 一致。相对于 C1，新增 `src/proxy-pool.ts` 改动并更新适配器、新测试、TECHNICAL/CHANGELOG 双语文件；README 与两个既有测试文件的指纹未变。`AGENTS.md`、`docs/tasks/INDEX.md` 和任务目录不计入业务候选。
- 结论：**通过，审查循环可以结束。** R-001、R-002 均独立复验为 `VERIFIED`；没有新的 P0/P1 或阻断项。通过仅覆盖 C2 的本地实现和已列明的离线证据，不等于正式验收、合并或发布。

## 候选与范围核对

当前分支仍为 `main...origin/main`，无暂存内容，候选仍绑定同一 HEAD。TASK.md 的有效指针已转到 SPEC-002 / PLAN-002；REVIEW-001 和 IMPLEMENTATION-001 保持原文件，历史中关于“固定等待 2000/4000 ms”的说法由新版针对 C2 的说明明确限定为历史记录，没有再作为当前结论。

`tests/stream-drop-retry.test.mjs` 仍为未跟踪的新文件；C2 未新增其他未列出的业务源码或依赖变更。工作区原有 `AGENTS.md` 的 `+1` 行差异仍在，未被报告成候选改动。FIXES.md 在复审前仍将两项标为 `FIXED_PENDING_REVIEW`，符合待复审状态。

## 实际验证

保持原工作区只读，不重建其 `lib/`。从当前工作区复制候选源码到 `%TEMP%\t0010-review-002-20261223`，排除 `.git`、旧 `lib/`、`research/` 和依赖目录，以只读 junction 复用仓库已安装的 `node_modules`。环境为 Windows、Node `v24.18.0`、TypeScript `5.9.3`；没有访问真实上游、凭据、profile 或 GUI。

| 检查 | 实际结果 |
|---|---|
| 原工作区 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` | exit 0，不产生文件 |
| 隔离副本 `node scripts/clean.mjs`、`tsc --noEmit`、`tsc -p tsconfig.json` | 三次均 exit 0，生成 C2 的新隔离 `lib/` |
| 隔离副本定向测试（新流测试及 bridge-stream、retry-integration、取消、诊断、代理、目录、协议、冷却、proxy-pool、socks-config） | exit 0；160 pass、0 fail、0 skip |
| 隔离副本全量 `tests/*.test.mjs` | exit 0；616 项，615 pass、0 fail、1 项既有可选 `pnpm pack` 夹具 skip |
| `git diff --check` | exit 0，仅有 LF→CRLF 提示 |
| 十一项候选文件哈希 | 与 IMPLEMENTATION-002 的表格逐项一致 |

另用独立探针复核两条易受修复影响的路径，只使用内存和 `127.0.0.1`：

- 重复调用方工具名在 `fetch` 前抛出原始 `Error`：终态 `UNKNOWN`、`retryable=false`、`fetchCalls=0`，符合“确定性本地错误不应重试”。
- 本机 HTTP 服务器在首请求发出一条 `local-fragment` 文本 SSE 后主动断连，第二请求返回完整 `recovered` SSE：独立预算循环观察到第一次可重试的 `PARTIAL_STREAM_ERROR`、第二次 `stop`，共两个请求，符合真实传输断流仍可重试。

## 历史问题复验

### R-001 · VERIFIED

- 原问题：泛非 `LlmError` 被归为可重试 `STREAM_FAILED`，使重复工具名、调用方回调或 dispatcher 配置异常也进入 DSH 的两次重跑。
- 实际修复：[proxy-pool.ts](../../../src/proxy-pool.ts#L383-L393) 新增传输边界包装；[fetchWithPool](../../../src/proxy-pool.ts#L416-L474) 只在真实 `doFetch` 拒绝且信号未取消时包装，dispatcher 准备失败保持普通错误；[adapter.ts](../../../src/adapter.ts#L642-L675) 解包原始错误，只有传输边界标记进入 `STREAM_FAILED`，其他普通异常为 `UNKNOWN`；[响应读取](../../../src/adapter.ts#L833-L840) 单独包装非取消 reader 失败。
- 独立复验：三种新增负对照均在一次适配器尝试、零 `fetch` 下得到不可重试 `UNKNOWN`；本次重复工具探针结果相同。真实传输拒绝、真实本机半流断连仍得到可重试的 `STREAM_FAILED` / `PARTIAL_STREAM_ERROR`，工具块后的传输失败仍为不可重试的 `TOOL_BRIDGE_INCOMPLETE`。取消仍由调用方信号优先，原有 `LlmError`、`TIMEOUT`、`TRANSPORT`、`PROVIDER_STREAM_ERROR`、`STREAM_CLOSED` 和 `EgressCoolingError` 保留原终态。
- 结论：原触发条件已消除，原根因在传输边界收窄；没有发现需要重开 R-001 的行为。

### R-002 · VERIFIED

- 原问题：模拟器省略 DSH 的 `jitterRatio=0.2`，把本地退避固定为 2000/4000 ms 并作为宿主精确等待报告。
- 实际修复：[normalContract](../../../tests/stream-drop-retry.test.mjs#L33-L58) 已采用与安装 DSH `src/index.ts:60-64` 一致的指数、抖动和上限公式，并允许注入随机函数；[端点测试](../../../tests/stream-drop-retry.test.mjs#L320-L329) 核对随机值 0 和 1。SPEC-002 与 IMPLEMENTATION-002 区分名义基数、实际范围、固定种子中点和有效的服务器提示，历史文档保持原样。
- 独立复验：对照已安装 DSH `0.3.0-rc.4` 源码公式；定向和全量运行中 `random()=0` 得到 [1600,3200] ms、`random()=1` 得到约 [2400,4800] ms、默认 0.5 得到名义 [2000,4000] ms，均已通过。生产策略和退避参数未改变。
- 结论：证据保真度问题已解决，未把历史报告误写为当前结果；可标记 `VERIFIED`。

## 新增回归审查

沿两条修复路径检查了取消、超时、可辨识 `LlmError`、协议错误、`EgressCoolingError`、工具块开始后的失败、无池/有池 fetch、dispatcher 失败和响应 reader 失败。取消和调用方信号在代理边界仍优先；其他内部回调异常现在为不可重试 `UNKNOWN`，没有被悄悄归入流重试。新的状态没有增加重试预算或白名单码，没有修改配置、数据、权限或安装流程。

一项已披露的兼容边界保留在剩余风险中：`fetchWithPool` 本身由 [入口](../../../src/index.ts#L40) 导出，直接以编程方式调用它并观察底层传输错误的外来消费者，可能依赖原 `TypeError` 身份或 `name`；现在会看到消息和 `cause` 保留的 `TransportFailure`，而该类未从包根入口导出。仓库内适配器已解包，目录等其他内部消费者只使用消息，现有测试和全量回归无失败；正常的 DSH 插件用户不经过这条 API。此项没有相应的已批准公开异常类型承诺，不需要扩大本轮范围，但应在后续若整理公开 API 时明确。

## 结论、限制与下一步

**通过。** 原两项 P2 已修复且有独立证据，硬性需求和 AC-001 至 AC-005 在批准的离线范围内成立；未发现新的阻断问题。审查循环可以结束，可以建议负责人进入正式验收流程。

真实 DSH 桌面轮次、真实上游传输断流、profile 安装和 GUI 仍未验证；这些在 SPEC-001 / SPEC-002 的证据边界中已明确，本轮没有因复审而宣称已经运行。正式验收的负责人在决定是否接受这些剩余风险时，应保留这一事实；审查通过不授权合并、安装或发布。

**下一步建议：** 负责人按当前 C2、REVIEW-002 与已更新为 `VERIFIED` 的 FIXES 办理最终验收；最终验收记录须明确上述真实 DSH 宿主体验是补验还是由有权人接受为剩余风险，之后才进入任务收尾或发布流程。
