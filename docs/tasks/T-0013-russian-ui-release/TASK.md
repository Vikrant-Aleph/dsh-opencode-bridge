# T-0013 发布俄语界面本地化

- 日期：2026-12-24（Asia/Singapore）。类型：`release`。生命周期：`DONE`（原地归档）；集成 / 发布：`MERGED` / `RELEASED`（`v1.4.4`）。
- 来源：用户要求发布已合并的 [PR #9](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/pull/9)，并补充 PR 贡献者鸣谢、README 自动标题说明和未发布日志；用户明确版本保持在 1.4 系列，按小版本使用 `1.4.4`。
- 基线 / 候选：合并提交 `ef86e88769221dfb84fa0dbb38319ed56347f925`（PR #9）；发布提交 `b80011d91b1fcef6d600cac8085b2cfc6a5b7d5c`；轻量标签 `v1.4.4` 指向同一提交。
- 依据：功能实现来自 PR #9；独立审查见 [PR-009 / REVIEW-001](../../reviews/PR-009/REVIEW-001.md) 与 [REVIEW-002](../../reviews/PR-009/REVIEW-002.md)。本任务只办理发布和说明补充，不把审查报告当作实施报告。
- 授权与禁区：用户“发新版吧”及“继续1.4就行了，小版本更新”授权本次版本更新、提交、推送和 GitHub Release；未授权 npm publish 或安装 profile。
- 实际修改：
  - [package.json](../../../package.json) 从 `1.4.3` 升为 `1.4.4`；README 中英文安装示例和本地包版本针同步。
  - README 中英文补充自动标题延后的原因，并在“参考与致谢”章节鸣谢 PR #9 贡献者 `@Serg2000Mr`；双语未发布日志的俄语条目也加入鸣谢。
  - 双语 CHANGELOG 将 `[未发布]` 的俄语本地化及文档条目移入 `[1.4.4] - 2026-12-24`，保留空的未发布小节。
  - 纳入此前完成的 T-0012 归档记录与 PR-009 两轮审查报告；T-0012 的发布状态在发布成功后补记。
- 验证与发布结果：[REPORT-001](REPORT-001.md)。
- 边界：npm latest 仍为 `1.4.3`，商店条目 PR #25916 仍为 open；未安装到 DSH profile，真实设置页的俄语显示和翻译自然度未在 GUI 中确认。
