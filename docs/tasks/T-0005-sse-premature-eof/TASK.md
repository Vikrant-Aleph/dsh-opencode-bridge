# T-0005 SSE 提前结束被误判为成功

- 日期：2026-12-02（Asia/Shanghai）。类型：标准缺陷修复。生命周期：`DONE`（原地归档；原审计 F-001 由本任务修复，后续由 [T-0006](../T-0006-opencode-model-parity/TASK.md) 独立复核五轮收口）。正式验收见 [REPORT-001](REPORT-001.md)（用户 2026-12-03 授权）。集成 / 发布：随 `v1.3.1`（GitHub tag 工作流）。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `ac18b3451aae48db4fe8dee250a5b501aac6da65`。当前候选 C1，未提交、未暂存；边界与指纹见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。
- 生效规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。仅记录本轮直接用户指令已授权的本地调查、针对性修复及离线回归；无待确认版本，不将记录当作重大行为、公共契约变更或外部操作的授权。
- 禁区：不调用真实服务，不修改或安装到桌面 profile，不改公共接口、权限和配置，不提交、推送或发布。
- 当前实施证据：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)（只适用于 C1）；[PROGRESS](PROGRESS.md) 记录验证及取用边界，[FIXES](FIXES.md) 保留原审计号 F-001。[T-0006](../T-0006-opencode-model-parity/TASK.md) 已在同一工作区承接并扩展该候选；同名文件现在以 T-0006 指纹为准。
- 集成 / 发布：`MERGED` / `RELEASED`（随 `v1.3.1`）。
