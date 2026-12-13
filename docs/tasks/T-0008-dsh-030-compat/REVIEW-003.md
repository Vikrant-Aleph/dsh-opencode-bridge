# REVIEW-003 C3 / C4 复审

- T-0008，第 3 轮独立审查；2026-12-14（Asia/Singapore）。审查者：独立审查 Agent，只读核对候选、修复记录和验证结果；没有修改业务源码、实施报告或已安装插件。
- 复审对象：C4，`main` / HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a` 之上的未提交候选，工作区 `D:\project\opencode-free-model-dsh`。本轮没有新的源码改动；改动集中在 [FIXES](FIXES.md)、[TASK](TASK.md)、[PROGRESS](PROGRESS.md) 和 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 的追加更正。
- 历史依据：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)（`APPROVED`）、[REVIEW-001](REVIEW-001.md)、[REVIEW-002](REVIEW-002.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)、[IMPLEMENTATION-002](IMPLEMENTATION-002.md)、[IMPLEMENTATION-003](IMPLEMENTATION-003.md)、[FIXES](FIXES.md)。
- 结论：**有条件通过。** 所有本轮要求复审的 `FIXED_PENDING_REVIEW` 项均通过代码、测试或任务门禁核对；R-010、R-011 已按任务记录接受为残余风险；R-012 是明确的合并/发布前文档门禁；R-002、R-009 仍是最终验收前的未关闭项。**本轮审查循环可以结束，但不能据此进入最终验收、合并或发布。**

## 候选与变更边界

- Git：`main`，HEAD `1adc9819…`；候选仍未提交、未暂存，共 26 个状态条目；C4 tarball SHA-256 仍为 `583145a2…`，安装后的 `lib/title-gate.js` 仍为 `2df43bdc…`，与本地构建一致。
- 相对 REVIEW-002 没有源码或测试改动：`src/adapter.ts` `91b0bdd5…`、`src/title-gate.ts` `1821d75b…`、`src/index.ts` `dc85dd05…`、`src/scoped-code-mode.ts` `ae7f161c…`、`tests/scoped-code-mode-host.mjs` `00b919a1…`、两个标题测试的哈希均未变化。
- [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 只在末尾追加了日期更正，说明 `tests/scoped-code-mode-host.mjs` 已由 TEST-003 扩充为 `00b919a1…`；历史指纹保留，符合“不覆盖历史报告”的约定。
- [TASK](TASK.md) 已指向 C4/REVIEW-002，并记录 R-010/R-011 的残余风险接受、R-012 发布门禁、R-014 手工复跑门禁和 R-015 的 T-0007 边界；[PROGRESS](PROGRESS.md) 的下一步已从 C3 改为 R-010 至 R-015。
- 公开 README/TECHNICAL/CHANGELOG 没有更新；这是 R-012 的既定延期，不是本轮新遗漏。

## 独立验证

环境：Windows x64，项目自带 Node `v24.22.3`、pnpm `11.28.5`。依赖沿用现有 `node_modules`；没有访问真实上游、真实 Desktop，也没有重装 profile。

| 检查 | 结果 |
|---|---|
| `pnpm typecheck` | 退出码 0。 |
| `pnpm test` | 退出码 0；593 项，592 通过、1 跳过、0 失败。 |
| 隔离临时副本 `pnpm build` | 退出码 0；`title-gate.js`、`adapter.js`、`index.js`、`scoped-code-mode.js` 与工作区 `lib/` 同哈希。临时目录的 junction 仍触发 pnpm 的 `ERR_PNPM_UNSAFE_MODULES_DIR` 警告，构建本身未中止。 |
| C3 的 0.3.0-rc.1 夹具：`tsc` + `node --test tests/scoped-code-mode-host.mjs` | 退出码 0；1/1 通过。 |
| C4 源码装入同一 0.3 夹具后复跑 | 退出码 0；1/1 通过。 |
| `git diff --check` | 退出码 0。 |
| R-010 行为复现 | 当前 `lib/title-gate.js` 在 `turn/start`、`turn/end(error)` 后调用 `wait` 仍返回 `true`；这与接受 best-effort 的记录一致，说明它不是已修复项。 |
| C4 安装文件 | tarball 与安装目录的 `title-gate.js` 均匹配报告；没有新构建差异。 |

## 逐项复验

| ID | 原首轮/级别 | 复审结论 | 证据与说明 |
|---|---|---|---|
| R-001 | 001 / P2 | `VERIFIED` | [index.ts](../../../src/index.ts) 在 scoped 宿主上等待 `agents` 与 `workingDirectory` 后再创建；`catalog-lifecycle` 测试覆盖不提前 `get` 和卸载回收。0.3 夹具直接覆盖创建后的运行路径。真实 Desktop 的时序不在本轮范围。 |
| R-002 | 001 / P2 | `OPEN` | 包装条目仍无法匹配宿主按原始程序定义做的状态丢失提醒。代码没有改动；仍需真实 Desktop 复验前处理，或由用户明确接受。 |
| R-003 | 001 / P3 | `VERIFIED` | C2/C3/C4 源码指纹匹配；测试哈希更正已追加在 IMPLEMENTATION-002 末尾，当前文件为 `00b919a1…`。 |
| R-004 | 001 / P3 | `DEFERRED` | 仍只验证 0.3.0-rc.1 与锁定的旧版；过渡版本未宣称兼容，记录充分。 |
| R-005 | 001 / P3 | `VERIFIED` | 销毁后 `track`、`agent/disposed`、`session/event` 和 `tools/change` 路径均提前返回；没有针对真实 Desktop“已入队未执行”竞争的测试，但代码路径已封住。 |
| R-006 | 001 / P2 | `VERIFIED` | 完整提示词覆盖时不声明桥接 `execute`，保留宿主直连工具并丢弃未授予调用；0.3 夹具断言通过。 |
| R-007 | 001 / P3 | `CONFIRMED` | 非 Agent 工具目录仍可列出 `execute` 名称；这是宿主语义，未改全局目录。P3 可进入后续待办。 |
| R-008 | 001 / P3 | `VERIFIED` | 旧测试只覆盖缺服务回退，0.3 仍需手工夹具；R-014 已把手工复跑列为发布门禁，测试范围不再含糊。 |
| R-009 | 001 / P2 | `CONFIRMED` | 参数形状、错误 Agent、嵌套 guard 已验证；真实 PTC worker 的取消、审批和持久状态仍未验证。按 SPEC-001 属于本轮范围外，但仍是最终验收/真实 Desktop 前的事项。 |
| R-010 | 002 / P2 | `DEFERRED` | 属实，未改代码。TASK/FIXES 记录用户于 2026-12-14 00:31 选择接受 best-effort；已排队等待的请求仍会在失败轮次跳过，只有极端迟到时序可能多发一次标题请求。任务记录是本会话可核对的授权依据；若记录有误，应重开本项。 |
| R-011 | 002 / P2 | `DEFERRED` | 属实，未改代码。标题 provider 默认 `timeoutMs: 60000`，等待回复也计入；用户已按任务记录接受“长轮次可能没有标题”。解除条件仍是提高标题超时或由宿主改变 deadline 起点。 |
| R-012 | 002 / P2 | `DEFERRED` | 未修复：公开文档仍写 0.2.3-alpha.3 起 Code Mode 关闭、需使用旧版；TASK 已把它写成合并/发布前门禁。它不是本轮审查循环的代码阻断项，但未更新前不得合并或发布。 |
| R-013 | 002 / P3 | `VERIFIED` | [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 已追加日期更正，当前测试哈希为 `00b919a1…`；TASK 指向 C4/REVIEW-002，PROGRESS 的下一步已改为 R-010 至 R-015。历史指纹保留，修复方式符合约定。 |
| R-014 | 002 / P3 | `VERIFIED` | 0.3 集成测试仍不在默认 `pnpm test`/CI；TASK 的发布前门禁已要求手工复跑并记录，这是原发现允许的替代处理。自动化缺口保留为后续任务。 |
| R-015 | 002 / P3 | `VERIFIED` | TASK 已明确“T-0008 的审查不覆盖 T-0007 的独立验收”，T-0007 仍为 `IN_REVIEW`。边界清楚，不能据此把 T-0007 标记为已验收。 |

## 新问题与回归

- 本轮没有新的业务源码改动，也没有发现新的代码缺陷；没有分配新的 R ID。
- `IMPLEMENTATION-002` 头部仍保留“C3 未独立复审”的历史表述，末尾只追加了指纹更正。独立审查结论已经由 [REVIEW-002](REVIEW-002.md) 和本报告承载，历史文本不覆盖；这不是代码或验收阻断项。
- 0.3 自动化缺口、T-0007 独立审查、R-002 状态提醒和 R-009 真实 PTC 验证仍是未关闭事项，沿用原 ID，不另建新号。

## 未验证与剩余风险

- 真实 Desktop 的 C4 标题时序、失败轮次零请求和长回复超时仍没有结构化日志；用户接受的是 best-effort，不是已修复。
- 真实 Node PTC worker 的沙箱、审批、取消、超时、持久状态和远程宿主边界仍未验证；SPEC-001 将其排除在本轮验收外。
- 上游 429 和免费对话仍未解决，本轮不宣称恢复。
- R-002 状态丢失提醒仍未处理；R-009 真实 PTC 仍未验证。两项是最终验收/真实 Desktop 的前置条件，不是本轮 `FIXED_PENDING_REVIEW` 项。
- R-012 公开文档仍未更新；合并/发布前必须完成中英文更新和链接/版本/双语检查。
- 本轮没有重跑 `pnpm install --frozen-lockfile`，也没有重跑真实插件管理器安装；依赖和已安装 C4 沿用现状。

## 结论

**总体：有条件通过。**

- 本轮要求的 `FIXED_PENDING_REVIEW` 项 R-001、R-003、R-005、R-006、R-008、R-013、R-014、R-015 均有真实代码、测试、构建或任务门禁证据，可以标记 `VERIFIED`；R-010、R-011 按任务记录接受为 `DEFERRED`；R-012 仍为 `DEFERRED` 发布门禁。
- **本轮审查循环可以结束**：当前候选不需要因本轮复审再做代码修改，也没有新的 P0/P1。
- **不能据此进入最终验收、合并或发布**：R-012 文档未更新；R-002、R-009 未关闭；真实 Desktop/PTC、上游 429 仍未验证。R-010/R-011 的用户接受记录来自 TASK/FIXES，若该记录有误应重开。

建议下一步只做一件事：由负责人确认 R-002、R-009 的最终处置（修复、真实环境验证或明确接受），并在合并/发布前完成 R-012 文档门禁；材料用本报告、[FIXES](FIXES.md)、[TASK](TASK.md) 和当前 C4 工作区。审查者不代为修改代码、文档或发布。
