# SPEC-002 传输断流重试与审查后边界修正

- 任务：T-0010。版本：002。状态：`APPROVED`（用户 2026-12-23 直接指令核实并修复 [REVIEW-001](REVIEW-001.md) 中真实且属于现有授权范围的问题；产品需求未扩大）。
- 基准：`main@a066ee7de30337e3ffbd9dbed13bed42138cad6a`，候选 C2（在 C1 上处理 R-001、R-002）。
- 关系：本版取代 [SPEC-001](SPEC-001.md) 的验收与证据表述；REQ-001 至 REQ-004 的产品范围不变，但明确只有传输/响应读取边界的未归类失败进入新增重试面，并纠正 DSH 本地退避的抖动时延表述。[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与 [REVIEW-001](REVIEW-001.md) 保持历史原文。

## 原始意图

[Issue #8](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/8) 报告：免费通道的流在输出前或已有思考/文本后被传输错误中断时，适配器分别返回 `STREAM_FAILED` 和 `PARTIAL_STREAM_ERROR`；两者不在 `providerRetryPolicy('opencode-bridge').retryableCodes` 中，DSH 的 `llm-retry` 因此不重跑该步骤，整个轮次直接失败。报告要求由 DSH 按既有重试策略重试传输断流；预算耗尽时仍按原方式失败。报告建议加入这两个码，并考虑把 `maxRetries` 从 2 提高到 4。

## 目标

1. 只有响应读取或传输边界的真实失败进入新增重试面：输出前无输出的未归类失败为 `STREAM_FAILED`；已有文本或思考输出、尚未开始工具调用块时为 `PARTIAL_STREAM_ERROR`。
2. 工具准备、调用方回调、日志器、代理 dispatcher 初始化等非传输本地异常保留不可重试的 `UNKNOWN`；重复调用方工具名等失败在发请求前结束，且不消耗重试预算。
3. DSH 依既有 normal 策略重试，最多两次。本地退避使用 DSH 的抖动公式；失败片段不进入模型可见历史，已确认的历史和工具结果保持原样。
4. 不扩大重试面：内容过滤、畸形事件、冲突终态、自定义中继缺少结束标记、不完整工具批次、取消以及 `TIMEOUT`/`TRANSPORT`/`PROVIDER_STREAM_ERROR` 等保持不可重试；这些失败即使已有文本或思考输出，也不被包装成 `PARTIAL_STREAM_ERROR`。
5. 一旦开始发出工具调用块，后续未归类传输失败使用不可重试的 `TOOL_BRIDGE_INCOMPLETE`；其他非传输本地异常使用不可重试的 `UNKNOWN`。

## 非目标

- 不把 `maxRetries` 提高到 4；保持既有 2 次预算和退避参数，未证明现预算不足。
- 不重试 `TIMEOUT`、`TRANSPORT`、`PROVIDER_STREAM_ERROR`、`PROVIDER_HTTP_ERROR`、`FREE_USAGE_LIMIT`、`TOOL_BRIDGE_REJECTED`、`TOOL_BRIDGE_INCOMPLETE`、`UNKNOWN` 或 `ABORTED`。
- 不改真实上游、桌面 profile、配置 schema、RPC、持久化数据或工具权限；不提交、推送或发布。

## 正常与异常路径

- 输出前传输失败：第一次尝试终态为 `STREAM_FAILED` 且 `retryEligible:true`；下一次请求与失败前相同；成功后终态 `stop`。
- 已有文本或思考后传输失败：终态为 `PARTIAL_STREAM_ERROR`，保留失败片段供会话日志回放；下一次请求不含失败片段；成功后终态 `stop`。
- 连续失败：三次请求后以对应失败码结束；本地退避名义基数为 2000 ms、4000 ms，实际值遵循 DSH 公式 `min(initialDelayMs * 2^(retry-1), maxDelayMs) * (1 - jitterRatio + 2 * jitterRatio * random())`（不超过 `maxDelayMs`）。当 `random()=0` 时为 1600/3200 ms，`random()=1` 时约为 2400/4800 ms，`random()=0.5` 时为 2000/4000 ms；服务器有效的 `providerRetryAfterMs` 直接替代本地退避，不加抖动。
- 内容过滤或畸形事件发生在文本之后：终态 `PROVIDER_STREAM_ERROR`，只请求一次。
- 工具调用块开始后超时：终态 `TIMEOUT`，只请求一次；工具调用块开始后的未归类传输失败：终态 `TOOL_BRIDGE_INCOMPLETE`，只请求一次；其他内部异常为 `UNKNOWN`，只请求一次。
- 发请求前出现重复调用方工具名、调用方回调异常或本地 dispatcher 配置异常：不发 `fetch` 请求、只尝试一次、终态 `UNKNOWN` 且不可重试。

## 兼容、安全与证据边界

- 公共变化是 `providerRetryPolicy` 的 `retryableCodes` 增加 `STREAM_FAILED`、`PARTIAL_STREAM_ERROR`（顺序追加）；预算、退避、模式不变。输出后的协议类失败从 `PARTIAL_STREAM_ERROR` 改报 `PROVIDER_STREAM_ERROR`；本地非传输普通异常从 `STREAM_FAILED` 改报不可重试的 `UNKNOWN`。相关行为已同步双语文档和未发布变更日志。
- `TransportFailure` 是传输边界与本地准备错误之间的内部区分：`fetchWithPool` 只包装实际 `doFetch` 的失败，响应读取只包装非取消的 reader 失败；dispatcher/配置错误保持原类型。适配器解包后仍识别 `LlmError`、`EgressCoolingError` 与超时/取消原因，不改变它们的原有语义。
- 回退只需恢复适配器、传输池分类、相关测试和文档；无数据迁移、无持久化状态、无权限变更。
- 已只读核对安装的 DSH `0.3.0-rc.4` 包源码：`dsh-llm-retry/src/index.ts:60-64,217-238` 的 `localDelay`/重试判定；`dsh-agent-loop/src/agent.ts` 在失败 `finish` 时写入 `assistant/attempt` 并询问 `agent/request-error`，只有成功结算后才执行工具；`dsh-session` 说明 `assistant/attempt` 不加入模型历史。对照官方 OpenCode 源码：`model-retry.ts` 与 `session/runner/step.ts` 也对已开始的读取中断按策略重试。未运行真实宿主或上游，不能把这些源码结论当作现场验收。

## 需求与验收

- REQ-001：适配器的 normal 重试策略包含 `STREAM_FAILED` 与 `PARTIAL_STREAM_ERROR`，维持两次预算和既有退避；输出前失败与文本/思考输出后失败都可被该策略重试。对应 AC-001、AC-002。
- REQ-002：只有传输或响应读取边界失败进入新增重试面；协议、过滤、工具、取消及本地非传输异常不被误纳入重试。输出后的协议失败保留 `PROVIDER_STREAM_ERROR`，工具调用块开始后不产生可重试部分输出。对应 AC-003。
- REQ-003：重试请求保持模型可见历史，不含失败片段；失败片段本身保留在第一次尝试的流输出中。对应 AC-004。
- REQ-004：双语 README、TECHNICAL 与未发布 CHANGELOG 同步；类型检查、隔离构建、定向与全量离线测试通过；测试模拟与实施报告的退避表述符合 DSH 源码。对应 AC-005。

- AC-001：`tests/stream-drop-retry.test.mjs` 策略测试核对码集合、`maxRetries=2`、初始 2000 ms、上限 900000 ms、抖动 0.2，并确认协议/工具/取消码不在集合中；`tests/retry-integration.test.mjs` 精确策略断言同步。
- AC-002：同文件第 2 至 6、17、18 条：输出前和文本/思考输出后的传输错误首次分别得到 `STREAM_FAILED`/`PARTIAL_STREAM_ERROR` 且可重试，下一次成功；连续失败恰三次。`normalContract` 采用 DSH 实际抖动公式并可注入随机值：`random()=0` 断言 [1600,3200] ms，`random()=1` 断言约为 [2400,4800] ms，默认种子 0.5 断言 [2000,4000] ms；服务器提示不抖动。
- AC-003：同文件第 7 至 16 条：`content_filter`、畸形 SSE、自定义中继 EOF、工具调用块开始后的超时与未归类失败均只请求一次且不可重试；重复调用方工具名、调用方回调异常、dispatcher 配置异常在零次 `fetch` 下得到 `UNKNOWN` 且只尝试一次；真实 `fetch` 传输拒绝仍以 `STREAM_FAILED` 重试。`tests/bridge-stream.test.mjs` 与 `tests/retry-integration.test.mjs` 的原有正负对照同步保留。
- AC-004：同文件第 2 至 4 条核对两次请求的 `messages` 完全一致，下一次请求 JSON 不含失败片段，第一次尝试仍发出保留片段；既有已确认工具历史用例继续通过。
- AC-005：见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 的实际命令与结果：C1 上新增负对照 3 项失败（实际重试三次，预期只有一次），修复后新增测试 18 项通过；定向 160 项通过；全量 616 项中 615 通过、1 项既有可选 pnpm 夹具跳过、0 失败；类型检查和隔离构建退出 0；本地回环半流探针得到可重试的 `PARTIAL_STREAM_ERROR` 后重试成功。旧 `IMPLEMENTATION-001` 的“等待为 2000 ms、4000 ms”由本版及 `IMPLEMENTATION-002` 更正为带抖动的范围。
