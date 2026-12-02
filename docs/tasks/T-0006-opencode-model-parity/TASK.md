# T-0006 模型连接与官方 OpenCode 对齐

- 类型：复杂兼容任务。生命周期 `IN_PROGRESS`，由主开发 Agent 负责。实时工作项和交接见 [PROGRESS](PROGRESS.md)。
- 工作区：`D:\project\opencode-free-model-dsh` / `main`，基准 `ac18b3451aae48db4fe8dee250a5b501aac6da65`，叠加 [T-0005 候选 C1](../T-0005-sse-premature-eof/IMPLEMENTATION-001.md#候选指纹)。没有切换分支或改写历史候选。官方源码基准见规格。
- 授权：2026-12-02，直接用户要求「把这些都和官方客户端对齐」并将「在连接模型方面的所有地方都尽量和官方对齐」写入需求。生效范围见 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。方向获授权；重大行为、公共契约或宿主变更没有从总要求推定实施授权。
- 禁区：不追加推理线上探测，不变更运行 profile，不绕过权限或服务端限制，不提交、推送或发布。
- 当前候选 C8：[IMPLEMENTATION-007](IMPLEMENTATION-007.md)（含 `wreq-js@^3.3.0` 升级）。独立复核 [REVIEW-005](REVIEW-005.md) 结论**通过**：R-001～R-009 全部 `VERIFIED`（R-004 的原生 `Host` 差异维持「仅记录」），台账见 [FIXES](FIXES.md)。生命周期 `DONE`（原地归档）：正式验收 [REPORT-001](REPORT-001.md)（用户 2026-12-03 授权「归档、提交并发版」）；集成 / 发布：`MERGED` / `RELEASED`（`v1.3.1`，GitHub tag 工作流；npm 由用户手动发布）。索引见 [INDEX](../INDEX.md)。
