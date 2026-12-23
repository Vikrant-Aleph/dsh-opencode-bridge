# PLAN-001 收窄部分流错误来源并把传输断流纳入原重试预算

- 任务：T-0010。版本：001。对应生效规格：[SPEC-001](SPEC-001.md)。状态：`APPROVED`（随用户 2026-12-23 直接指令生效）。
- 基准：`main@a066ee7de30337e3ffbd9dbed13bed42138cad6a`，候选 C1。

## 影响与边界

改动集中在 [adapter.ts](../../../src/adapter.ts) 的重试码集合、失败码映射和工具调用块开始标记；新增 [stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs)，同步更新 [bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) 与 [retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) 的预期失败码和策略清单。README、TECHNICAL、CHANGELOG 的中英版本同步。服务端入口、HTTP 错误解析、目录、传输、工具执行、配置和持久化数据不改。`lib/` 与用户 `AGENTS.md` 差异不改。

## 方案

- W-001：把 `STREAM_FAILED` 与 `PARTIAL_STREAM_ERROR` 追加到 `RETRYABLE_CODES`，保持 mode、`maxRetries=2` 和退避参数。对应 REQ-001。
- W-002：失败映射只把 `STREAM_FAILED` 的输出后非工具形式改报为 `PARTIAL_STREAM_ERROR`；内容过滤、畸形、冲突、自定义中继 EOF 等 `PROVIDER_STREAM_ERROR` 保留原码。跟踪 `toolCallStarted`，工具调用块开始后的 `STREAM_FAILED` 改报不可重试的 `TOOL_BRIDGE_INCOMPLETE`，超时/取消等继续按原码和原优先级处理。日志固定文案按 `outputStarted` 判断，不记录原始错误正文。对应 REQ-001 至 REQ-003。
- W-003：新增 11 条离线行为测试，模拟已核对的 DSH normal 重试契约；使用内存 `Response`、合成 SSE、受控时钟和带原因的错误，无真实网络。覆盖策略、输出前/后重试、预算耗尽、确定性失败保持一次请求、工具块开始后的超时与未归类失败、请求历史不含失败片段。对应 AC-001 至 AC-004。
- W-004：更新双语 README 的代理/重试说明、TECHNICAL 的流式错误分类和 CHANGELOG 未发布条目；保存任务记录与实施报告。对应 REQ-004、AC-005。

## 依赖与顺序

先核对 issue、仓库基线、已安装 DSH `0.3.0-rc.4` 的重试与 attempt 结算源码以及官方 OpenCode 对照；再用新测试在修复前 `lib/` 上证明红灯。随后修改适配器，在隔离副本构建并证明新测试、相关测试和全量测试通过；最后同步文档、计算候选指纹并写实施报告。测试不启动真实 DSH、不调用真实模型、不安装 profile。

## 验证

- 修复前（工作区旧 `lib/`）：`node --test tests/stream-drop-retry.test.mjs`，11 fail。
- 修复后（隔离 staging，链接已装依赖）：`tsc --noEmit`、`tsc -p tsconfig.json`、新测试与相关测试、`node --test tests/*.test.mjs`。
- 文档与记录：`git diff --check`；候选文件 SHA-256 与暂存副本核对；工作区只保留获授权差异。
- 实际退出码、计数、时间与边界见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与 [PROGRESS](PROGRESS.md)。

## 回退

只回退本次 `src/adapter.ts` 差异、三个测试文件、双语文档和任务记录即可恢复旧行为；无数据迁移、无配置或权限变更。若用户或其他任务继续修改同一文件，按差异片段回退，不覆盖无关改动。

## 授权条件

用户本轮已授权 issue #8 的本地调查、修复、回归和记录。未授权提高重试次数、扩展其他错误码、真实上游探测、profile 安装、提交、推送或发布；如需这些，先另行确认。
