# T-0007 可选 PTC 执行器缺失导致插件加载失败

- 日期：2026-12-13（Asia/Shanghai），发布更新 2026-12-14。类型：标准缺陷修复（跨 DSH 版本兼容）。生命周期：`IN_REVIEW`（实施与自检完成，未送独立审查）。集成 / 发布：`MERGED` / `RELEASED`（`v1.4.0`，发布提交 `857c972`）。
- 来源：[GitHub Issue #6](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/6)。用户 2026-12-13 直接指示：独立核查、复现、验证根因，在现有授权内做针对性修复和回归；涉及重大行为或公共契约变更先确认。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a`。候选 C1 未提交、未暂存；文件清单与指纹见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。
- 生效规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。
- 批准范围：本轮用户指令只授权本地调查、最小兼容修复、离线回归和持久化记录。不授权提交、推送、发布、安装到桌面 profile，也不授权迁移到 `@deepseek-ai/dsh-tool-registry-ptc` 这类公共契约变更。
- 禁区：不调用真实上游服务；不改桌面 profile 或已安装插件；不改公共接口、权限、配置结构；不提交、不推送、不发布。
- 当前实施证据：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)（仅适用 C1）。[PROGRESS](PROGRESS.md) 记录验证与边界，[DECISIONS](DECISIONS.md) 记录 D-001、D-002。
- 最新审查：无。未独立审查，不标记 `ACCEPTED`。
- 发布说明：2026-12-14 用户授权发布 `1.4.0`，本任务的最小加载修复随该版本发布；[T-0008](../T-0008-dsh-030-compat/TASK.md) 的 C3 也在同一发布中接入 scoped 注册表。本任务结论仍只覆盖加载修复，不代替 T-0008 的 Code Mode 验收。
