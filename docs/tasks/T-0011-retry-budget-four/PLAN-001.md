# PLAN-001 将 normal 重试预算设为四次并同步证据

- 任务：T-0011。版本：001。对应生效规格：[SPEC-001](SPEC-001.md)。状态：`APPROVED`（随用户 2026-12-23 直接指令生效）。
- 基准：`main@cd17ebea60a2855d10f0e9b66162364d9da4d875`，候选 C1。

## 影响与边界

改动集中在 [adapter.ts](../../../src/adapter.ts) 的 `providerRetryPolicy` 常量；更新 [retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) 与 [stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs) 的预算/延迟预期，并把两个契约模拟器的本地等待统一为 DSH 抖动公式。README、TECHNICAL、CHANGELOG 的中英版本同步。服务端入口、HTTP 错误解析、目录、传输、工具执行、配置和持久化数据不改；历史 T-0010 记录和历史 v1.4.2 变更日志不改。

## 方案

- W-001：把 [adapter.ts](../../../src/adapter.ts) 的 `maxRetries: 2` 改为 `maxRetries: 4`；保持其余字段和 `RETRYABLE_CODES` 原样。对应 REQ-001。
- W-002：更新 `retry-integration` 的精确策略断言、连续重试/耗尽/提示测试；更新 `stream-drop-retry` 的策略断言、断流耗尽测试和抖动端点预期。两个 `normalContract` 模拟器都采用已核对的 DSH `localDelay` 抖动公式（默认种子 0.5，使名义基数仍为 2000/4000/8000/16000 ms）；不改变生产退避参数。对应 REQ-002、REQ-003。
- W-003：README 中英改为“最多自动重试四次”；TECHNICAL 中英更新重试次数及官方预算说明；CHANGELOG 中英在 `[未发布]` 增加“普通重试预算从 2 次提高到 4 次”的变更条目，说明首次请求后最多 5 次请求、保留 15 分钟等待上限和原有退避。对应 REQ-003、AC-004。
- W-004：在隔离副本构建并运行定向/全量/类型检查，记录基线红灯、候选指纹与边界，保存 TASK/SPEC/PLAN/PROGRESS/IMPLEMENTATION 并更新索引。

## 依赖与顺序

先确认 v1.4.2 的现有策略和用户选择 4 而非 10；在 v1.4.2 基线隔离构建上运行更新后的测试，记录旧行为的红灯；再修改适配器和测试，构建隔离副本，运行定向与全量测试，随后同步文档与任务记录。验证只用合成 SSE、受控时钟和本机回环，不调用真实上游或 profile。

## 验证

- 基线：`%TEMP%\t0011-retry-budget-baseline`（v1.4.2 构建）上运行新测试，58 项中 49 通过、9 项因旧 `maxRetries=2` 失败。
- 修复后：`%TEMP%\t0011-retry-budget-staging`（v1.4.2 源码加候选）上 `tsc --noEmit`、`tsc` 构建、定向 160 项、全量 616 项；实际结果见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。
- 文档与记录：`git diff --check`、候选 SHA-256 与隔离副本一致；未改历史文件和用户工作区其他内容。

## 回退

把 `src/adapter.ts` 的 `maxRetries` 改回 2，恢复本轮测试、公开文档和新增任务记录即可回到 v1.4.2 行为；无数据迁移、持久化状态、配置、权限或依赖变更。若与其他并行修改冲突，按差异片段回退，不覆盖他人改动。

## 授权条件

用户本轮直接指令“把次数改成4吧”视为将 `providerRetryPolicy` 的 `maxRetries` 从 2 改为 4。未授权改官方对齐的 10 次、改本地退避上限/15 分钟等待语义、修改分类、安装 profile、提交、推送、发布或撤回 v1.4.2；这些需另行确认。
