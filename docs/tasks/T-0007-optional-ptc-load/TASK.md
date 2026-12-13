# T-0007 可选 PTC 执行器缺失导致插件加载失败

- 日期：2026-12-13（Asia/Shanghai）。类型：标准缺陷修复（跨 DSH 版本兼容）。生命周期：`IN_REVIEW`（实施与自检完成，未送独立审查）。集成 / 发布：`NOT_MERGED` / `NOT_RELEASED`。
- 来源：[GitHub Issue #6](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/6)。用户 2026-12-13 直接指示：独立核查、复现、验证根因，在现有授权内做针对性修复和回归；涉及重大行为或公共契约变更先确认。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a`。候选 C1 未提交、未暂存；文件清单与指纹见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。
- 生效规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。
- 批准范围：本轮用户指令只授权本地调查、最小兼容修复、离线回归和持久化记录。不授权提交、推送、发布、安装到桌面 profile，也不授权迁移到 `@deepseek-ai/dsh-tool-registry-ptc` 这类公共契约变更。
- 禁区：不调用真实上游服务；不改桌面 profile 或已安装插件；不改公共接口、权限、配置结构；不提交、不推送、不发布。
- 当前实施证据：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)（仅适用 C1）。[PROGRESS](PROGRESS.md) 记录验证与边界，[DECISIONS](DECISIONS.md) 记录 D-001、D-002。
- 最新审查：无。未独立审查，不标记 `ACCEPTED`。
- 遗留：完整迁移到新注册表后，DSH 0.2.3-alpha.3 及更高版本才能重新启用 Code Mode；是否立项需用户确认。
