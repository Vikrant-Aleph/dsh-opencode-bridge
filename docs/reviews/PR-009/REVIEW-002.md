# PR-009 / REVIEW-002：俄语界面本地化复审

- 任务标识：PR-009（GitHub PR #9；无本地 `T-00NN` 任务编号）。
- 复审轮次：002。日期：2026-12-24（Asia/Singapore）。
- 复审对象：[feat: add Russian UI localization #9](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/pull/9)，新 head `3aaf5e75c4e1561f725eda61d8916693988cc722`；基准已更新为当前 `main` `1672f430fabcc5b14a3124d22e484ff2832edea7`。
- 前序审查：[REVIEW-001](REVIEW-001.md)（针对旧 head `2b8cc35`、旧基准 `332fbd6`）。
- 结论：**有条件通过，代码修改已达到可合并状态。** 先批准工作流并在最新 head 上取得 CI 绿灯，再把仍挂着的 `CHANGES_REQUESTED` 以正式 `Approve` 结清。下面 R-003 是仓库记录项，不是本轮代码合并阻断项。
- 边界：只读复审与离线验证，未改业务源码、未提交/推送/合并，也未批准 GitHub 工作流。

## 候选与范围

当前 PR 有 2 个提交：`701ebba976fa320088441e0736d63c31ddce1924`、`3aaf5e75c4e1561f725eda61d8916693988cc722`。新 head 相对 `main` 为 6 个文件、199 行新增、6 行删除：

- [CHANGELOG.md](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/3aaf5e75c4e1561f725eda61d8916693988cc722/CHANGELOG.md#L7-L17)、[CHANGELOG.us.md](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/3aaf5e75c4e1561f725eda61d8916693988cc722/CHANGELOG.us.md#L7-L17)
- [client.js](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/3aaf5e75c4e1561f725eda61d8916693988cc722/client.js#L231-L240)
- [locale/ru.json](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/3aaf5e75c4e1561f725eda61d8916693988cc722/locale/ru.json#L1-L6)
- [tests/client-boot.test.mjs](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/3aaf5e75c4e1561f725eda61d8916693988cc722/tests/client-boot.test.mjs#L116-L199)
- [tests/presentation-copy.test.mjs](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/3aaf5e75c4e1561f725eda61d8916693988cc722/tests/presentation-copy.test.mjs#L8-L54)

GitHub API 当前报告 `mergeable=true`、`rebaseable=true`、`mergeable_state=unstable`。在隔离临时目录用 `git archive` 取出 `1672f43`、应用 PR `.diff`：`git apply --check` 和实际应用均 exit 0；6 个文件的规范化 LF blob 哈希均与 GitHub `files.json` 一致。工作区已有的 README/CHANGELOG 和 T-0012 未提交改动不属于本 PR 候选，本次未改动。

## 复审验证

环境：Windows、Node `v24.18.0`、Cordis `4.1.0`、pnpm `11.28.5`；用当前工作区只读依赖 junction 运行候选测试。

| 检查 | 实际结果 | 说明 |
|---|---|---|
| PR 评论与审核状态 | 提交者在 2026-12-24 11:30（UTC）说明已 rebase 并修完三点；GitHub 仍只有 Vikrant 的 `CHANGES_REQUESTED` review，没有新的正式批准 | 作者留言不能替代正式 review |
| GitHub Actions | 最新 head 的 `Change checks` run `action_required`；check-runs 0、commit status 0、run jobs 0 | CI 尚未实际执行，不能称已通过 |
| `pnpm typecheck`、`pnpm build` | 均 exit 0（pnpm 在 junction 环境提示 `ERR_PNPM_UNSAFE_MODULES_DIR`，未中止脚本） | 编译与类型检查通过 |
| 定向测试 | `node --test --test-isolation=none` 运行 client-boot、presentation-copy、anchor-links、doc-links、downloads-chart、readme-version、references、evidence-links：52 tests，52 pass，exit 0 | 覆盖三语词典、元数据、Cordis 以外的回退逻辑、文档链接 |
| 全量逐文件 | 58 个测试文件：616 tests，611 pass，3 fail，2 skipped | 3 项均为主基线同样失败的沙箱 `spawn EPERM`：changelog、code-mode-optional-ptc、downloads-publish；不能称全量全绿 |
| 标准运行器 | `node --test tests/presentation-copy.test.mjs`（不关闭隔离）在本会话 `spawn EPERM`，未进入断言 | 与上轮相同的会话沙箱限制，不是候选缺陷 |
| `pnpm pack` | exit 0；tarball 包含 `package/locale/en.json`、`ru.json`、`zh.json` | 新 locale 资源进入分发产物 |
| Cordis 无 locale 激活 | 以候选实际 `mod.inject`（`['slots']`）注册插件，只提供 `slots`、不提供 `locale`：`settingsRegistrations=1`，exit 0 | 直接验证了原代码的兼容性回退不再被硬注入拦截 |

与上轮相同，本轮无法复现 PR 自述的 620/619/1 计数（Windows 逐文件现场为 616 项）；差异未归因成缺陷。真实 DSH 设置页的俄语渲染、Cyrillic 布局和俄语自然度仍未做 GUI/母语者审查，本轮也未安装候选到 profile。

## 上轮发现处置

| ID | 上轮级别 | 本轮状态 | 复核证据 |
|---|---|---|---|
| R-001 | P1 | **已解决** | 新 head 基于 `1672f43`；补丁可无冲突应用到当前 main，6 个变更文件指纹一致，GitHub `mergeable=true`；[tests/presentation-copy.test.mjs](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/3aaf5e75c4e1561f725eda61d8916693988cc722/tests/presentation-copy.test.mjs#L8-L15) 已改用当前英文/中文文案并精确断言新俄语简介；[locale/ru.json](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/3aaf5e75c4e1561f725eda61d8916693988cc722/locale/ru.json#L4) 已改为当前的短句 |
| R-002 | P2 | **已解决** | [client.js:921](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/3aaf5e75c4e1561f725eda61d8916693988cc722/client.js#L921) 仍为 `inject: ['slots']`；[tests/client-boot.test.mjs:72](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/3aaf5e75c4e1561f725eda61d8916693988cc722/tests/client-boot.test.mjs#L72) 只断言 `slots`，已删除强制要求 locale 的断言；只提供 slots 的 Cordis 探针成功注册设置页。维护者侧承诺的 Cordis 级回归测试尚未写入仓库，属于后续补测，不阻断本次合并 |
| R-003 | P2 | **仍开放** | PR 仍没有本地 `TASK.md`、批准的 `SPEC`/`PLAN` 或绑定候选的实施报告；本轮只在 PR 评论中补充说明，未形成仓库内任务记录。该项是维护者侧流程/归档缺口，不作为代码合并阻断项；正式验收或归档前需由有权人处理，不得把本复审报告冒充实施报告 |

## 非阻断观察与剩余风险

- R-001、R-002 均已独立验证解决，本轮未发现新的 P0/P1 代码缺陷或安全回归；改动仍是本地化词典、元数据与测试，不触碰适配器、网络、配置或数据格式。
- 首个提交的提交说明仍提到注入 locale，与实际最终 diff 不一致；不影响当前代码，若按常规 squash 合并可避免历史记录保留这条过时说明。
- GitHub 的 `mergeable_state=unstable` 和 `action_required` 说明当前不是可点的绿灯合并状态；不得用“作者说测试通过”替代在最新 head 上实际运行的 CI。
- 本地未提交的 `CHANGELOG.md`/`CHANGELOG.us.md` 修改与 PR 变更文件重叠；合并后拉取前仍应先安全保存这些本地改动，避免 `git pull` 因脏工作区失败。

## 结论与下一步

**有条件通过，代码可以合并；现在先不要点 Merge。** 直接条件是：在 PR 页面批准该 fork 的工作流，让最新 head `3aaf5e75` 的 CI 实际运行并通过，然后以 `Approve` 结清你之前的 `CHANGES_REQUESTED`。满足这两项后可以合并。R-003 的仓库任务记录缺口仍开放，由维护者在正式验收/归档前处理。

复审范围已完成：旧 R-001/R-002 的实际修复、当前 main 集成、受影响测试、类型检查、构建、打包及无 locale 的启动路径。合并本身不产生正式验收或发布授权。
