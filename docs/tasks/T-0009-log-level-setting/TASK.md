# T-0009 设置页日志级别不生效

- 日期：2026-12-17（Asia/Singapore）。类型：标准缺陷修复（设置页与运行时日志）。生命周期：`DONE`（原地归档；正式验收见 [REPORT-001](REPORT-001.md)）。集成 / 发布：`MERGED` / `RELEASED`（`v1.4.1`，发布提交 `2bef4fa`；[GitHub Release v1.4.1](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.1) 已发布，未发布 npm）。
- 来源：用户 2026-12-17 直接报告“在设置界面调节日志等级后，日志等级实际上不会变化”，要求复现、验证根因、在授权范围内针对性修复并回归测试，保存持久化记录。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，原 HEAD `2b70c81e9e07ec80b355d81d0a2c22d7214d545a`；发布提交 `2bef4faf2f13d12145d9d957a51674584932deb5`（`v1.4.1`）已推送 `main`。候选 C1 及发布版本针已提交，原文件清单与指纹见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)，版本针变更见 [PROGRESS](PROGRESS.md)。
- 生效规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。
- 初始批准范围：用户本轮直接指令授权的本地复现、最小修复、离线回归、文档同步与持久化记录。不授权提交、推送、合并、发布，初始范围也不包含重装或改写桌面 profile、已安装插件。
- 安装追加授权：用户问“修改后的插件安装到DSH客户端上了吗”后，2026-12-17 明确指令“安装到当前DSH客户端”。该授权覆盖上述初始范围中“不改已安装插件”的限制，仅用于把候选 C1 及同步文档安装到当前 `desktop` profile 的 `dsh-opencode-bridge`，并由当前 DSH 运行时重载。安装与验证证据见 [CHECKPOINT-001](CHECKPOINT-001.md)。
- 验收与发布授权：2026-12-17 用户进一步明确指令“归档，提交，push，发新版，npm我自己发”。据此把 [REPORT-001](REPORT-001.md) 记为正式验收，并按 [PROGRESS](PROGRESS.md) 的记录完成提交、推送 `main` 与 `v1.4.1` tag、由 tag 工作流发布 GitHub 新版本；**不授权 npm publish**，npm 由用户本人发布。真实上游或凭据仍不在授权内。
- 禁区：不调用真实上游服务或凭据；不改配置 schema、RPC 契约或服务端调级 API；不读取或输出 profile 的敏感配置；不改用户原有未提交的 `AGENTS.md`。不执行 npm publish，不改写已发布 tag。
- 当前实施证据：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)（适用 C1）、[CHECKPOINT-001](CHECKPOINT-001.md)（安装、重载与现场 GUI 核对）；[PROGRESS](PROGRESS.md) 记录实时范围、验证与边界。
- 最新审查：[REVIEW-001](REVIEW-001.md) 对候选 C1 结论为通过；REQ-001 至 REQ-004、AC-001 至 AC-006 已核实，无 P0/P1/P2，R-001 P3 `OPEN`（不阻断）。用户 2026-12-17 的验收授权见 [REPORT-001](REPORT-001.md)；实际发布结果以 [PROGRESS](PROGRESS.md) 为准。
- 编号：依据 2026-12-17 工作区 [INDEX](../INDEX.md) 所列下一建议 `T-0009` 首次登记；集成前复核并行占用。
