# T-0015 修复 DSH 0.4 的 locale 注入报错

- 日期：2026-12-28（Asia/Singapore）。类型：标准缺陷修复（浏览器设置模块与 Cordis 服务访问）。生命周期：`DONE`（原地归档）。集成 / 发布：`MERGED` / `RELEASED`（`v1.4.6`）。
- 来源：用户要求按已确认的推荐方案修复 [dsh-opencode-bridge#12](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/12)，补真实的 Cordis 调度测试，并撰写一条语气诚恳的 issue 回复。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `bd047096a414c1522bc192491248024ef386b067`；开始时只有用户原有的 4 个未跟踪 `.tmp-dsh-*` 文件，本任务不读写这些文件。
- 生效规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)；状态 `APPROVED`，依据为用户本轮直接指令，范围限于本地修复、回归与记录。
- 初始禁区：不改用硬依赖 `inject: ['slots', 'locale']`；不改 locale 服务 API、RPC、服务端或配置；不改 `package.json`、依赖和锁文件；不安装 profile。后续用户 2026-12-28 明确要求先推送改动并发布新版 `1.4.6`，据此提交并推送 `a6ee4ca`、随发布提交 `124379b` 打标签和创建 GitHub Release；issue 回复草稿仍只留在对话，不写入项目。
- 当前证据：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)（候选 C1 改动、指纹与验证）、[PROGRESS](PROGRESS.md)（推送与发布结果）、[T-0017 REPORT-001](../T-0017-release-v146/REPORT-001.md)（`v1.4.6` 发布验收）。
