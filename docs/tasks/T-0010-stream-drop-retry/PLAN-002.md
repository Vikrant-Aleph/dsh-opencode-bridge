# PLAN-002 收紧传输失败边界并修正退避契约证据

- 任务：T-0010。版本：002。对应生效规格：[SPEC-002](SPEC-002.md)。状态：`APPROVED`（随用户 2026-12-23 直接指令生效，不扩大原需求范围）。
- 基准：`main@a066ee7de30337e3ffbd9dbed13bed42138cad6a`，候选 C2（在 C1 上处理 [REVIEW-001](REVIEW-001.md) R-001、R-002）。

## 影响与边界

改动在 [adapter.ts](../../../src/adapter.ts) 的 catch 与响应读取边界、[proxy-pool.ts](../../../src/proxy-pool.ts) 的传输失败类型与 `fetchWithPool` 边界，以及 [stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs) 的契约模拟和负对照；TECHNICAL、CHANGELOG 的中英版本补充边界与 `UNKNOWN` 说明。README 不改变说明文字；服务端入口、HTTP 错误解析、目录、工具执行、配置和持久化数据不改。`REVIEW-001.md` 与 `IMPLEMENTATION-001.md` 保持原文不覆盖，新的说明落在 [SPEC-002](SPEC-002.md)、[PLAN-002](PLAN-002.md)、[IMPLEMENTATION-002](IMPLEMENTATION-002.md) 与 [FIXES](FIXES.md)。

## 方案

- W-001（R-001）：在 `proxy-pool.ts` 引入 `TransportFailure`，只包装 `fetchWithPool` 中真正 `doFetch` 调用抛出的失败（有池与无池路径都覆盖）；dispatcher 获取/配置错误保持原类型并继续原有轮换语义。响应读取在 `sseEvents` 中仅对非信号取消的 reader 失败包装为 `TransportFailure`。适配器 catch 解开包装后识别原始 `LlmError`/`EgressCoolingError`/TimeoutError/取消；只有包装过的传输失败归为 `STREAM_FAILED`，其他未归类普通异常归为不可重试的 `UNKNOWN`。保留工具块开始后的 `TOOL_BRIDGE_INCOMPLETE` 保护与协议失败 `PROVIDER_STREAM_ERROR`。对应 REQ-001 至 REQ-003。
- W-002（R-002）：把 `normalContract` 的本地等待改为从 DSH `localDelay` 核对的公式：指数退避乘以 `1 - jitterRatio + 2 * jitterRatio * random()`，并取 `min(..., maxDelayMs)`；默认注入 `random()=0.5`，新增 `random()=0`、`random()=1` 的种子端点断言。同步在 SPEC-002、IMPLEMENTATION-002 说明名义基数、实际范围与旧实施报告的更正，不改生产代码。对应 REQ-004。
- W-003：补齐 R-001 负对照：重复调用方工具名、发请求前回调异常、dispatcher 配置异常均零 `fetch`、一次尝试、`UNKNOWN` 不可重试；新增正向真实 `fetch` 传输拒绝重试用例与工具调用块后的 `TransportFailure` 对照；保留本地 HTTP 半流探针作为真传输边界验证。对应 AC-001 至 AC-005。
- W-004：同步 TECHNICAL/CHANGELOG 双语说明（`UNKNOWN` 非重试本地异常）；更新 FIXES、PROGRESS、TASK，生成 IMPLEMENTATION-002 并重新送审。

## 依赖与顺序

先以 REVIEW-001 和 DSH `dsh-llm-retry` 源码确认 R-001/R-002 的真实性；在 C1 隔离构建上运行新增负对照与抖动端点，记录红灯；再实现传输边界类型与适配器映射，重建隔离副本并跑新增、定向、全量和本机回环探针。最后同步文档、计算指纹、更新台账与实施报告；不修改原审查与旧实施报告。

## 验证

- C1 修复前：新增负对照 3 项失败（`calls=3` 而应为 1）；另外 `random()=1` 的浮点断言暴露取整问题，测试改为按毫秒取整后验证。
- C2 修复后：`tests/stream-drop-retry.test.mjs` 18 项；定向测试 160 项；`node --test tests/*.test.mjs` 全量；隔离 `tsc` 构建；本机 HTTP 半流探针（一次断流 `PARTIAL_STREAM_ERROR`→重试成功 `stop`）。
- 文档与记录：`git diff --check`、候选 SHA-256 与隔离副本核对、旧 `REVIEW-001`/`IMPLEMENTATION-001` 指纹保持不变。
- 实际时间、命令、计数与边界见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 与 [PROGRESS](PROGRESS.md)。

## 回退

回退 C2 的 `src/adapter.ts`、`src/proxy-pool.ts`、`tests/stream-drop-retry.test.mjs` 和双语文档差异即回到 C1；无数据、配置、权限或持久化变更。若同时回退 C1 到基线，则恢复全部 C1/C2 差异并保留用户原有 `AGENTS.md`。不覆盖他人对同一文件的并行修改。

## 授权条件

本轮授权来自用户 2026-12-23 直接指令：逐项核实 REVIEW-001、修复真实且属于现有授权范围的缺陷并保存验证证据。未授权提高重试预算、新增其他错误码到白名单、真实上游探测、profile 安装、提交、推送、合并或发布；重大范围或设计变化需另行确认。
