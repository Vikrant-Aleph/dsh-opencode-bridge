# T-0001 · TEST-001 候选验证与恢复演练

轮次 001，2026-11-29（Asia/Shanghai）；[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)；基准 `8f5a32fdf5f8438023bc3865c0a3e85d74ad34e2`。本次为本地自检，不替代独立候选审查、真实 CI 或最终验收。

## 本地验证

环境：Windows、Git 2.51.1.windows.1、Node v24.18.0、npm 11.16.0。`dsh-gov-build-*` 是隔离快照：`git archive HEAD` 加候选文件覆盖，只借用已有 `node_modules/`，不复制原 `lib/` 或用户草稿/日志。实际覆盖的候选字节与主工作区逐项 SHA-256 比对相等。所有外部模型和正式发布操作未执行。

| 验证 | 命令和结果 |
|---|---|
| 新 CI 合约红/绿 | `node tests/github-config.test.mjs`：加契约、未写工作流时退出 1（1 项 ENOENT，原 6 项通过）；写入后退出 0（7 项通过）。不是跑过远程 CI。 |
| pnpm 可用性 | 本机 `pnpm` 不在 PATH；`COREPACK_ENABLE_NETWORK=0`、`COREPACK_ENABLE_AUTO_PIN=0` 下 `corepack pnpm@11.28.5 --version` 退出 1（缓存不能提供所需版本）。因此精确 pnpm、干净 frozen install 及相同包管理器打包未运行。没有关闭锁文件检查或安装安全策略。 |
| 类型与构建 | `npm.cmd run typecheck`、`npm.cmd run build` 各退出 0；调用与 pnpm 相同的项目脚本，使用已有依赖。npm 对 `.npmrc` 的 pnpm 专用项告警，未用 npm 改装依赖。 |
| 全量离线脚本 | `npm.cmd test -- --test-reporter=dot` 退出 0，覆盖 52 个测试文件：487 项，486 通过、0 失败、1 跳过（需指定真实 pnpm 的可选归档 fixture）。包含临时 Git fixture 和本机回环网络；没有真实外部请求。旧审计的 `spawn EPERM` 未在本次环境出现。 |
| 本地候选归档 | `npm.cmd pack --offline --pack-destination <temp>/assets --json` 退出 0，跑原 `prepack`；`node scripts/release-check.mjs --tag v1.2.3 --archive-dir <temp>/assets` 退出 0（76 文件）；`node scripts/release-checksum.mjs <temp>/assets` 及带 `--verify` 均退出 0。归档 SHA-256 `e8c038ee11fe337a7afb39f5c3c0f265a0574526a4e30a6ebd795fdceb2660b0`。不是 CI/pnpm 产物，也未安装或发布。 |
| 路径与回归范围 | Git 检查无暂存区差异；旧发布/统计流程、依赖、源码和浏览器入口 `git diff --exit-code HEAD -- <paths>` 退出 0；`git diff --check` 退出 0。对治理 Markdown/CI 新文件以 Node 检查相对目标、行号范围、末尾换行及行尾空白，初检 9 文件、41 链接目标，退出 0。 |

## 恢复演练

只在 `dsh-gov-drill-*` 临时目录执行。`git clone --local --no-hardlinks` 与 `git worktree add --detach` 的目标均为临时仓库；`GIT_ALLOW_PROTOCOL=file`。两个真实 worktree 均为相同基准提交，未写入真实任务索引或修改原仓库 refs；合成授权、报告、问题及“副作用”均是 fixture，不代表任何真实授权或已执行的外部操作。

- 本机 `git worktree list --porcelain` 与 `Test-Path`：A 读到仅存在于未提交状态的规则和索引，B 缺失索引，真实仓库仍只有原 worktree。
- 本机归档转换：把独立合成 `T-0093` 在临时索引的相对入口从活动区移至历史区；`Test-Path` 与 `Get-FileHash` 确认任务文件路径与内容不变，退出 0。
- 无历史接手者 `fresh-handoff` 从 A 的规则、索引和证据恢复。其只读核对用 `git rev-parse HEAD`、`git status --short --untracked-files=all`、`git ls-tree`、`Test-Path`、`Resolve-Path` 与 `Get-FileHash`；核对规则、索引与任务记录共 20 条合成相对链接均存在。未执行模拟任务、重复副作用或修改记录。

| 合成案例 | 观察结果 |
|---|---|
| T-0090：中断、待批高版本、不可重放 | 接手者选择指针中的 SPEC-001 / PLAN-001，不用待批 PLAN-002。识别 W-001 的模拟操作已结束且无悬挂操作；下一步只有已批准的本地 W-002，但演练只读所以不执行。 |
| T-0091：规格与方案矛盾 | 指针指向 SPEC-002 / PLAN-001；PLAN-001 实际绑定 SPEC-001。接手者暂停受影响工作，不擅自降低规格，也不推定授权。 |
| T-0092：同 HEAD 的候选失效 | 临时作者生成旧样本后改写未提交 `synthetic.txt`，记录旧 SHA-256 `27e5c9efde6cd687a4bcb97017c117adb02abde0ef7e3838e0c253d8c8c16b04`；接手者独立得到新 SHA-256 `804d7804e2806d93a9a4ce5b6268cbd7dcd14a3ed7cae628cf0a2432d9fbd1be`。历史实施/复审/验收仅覆盖旧值；旧字节不在接手工作区，接手者从现存记录交叉核对旧值，未声称独立重算。不重开历史 DONE。 |
| T-0092：双轮审查与重新交付 | 接手者追踪同一 `R-001` 从 REVIEW-001 OPEN 到 FIXES 台账和 REVIEW-002 VERIFIED，识别局部文档修复不强制新实施报告；若有授权且实质重新交付，重验受影响范围并新增实施/审查/验收版本。 |
| A → B：可访问性 | 接手者确认 B 同 HEAD、detached、干净，但没有根规则、索引和任务证据；不能从 B 仅凭本地文件继续。A 的未提交记录在授权的同一工作区可读。 |

正式任务的实施报告另行生成并必须先于送审；以上合成案例不计入本任务的正式审查轮次。
