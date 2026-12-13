# REVIEW-002 C3 / C4 独立审查

- T-0008，第 2 轮独立审查；2026-12-13（Asia/Singapore）。审查者：独立审查 Agent，只读核对候选，没有修改业务源码、实施报告、台账、profile 或已安装插件。
- 适用候选：C4，`main` / HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a` 之上的未提交改动，工作区 `D:\project\opencode-free-model-dsh`。C3 是 C4 的直接前序；C2 只用于理解 [REVIEW-001](REVIEW-001.md) 的历史结论。
- 依据：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)（均 `APPROVED`，版本 001）、[TASK](TASK.md)、[PROGRESS](PROGRESS.md)、[FIXES](FIXES.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)、[IMPLEMENTATION-002](IMPLEMENTATION-002.md)、[IMPLEMENTATION-003](IMPLEMENTATION-003.md)、[TEST-001](TEST-001.md)、[TEST-002](TEST-002.md)、[TEST-003](TEST-003.md)。
- 结论：**有条件通过**。C3 在批准的离线/合成范围内满足 AC-001 至 AC-005，未发现 P0 或 P1 级代码缺陷；C4 的正常路径已实现并通过单测、构建和安装文件核对，但失败轮次零标题请求、长轮次标题、公开文档和记录一致性仍带条件。本结论不表示已验收、已合并或可发布，也不表示免费对话已恢复。

## 候选与证据边界

- Git：分支 `main`，HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a`，`origin/main` 无本地领先提交；候选全部未提交、未暂存，共 26 个状态条目。
- 本次受审的未提交源码：[adapter.ts](../../../src/adapter.ts)、[code-mode.ts](../../../src/code-mode.ts)、[image-input.ts](../../../src/image-input.ts)、[index.ts](../../../src/index.ts)、新增的 [scoped-code-mode.ts](../../../src/scoped-code-mode.ts) 与 [title-gate.ts](../../../src/title-gate.ts)。
- 受审的专项测试：[scoped-code-mode-host.mjs](../../../tests/scoped-code-mode-host.mjs)、[title-gate.test.mjs](../../../tests/title-gate.test.mjs)、[title-deferral.test.mjs](../../../tests/title-deferral.test.mjs)、[code-mode-optional-ptc.test.mjs](../../../tests/code-mode-optional-ptc.test.mjs) 及两个 helper；此外核对了 `catalog-lifecycle`、`code-mode`、`image-input`、`official-cooldown-policy` 的改动。
- `AGENTS.md`、公开 README/TECHNICAL/CHANGELOG 的未提交差异属于用户既有工作或 T-0007 文档，不并入 C4 源码指纹；[T-0007 任务记录](../T-0007-optional-ptc-load/TASK.md) 也未提交。
- C4 安装包：[dsh-opencode-bridge-1.3.1.tgz](../../../artifacts/desktop-c4-c634de1a/dsh-opencode-bridge-1.3.1.tgz)，SHA-256 `583145a253999299279ef017a256c1f3025b7dc839228f7048c9f14c72aa9bcc`，与 IMPLEMENTATION-003 一致。桌面 profile 的 `dsh-opencode-bridge` 来源指向该包；安装目录的 `lib/title-gate.js` 为 `2df43bdc…`，`lib/adapter.js` 为 `9344637b…`，`lib/index.js` 为 `58c99aea…`，均与本地构建一致。
- C3 安装包：[dsh-opencode-bridge-1.3.1.tgz](../../../artifacts/desktop-c3-b41f82dc/dsh-opencode-bridge-1.3.1.tgz)，SHA-256 `92858b9f32ff017aae854a429340638c75d909d0e9f7679d2447d27d76da7ffa`，与 TEST-001 一致。桌面当前来源已换成 C4，C3 只作为历史候选。
- 工作区源码指纹与报告核对：C4 的 `src/title-gate.ts`、`src/adapter.ts`、`src/index.ts`、两个标题测试均与 IMPLEMENTATION-003 一致；C3 的 `src/adapter.ts`、`src/index.ts`、`src/scoped-code-mode.ts`、`tests/code-mode.test.mjs`、`tests/catalog-lifecycle.test.mjs` 与 IMPLEMENTATION-002 一致。`tests/scoped-code-mode-host.mjs` 当前为 `00b919a1…`，IMPLEMENTATION-002 记录的是 `1869cc0a…`；[TEST-003](TEST-003.md) 记录过这次测试更新，但实施报告本身没有随之更新，列为 R-013。
- 本次审查没有读取用户会话正文、请求体或凭据；没有调用真实上游，没有重装插件，没有修改桌面 profile 或已安装包。插件管理器的操作日志不可读，安装激活状态只核对到 profile 清单、包来源和文件指纹，未独立复核 `application: applied`。

## 独立验证

环境为 Windows x64，项目自带 Node `v24.22.3`、pnpm `11.28.5`；实施报告记录的是 Node `v24.21.0`，版本差异未影响本轮命令。依赖沿用现有 `node_modules`，没有重跑 `pnpm install --frozen-lockfile`。

| 命令或检查 | 结果 |
|---|---|
| `pnpm typecheck` | 退出码 0。 |
| `pnpm test` | 退出码 0；593 项，592 通过、1 跳过、0 失败。包含标题 12 项、C3 注入与旧版回退测试。 |
| 隔离临时副本执行 `pnpm build` | 退出码 0；脚本先 `clean` 后 `tsc`。临时目录使用 junction 指向工作区依赖，pnpm 报 `ERR_PNPM_UNSAFE_MODULES_DIR` 警告但未中止构建；生成的 `title-gate.js`、`adapter.js`、`index.js`、`scoped-code-mode.js` 与工作区 `lib/` 逐一同哈希。 |
| 工作区 `tsc -p tsconfig.json --outDir <临时目录>` | 退出码 0；关键模块与 `lib/` 同哈希，证明当前 `lib/` 不是旧构建。 |
| C3 的 0.3.0-rc.1 隔离夹具（`C:\Users\Vikrant\AppData\Local\Temp\dsh-issue6-work\compat030`）：`tsc` 后运行 `node --test tests/scoped-code-mode-host.mjs` | 退出码 0；1/1 通过。夹具使用正式 0.3 注册表、真实 `ToolsService`/`SystemPrompt`/Cordis，模型和 PTC 运行时为夹具。 |
| 同一 0.3 夹具的副本装入 C4 源码（`C:\Users\Vikrant\AppData\Local\Temp\dsh-c4-030-review`），重新 `tsc` 和运行同一测试 | 退出码 0；1/1 通过。C4 的标题改动没有破坏 0.3 编译和 Code Mode 集成测试。 |
| `git diff --check` | 退出码 0，没有空白错误。 |
| 指纹核对 | C4 源码、C4 tarball、安装后文件均匹配报告；C3 源码匹配，C3 专项测试指纹过期见 R-013。 |

新增的 0.3 集成测试覆盖了初始 Agent、后创建 Agent、其他 provider 的子 Agent、原生 PTC 根、模型切换、工具撤回、重复参数、错误 Agent/步骤、并行 Agent、完整提示词覆盖、同名非桥接 `execute`、卸载回收。它没有覆盖真实 Node PTC worker、真实审批/取消、持久状态和桌面加载器；SPEC-001 已把这些列在本轮范围外，但不能由本测试推出它们可用。

## 验收矩阵

| 验收项 | 结论 | 证据与限制 |
|---|---|---|
| AC-001 普通会话首次步骤有 `execute`，其他 provider 的子 Agent 不继承 | 通过（离线） | 0.3 夹具的 `capture(a)` 含 `execute`，`capture(b)` 不含；C3 实机日志的 9 个声明和 85 KB 系统提示也符合 Code Mode 轮廓，但该日志不是独立复跑。 |
| AC-002 模型切换、Agent 销毁、插件卸载撤下工具；既有 PTC 根不被替换；非 Agent 目录仅列名 | 通过（离线） | 切换、销毁、卸载、原生根、PTC 替换、限制 lift 均有断言；卸载后的可调用性通过 `plugin.dispose()` 验证。非 Agent 目录可列名是已确认的宿主语义，见 R-007。 |
| AC-003 `execute` 只访问当前步骤且仍可见的工具；`skill`/`subagent` 直连；嵌套调用走 guard | 通过（离线）；审批/取消待实机 | 步骤声明、实时 `get` 同一性、撤回/替换、额外参数拒绝、guard 均有断言；测试没有真实审批弹窗、真实 worker 取消或持久状态。 |
| AC-004 并行 Agent 绑定不串线；两字段 `execute`；同名非桥接工具不触发 Code Mode | 通过（离线） | 并行执行断言了各自工具集；适配器线体断言了 `execute` 参数仅为 `code`、`description`，且同名外部 `execute` 不选 Code Mode。 |
| AC-005 旧版冻结依赖回归；缺可选执行器仍可导入；新版在隔离目录用正式注册表验证 | 通过（离线）；未进入默认 CI | 全量旧版测试通过；缺执行器导入测试通过；0.3 夹具通过。0.3 测试仍不在 `pnpm test` 和 CI 中，见 R-014。 |
| C4 用户要求：回复结束后生成标题；失败或取消不发送；保留默认标题 | 部分通过，带条件 | 单测和适配器路径成立；真实标题服务时序没有结构化证据。失败轮次后的迟到请求可被放行，见 R-010；长轮次会耗尽标题超时，见 R-011。 |

## 发现

### R-010 [P2] 失败轮次后的迟到自动标题仍会被放行

- 位置：[title-gate.ts](../../../src/title-gate.ts) 的 `wait`/`settle`（约 99-139 行），[adapter.ts](../../../src/adapter.ts) 的标题询问（约 241-251 行）。
- 触发条件：标题服务在 `request/header` 创建自动标题后，先执行 `prepareCall`，再进入 `call.stream`。如果主轮次在这两步之间以失败或取消结束，`turn/end` 已把该会话的 `state.running` 置为 `false`；标题请求随后进入 `wait`，看到没有运行中的轮次，直接返回 `true`。
- 实际结果：审查时用当前 `lib/title-gate.js` 复现：先发 `turn/start`，再发 `turn/end`（`reason.kind = 'error'`），之后调用 `gate.wait('s')` 返回 `true`。因此闸门无法保证“失败轮次没有标题请求”；它只保证“失败发生时已经排队等待的请求被拒绝”。
- 预期行为：失败或取消轮次的自动标题不发送；手动刷新在没有运行轮次时仍可发送。两者在适配器层都表现为 `purpose: 'session-title'`，当前无法区分。
- 影响：失败轮次仍可能多花一次上游标题请求，并且可能在失败后写入标题；这与 IMPLEMENTATION-003 第 8 行的“失败或取消时保留已有默认标题，不再补发请求”不一致。标题服务在创建调用时就开始计时，迟到请求留下的生成预算也更少。
- 证据：上述独立脚本输出；已安装的 0.3.0-rc.1 标题执行模块在 `for await (const chunk of call.stream(options))` 之前 `await ctx.llm.prepareCall(...)`，见本机 `app.asar` 中 `@deepseek-ai/dsh-session-title-llm` 的实现；现有 [title-deferral.test.mjs](../../../tests/title-deferral.test.mjs) 只覆盖“闸门返回 false 时不发 fetch”，没有覆盖迟到请求。
- 根因线索：闸门只有当前会话的 `running` 布尔值，没有请求所属的 turn、该 turn 的结果，也没有自动/手动标记；因此无法把失败结果应用到迟到请求。
- 最小修复建议：让标题询问绑定发起时的轮次状态，或在闸门记录最后一次 turn 的结果并要求自动标题只在成功后放行；如果宿主无法提供自动/手动标记，就在标题服务层拦截，或明确把该行为降级为 best-effort 并由有权用户接受。不要用固定时间窗猜测，否则会误伤手动刷新。
- 复验方法：构造“自动标题在失败 `turn/end` 之后才到达 adapter”的时序测试，断言 fetch 次数为 0；同一测试中验证失败后的手动刷新仍会发送。还需要在真实标题服务上跑一次成功/失败/取消对照。

### R-011 [P2] 标题等待消耗标题服务的端到端超时，长轮次没有标题

- 位置：[title-gate.ts](../../../src/title-gate.ts) 的 `wait`（99-139 行），[adapter.ts](../../../src/adapter.ts) 的标题询问（241-251 行）。
- 触发条件：主轮次持续时间超过标题 provider 的 `timeoutMs`。本机 0.3.0-rc.1 的标题 bundle 默认值是 60000 毫秒，桌面 profile 没有覆盖标题超时；带多步工具调用的回复很容易超过这个时间。
- 实际结果：标题服务在创建调用时就开始计时，闸门等待回复也计入同一预算；超时信号触发后 `wait` 返回 `false`，适配器抛出 `TITLE_SKIPPED`，默认标题保留，回复完成后也不会再有标题。
- 预期行为：回复完成后仍能生成标题，或至少把“长回复没有标题”作为明确的可配置限制，而不是隐含行为。
- 影响：长轮次的标题会消失；用户看到的不是“延迟生成”，而是“没有生成”。IMPLEMENTATION-003 第 18 行已经记录这一点，但报告没有给出配置建议或验收条件。
- 证据：上述代码路径；本机标题 bundle 默认配置；[IMPLEMENTATION-003](IMPLEMENTATION-003.md) 第 18 行。
- 根因线索：闸门位于标题服务已经创建 deadline 之后，插件没有独立的等待预算，也不能延长宿主标题超时。
- 最小修复建议：优先在标题 provider 配置中提高 `timeoutMs`，或在标题服务层把 deadline 的起点移到轮次结束后；如果两种都不可行，至少在 README/配置说明和验收条件中写明“长轮次可能无标题”，并由用户确认接受。
- 复验方法：用超过标题超时的模拟轮次验证标题缺失；调高 `timeoutMs` 后验证标题生成；在真实 Desktop 上取一次长回复的标题时序。

### R-012 [P2] 公开文档仍称 0.2.3-alpha.3 起 Code Mode 关闭，与 C3/C4 候选相反

- 位置：[README.md](../../../README.md) 第 163 行、[TECHNICAL.md](../../../TECHNICAL.md) 第 38 和 172 行、[CHANGELOG.md](../../../CHANGELOG.md) 第 11 行；英文 README/TECHNICAL/CHANGELOG 有对应文字。
- 触发条件：用户按公开文档判断 0.3.0-rc.1 上的行为，或从当前候选构建发布包。
- 实际结果：文档写着“DSH 0.2.3-alpha.3 起……Code Mode 关闭，免费模型退回直接声明”“迁移到新注册表另立工作”“迁移到新注册表前，请使用仍提供该执行器包的 DSH 版本”；TECHNICAL 第 172 行仍把执行侧描述为 `PtcExecutor` + 借用 `toolSet` 的旧路径。当前 C3 已实现 `PtcToolRegistry`/`AgentToolRegistry` 的 scoped Code Mode，C3 实机日志也出现 Code Mode 的工具轮廓。
- 预期行为：公开说明与当前候选一致，或明确标注该段仍是 T-0007/C1 时的状态、等待 C3 文档更新；英文和中文同步。
- 影响：用户会被引导回旧 DSH 版本，或以为 0.3 上根本没有 Code Mode；技术文档对当前实现路径的描述也不准确。这是发布文档的一致性问题，不是运行时代码缺陷。
- 证据：上述文档行；C3 的 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 与 [TEST-002](TEST-002.md) 中的 9 个声明/85 KB 系统提示；本机已安装 C4 包。
- 根因线索：这些段落是 T-0007 的 C1 文档，C3 没有同步更新；C4 报告又按用户要求把公开文档整体推迟，导致 C3 的迁移状态也一起被留旧。
- 最小修复建议：在合并或发布前更新 README/TECHNICAL/CHANGELOG 的中英文，至少把“Code Mode 关闭”改成“在 0.3.0-rc.1 上按 scoped registry 启用，旧版本走回退”；如果用户要求所有公开文档等到 C4 标题特性确认后再写，就在任务记录里写明这是显式延期，并把它列为发布前门禁。
- 复验方法：文档链接测试、双语一致性检查，以及按 README 描述在 0.3.0-rc.1 上确认实际路径。

### R-013 [P3] 实施报告和进度记录已落后于当前候选

- 位置：[IMPLEMENTATION-002](IMPLEMENTATION-002.md) 第 30 行的测试指纹 `1869cc0a…` 与当前 [scoped-code-mode-host.mjs](../../../tests/scoped-code-mode-host.mjs) 的 `00b919a1…` 不一致。[TEST-003](TEST-003.md) 第 24 行记录了这次测试更新，但 IMPLEMENTATION-002 没有注明。[PROGRESS](PROGRESS.md) 第 61 行仍写“C3 待独立复验”，第 57 行仍写 C3 已替换日常 profile；[TASK](TASK.md) 第 14 行也只列 C2/C3 审查状态。
- 触发条件：接手者按 PROGRESS 的“下一步”或按 IMPLEMENTATION-002 的指纹恢复候选。
- 实际结果：测试文件已经更新，报告仍指向旧文件；C4 已是当前候选，但进度下一步仍停留在 C3。
- 预期行为：当前实施报告的测试指纹与实际候选一致，进度明确指向 C4/REVIEW-002。
- 影响：交接和复审可能绑定错误测试；不会改变运行时代码，但会降低证据可追溯性。
- 根因线索：TEST-003 只更新测试和记录，后续 C4 报告补充了标题，但没有回写 IMPLEMENTATION-002 和 PROGRESS 的下一动作。
- 最小修复建议：由主开发在复审后更新 IMPLEMENTATION-002 的测试指纹说明（或明确 TEST-003 覆盖），并把 PROGRESS 的下一步改成 C4/复审；不要由审查者代写。
- 复验方法：逐项核对报告指纹与工作区文件；检查 PROGRESS 的下一步和 TASK 的审查指针。

### R-014 [P3] 0.3 集成测试仍未进入默认测试或 CI

- 位置：[package.json](../../../package.json) 第 32 行的 `node --test tests/*.test.mjs`，以及 [scoped-code-mode-host.mjs](../../../tests/scoped-code-mode-host.mjs)。
- 触发条件：后续改动破坏 0.3 scoped registry、适配器 SDK 或工具声明。
- 实际结果：`pnpm test` 不会执行该文件；它需要单独的 0.3 依赖夹具和 `tsc`，仍靠手工复跑。FIXES 的 R-008 已记录“不修改默认依赖或 CI”。
- 预期行为：至少有一个可重复的 CI/发布门禁执行 0.3 夹具，或明确把“手工运行 0.3 集成测试”写入发布检查表。
- 影响：本项目的主要兼容目标没有自动回归保护；未来改动可能在全量旧版测试通过时仍破坏 0.3。
- 根因线索：默认锁文件是 0.2.2，0.3 夹具需要独立目录；当前选择是手工验证。
- 最小修复建议：增加独立 CI job 或脚本，使用固定 0.3.0-rc.1 包和隔离目录，不改变发布依赖；如果暂时不做，至少在任务记录和发布清单中列为必跑项。
- 复验方法：在干净环境执行该 CI job 或清单；确认失败会阻止合并/发布。

### R-015 [P3] 前置 T-0007 仍无独立审查

- 位置：[T-0007 TASK](../T-0007-optional-ptc-load/TASK.md) 和 [T-0007 PROGRESS](../T-0007-optional-ptc-load/PROGRESS.md)；[T-0008 TASK](TASK.md) 第 4 行把 T-0007 列为前置。
- 触发条件：把 T-0008 的通过结论用于 T-0007 或整体集成。
- 实际结果：T-0007 生命周期为 `IN_REVIEW`，记录明确“未独立审查”；C3 继承并扩展了它的可选导入修复。本轮审查覆盖了集成后的实际代码和回归，但没有逐项重做 T-0007 的独立验收。
- 预期行为：前置任务的独立审查完成，或在 T-0008 记录中明确“T-0008 的通过不覆盖 T-0007 的验收”。
- 影响：流程和证据归属；不影响本轮已核对的运行路径，但不能据此把 T-0007 标记为已验收。
- 根因线索：T-0007 与 T-0008 在同一工作区连续实施，T-0007 未单独送审。
- 最小修复建议：由负责人决定单独补 T-0007 审查，或在 T-0008 验收记录中明确边界；不要把 T-0008 的审查当作 T-0007 的替代。
- 复验方法：检查 T-0007 的审查记录和 T-0008 的适用范围声明。

## 既有问题复核

以下只核对实际代码、测试和候选，不改写 [FIXES](FIXES.md) 的台账状态。

| ID | 台账状态 | 本轮核对 |
|---|---|---|
| R-001 | `FIXED_PENDING_REVIEW` | 代码已等待 `agents`/`workingDirectory` 后再创建；新增 `catalog-lifecycle` 测试验证不提前调用 `get` 和卸载回收。测试没有覆盖服务真正到位后的创建，运行路径由 0.3 夹具覆盖。 |
| R-002 | `OPEN` | 未修复；包装条目仍无法匹配宿主按原始程序定义做的状态丢失提醒。 |
| R-003 | `FIXED_PENDING_REVIEW` | C2 源码指纹已核对；C3/C4 源码指纹匹配。测试文件指纹过期见 R-013。 |
| R-004 | `DEFERRED` | 仍只验证 0.3.0-rc.1 与项目锁定的旧版，过渡版本未宣称兼容。 |
| R-005 | `FIXED_PENDING_REVIEW` | 销毁后生命周期回调提前返回；没有针对“已入队但尚未执行”的真实调度测试。 |
| R-006 | `FIXED_PENDING_REVIEW` | 完整提示词覆盖下不声明桥接 `execute`，保留宿主直连工具并丢弃未授予调用；0.3 夹具断言通过。 |
| R-007 | `CONFIRMED` | 非 Agent 工具目录仍可列出 `execute` 名称；这是宿主语义，未获授权改全局目录。 |
| R-008 | `FIXED_PENDING_REVIEW` | 旧测试只覆盖缺服务回退；0.3 仍是手工隔离测试，见 R-014。 |
| R-009 | `CONFIRMED` | 参数形状、错误 Agent、嵌套 guard 已验证；真实 PTC worker 的取消、审批和持久状态仍未验证。 |

## 未验证事项与剩余风险

- 真实 Desktop 的 C4 加载、插件激活和标题时序没有独立复核。C4 包文件与 profile 来源一致，但插件管理器日志不可读，用户“标题似乎修好”只是观察，不是结构化时序证据。
- 真实 Node PTC worker 的沙箱、审批、取消、超时、持久状态和远程宿主边界没有测试；当前 0.3 夹具的 PTC 运行时是假的。SPEC-001 把这一层排除在本轮外，因此不能从本轮 AC 通过推出真实 `execute` 可用。
- 上游 429 和免费对话仍未知。[TEST-002](TEST-002.md) / [TEST-003](TEST-003.md) 已排除若干本地假设，但没有修复；本轮不宣称免费对话恢复。
- R-011 的长轮次标题、R-010 的迟到自动标题都需要真实标题服务时序；目前没有看到失败轮次零请求或长回复标题的日志证据。
- C4 的标题闸门不能区分自动和手动刷新：手动刷新在运行中的轮次里也会等待，并可能被同一超时跳过；IMPLEMENTATION-003 第 12 行“手动刷新标题不受影响”只在没有运行轮次时成立。
- C4 的标题门在 0.2.2 上也会被调用（只要宿主的 `session/event` 可用）；旧版全量测试没有标题服务时序用例，无法确认旧版标题是否会被延迟或跳过。C4 报告只声明 0.3 的桌面观察，没有覆盖这一点。
- 没有重跑 `pnpm install --frozen-lockfile`，没有重跑真实 `pnpm pack`/插件管理器安装；本轮依赖现有 `node_modules`，构建和 tarball 文件指纹已核对。
- T-0007 仍无独立审查；0.2.3-alpha 过渡版本未验证；C2 历史“同测试在 C2 上失败”的对照没有重复执行。

## 结论与条件

**总体：有条件通过。**

- C3 在 [SPEC-001](SPEC-001.md) 的离线/合成范围内满足 AC-001 至 AC-005；我未发现 P0/P1 代码缺陷，0.3 夹具、旧版全量测试和构建都可以重复。
- C4 的正常路径、安装文件和单测成立，但“失败轮次零标题请求”和“长轮次仍有标题”没有结构化证据；R-010、R-011 是行为条件，R-012 是合并/发布前的文档门禁，R-013 至 R-015 是记录和工程条件。
- 本结论不授权合并、推送、发布或重装 profile；也不把 C3 的离线结论扩展为真实 Desktop/PTC/免费对话结论。

建议的处理顺序：

1. 先由主开发复核 R-010、R-011。能修则补真实标题服务时序测试；暂不能修则由有权用户明确接受“迟到自动标题可能发送”和“长轮次可能没有标题”，并写入验收记录。
2. 合并/发布前处理 R-012，更新中英文公开文档，至少让 Code Mode 状态与当前候选一致；如果用户要求继续延期，必须在任务记录中写成显式发布门禁。
3. 关闭前更新 R-013 的报告和进度，处理 R-014 的 0.3 自动门禁，并由负责人决定 R-015 的 T-0007 边界。
4. 真实 Desktop/PTC 与上游 429 作为剩余风险保留；在取得真实环境证据前，不宣称免费对话恢复。

复审范围：R-010、R-011 的时序与超时行为，R-012 的文档一致性，R-013 至 R-015 的记录/门禁；复审时重跑 `pnpm typecheck`、`pnpm test`、0.3 夹具测试和构建指纹，并优先补真实标题服务与真实 PTC worker 的证据。
