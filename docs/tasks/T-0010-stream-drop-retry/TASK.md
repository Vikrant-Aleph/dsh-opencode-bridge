# T-0010 传输断流在输出前后按原预算重试

- 日期：2026-12-23（Asia/Singapore；同日审查后修正、复审并验收）。类型：标准缺陷修复（适配器错误分类与 DSH 重试策略）。生命周期：`ACCEPTED`（[REVIEW-002](REVIEW-002.md) 独立复审通过，[REPORT-001](REPORT-001.md) 正式验收；待 `v1.4.2` 发布确认后转 `DONE`）。集成 / 发布：`NOT_MERGED` / `NOT_RELEASED`（发布候选 `v1.4.2`）。
- 来源：用户 2026-12-23 直接要求调查并修复 [dsh-opencode-bridge#8](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/8)，包括复现、验证根因、针对性修复、回归测试和持久化记录。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `a066ee7de30337e3ffbd9dbed13bed42138cad6a`。当前候选 C2 未提交、未暂存；差异仅在此工作区可访问（跨分支/worktree/远程不可见），`lib/` 未重建，测试在隔离副本中构建和运行。C1 的提交前历史见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。
- 生效规格与方案：[SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)，状态 `APPROVED`（用户 2026-12-23 直接指令处理 [REVIEW-001](REVIEW-001.md) 真实且属于现有授权范围的问题；不扩大原需求）。历史 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 保留；[DECISIONS](DECISIONS.md) D-001/D-002 记录原始范围与审查后边界决定。
- 当前实施证据：[IMPLEMENTATION-002](IMPLEMENTATION-002.md)（C2，处理 R-001/R-002）；[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 仅适用于 C1 历史。[FIXES](FIXES.md) 是唯一当前问题台账；[PROGRESS](PROGRESS.md) 记录实时进度、命令、环境与边界。
- 授权与禁区：原开发阶段只授权本地调查、最小修复、离线回归、双语文档同步和任务记录，不调用真实上游或凭据、不安装 profile、不改配置 schema/RPC/权限、不提高 `maxRetries`、不新增白名单码。2026-12-23 用户在复审通过后进一步指令“结束审查，归档任务，发布新版”，据此完成正式验收、归档、提交、推送和 GitHub 发布，见 [REPORT-001](REPORT-001.md)；未执行 npm publish。未改写用户原有未提交的 `AGENTS.md` 差异。
- 审查与验收：[REVIEW-001](REVIEW-001.md)（001 轮，有条件通过）曾提出 R-001、R-002（P2）；[REVIEW-002](REVIEW-002.md)（002 轮）已独立复验并判**通过**，两项在 [FIXES](FIXES.md) 标为 `VERIFIED`，审查循环结束。正式验收见 [REPORT-001](REPORT-001.md)；真实 DSH 宿主体验等剩余风险按报告保留。工作区差异与跨 worktree 可访问性限制见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)。
