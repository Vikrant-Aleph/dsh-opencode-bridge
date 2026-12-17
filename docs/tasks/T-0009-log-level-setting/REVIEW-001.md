# REVIEW-001 设置页日志级别联动运行时

- T-0009，第 1 轮独立审查；2026-12-17（Asia/Singapore）。审查者：独立审查 Agent；只读核对候选、任务记录和独立验证结果，没有修改业务源码、既有实施报告、共享索引、`lib/` 或已安装 profile。
- 审查对象：候选 C1，`main` / HEAD `2b70c81e9e07ec80b355d81d0a2c22d7214d545a` 之上的未提交、未暂存工作区候选，工作区 `D:\project\opencode-free-model-dsh`。
- 生效依据：[TASK](TASK.md)、[SPEC-001](SPEC-001.md)（`APPROVED`，版本 001）、[PLAN-001](PLAN-001.md)（`APPROVED`，版本 001）、[PROGRESS](PROGRESS.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)。未发现更高编号的草稿或失效实施报告被当作生效基准。
- 结论：**通过。** 已批准规格的 REQ-001 至 REQ-004、AC-001 至 AC-006 均已核实，没有 P0/P1/P2 问题。仅登记一项 P3 测试补强（R-001），不阻断候选验收。本结论只针对候选 C1，不等于最终验收、合并、发布或安装授权。

## 候选与变更边界

- Git：分支 `main`，HEAD `2b70c81e9e07ec80b355d81d0a2c22d7214d545a`。候选未提交、未暂存、无删除。验证前后 `git status --short` 一致。
- 业务改动只有 [client.js](../../../client.js)：`LEVELS` 增加 `off` 与 `isLevel`；`LogPanel` 增加 `levelRef` / `applyLevel` / `changeLevel`，重写 `load` 的实际级别采纳与重读逻辑，更新下拉框绑定、禁用与提示，补齐 en/zh 文案。工作区没有 `src/`、`lib/`、schema、RPC 契约或配置文件的改动。
- 新增行为测试 [tests/log-level-settings.test.mjs](../../../tests/log-level-settings.test.mjs)；同步 README、TECHNICAL、CHANGELOG 的中英版本和 [INDEX](../../INDEX.md)；任务记录目录整体未跟踪。
- `AGENTS.md` 的 +1 行是用户原有未提交改动，不属于本候选，本报告不将其计入。
- 候选指纹独立重算后与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#L31-L45) 完全一致：

```text
2141eab64f72ac927a5699b02b9d60bd31828d4c91a9de5521cd6826c0643d37  client.js
c3a258f44a629af8b36e4dce5710b90b6da82684187ff8cab1ace42bb5f19d3c  tests/log-level-settings.test.mjs
8c61d538cf10e508628a1651c68543afbecd6ce9f55ba66c4145e4afd2d1e415  README.md
c9b2401550b5c77343035829cc0db4573c03996a1d2e032df97c22e4842d21bd  README.us.md
d4651f2ececfb6230347b709bbee628628213f70e48e80a11a26c4043f1ccc1c  TECHNICAL.md
a34e8064d13e2be5cef7729026e3c30c9d06a8b42eb25c2c598aa543208a912d  TECHNICAL.us.md
2e89407248c7e191f7f8ea6a2885f9dc901246230afadd60e06595fc92bd805c  CHANGELOG.md
d9a35a46ef438abaaa7c2bdf1d3c545fb6bcf943f84becdcd0c060125c508d52  CHANGELOG.us.md
5d02abbab12e71a636535e16d1d33aefe8a291d99544ca9073b29a259c02bd6d  docs/tasks/INDEX.md
```

- 实施报告与真实代码相符：报告所述根因、改动位置、行号、测试覆盖与未完成边界均能在当前工作区核对；没有把计划写成已完成，也没有发现报告遗漏的候选改动。报告称 `pnpm` 不在 PATH，实测一致。

## 独立验证

环境：Windows x64，Node `v24.18.0`，npm `11.16.0`；`pnpm` 不在 PATH。全部验证离线进行，日志写入系统临时目录和合成数据，未调用真实上游、凭据、profile 或已安装插件。

| 检查 | 实际命令 | 结果 |
|---|---|---|
| 新增行为测试 | `node --test tests/log-level-settings.test.mjs` | 退出码 0；tests 5，pass 5，fail 0，skipped 0（135.829 ms）。 |
| 相关套件 | `node --test tests/logger.test.mjs tests/rpc-contract.test.mjs tests/client-boot.test.mjs tests/log-level-settings.test.mjs` | 退出码 0；tests 32，pass 32，fail 0，skipped 0（220.7007 ms）。 |
| 全量回归 | `npm test` | 退出码 0；tests 598，suites 0，pass 597，fail 0，cancelled 0，skipped 1，todo 0（10346.8355 ms；复跑 9458.8731 ms，摘要一致）。跳过项为既有的 `real pnpm pack fixture is compatible with archive validator`（# SKIP），不是新增测试。 |
| 类型检查 | `node_modules\.bin\tsc.CMD -p tsconfig.json --noEmit` | 退出码 0，无诊断输出。 |
| 修复前红灯复核 | 在系统临时目录复制 `lib/` 和新增测试，用 `git show HEAD:client.js` 替换待测客户端后执行 `node --test tests/log-level-settings.test.mjs` | 退出码 1；tests 5，pass 0，fail 5。失败点包括选中 `debug` 后 runtime logger 仍为旧级别、初始 `info` 的选择器不反映实际级别、失败/外部改级场景不符合预期。与报告的红灯结论一致；临时目录已删除，仓库未改动。 |
| 差异检查 | `git diff --check` | 退出码 0；只有既有的 LF/CRLF 转换提示，无空白错误。 |
| 审查后状态 | `git status --short` | 与审查前一致，仅候选路径与用户原有 `AGENTS.md` 改动，无测试产生的残留文件。 |

## 验收矩阵与代码核对

| 依据 | 结论 | 独立证据 |
|---|---|---|
| REQ-001 / AC-001 | 通过 | [client.js](../../../client.js#L391-L422) 的 `changeLevel` 调用已有的 `${RPC_NAMESPACE}/level`，只在 `ok` 且 `value.level` 为五个已知级别之一时更新选择器并重读；服务端 [log-service.ts](../../../src/log-service.ts#L57-L61) 的 `setLevel` 调用 `PluginLogger.setLevel`。测试 1 使用真实 `PluginLogger`、`LogService` 和 POST 路由验证初始 `warn` 切到 `debug` 后 logger 为 `debug`、`/level` 恰调用一次、选择器为 `debug`，随后 debug 行可见且落盘。 |
| REQ-002 / AC-002 | 通过 | `load` 以回包 `value.level` 采纳实际级别，不一致时按报告级别重读一次（[client.js](../../../client.js#L347-L385)）；`LEVELS` 含五级。测试 2、5 验证初始 `info`、`off` 时选择器等于实际级别，选项含 `off`，`info` 首屏可见 info 行。 |
| REQ-003 / AC-003 | 通过 | `changeLevel` 对 `ok:false`、抛出异常、未知 `value.level` 均保留原记录级别与选择器，并设置错误信息；服务端消息优先，否则 `levelFailed`。测试 3 覆盖三种失败后后续切到 `error` 成功并清除错误。 |
| REQ-002 / AC-004 | 通过 | `load` 只读、不写级别；外部 `service.setLevel('debug')` 后 Refresh 采纳 `debug`，显示 debug 行，宿主级别仍为 `debug`。测试 4 覆盖。 |
| REQ-001 / AC-005 | 通过 | `off` 是服务端既有级别；切到 `off` 后 `PluginLogger` 丢弃后续记录。测试 5 验证 logger 变为 `off`，后续 error/debug 调用不增加可读记录，选择器保持 `off`。 |
| REQ-004 / AC-006 | 通过 | en/zh `levelHint`、`levelFailed` 与 README/TECHNICAL/CHANGELOG 中英更新均说明运行时生效、重启恢复配置 `logLevel`、不写回配置；`tsc --noEmit` 与全量回归通过；红灯结论已独立复现。 |

补充核对：

- 默认值与旧数据：客户端初始值仍为 `warn`，挂载后以宿主回报的实际级别为准；不写配置、不改 schema、不改磁盘日志，已有日志在新级别下按既有读取过滤规则显示。服务端 `setLevel` 及 `off` 过滤逻辑未改。
- 错误与失败路径：调级失败不进入重读，也不改 `levelRef` / state；成功后才重读，读失败会显示错误但保留已确认的级别。`off` 停写与切回恢复由已有 `PluginLogger` 行为保证。
- 状态与生命周期：`levelRef` 与 state 由 `applyLevel` 同步，`load` 不依赖 `level` state，避免调级导致 effect 重跑；`busy || !rpc` 禁用选择器，`changeLevel` 入口再以 `busy` 与同级别守卫。此并发/禁用保护从代码可确认，但缺少专门的自动化断言，见 R-001。
- 安全与范围：只复用既有 `/api/opencode-bridge-logs/*` RPC 与权限，没有新网络类型、凭据、日志格式、脱敏或轮转改动；新增文案仅作为 React 文本节点输出。

## 发现清单

| ID | 严重度 | 状态 | 标题 |
|---|---|---|---|
| R-001 | P3 | OPEN | 并发调级与禁用状态缺少自动化断言 |

### R-001 并发调级与禁用状态缺少自动化断言

- 严重度：P3（可选测试补强，不阻断验收）。
- 位置：[tests/log-level-settings.test.mjs](../../../tests/log-level-settings.test.mjs)；相关实现 [client.js](../../../client.js#L391-L394)、[client.js](../../../client.js#L474-L480)。
- 触发条件：`/level` 请求尚未返回时用户再次操作，或并发调用组件处理函数。
- 实际结果：现有 5 条测试都等待请求完成后再断言，没有在请求挂起时断言选择器 `disabled` 为真，也没有断言挂起期间再次调用 `changeLevel` 会被忽略、只发出一次 `/level`。当前实现通过 `disabled: busy || !rpc` 与 `busy` 守卫满足规格的并发要求，本次仅确认了代码路径。
- 预期行为：测试应覆盖请求进行中的禁用状态与重复切换被忽略，防止后续改动移除守卫而回归不被发现。
- 影响范围：仅影响回归测试对 SPEC「并发」小节和 REQ-003 的持续保护，不影响当前候选已实现的行为。
- 根因线索：SPEC 的并发要求未映射到独立的 AC 或测试条目，W-005 与 AC-001 至 AC-005 只列了 5 条成功/失败路径测试。
- 最小修复建议：在测试 harness 中用可手动 resolve/reject 的 deferred RPC 替换一次 `/level` 调用，在挂起时断言 `select().props.disabled === true`，再次调用 `onChange` 不产生第二次 `/level` 请求；resolve 后断言恢复可用并显示新级别。无需改业务代码。
- 复验方法：新增测试针对 `client.js` 运行通过，且对旧版守卫做临时变异时能失败；再跑相关套件与全量测试。

除 R-001 外，没有发现需要登记 R ID 的缺陷；未发现报告与实际候选不符、旧断言被削弱或无关改动混入。

## 未验证事项与剩余风险

- 真实 DSH Desktop 与真实 React DOM 中的操作尚未手测：新增测试使用最小化有状态 hooks harness，不等同于真实 React 的调度、受控 `select` 行为、样式或主题；未做窄屏/视觉检查。挂载时的短暂默认 `warn` 展示、禁用态与提示样式建议在真实 GUI 复核。
- `lib/` 未重建，已安装插件与 profile 未改动，`pnpm build`、`pnpm pack`、安装与发布流程均未执行；因此当前桌面里运行中的旧插件不会自动获得本修复，真实用户可见的恢复要等另行授权的构建/安装与手测。全量中 1 条既有 `pnpm pack` fixture 仍为跳过状态。
- 外部调用者在两次读取之间连续改级的极窄竞态窗口没有专门测试；实现按规格只重读一次，列表与选择器在下一次 Refresh 或挂载读取时会重新同步。
- 本次验证不涉及真实上游网络、凭据或生产服务，因此不评价这些路径的运行时行为。
- 审查者只新增本报告，没有改写 [TASK](TASK.md)、[PROGRESS](PROGRESS.md)、[INDEX](../../INDEX.md) 或实施报告；这些记录中的「最新审查：无 / 独立审查未进行」仍是审查前状态，由负责人按审查结论同步。

## 结论

**总体：通过。**

- 候选 C1 对 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 的 REQ-001 至 REQ-004、AC-001 至 AC-006 均有真实代码与独立验证支撑；没有 P0/P1/P2 缺陷，实施报告与候选一致。
- 唯一发现 R-001 为 P3 可选测试补强，不影响本轮通过；后续如补测，只需复审新增测试及全量结果。
- 本结论不构成最终验收、任务归档、合并、发布或安装授权。建议下一步由负责人在另行授权的构建/安装环境中补验真实 DSH 桌面路径，再进入最终验收、任务收尾与归档；材料为本报告、[TASK](TASK.md)、[PROGRESS](PROGRESS.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与候选 C1。
