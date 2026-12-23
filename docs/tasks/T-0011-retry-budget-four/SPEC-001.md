# SPEC-001 普通重试预算调整为四次

- 任务：T-0011。版本：001。状态：`APPROVED`（用户 2026-12-23 直接指令）。
- 基准：`main@cd17ebea60a2855d10f0e9b66162364d9da4d875`，候选 C1；前序 `T-0010` 已随 `v1.4.2` 发布。

## 原始意图

`T-0010`/v1.4.2 把传输断流加入可重试码后仍保留 `maxRetries: 2`。用户随后核对了官方 OpenCode 客户端的通用重试预算（10 次）与本插件当前策略，以及 DSH 的 `maxDelayMs` 同时限制本地退避和服务端等待的实际行为，明确要求把普通重试次数改为 **4**。

## 目标

1. `providerRetryPolicy('opencode-bridge')` 保持 `mode: 'normal'`，把 `maxRetries` 从 2 改为 4；已有 `retryableCodes`、`initialDelayMs: 2000`、`maxDelayMs: 900000`、`jitterRatio: 0.2` 不变。
2. 一个模型步骤在网络/读取中断后最多发出 5 次请求（首次请求加 4 次重试）。默认种子 `random()=0.5` 时四次本地等待为 2000/4000/8000/16000 ms；`random()=0` 为 1600/3200/6400/12800 ms，`random()=1` 约 2400/4800/9600/19200 ms（按毫秒取整）。
3. 继续接受服务器给出的、不超过 15 分钟的 `providerRetryAfterMs`，且不为其添加抖动；超过上限的 normal 请求仍不重试。保留既有分层：传输/读取失败可重试；协议失败、工具批次、取消和本地异常仍不可重试。
4. 同步双语文档和未发布变更日志，使 README/TECHNICAL 的“最多自动重试”次数与代码一致；历史 v1.4.2 变更日志和已归档任务记录不改写。

## 非目标

- 不把预算改为官方客户端的 10 次，不把本地退避上限改为 10 秒（需要单独的 DSH 策略能力，且会改变 15 分钟等待语义）。
- 不改 `retryableCodes`、失败分类、退避基数、抖动比例、`maxDelayMs` 或 `providerRetryAfterMs` 上限。
- 不改 `mode`、配置 schema、RPC、持久化数据、工具权限、安装 profile；不提交、推送、发布或安装。

## 正常与异常路径

- 可重试失败前三次：按 DSH 正常策略等待后再次请求；第四次仍失败且未耗尽前继续；第五次请求后失败/成功即结束，不再自动重试。
- 连续 `Stream` 传输断流：首请求失败后最多 4 次重试，总共最多 5 次请求；最终失败码按已输出情况为 `STREAM_FAILED` 或 `PARTIAL_STREAM_ERROR`。
- 服务器 429/5xx 给出有效 `providerRetryAfterMs`：每次等待使用该值（≤ 15 分钟，不加抖动），最多四次重试后停止；超过 15 分钟时 normal 不重试。
- 内容过滤、畸形/冲突终态、不完整工具批次、取消、`TIMEOUT`/`TRANSPORT`/`PROVIDER_STREAM_ERROR`、本地准备/回调/配置异常仍只请求一次或不重试，次数变化不影响它们的分类。

## 兼容、安全与证据边界

- 公共策略变化只有 `maxRetries: 2 → 4`；其余策略值不变。对已有用户的影响是最坏情况下（连续四次本地退避失败）从 3 次请求增加到 5 次请求、名义等待从 6 秒增加到 30 秒（抖动范围约 24–36 秒）；适配器本身仍不自行调度重试，等待/预算由 DSH 管理。
- 回退只需把 `src/adapter.ts` 的 `maxRetries` 改回 2，并撤销本轮测试/文档/任务记录；无数据迁移、持久化状态、配置或权限变更。
- 未运行真实 DSH 桌面轮次、真实上游、profile 安装或 GUI；验证只使用隔离构建、合成 SSE、受控时钟和本机回环。官方客户端 10 次及独立本地/服务器上限的核对结果只作为本次决策背景，不宣称已完成完整官方对齐。

## 需求与验收

- REQ-001：策略 `normal`、`maxRetries=4`、`retryableCodes`、`initialDelayMs=2000`、`maxDelayMs=900000`、`jitterRatio=0.2` 精确一致。对应 AC-001。
- REQ-002：连续可重试失败最多 5 次请求，四次本地等待符合种子抖动公式；15 分钟提示上限仍生效。对应 AC-002。
- REQ-003：原有不可重试/分类边界和工具保护不受预算调整影响；双语文档与未发布日志同步。对应 AC-003、AC-004。

- AC-001：`tests/retry-integration.test.mjs` 的精确策略断言与 `tests/stream-drop-retry.test.mjs` 的 `maxRetries=4` 策略检查通过。
- AC-002：`tests/retry-integration.test.mjs` 覆盖 `RATE_LIMIT` 连续失败 5 次、[2000,4000,8000,16000] 延迟；官方 `STREAM_CLOSED` 连续失败 5 次；15 分钟提示四次 900000 ms、5 次请求。`tests/stream-drop-retry.test.mjs` 覆盖传输断流预算 5 次/四延迟，以及 `random()=0`、`random()=1` 的四项抖动端点。
- AC-003：`tests/bridge-stream.test.mjs`、`tests/retry-integration.test.mjs`、`tests/stream-drop-retry.test.mjs` 的不可重试码、工具块、取消、本地异常与协议失败用例仍通过。
- AC-004：README、TECHNICAL 中英更新为最多 4 次重试；CHANGELOG 中英在 `[未发布]` 记录变更；历史 v1.4.2 条目未改。隔离 `tsc` 类型检查/构建、定向 160 项、全量 616 项（615 通过、1 项既有可选夹具跳过、0 失败）和 `git diff --check` 通过；证据见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。
