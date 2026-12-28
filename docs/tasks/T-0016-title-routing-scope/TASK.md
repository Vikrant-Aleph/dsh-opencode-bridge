# T-0016 标题延后门控限定到桥接主模型会话

- 日期：2026-12-28（Asia/Singapore）。类型：bugfix（由只读 investigation 续做）。生命周期：`IN_REVIEW`。集成 / 发布：`NOT_MERGED` / `NOT_RELEASED`。
- 来源：用户先要求调查“标题摘要延后生成是否会影响所有会话，而不只是使用本插件提供模型的会话”；调查结论见 [INVESTIGATION-001](INVESTIGATION-001.md)。随后用户明确要求“关于标题延后功能的问题你修复一下”，据此实施本地修复、回归测试、双语文档同步和任务记录。
- 基准：本地原起点 `main@bd047096a414c1522bc192491248024ef386b067`；locale 修复已按用户先前的推送指令提交并推送到 `a6ee4ca5321c03c35e046db4873bb1ad54f1831c`，本任务的未提交候选基于该提交。
- 生效规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)，状态 `APPROVED`（依据为用户本轮直接修复指令）。
- 范围：`src/title-gate.ts`、`src/index.ts`、`tests/title-gate.test.mjs`、双语 README/TECHNICAL/CHANGELOG 与 T-0016 记录。不改 DSH 标题服务、辅助模型配置、locale 修复、服务端、依赖、锁文件或 profile。
- 当前证据：[INVESTIGATION-001](INVESTIGATION-001.md)（历史调查，保留不改）、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)、[PROGRESS](PROGRESS.md)。
- 授权边界：用户只授权先推送已完成的 locale 改动，再修复标题问题；本次标题修复未获提交、推送、合并、发布或安装授权。
