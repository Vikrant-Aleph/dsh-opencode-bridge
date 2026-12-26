# T-0014 发布 Code Mode 执行宿主修复

- 日期：2026-12-26（Asia/Singapore）。类型：`release`。生命周期：`DONE`（原地归档）；集成 / 发布：`MERGED` / `RELEASED`（`v1.4.5`）。
- 来源：用户要求发布 `1.4.5`。本次发布包含已合并的 [PR #11](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/pull/11)（执行宿主包装工具时 Code Mode 仍能启用）和 `e814123` 的贡献者鸣谢；功能修复来自 [Issue #10](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/10)。
- 基线 / 候选：基线 `e814123554b85c0237b590c700cd6e91875bda60`（贡献者鸣谢提交）；发布提交 `1df58e911213978e46df3977bc1f4eea8acb53cc`；轻量标签 `v1.4.5` 指向同一提交。
- 授权与禁区：用户直接要求发布 `1.4.5`，授权本次版本更新、提交、推送、轻量标签和 GitHub Release；未授权 npm publish、DSH profile 安装或真实宿主复测。
- 实际修改：
  - [package.json](../../../package.json) 从 `1.4.4` 升为 `1.4.5`；中英文 README 的安装示例和本地包文件名同步。
  - 中英文 CHANGELOG 将 `[未发布]` 的 Code Mode 修复条目移入 `[1.4.5] - 2026-12-26`，保留空的未发布小节；条目保留对 `@MPFROC` 的鸣谢。
  - 新增 T-0014 的任务与发布验收记录，并同步索引。
- 验证与发布结果：[REPORT-001](REPORT-001.md)。
- 边界：仓库的 tag 工作流只创建 GitHub Release，不发布 npm；未安装到 DSH profile，未在真实 DSH Go 环境重跑复现步骤。
