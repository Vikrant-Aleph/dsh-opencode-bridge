# T-0011 普通重试预算调整为四次

- 日期：2026-12-23（Asia/Singapore；同日验收并发布）。类型：`tuning`（适配器重试策略参数）。生命周期：`DONE`（原地归档；正式验收见 [REPORT-001](REPORT-001.md)）。集成 / 发布：`MERGED` / `RELEASED`（`v1.4.3`，发布提交 `d597de2`；[GitHub Release v1.4.3](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.3) 已发布，未发布 npm）。
- 来源：用户 2026-12-23 在核对 DSH 与官方 OpenCode 的重试预算及退避差异后，直接指令“把次数改成4吧”。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，发布前 HEAD `cd17ebea60a2855d10f0e9b66162364d9da4d875`（`v1.4.2` 发布记录提交）；发布提交 `d597de274afc8d5f497e985eca15a1b68e30ece1`（`v1.4.3`）已推送 `main` 与轻量 tag `v1.4.3`。C1 及版本针已提交，原候选指纹见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)；隔离构建、资产与发布结果见 [PROGRESS](PROGRESS.md)，`lib/` 仍由发布工作流构建、未提交。
- 前序：`T-0010` 已 `DONE`，随 `v1.4.2` 发布；本任务只调整 `providerRetryPolicy` 的普通重试次数，不重开已发布版本记录。旧任务目录与 `REVIEW`/`REPORT` 保持不变。
- 生效规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)，随用户直接指令生效（`APPROVED`）。
- 当前实施证据：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)（仅适用于发布前 C1 候选指纹）；[PROGRESS](PROGRESS.md) 记录实际验证、发布与边界。
- 授权与禁区：初始本地实现阶段只做本地代码、测试、双语文档与任务记录。用户随后直接指令“发新版”，据此完成正式验收（见 [REPORT-001](REPORT-001.md)）、版本针、提交、推送和 GitHub `v1.4.3` 发布；未授权 npm publish。保持 `normal`、`initialDelayMs:2000`、`maxDelayMs:900000`、`jitterRatio:0.2` 和现有 `retryableCodes` 不变；不改成官方客户端的 10 次或 10 秒本地退避上限，不改 15 分钟 `Retry-After` 接受上限，不改分类/工具权限/配置或安装 profile。
- 审查与验收：未送独立审查；单参数调整按用户直接指令验收与发布。正式验收见 [REPORT-001](REPORT-001.md)；真实 DSH 宿主体验等剩余风险按报告保留。
