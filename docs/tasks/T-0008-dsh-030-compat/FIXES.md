# T-0008 审查问题台账

- 当前候选：C4 / 发布候选 `1.4.0`（未提交），`main` / HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a`；已按用户批准安装到 `desktop`，用户 2026-12-14 授权发布 `1.4.0`。
- 来源：[REVIEW-001](REVIEW-001.md)（C2）、[REVIEW-002](REVIEW-002.md)（C3/C4，有条件通过）与 [REVIEW-003](REVIEW-003.md)（复审，有条件通过）。原始审查报告和实施报告保持原样；本台账只维护当前状态与后续证据。
- 状态：`OPEN`、`CONFIRMED`、`FIXED_PENDING_REVIEW`、`VERIFIED`、`REJECTED`、`DEFERRED`。主开发不自行标 `VERIFIED`。
- 本轮只处理审查后记录与发布门禁；R-010、R-011 的行为取舍已由有权用户于 2026-12-14 00:31（Asia/Singapore）明确选择接受，未改运行时代码，因此没有新的实施报告。

## REVIEW-001（C2）历史项

| ID | 首轮/级别 | 状态 | 核实、修改与证据 |
|---|---|---|---|
| R-001 | 001 / P2 | `VERIFIED` | 新版子注入等待 `agents` 和工作目录服务；`catalog-lifecycle` 测试核对不提前 `get`、卸载回收。运行路径由 0.3 夹具覆盖；REVIEW-003 确认。服务真正到位后的创建仍未单独测试。 |
| R-002 | 001 / P2 | `OPEN` | 包装条目仍不匹配宿主按原始程序定义做的状态丢失提醒。未获授权改私有身份；真实 Desktop 复验前需处理或由用户接受。REVIEW-003 维持 OPEN，列入最终验收条件。 |
| R-003 | 001 / P3 | `VERIFIED` | C2 指纹已核对；C3/C4 源码指纹匹配；REVIEW-003 复核测试哈希更正。 |
| R-004 | 001 / P3 | `DEFERRED` | 只验证 0.3.0-rc.1 与锁定的旧版；过渡版本未宣称兼容。 |
| R-005 | 001 / P3 | `VERIFIED` | 销毁后的生命周期回调提前返回；REVIEW-003 复核代码路径。未调度真实 Desktop 的“已入队未执行”竞争。 |
| R-006 | 001 / P2 | `VERIFIED` | 完整提示词覆盖时不声明桥接 `execute`，保留宿主直连工具并丢弃未授予调用；0.3 夹具断言通过。 |
| R-007 | 001 / P3 | `CONFIRMED` | 非 Agent 工具目录仍可列出 `execute` 名称；这是宿主语义，未改全局目录。P3 后续待办。 |
| R-008 | 001 / P3 | `VERIFIED` | 旧测试只覆盖缺服务回退；0.3 仍为手工隔离测试，R-014 将其列为发布门禁。REVIEW-003 确认范围已明确。 |
| R-009 | 001 / P2 | `CONFIRMED` | 参数形状、错误 Agent、嵌套 guard 已验证；真实 PTC worker 的取消、审批和持久状态未验证。REVIEW-003 维持 CONFIRMED，列入最终验收条件。 |

## REVIEW-002（C3/C4）项

| ID | 首轮/级别 | 状态 | 核实、修改与证据 |
|---|---|---|---|
| R-010 | 002 / P2 | `DEFERRED` | **属实，已由用户接受为 best-effort。** 标题请求在宿主端先经 `prepareCall`，再进入适配器；如果主轮次在这段窗口内失败/取消，`turn/end` 已把 `running` 置为 false，随后到达的迟到标题请求会直接放行。复现：`turn/start`、`turn/end(error)` 后 `gate.wait('s')` 返回 `true`。根因是闸门只有“当前是否运行”布尔值，没有请求所属轮次、轮次结果或自动/手动标记；宿主公开事件不区分自动与手动刷新。用户 2026-12-14 00:31 选择接受 best-effort，不改代码；REVIEW-003 复核代码未变、行为仍属实。解除条件：宿主提供自动/手动标记，或用户后续要求更强的保证。 |
| R-011 | 002 / P2 | `DEFERRED` | **属实，已由用户接受。** 标题服务的 `timeoutMs` 从 provider 调用创建时开始计时，闸门等待回复也计入；本机 0.3.0-rc.1 的标题 bundle 默认 `timeoutMs: 60000`（`@deepseek-ai/dsh-experimental-session-titles-bundle/cordis.patch.yml`），桌面 profile 未覆盖。超过 60 秒的回复可能在轮末前已被取消，随后只保留默认标题。插件不能延长宿主 deadline。用户 2026-12-14 00:31 选择接受“长轮次可能无标题”，不修改宿主配置；REVIEW-003 复核未变。解除条件：提高标题 `timeoutMs` 或由宿主把 deadline 起点移到轮次结束后。 |
| R-012 | 002 / P2 | `FIXED_PENDING_REVIEW` | **已按发布授权更新。** 中英文 README/TECHNICAL/CHANGELOG 在 2026-12-14 改为描述 DSH 0.2.x 与 0.3.0 两条 Code Mode 路径、按 Agent 注册 `execute` 和自动标题延后；删除了“0.3.0 关闭 Code Mode、需使用旧版本”的旧说明。版本固定为 `1.4.0`。`readme-version`、`changelog`、`doc-links`、`anchor-links` 测试和 `release-check --tag v1.4.0` 通过。仍需独立复审确认措辞与事实，未自行标 `VERIFIED`。 |
| R-013 | 002 / P3 | `VERIFIED` | 记录已落后：`IMPLEMENTATION-002` 原测试指纹 `1869cc0a…`，当前 `tests/scoped-code-mode-host.mjs` 为 `00b919a1…`。已在 `IMPLEMENTATION-002` 末尾追加日期更正，不改原文；`TASK` 已指向 C4/REVIEW-003；`PROGRESS` 已记录 REVIEW-003 结束本轮审查循环。C4 的 adapter/index 当前指纹见 `IMPLEMENTATION-003`；REVIEW-003 复核通过。 |
| R-014 | 002 / P3 | `VERIFIED` | 0.3 集成测试仍不在默认 `pnpm test`（`tests/*.test.mjs`）和 CI；当前 `compat030` 夹具仍需手工 `tsc` + `node --test`。已在 `TASK` 的“发布前门禁”写明必须复跑并记录；未改依赖、锁文件或 CI。REVIEW-003 接受该替代处理，自动化缺口保留为后续任务。 |
| R-015 | 002 / P3 | `VERIFIED` | T-0007 仍为 `IN_REVIEW`、无独立审查；已在 `TASK` 明确“T-0008 的审查不覆盖 T-0007 的独立验收”。T-0007 本身未改，不能据此标记已验收；REVIEW-003 确认边界。 |

## 本轮验证

- 环境：Windows x64，DSH `0.3.0-rc.1`，Node `24.21.0`，pnpm `11.28.5`；依赖按锁文件安装。
- `git diff --check`：通过。
- `pnpm typecheck` / `pnpm build`：通过。
- `pnpm test`：593 项，592 通过、1 跳过、0 失败。
- R-010 复现：当前 `lib/title-gate.js`，`turn/start` + `turn/end(error)` 后 `wait` 返回 `true`。
- R-011 默认值：读取安装中的标题 bundle patch，`timeoutMs: 60000`。
- C4 安装文件与构建一致（`title-gate.js` `2df43bdc…`）；C4 tarball SHA-256 `583145a2…`。
- 本轮没有改业务源码、依赖、profile 或已安装包；记录与门禁的修改不影响已安装 C4。

## REVIEW-003 复审（2026-12-14）

- 候选与 REVIEW-002 相同：HEAD `1adc9819…`，C4 源码和测试哈希未变，只有任务记录与 IMPLEMENTATION-002 追加更正变化。
- `pnpm typecheck` 退出码 0；`pnpm test` 593 项，592 通过、1 跳过、0 失败；隔离 `pnpm build` 退出码 0 且关键产物同哈希；C3/C4 的 0.3 夹具均为 1/1 通过；`git diff --check` 退出码 0。
- R-001、R-003、R-005、R-006、R-008、R-013、R-014、R-015 由 REVIEW-003 复核为 `VERIFIED`。
- R-010/R-011 维持 `DEFERRED`，以 TASK/FIXES 记录的 2026-12-14 00:31 用户接受为依据；R-012 维持 `DEFERRED`，是合并/发布前门禁。
- R-002 仍为 `OPEN`，R-009 仍为 `CONFIRMED`，两者保留为最终验收/真实 Desktop 前的条件；R-004、R-007 保持原结论。
- 本轮复审不授权合并、发布或最终验收；审查循环结束不等于任务验收。

## 交接边界

候选、指纹和记录都在 `D:\project\opencode-free-model-dsh`；未提交改动不会出现在其他 worktree 或远程。复审应以本台账、[REVIEW-003](REVIEW-003.md)、[IMPLEMENTATION-003](IMPLEMENTATION-003.md) 和 C4 工作区为准。R-002、R-009、R-012 仍是最终验收前的未关闭项；R-010、R-011 已按授权接受为残余风险。不能宣称免费对话恢复、C4 标题行为已实机验证或已通过最终验收。
