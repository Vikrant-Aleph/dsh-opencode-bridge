# T-0017 发布 v1.4.6

- 日期：2026-12-28（Asia/Singapore）。类型：`release`。生命周期：`DONE`（原地归档）。集成 / 发布：`MERGED` / `RELEASED`（`v1.4.6`）。
- 来源：用户在本轮直接要求“推送并发布新版1.4.6”。本次发布包含已完成并提交的 [T-0015 locale 修复](../T-0015-locale-inject-compat/TASK.md)（`a6ee4ca`）和 [T-0016 标题门控修复](../T-0016-title-routing-scope/TASK.md)（并入 `124379b`）。
- 基线 / 候选：发布前 `main` 为 `a6ee4ca5321c03c35e046db4873bb1ad54f1831c`；发布提交 `124379b5a15a5dcc4491056b95f9ede49ef50ad7`（`release: v1.4.6 with locale and title-gate fixes`）；轻量标签 `v1.4.6` 指向同一提交。
- 授权与禁区：用户直接要求推送并发布 `1.4.6`，授权本次版本更新、提交、推送、轻量标签和 GitHub Release；未授权 npm publish、DSH profile 安装或真实宿主复测。
- 实际修改：
  - [package.json](../../../package.json) 从 `1.4.5` 升为 `1.4.6`；中英文 README 的安装命令和本地包文件名版本针同步。
  - 中英文 CHANGELOG 将 `[未发布]` 的 locale 与标题门控两条修复移入 `[1.4.6] - 2026-12-28`，保留空的未发布小节。
  - 标题门控代码、真实回归测试、双语 README/TECHNICAL、T-0015/T-0016 任务记录与本次发布记录。
- 验证与发布结果：[REPORT-001](REPORT-001.md)。
- 边界：仓库 tag 工作流只创建 GitHub Release，不发布 npm；未安装到 DSH profile，未改写既有 tag/Release。
