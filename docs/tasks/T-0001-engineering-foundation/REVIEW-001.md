# T-0001 · REVIEW-001 独立审查

**结论：有条件通过。** C1 七个文件的原始字节与实施报告、隔离验证快照逐项一致；未发现普通 CI 的触发、权限或发布隔离问题。本地配置测试 7 项通过。交接前由主开发修正 `R-002`、`R-003` 的过程记录并复核；这些问题不要求修改已核实的 C1 文件。本报告不是正式验收，不改变集成、发布或验收状态。

- 第一轮，独立审查者 `candidate-review`；2026-11-29 18:12–18:17（Asia/Shanghai）；Windows、Git `2.51.1.windows.1`、Node `v24.18.0`。原工作区 `D:\project\opencode-free-model-dsh`，`main`，HEAD `8f5a32fdf5f8438023bc3865c0a3e85d74ad34e2`。
- 适用对象：未提交、未暂存的 **C1**；生效 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)；审查前已存在的 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)（SHA-256 `032421bf05ee587551ae95154c45f2aab2e6b694df1ef3d6df59c96acfc6e9b9`）及它所引用的 [TEST-001](TEST-001.md)（SHA-256 `852213c8339d20d01272138238f214e97b2902d9052d60edcaca331fa3a04e9e`）。首轮，不替代其他审查。

## 候选字节与真实差异

`Get-FileHash -Algorithm SHA256 -LiteralPath <path>` 按以下路径独立重算；与 [实施报告的路径清单](IMPLEMENTATION-001.md#L16-L30) 以及实施方提供的 `$env:TEMP/dsh-gov-build-8eac39ece1dd49edbad9ea1eaa10c2bb/tree` 下对应文件均相等（7/7）。`A` 为未跟踪新增，`M` 为未暂存改动。

| 变更 | 路径 | 独立 SHA-256 |
|---|---|---|
| A | [checks.yml](../../../.github/workflows/checks.yml) | `7976244a6a1f85f47baf20d0d2c1a80b7e5bf195bd868c4fbca49305e5e325a1` |
| A | [AGENTS.md](../../../AGENTS.md) | `c16361b98686d7a070ac5d92dd24e21a5a6e9c9e91a054b1ac7777ba7e4bbde5` |
| A | [development.md](../../development.md) | `71e601cae58fc979afa74784f0edea1d79db220e0e6e8ab80336cf6fb19b0866` |
| A | [PROTOCOL.md](../PROTOCOL.md) | `78e3cf70ac994bb6466daf0f2cbefbc23202c6375547d670c685b0bad0646b90` |
| A | [SPEC-001.md](SPEC-001.md) | `ecbc9a36b7e3fa385ba39c08e5c82d08bde7611b064baeff0f3ad2803a2ac133` |
| A | [PLAN-001.md](PLAN-001.md) | `a64023f87168448f4c17fc5db1c928eed95ba9bbf9d35bf5d197a0ddfd3780cb` |
| M | [github-config.test.mjs](../../../tests/github-config.test.mjs) | `7a5ff32bc55b065d007868ce6e249c84a290955881af2ce4751a4c84ed5f83c9` |

- `pwd`、`git rev-parse --show-toplevel`、`git branch --show-current`、`git rev-parse HEAD` 和 `git worktree list --porcelain` 确认审查在原工作区，且原仓库仅该 worktree。`git status --short --branch --untracked-files=all`、`git ls-files --stage`、`git ls-files --others --exclude-standard` 确认上表的 A/M 及过程记录分界；`git diff --cached --exit-code` 退出 0。
- `git diff --no-ext-diff HEAD -- tests/github-config.test.mjs`：只新增普通 CI 契约，原断言未修改。`git diff --no-ext-diff --check HEAD -- tests/github-config.test.mjs` 退出 0；Git 提示将来触碰该文件时 LF 可能转换成 CRLF，当前按原始 LF 字节绑定。`git diff --no-ext-diff --exit-code HEAD -- .github/workflows/release.yml .github/workflows/downloads.yml package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc src client.js scripts CHANGELOG.md CHANGELOG.us.md LICENSE` 退出 0。
- 三个已有统计图表路径仍被 `git status` 报作 ` M`；`git diff --no-ext-diff --exit-code HEAD -- assets` 退出 0，`git rev-parse HEAD:<path>`、`git rev-parse :<path>` 与 `git hash-object --no-filters -- <path>` 逐项相同。本轮未将状态标记视为内容差异，未修改这些文件，也未读取无关 artifacts 或历史审计内容。

## 协议、CI 与验证适用性

- **恢复入口（AC-001、AC-002）。** 依次读取根规则、Git 事实、[索引](../INDEX.md)、[入口](TASK.md)、规格、进度、方案、实施及测试证据。当前批准指针指向 `SPEC-001`、`PLAN-001`，计划确实绑定该规格，无待确认版本；[协议](../PROTOCOL.md#L32-L47) 区分真实授权、停止条件、证据失效和状态。批准来源是入口记载的阶段 1–4 用户授权，本轮核对其指针与范围，不将记录当作重新授权，也未重放原审批对话。开发指南的环境、构建/测试入口、配置和发布边界与现有源码及脚本相符。入口初始排版错误已复验；进度字段和报告回链仍有下列问题。
- **CI（AC-003）。** 原文件和独立 `node --input-type=module -` YAML 断言均确认：普通 `pull_request` 和 `push` 至 `main`，无 tag、手动、`pull_request_target` 或额外事件；单一 GitHub 托管 `ubuntu-latest` job、超时 20 分钟、仅 `contents: read`，无 job 级覆盖、部署环境、显式发布凭据或上传步骤；checkout 不持久化凭据。三项 Action 均为 40 位 SHA，与同仓库 tag 流程构建 job 的引用、参数逐项相同。Node 24、pnpm `11.28.5`、`run_install: false`；顺序为 frozen install、typecheck、build、test。旧 [tag 发布](../../../.github/workflows/release.yml) 和 [统计流程](../../../.github/workflows/downloads.yml) 不变。按 [包脚本](../../../package.json#L29-L35) 与 [探针契约测试](../../../tests/live-probe-contract.test.mjs#L8-L18)，普通测试入口仅选 `*.test.mjs`，对 live 脚本仅做契约/语法检查，不运行探针。这里的“离线测试”不等于 GitHub job 禁止出网；依赖安装在 CI 上可访问 registry。
- **自检适用性（AC-004）。** 独立重跑 `node tests/github-config.test.mjs` 退出 0（7 通过、0 失败、0 跳过）。通过 stdin 运行独立 Node 本地结构检查：对根规则、开发指南、索引、协议及六份任务记录用严格 UTF-8 解码，检查末尾换行、行尾空白、相对链接和 `#L` 行号范围，并比对批准字段、审查阶段及测试证据绑定。10 份文件中 69 个相对链接均有效；初检发现 `R-001` 和 `R-002`，入口修正后复查批准字段通过；复查因 `R-002`、`R-003` 退出 2，而非链接错误。独立 YAML 结构检查退出 0。
- **隔离包证据。** 对上述隔离目录，以其 `tree` 为 `--root`、同级 `assets` 为 `--archive-dir`，清空进程 `GITHUB_OUTPUT` 后运行 `node scripts/release-check.mjs --tag v1.2.3 --root <tree> --archive-dir <assets>` 退出 0（76 文件）；`node scripts/release-checksum.mjs <assets> --verify` 退出 0。`Get-FileHash` 重算 `.tgz` SHA-256 `e8c038ee11fe337a7afb39f5c3c0f265a0574526a4e30a6ebd795fdceb2660b0`。快照含 52 个 `*.test.mjs`；主开发记录的类型检查、构建和全量测试退出码及 486 通过、1 跳过并非本轮独立重跑结果。现存包及快照可核实，不以此推断精确 pnpm、远程 CI 或宿主验证通过。
- **隔离恢复证据。** 在实施方给出的 `$env:TEMP/dsh-gov-drill-d8644e93bed846f696b5d7581dec34a7` 只读运行 `git -C <worktree-a> worktree list --porcelain`、`git -C <worktree> rev-parse HEAD`、`Test-Path -LiteralPath <index> -PathType Leaf`；两处同 HEAD，A 有索引，B 为 detached 且无索引。对 A 的合成记录核对有效指针、待批高版本、规格/方案冲突及同 ID 的两轮问题追踪；`Get-FileHash` 重算 T-0092 当前样本为 `804d7804e2806d93a9a4ce5b6268cbd7dcd14a3ed7cae628cf0a2432d9fbd1be`，与历史报告中的旧值不同。用 Node 检查 T-0093 现存条目只在历史区且目标存在；该合成索引非 UTF-8，严格 UTF-8 读取失败，改用保留 ASCII 路径的字节解码才完成核对。未重新演练旧字节、归档前后变换或无历史接手过程，不把合成结果算成正式复审。

## 问题与后续

| 编号 / 严重度 | 状态 | 事实与建议 |
|---|---|---|
| R-001 / P2 | `VERIFIED`（本轮） | 初读时 [入口](TASK.md#L4-L5) 的候选行与批准指针被字面 `</n-` 连在一起，无法识别为独立字段。主开发在本轮分行修正；独立重新读取并运行结构检查，字段通过。属过程记录，不改变 C1 哈希。 |
| R-002 / P2 | `CONFIRMED` | [进度](PROGRESS.md#L3-L13) 仍称「阶段：实施」，但 [任务入口](TASK.md#L3)、[索引](../INDEX.md#L12) 与进度末尾已进入审查；W-005 同时写「验收 AC-004」。同步阶段、责任和下一步，把该工作项描述为独立审查，不登记为正式验收。 |
| R-003 / P2 | `CONFIRMED` | [TEST-001](TEST-001.md#L3-L7) 列基准和快照做法，却没有 C1 ID 或对应实施报告入口；[末段](TEST-001.md#L34) 只写报告另行生成。从已有实施报告可反向定位本轮证据，并已核实快照字节；独立打开测试记录仍无法仅凭同一 HEAD 区分未提交候选。补写显式候选与报告回链，保留历史命令和限制。 |

未发现 P0/P1。残余风险：`pnpm` 不在 PATH；`COREPACK_ENABLE_NETWORK=0 COREPACK_ENABLE_AUTO_PIN=0` 下 `corepack pnpm@11.28.5 --version` 退出 1（需下载的版本未缓存，网络已禁用）。干净 frozen install、真实 GitHub Actions、pnpm 打包及真实 DSH 路径均未执行；本地不能证明 Ubuntu/registry 实际行为、仓库分支保护或远程设置。原工作区及两个隔离位置可核验只是本轮事实，另一 worktree 不会继承未提交文件。C1、有效版本或验证环境实质变化时按协议重验；修正上述过程记录则重新核对记录适用性。未联网、提交或修改候选，本轮仅写本审查记录。
