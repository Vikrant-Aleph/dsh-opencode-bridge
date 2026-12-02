# T-0001 工程基础与上下文交接

- 类型：governance；生命周期：`IN_REVIEW`；当前阶段、负责人和下一步：见 [PROGRESS.md](PROGRESS.md)。主开发负责候选及实施记录，独立审查者不代写实施报告。
- 分支/worktree：`main` / `D:\project\opencode-free-model-dsh`。基准 `8f5a32fdf5f8438023bc3865c0a3e85d74ad34e2`；当前候选 `C1`，未提交/未暂存，路径和 SHA-256 见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。起始无任务候选，既有修改见 [PROGRESS.md](PROGRESS.md)。
- 生效规格：[SPEC-001](SPEC-001.md)（`APPROVED`）；生效方案：[PLAN-001](PLAN-001.md)（`APPROVED`，关联 SPEC-001）；待确认版本：无。
- 批准依据：本会话用户随后明确写明「已批准规格：阶段 1 - 4」，并要求按明确批准的方案开始本地实施。紧邻的上一轮规划回复是唯一编号为 1–4 的四阶段方案；仓库起始时没有任务目录、其他候选版本或批准记录。此处首次落盘对应 SPEC-001 和 PLAN-001，而非从计划推定批准。授权人：本会话发出指令的用户；记录于 2026-11-29 18:02（Asia/Shanghai，核对时）。
- 授权：上述四阶段的本地文档、恢复记录、普通 CI 定义及测试、隔离演练、验证和实施/独立审查记录。不含真实服务、依赖联网获取、远程操作、正式发布、生产操作、合并、提交、版本变更、业务行为修复或未经授权迁移；不得覆盖原有工作。
- 当前有效实施报告：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)，适用于未变更的 C1，原报告保留。最新 [实施者自检](TEST-003.md)：本地范围通过；精确 pnpm、干净安装、真实 CI 和宿主验证待补。
- 最新独立审查：[REVIEW-002](REVIEW-002.md)（C1，首轮所列交接条件已通过独立复核）；见 [FIXES.md](FIXES.md)。尚未正式验收，无 `REPORT`。
- 集成 / 发布：`MERGED` / `RELEASED`（GitHub 源码树）。用户后续明确授权随 [v1.2.4 发布](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.2.4)纳入工作区其他可发布改动；C1 七项与审查指纹一致，已集成到 [`5e9081e`](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/commit/5e9081e7923899aa05d8b57ad54a2b3d51117291)。原工作区未切换，治理记录不在 `.tgz` 内，未发布 npm、未登记正式验收。验证见 [v1.2.4 交付记录](../../free-usage-limit/TASK.md#github-v124-交付记录)；索引见 [INDEX.md](../INDEX.md)。
