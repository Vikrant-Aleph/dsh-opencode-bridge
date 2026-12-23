# T-0011 普通重试预算调整为四次

- 日期：2026-12-23（Asia/Singapore）。类型：`tuning`（适配器重试策略参数）。生命周期：`ACCEPTED`（[REPORT-001](REPORT-001.md) 正式验收；待 `v1.4.3` 发布确认后转 `DONE`）。集成 / 发布：`NOT_MERGED` / `NOT_RELEASED`（发布候选 `v1.4.3`）。
- 来源：用户 2026-12-23 在核对 DSH 与官方 OpenCode 的重试预算及退避差异后，直接指令“把次数改成4吧”。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `cd17ebea60a2855d10f0e9b66162364d9da4d875`（`v1.4.2` 发布记录提交）。当前候选 C1 未提交、未暂存；仅在此工作区可访问，跨分支/worktree/远程不可见。`lib/` 未重建，验证在隔离副本中构建。
- 前序：`T-0010` 已 `DONE`，随 `v1.4.2` 发布；本任务只调整 `providerRetryPolicy` 的普通重试次数，不重开已发布版本记录。旧任务目录与 `REVIEW`/`REPORT` 保持不变。
- 生效规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)，随用户直接指令生效（`APPROVED`）。
- 当前实施证据：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)（仅适用于 C1），[PROGRESS](PROGRESS.md) 记录实际验证与边界。
- 授权与禁区：初始本地实现阶段只做本地代码、测试、双语文档与任务记录。用户随后直接指令“发新版”，据此完成正式验收（见 [REPORT-001](REPORT-001.md)）、版本针、提交、推送和 GitHub `v1.4.3` 发布；未授权 npm publish。保持 `normal`、`initialDelayMs:2000`、`maxDelayMs:900000`、`jitterRatio:0.2` 和现有 `retryableCodes` 不变；不改成官方客户端的 10 次或 10 秒本地退避上限，不改 15 分钟 `Retry-After` 接受上限，不改分类/工具权限/配置或安装 profile。
- 审查与验收：未送独立审查；单参数调整按用户直接指令验收与发布。正式验收见 [REPORT-001](REPORT-001.md)；真实 DSH 宿主体验等剩余风险按报告保留。
