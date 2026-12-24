# PR-009 / REVIEW-001：俄语界面本地化独立审查

- 任务标识：PR-009（GitHub PR #9；没有本地 `T-00NN` 任务编号）。
- 审查轮次：001。
- 日期：2026-12-24（Asia/Singapore）。
- 审查对象：[feat: add Russian UI localization #9](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/pull/9)，head `2b8cc35ac950487f85de26c6f17761473e98255c`（fork `Serg2000Mr:feat/russian-localization`），共同基准 `332fbd66a57b101c9d14c5f836c033d76d217028`。
- 当前基准：工作区 `D:\project\opencode-free-model-dsh`，`main` / `origin/main` 均为 `1672f430fabcc5b14a3124d22e484ff2832edea7`；审查开始时 `git status --short --branch` 干净。GitHub 当前 `main` 仍是该 SHA。
- 需求与实施记录：本 PR 没有关联的 `TASK.md`、已批准 `SPEC`/`PLAN` 或 `IMPLEMENTATION-00N.md`；PR 说明用于理解提交目标，不视为项目正式批准规格。记录缺口列为 R-003，本次审查没有代写实施记录，也没有占用尚未协调的 `T-0013`。
- 结论：**未通过，当前不能直接合并。** R-001 是合并前阻断项；R-002、R-003 应在复审前处理。
- 边界：只读审查与离线验证，未安装到真实 profile、未调用上游服务、未改业务源码、未提交、推送或合并。

## 候选与范围

PR 有 2 个提交：`727d2c6488f1136a29c383b2f6189312f66e5b26`（加俄语设置页词典和元数据）与 `2b8cc35ac950487f85de26c6f17761473e98255c`（补日志 `records` 文案并加键覆盖守卫）。GitHub API 报告 6 个变更文件、206 行新增、8 行删除：

- [CHANGELOG.md](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/CHANGELOG.md#L7-L12)、[CHANGELOG.us.md](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/CHANGELOG.us.md#L7-L12)
- [client.js](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/client.js#L65-L1010)
- [locale/ru.json](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/locale/ru.json#L1-L6)
- [tests/client-boot.test.mjs](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/tests/client-boot.test.mjs#L1-L402)
- [tests/presentation-copy.test.mjs](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/tests/presentation-copy.test.mjs#L1-L87)

审查在隔离临时目录中用 `git archive` 取出共同基准、应用 PR `.diff` 后核对文件内容；6 个文件的规范化 LF blob 哈希均与 GitHub `files.json` 一致。临时目录最后清理；候选没有未提交本地差异，本次审查唯一新增文件是本报告。

## 验证记录

环境：Windows、Node `v24.18.0`、项目锁文件固定 pnpm `11.28.5`、Cordis `4.1.0`；运行中的 DSH 版本经只读 `Runtime.getVersion` 确认为 `0.3.0-rc.5`，其 Client `locale` 服务存在。

| 验证 | 实际结果 | 说明 |
|---|---|---|
| GitHub PR API 与 Actions | PR 为 open、非 draft、无 Review；`mergeable=null`、`mergeable_state=unknown`。唯一 `Change checks` run 为 `action_required`，check runs 0、commit status 0 | CI 未实际执行，PR 自述验证不能由 GitHub 结果佐证 |
| 候选与主分支差异 | PR 基准 `332fbd6` 之后，main 已新增 T-0012 的 `3824887`、`1672f43` 两个提交 | 当前主分支与 PR 基准不一致 |
| 隔离候选 `pnpm typecheck` | exit 0 | 变更后可类型检查 |
| 隔离候选 `pnpm build` | exit 0 | TypeScript 产物生成成功 |
| `pnpm install --frozen-lockfile` | 离线先因缓存缺 tarball exit 1；联网重试 exit 0，45 包 | 无脚本/依赖声明变更；仅作隔离验证 |
| 改动测试直接执行 | `node --test --test-isolation=none tests/presentation-copy.test.mjs tests/client-boot.test.mjs`：17 tests，17 pass，exit 0 | 只验证候选单独状态，不含与最新 main 的集成 |
| 标准 `pnpm test` | exit 1；58 个测试文件均因 Node 测试运行器子进程 `spawn EPERM` 未启动，0 项断言执行 | 本会话沙箱限制，不是 58 项业务失败 |
| 逐文件替代执行 | 用既有主工作区依赖的只读 junction；58 个测试文件：615 tests，610 pass，3 fail，2 skipped | 3 项失败均为主基线也可复现的 `spawn EPERM`：`changelog.test.mjs`、`code-mode-optional-ptc.test.mjs`、`downloads-publish.test.mjs`；不能称 619 项全量通过 |
| `pnpm pack` | exit 0；tarball 含 `locale/en.json`、`locale/zh.json`、`locale/ru.json` 和 `client.js` | 新语言文件确实进入分发产物 |
| 三方合并模拟 | 对共同祖先、当前 main、PR head 执行 `git merge-file`：`CHANGELOG.md`、`CHANGELOG.us.md`、`tests/presentation-copy.test.mjs` 均 exit 1 | R-001：需要 rebase，不存在直接可合并的干净树 |
| 旧文案断言复核 | 将 PR 测试中的描述断言对照当前 main 元数据：9 项旧描述匹配失败 | R-001：机械采用 PR 版本测试会产生失败，不只是冲突标记 |
| Cordis 注入行为探针 | `inject: ['slots']` 在无 locale 模板下 `apply=1`；改为 `['slots','locale']` 在 locale 提供前 `apply=0`，提供后 `apply=1`；旧写法在 locale 可用时仍可读取 `ctx.locale` | R-002：新增注入把可选服务变成硬依赖 |

限制与未复现项：全新安装到嵌套临时路径后，Windows junction 导致部分运行时导入不能解析，未据此判定业务失败，最终改用既有可工作依赖环境逐文件验证；本轮未能复现 PR 自述的 619 项计数（现场为 615 项，3 项因沙箱无法执行，2 项 skip）。真实 DSH 页面中的俄语显示、Cyrillic 布局和译文本地化质量未在 GUI 中验证，也未安装或启用候选到用户 profile。

## 验收矩阵（按 PR 声明的目标，不是已批准 SPEC）

| 目标 | 结论 | 证据与边界 |
|---|---|---|
| 设置页诊断日志、代理轮换、上下文精简全部词典条目的俄语覆盖 | 通过（静态/单测） | `client-boot.test.mjs` 新增三语言注册、逐语言注册与销毁、浏览器回退；`presentation-copy.test.mjs` 验证 `ru`/`zh` 与 `en` 键集一致且 `t('...')` 字面量键不缺失；改动测试 17/17 pass |
| 插件元数据提供俄语标题和说明并可分发 | 通过（结构），文案需与 main 协调 | `locale/ru.json` JSON 可解析，pack 包含该文件；`files` 的 glob 已覆盖；但当前 main 的 en/zh 已由 T-0012 换成短句，PR 仍是旧长句 |
| host locale 注册 `en`/`zh`/`ru` 并支持两种注册形式 | 通过（单测/接口签名） | 实装 Client locale 服务声明同时支持 `register(ns, dicts)` 与 `register(ns, locale, dict)`；PR 测试分别覆盖，清理覆盖三个返回值 |
| locale 服务缺失时浏览器回退并保持插件可启动 | 不通过（真实 Cordis 边界） | 新 `inject` 使 locale 成为硬依赖；直接调用 `apply` 的单测绕过注入调度，不能证明宿主实际启动 |
| 中英文与俄文 changelog、元数据、测试与当前基线一致 | 未通过 | R-001；合并冲突且旧断言/旧说明未同步 |
| 可直接合并并保持测试通过 | 未通过 | R-001；需 rebase 后重跑完整检查 |
| 标准任务/实施记录与候选绑定 | 未满足 | R-003；没有该 PR 的任务与实施证据 |

## 发现

### R-001｜P1｜PR 基于过时 main，与 T-0012 冲突且合并后会留下失败断言和过时俄语简介

- 位置：[CHANGELOG.md:9-11](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/CHANGELOG.md#L9-L11)、[CHANGELOG.us.md:9-11](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/CHANGELOG.us.md#L9-L11)、[tests/presentation-copy.test.mjs:11-20,25-29](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/tests/presentation-copy.test.mjs#L11-L29)、[locale/ru.json:4](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/locale/ru.json#L4)；当前 main 的对应位置见 [CHANGELOG.md](../../../CHANGELOG.md#L9)、[CHANGELOG.us.md](../../../CHANGELOG.us.md#L9)、[tests/presentation-copy.test.mjs](../../../tests/presentation-copy.test.mjs#L8-L23)、[package.json](../../../package.json#L3)、[locale/en.json](../../../locale/en.json#L1-L6)、[locale/zh.json](../../../locale/zh.json#L1-L6)。
- 触发条件：把 PR head 合并到当前 main `1672f43`，或在合并冲突后直接沿用 PR 的测试/文案。
- 实际结果：对共同祖先、当前 main、PR head 做三方合并模拟，三文件均产生冲突。`tests/presentation-copy.test.mjs` 有 9 条描述断言仍检查 T-0012 前的产品文案（例如 `无需安装 OpenCode，也无需账号或 API Key`、`可选精简已完成轮次的思考内容`、`without an account or API key`、`no OpenCode installation required`），将这些断言对照当前 main 会全部失败。`locale/ru.json` 仍使用较长的旧版介绍，而当前 `en`/`zh` 已换成单句、保留同一范围的描述。
- 预期行为：基于当前 main rebase；合并 Unreleased 中 T-0012 的文档条目与本 PR 的俄语条目，保留两类变更；把展示描述测试和 `ru.json` 调整到当前既定文案，或取得有权人对偏离的明确确认；之后不再有合并冲突和旧断言失败。
- 影响：阻止 PR 直接合并；机械选择 PR 版本会引入测试失败和跨语言插件简介不一致。
- 证据与根因：PR 基准为 `332fbd6`，main 后续 `3824887`（T-0012）修改了同一批说明、同一测试文件与 changelog。`git merge-file` 三次 exit 1；独立旧断言检查报告 `stale_main_worded_assertions=9`；main 的 `en`/`zh` 为短句而 PR `ru` 为旧长句。
- 最小修复：rebase 到当前 main（或后继），解决上述三文件冲突；合并中英文 Unreleased 记录；同步 `presentation-copy` 的描述断言和俄语简介；不要在未解决冲突的分支上合并。
- 复验方法：`git merge-tree --write-tree main <新 head>` 无冲突；在 rebase 后的候选运行 `node --test --test-isolation=none tests/presentation-copy.test.mjs tests/client-boot.test.mjs tests/changelog.test.mjs`；再执行完整 typecheck、build、逐文件测试，并确认三语简介范围一致。

### R-002｜P2｜把 `locale` 加入 `inject` 使可选服务成为启动前置条件，兜底路径在真实 Cordis 调度中不可达

- 位置：[client.js:920-921](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/client.js#L920-L921)；相关兜底 [client.js:923-954](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/client.js#L923-L954)、[client.js:162-240](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/client.js#L162-L240)；测试 [tests/client-boot.test.mjs:69-75](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/tests/client-boot.test.mjs#L69-L75)、[tests/client-boot.test.mjs:175-197,268-291](https://github.com/Serg2000Mr/dsh-opencode-bridge/blob/2b8cc35ac950487f85de26c6f17761473e98255c/tests/client-boot.test.mjs#L175-L291)。
- 触发条件：Client host 提供 `slots`、但 `locale` 服务不可用（例如未注入、未启动或局部启动失败）。已安装的 DSH `0.3.0-rc.5` 正常提供 locale，因此主路径不受影响；受影响的正是原代码和新增浏览器语言回退试图容忍的降级路径。
- 实际结果：用锁文件同版本 Cordis `4.1.0` 直接探测，`inject:['slots']` 在只有 slots 时仍调用 `apply`；`inject:['slots','locale']` 在 locale 提供前 `apply` 调用次数为 0，提供后变为 1。因而 locale 缺失时设置页整体不注册，`fallbackT` 和浏览器语言选择代码没有机会运行。新增测试只直接调用 `mod.apply(ctx)`，没有经过 Cordis 的注入调度，所以仍显示“无 locale 的 apply 成功”，不能证明真实宿主会启动。
- 预期行为：保留 locale 能力为可降级依赖；当服务存在时注册三语词典并绑定，当不存在时由 `fallbackT` 继续显示浏览器语言/英文。不要因翻译功能而取消原有的模块启动兜底。
- 影响：条件不常见，但若发生，会使设置页完全消失而不是回退到现有中文/英文界面，并与 `apply()` 永不抛出失败激活的现有可靠性约束相冲突。
- 证据与根因：PR 同时宣称“locale service unavailable 时回退”，却把 `locale` 加入静态硬注入；原有注释明确说只有 `slots` 是硬依赖。探针还显示旧 `inject:['slots']` 在服务可用时仍能读取 `ctx.locale`，所以新增中 `inject` 并非读取该服务的必要条件。
- 最小修复：保留 `locale` 注册和浏览器回退逻辑，移除硬 `inject`（恢复 `['slots']`），或使用不建立硬依赖的服务获取方式；把测试改为验证 Cordis 调度下“无 locale 仍激活、有 locale 注册 `ru`”两种路径。
- 复验方法：真实 Cordis `Context`/`plugin` 测试与客户端模块加载测试，分别提供与不提供 `locale`，断言 `apply`、设置页注册和 `ru` 注册；再确认正常 DSH `locale` 服务仍绑定俄语词典。

### R-003｜P2｜缺少本 PR 的本地任务、批准规格与绑定候选的实施报告

- 位置：[docs/tasks/INDEX.md](../../../docs/tasks/INDEX.md#L5-L17) 的活动任务中没有 PR #9；仓库没有该 PR 的 `TASK.md`、`SPEC`/`PLAN` 或 `IMPLEMENTATION-00N.md`；[docs/tasks/PROTOCOL.md:8,24](../../../docs/tasks/PROTOCOL.md#L8) 要求标准任务有独立实施记录并绑定候选。
- 触发条件：尝试按本仓库任务协议核对本 PR 的批准范围、实施声明及候选版本。
- 实际结果：只有 GitHub PR 描述和 diff；PR 自述的 `pnpm typecheck`、`pnpm build`、`pnpm test` 没有本地实施报告、独立日志或候选指纹可供绑定；工作区也没有该 PR 的分支任务记录。现有 `T-0012` 是 main 上的独立文档任务，不能替代 PR #9 的需求/实施记录。
- 预期行为：由索引维护者协调任务编号，实施者在真实实施记录中写明批准依据、实际改动、基准/候选 SHA、验证命令与结果、剩余风险；不得由审查者补写。
- 影响：不影响已经读到的代码本身，但使正式验收缺少授权与可追溯依据；CI 也未执行，当前只能依赖独立审查的离线证据。
- 最小修复：由负责人给本 PR 分配协调后的任务入口，PR 作者按项目协议补真实的 `TASK` 及相应 `SPEC`/`PLAN`/`IMPLEMENTATION`（如属 lightweight，则按协议保留等价的简短记录和候选边界），并绑定 `2b8cc35` 或 rebase 后的新候选；不得把本审查报告冒充实施记录。
- 复验方法：索引、任务入口、候选 SHA 与实施报告相互一致；报告中的命令可由独立环境复核；候选改动完成后重新绑定。

## 非阻断观察

- 改动保持现有架构：只改浏览器设置模块、locale 资源和测试，不触及宿主/适配器/传输/代理实现，也未新增依赖或修改锁文件。
- 俄语词典采用与 en/zh 相同的平铺对象；`ru` 与 `zh` 的键集和 `en` 完全一致，新增的 `records` 同时补到 en/zh/ru，独立测试和打包验证均成立。
- 没有发现新的认证、网络边界、凭据处理、SQL/命令注入或存储迁移面；本次变更不改变业务数据与配置格式。
- 本次未发现需要升级为 P0/P1 的安全或数据完整性缺陷；R-001 的阻断来自与当前 main 的实际集成状态，不是对俄语本地化方案的否定。

## 结论、剩余风险与下一步建议

**结论：未通过，当前不可直接合并。** 主要理由是 R-001：针对当前 main 的三方合并产生 3 个冲突，且合并后沿用 PR 测试会留下 9 条旧文案失败断言，俄语简介也与 T-0012 的最新统一文案不一致。R-002 是启动兜底的可复现退化，建议在 rebase 时一并修复；R-003 是交付记录缺口，需由实施者补真实记录。审查通过或结论变化只适用于重新提交并复核的候选，不等于正式验收、归档、合并或发布授权。

**剩余风险/未验证：** 真实 DSH 设置页的俄语渲染、文本溢出和自然度未做 GUI/母语者审查；GitHub Actions 仍为 `action_required`，没有远程 CI 绿灯；本会话无法执行完整标准 `pnpm test` 子进程路径。已在隔离候选验证 typecheck、build、定向测试、逐文件测试和打包，具体限制见“验证记录”。

**下一步建议：** 请负责人把 PR #9、本报告及 `R-001`/`R-002`/`R-003` 交给 PR 提交者处理：先在当前 main 上 rebase 并更新测试与俄语简介，再修复 locale 注入退化、补齐真实任务与实施记录；重新绑定候选后交回独立复审。复审范围至少覆盖三方合并结果、`client.js` locale 注册与 Cordis 激活、`presentation-copy`/`client-boot`/`changelog` 测试及再次打包。
