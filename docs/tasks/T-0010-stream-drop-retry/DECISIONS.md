# T-0010 决策记录

## D-001 只让传输读取断流进入可重试的部分输出码

2026-12-23，依据用户直接指定的 issue #8 与该任务中的缺陷复现、已安装 DSH `0.3.0-rc.4` 源码核对结果决定。

- 背景：T-0006 D-001 曾在普通 Chat 尚不支持展示输出后重试失败片段时接受“已有输出不自动重试”。T-0008 已把宿主升级到 DSH 0.3.0 系列；issue #8 报告在 DSH `0.3.0-rc.4` 中，失败尝试写入 `assistant/attempt` 而不进入模型可见历史，`llm-retry` 在 `agent/request-error` 按提供方策略重跑步骤，工具只在成功结算后执行。本轮据此把输出后的传输读取断流纳入原预算重试；先前决定只适用于当时的范围，不用于否定本轮用户明确要求的缺陷修复。
- 方案 A（仅把 `PARTIAL_STREAM_ERROR` 加入白名单）：不采用。现有适配器把输出后、非工具类的多种失败都改报为 `PARTIAL_STREAM_ERROR`，包括 `content_filter`、畸形 SSE、冲突终态、自定义中继 EOF，以及注入的 `TIMEOUT`/`TRANSPORT`。仅扩白名单会顺带重试这些确定性失败，违反既有契约与测试，也不是故障根因。
- 方案 B（采用）：只让 `STREAM_FAILED` 的输出后非工具形式成为 `PARTIAL_STREAM_ERROR`，协议类 `PROVIDER_STREAM_ERROR` 保留原码；把 `STREAM_FAILED`、`PARTIAL_STREAM_ERROR` 加入 normal 策略；工具调用块开始后未归类的 `STREAM_FAILED` 改为不可重试的 `TOOL_BRIDGE_INCOMPLETE`；`TIMEOUT`/`TRANSPORT`/取消等保持原优先级与不可重试性。
- 方案 C（把 `maxRetries` 提高到 4）：未采用。issue 将其列为“考虑”，现有两次预算已能吸收瞬时断流；无证据表明预算不足，提升会扩大重试成本与耗时。继续保留两次和既有退避。
- 影响与兼容：`providerRetryPolicy` 的 `retryableCodes` 增加两项，是公共策略变化，已同步中英文档。输出后确定性协议失败的失败码由 `PARTIAL_STREAM_ERROR` 改为 `PROVIDER_STREAM_ERROR`，避免被噪声重试；可重试性仍为否。无配置、数据或权限变更，回退为恢复本次源码、测试和文档差异。
- 授权与边界：issue #8 的预期行为是本轮直接指定的修复目标；未扩大真实上游、profile、依赖或发布权限。结论只覆盖适配器与已核对的宿主策略契约，不等同于真实桌面端到端验收。

## D-002 审查后只在传输/读取边界标记可重试流失败

2026-12-23，用户直接要求核实并修复 [REVIEW-001](REVIEW-001.md) 中真实且属于现有授权范围的问题。R-001 证明 C1 的 catch 把发请求前、回调或 dispatcher 配置等本地普通异常也归入可重试 `STREAM_FAILED`；仅把该码从白名单移除会回退 Issue #8 的目标行为，因此选择在责任边界区分失败来源。

- 采用方案：`fetchWithPool` 只在真实 `doFetch` 抛出时包装 `TransportFailure`，响应 reader 只包装非取消失败；dispatcher 准备、回调、工具准备等错误不包装并使用不可重试 `UNKNOWN`。适配器解包后保留原有 `LlmError`、`EgressCoolingError`、TimeoutError、取消、协议失败与工具块的分类；不新增白名单码、不提高预算。
- 未采用“退回 C1 白名单”：会让真实传输断流重新不重试，不满足原始缺陷。
- 未采用给所有普通异常继续使用 `STREAM_FAILED` 但取消白名单：同样会失去 Issue #8 的恢复行为，且无法区分确定性本地失败。
- R-002 只更正测试模拟与报告证据：采用 DSH `localDelay` 的抖动公式和可注入随机种子；不改变生产实现、预算、退避参数或宿主。
- 授权与边界：R-001/R-002 均为 P2、原需求内的 bugfix 与证据修正，用户本轮直接指令已覆盖；未请求真实上游、profile、安装、提交或发布。历史 `REVIEW-001`、`IMPLEMENTATION-001`、`SPEC-001`、`PLAN-001` 保留原文，本轮以 SPEC-002/PLAN-002/IMPLEMENTATION-002/FIXES 记录。
