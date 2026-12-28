# T-0016 标题延后门控限定到桥接主模型会话

- 日期：2026-12-28（Asia/Singapore）。类型：bugfix（由只读 investigation 续做）。生命周期：`DONE`（原地归档）。集成 / 发布：`MERGED` / `RELEASED`（`v1.4.6`）。
- 来源：用户先要求调查“标题摘要延后生成是否会影响所有会话，而不只是使用本插件提供模型的会话”；调查结论见 [INVESTIGATION-001](INVESTIGATION-001.md)。随后用户明确要求“关于标题延后功能的问题你修复一下”，据此实施本地修复、回归测试、双语文档同步和任务记录。
- 基准：本地原起点 `main@bd047096a414c1522bc192491248024ef386b067`；locale 修复已按用户先前的推送指令提交并推送到 `a6ee4ca5321c03c35e046db4873bb1ad54f1831c`，本任务的修复最初基于该提交。标题修复随后随用户要求的 `v1.4.6` 发布提交 `124379b5a15a5dcc4491056b95f9ede49ef50ad7` 提交并推送，轻量标签 `v1.4.6` 指向同一提交。
- 生效规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)，状态 `APPROVED`（依据为用户本轮直接修复指令）。
- 范围：`src/title-gate.ts`、`src/index.ts`、`tests/title-gate.test.mjs`、双语 README/TECHNICAL/CHANGELOG 与 T-0016 记录。不改 DSH 标题服务、辅助模型配置、locale 修复、服务端、依赖、锁文件或 profile。
- 当前证据：[INVESTIGATION-001](INVESTIGATION-001.md)（历史调查，保留不改）、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)、[PROGRESS](PROGRESS.md)、[T-0017 REPORT-001](../T-0017-release-v146/REPORT-001.md)（`v1.4.6` 发布验收）。
- 授权演进：用户先只授权推送已完成的 locale 改动，再要求修复标题问题；随后用户明确指令“推送并发布新版1.4.6”，据此提交、推送标题修复、打 `v1.4.6` 标签并创建 GitHub Release。未授权 npm publish 或 DSH profile 安装。
