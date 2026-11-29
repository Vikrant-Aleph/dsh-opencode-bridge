# T-0001 · TEST-003 实施者交付自检

**结论：实施者自检通过（批准的本地范围）。** 本轮复核未发现需要修复的范围内缺陷，七个候选文件字节未变。继续交付 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)，不新增或覆盖实施报告。此记录补充 [TEST-002](TEST-002.md)，不是独立审查或正式验收。

- 实施者：主开发 Agent；时间：2026-11-29 19:05–19:08（Asia/Shanghai）。仅按 [TASK.md](TASK.md) 指向的 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 执行；目录中没有其他规格、方案或实施报告版本，批准范围不变。
- 候选：`C1`，`main` / `D:\project\opencode-free-model-dsh`，HEAD `8f5a32fdf5f8438023bc3865c0a3e85d74ad34e2`。未提交、未暂存；逐个重算 [七个文件的 SHA-256](IMPLEMENTATION-001.md#L16-L30) 均一致。既有独立审查和复审适用于同一 C1；它们没有审查本次新增验证记录。[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与 [TEST-001](TEST-001.md) 的字节指纹仍与 [REVIEW-002](REVIEW-002.md#L12-L15) 一致。

## 逐项核对

| 需求 / 工作项 | 实际入口与验证 | 自检结论 |
|---|---|---|
| REQ-001 / AC-001 · W-001 | [索引](../INDEX.md#L8-L12) 实际指向 [任务入口](TASK.md)；入口可恢复批准指针、工作区和候选， [进度](PROGRESS.md#L3-L13) 保留所有权、基线和下一步。已检查入口、相对链接和未暂存状态，原审计与既有工作保持原处。 | 通过；保留 `DONE`。 |
| REQ-002 / AC-002 · W-002 | [根规则](../../../AGENTS.md#L3-L16) 串起 [任务协议](../PROTOCOL.md)、[开发指南](../../development.md) 与实际组合入口。对照 [配置 schema](../../../src/index.ts#L111-L145)、[代理与身份配置入口](../../../src/index.ts#L156-L224) 和 [包脚本](../../../package.json#L29-L35)，确认文档没有虚构新配置或替代实现。 | 通过；保留 `DONE`。 |
| REQ-003 / AC-003 · W-003 | [实际工作流](../../../.github/workflows/checks.yml#L3-L32) 接在普通 PR / `main` push 上，Ubuntu、Node 24、pnpm 11.28.5、frozen install → typecheck → build → test；20 分钟、`contents: read`、Action 固定、检出凭据不持久化。没有 tag、`pull_request_target`、发布凭据、部署环境或发布步骤。沿脚本看 `prepack` 只在打包阶段调用；[探针测试](../../../tests/live-probe-contract.test.mjs#L10-L19) 只校验脚本，不运行探针。静态契约本轮重新通过。 | 通过；保留 `DONE`。真实 GitHub 运行不在本地验收范围。 |
| REQ-004 / AC-004 · W-004 | [演练原始记录](TEST-001.md#L18-L34) 有无历史接手者的实际观察。本轮重新检查现存两 worktree、待批高版本、已结束副作用记录、规格/方案不一致、同 HEAD 但样本指纹变化、同一问题两轮跟踪和历史索引路径；重新跑当前 C1 的本地脚本及归档验证。没有重复执行模拟操作或冒充新接手者。 | 通过；保留 `DONE`。精确 pnpm 的受阻项目单列。 |
| REQ-004 / AC-004 · W-005 | 对照 [首轮独立审查](REVIEW-001.md)、[局部复审](REVIEW-002.md) 和 [台账](FIXES.md)，三项过程问题都有独立关闭依据；C1 和历史报告字节未变，无需重开旧结论。 | 历史独立证据仍适用；保留 `DONE`。任务整体仍 `IN_REVIEW`，未正式验收。 |

实际差异没有进入运行时：唯一已跟踪改动为既有 GitHub 配置测试的增量断言；工作流和治理文档是新增。未改插件源码、公共 API、配置 schema、依赖、锁文件、版本、许可证、包白名单、tag 发布或统计工作流。没有把临时代码、日志或生成产物纳入候选。未引入应用并发、取消、重试、存储和资源释放路径，历史运行时问题仍在本任务范围外。用户可见行为、架构和发布流程未改，现有 README、技术文档和 CHANGELOG 无需为这轮自检改写。

## 本轮重新验证

Windows / Git `2.51.1.windows.1` / Node `v24.18.0` / npm `11.16.0` / TypeScript `5.9.3`。在 `%TEMP%/dsh-T0001-recheck-ae538b9785c54557aaa9d3d3f894ef0e` 用 `git archive` 提取基准，覆盖 C1 七个文件并核对字节，然后借用已有依赖（junction）；未复制旧 `lib/`、无关未提交文件或用户数据。npm 设为离线、Corepack 禁网；本地 Git 测试仅允许 file 协议。

| 检查 | 命令 / 结果 |
|---|---|
| 差异及作用域 | `git diff --no-ext-diff HEAD -- tests/github-config.test.mjs`、`git diff --check`、`git diff --cached --quiet` 和对受保护路径的 `git diff --exit-code HEAD -- <paths>`：退出 `0`。Git 提示将来可能 LF→CRLF，当前候选按原始字节核对。无独立 lint 命令；运行类型检查、仓库契约和结构校验。 |
| 入口契约 | `node tests/github-config.test.mjs`：退出 `0`；7 通过、0 失败。 |
| 类型和构建 | `npm.cmd run typecheck`、`npm.cmd run build`：各退出 `0`；执行原脚本，不改工具链、不安装依赖。 |
| 单元、集成及契约全套 | `npm.cmd test`：退出 `0`；52 个文件，487 项，486 通过、0 失败、1 跳过。跳过的是依赖 `RELEASE_TEST_PNPM` 的 [可选打包测试](../../../tests/release-check.test.mjs#L159-L166)。 |
| 本地归档和校验和 | `npm.cmd pack --offline --pack-destination <temp>/assets --json` 跑原 `prepack`；`node scripts/release-check.mjs --tag v1.2.3 --archive-dir <temp>/assets`、`node scripts/release-checksum.mjs <temp>/assets` 及 `--verify` 均退出 `0`。`tar.exe -tzf` 验证 76 文件且无治理、CI 或测试文件。包 SHA-256 `e8c038ee11fe337a7afb39f5c3c0f265a0574526a4e30a6ebd795fdceb2660b0`，与历史本地包一致；未安装或发布。 |
| 恢复和隔离 | `git -C <fixture-a> worktree list --porcelain`，各 worktree `rev-parse HEAD`，Node 只读断言登记路径、版本指针、历史/当前指纹和问题编号：退出 `0`。A 可见任务文件、B 同 HEAD 但不可见；归档索引的相对目标存在。 |
| 受阻与未运行 | `COREPACK_ENABLE_NETWORK=0 COREPACK_ENABLE_AUTO_PIN=0 corepack pnpm@11.28.5 --version`：退出 `1`，指定版本不在缓存且未获联网授权。未运行干净 frozen install、pnpm 归档与真实 GitHub CI；没有为通过而改变锁定或安全策略。npm 提示不识别 pnpm 专用配置项，此处未用 npm 安装依赖。真实 DSH 安装、升级与 live 探针未运行。 |

获准补验时：在可用的隔离 Ubuntu / Node 24 环境用 pnpm 11.28.5 运行工作流的四条命令，然后在隔离目录生成 pnpm 归档、校验其内容和校验和；如需 opt-in fixture，`RELEASE_TEST_PNPM` 指向可由 Node 运行的实际 pnpm 入口。真实 CI 要由获准操作者在不具备发布权限的普通 PR 上检查；宿主安装/升级另在获准的测试 profile 用脱敏配置，按 [开发指南](../../development.md#L41-L47) 核对加载、设置与回滚。以上未执行。

## 交接

同工作区接手者从 [TASK.md](TASK.md) 打开实施报告、验证及审查链，先重算 C1 指纹。原独立审查者已从该路径实际核对 C1；本次证据已落盘到同一工作区，未向新审查者申请新的审查。治理文档、工作流和测试都未提交；其他 worktree、分支或远程环境并不自动可见。临时归档与工作副本不是跨机交付物。集成与发布保持 `NOT_MERGED` / `NOT_RELEASED`，待正式验收或进一步授权。
