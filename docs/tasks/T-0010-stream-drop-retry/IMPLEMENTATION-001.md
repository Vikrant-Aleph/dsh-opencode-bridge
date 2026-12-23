# IMPLEMENTATION-001 传输断流在输出前后按原预算重试

- 任务：T-0010。实施序号：001。候选：C1。日期：2026-12-23（Asia/Singapore）。
- 适用规格与方案：[SPEC-001](SPEC-001.md)（`APPROVED`）、[PLAN-001](PLAN-001.md)（`APPROVED`），均为版本 001；重要决定见 [DECISIONS](DECISIONS.md) D-001。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `a066ee7de30337e3ffbd9dbed13bed42138cad6a`。
- 候选状态：未提交、未暂存。实施与自检由主开发完成，未送独立审查。
- 验证环境：Windows 11 x64，Node `24.18.0`，TypeScript `5.9.3`，使用仓库已装 `node_modules`；在 `%TEMP%\t0010-issue8-staging` 隔离副本构建，依赖目录以 junction 复用，未安装或修改依赖。离线测试只用内存 `Response`、合成 SSE 和受控时钟，不调用真实网络、凭据或 profile。

## 根因与修复前证据

`OpenCodeFreeAdapter.providerRetryPolicy` 的 normal 策略原只包含 `RATE_LIMIT`、`EGRESS_COOLING`、`STREAM_CLOSED`。适配器 `catch` 把无输出时的通用传输/读取异常归为 `STREAM_FAILED`，把已输出文本或思考后的多数非工具失败改报为 `PARTIAL_STREAM_ERROR`。DSH `0.3.0-rc.4` 的 `dsh-llm-retry` 在 `agent/request-error` 中检查 `policy.retryableCodes.includes(failure.code)`，两项都不在其中，因此失败步骤不重跑。已安装 `dsh-agent-loop/src/agent.ts` 的失败顺序是写入 `assistant/attempt` → 询问 `agent/request-error` → 仅在成功结算后执行工具；`dsh-session` 不以 `assistant/attempt` 生成模型可见消息。

同时，原 `PARTIAL_STREAM_ERROR` 不只来自传输断流：`content_filter`、畸形 SSE、冲突终态、自定义中继无结束标记等也会在已有输出时落入该码。仅把 `PARTIAL_STREAM_ERROR` 追加到白名单会让这些确定性失败被重试，不能作为正确修复；[DECISIONS](DECISIONS.md) D-001 记录了取舍。修复前在旧 `lib/` 上运行新增 `tests/stream-drop-retry.test.mjs`：11 项全部失败（0 通过，exit 1），失败点包括策略不含两项、输出前后失败均只请求一次、连续失败未到三次，以及输出后协议失败/工具块开始后失败被报为 `PARTIAL_STREAM_ERROR`。

## 实际改动与原因

- [adapter.ts](../../../src/adapter.ts#L127) 的 `RETRYABLE_CODES` 追加 `STREAM_FAILED`、`PARTIAL_STREAM_ERROR`；`mode: 'normal'`、`maxRetries: 2`、`initialDelayMs: 2000`、`maxDelayMs: 900000`、`jitterRatio: 0.2` 不变。对应 REQ-001。
- [adapter.ts](../../../src/adapter.ts#L256) 增加 `toolCallStarted`，在首个工具调用 [`block-start`](../../../src/adapter.ts#L608-L613) 前置位。失败映射只在 `outputStarted && !toolCallStarted && original.code === 'STREAM_FAILED'` 时使用可重试的 `PARTIAL_STREAM_ERROR`；`streamFailed && toolCallStarted` 改为不可重试的 `TOOL_BRIDGE_INCOMPLETE`；`PROVIDER_STREAM_ERROR` 及其他原码保留。这样，输出后的协议失败不被误重试，工具调用块开始后的流失败不进入重试，`TIMEOUT`/`TRANSPORT`/取消等保留原优先级。对应 REQ-002、REQ-003。
- [adapter.ts](../../../src/adapter.ts#L682-L685) 的固定诊断文案按 `outputStarted` 判断；可重试项仍使用“Request deferred until retry policy permits another attempt”，不新增原始错误内容或凭据记录。
- [tests/stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs) 新增 11 条行为测试：策略与预算；输出前/文本后/思考后传输断流各重试并成功；连续失败三次与 2000/4000 ms；协议失败保持一次；工具调用块开始后超时或未归类失败不可重试；重试请求与首请求的 `messages` 完全一致且不含失败片段。测试模拟已核对的 DSH normal 契约，不执行真实宿主。
- [bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) 与 [retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) 同步：输出后确定性协议失败保留 `PROVIDER_STREAM_ERROR`；注入的 `TIMEOUT`/`TRANSPORT` 输出后保留原码且不可重试；策略精确集合更新。没有删除原有正负对照或放宽断言。
- 文档同步：README 中英说明传输断流在输出前后都按两次预算重试及不重试范围；TECHNICAL 中英补充失败码来源、协议失败保留 `PROVIDER_STREAM_ERROR`、工具块开始后的 `TOOL_BRIDGE_INCOMPLETE` 与预算边界；CHANGELOG 中英在 `[未发布]` 记录修复。未改配置 schema、RPC、工具权限、依赖或持久化数据。

## 行为、兼容与回退

- 公共策略变化：`providerRetryPolicy('opencode-bridge').retryableCodes` 现为 `RATE_LIMIT`、`EGRESS_COOLING`、`STREAM_CLOSED`、`STREAM_FAILED`、`PARTIAL_STREAM_ERROR`；预算与退避不变。可重试的流中断由 DSH 在原预算内重跑同一模型步骤，每次重试仍是一次上游请求。
- 失败码语义收窄：已有输出时的传输读取失败仍为 `PARTIAL_STREAM_ERROR`；内容过滤、畸形/冲突终态、自定义中继 EOF 等协议失败保留 `PROVIDER_STREAM_ERROR`，不重试。这一变化会影响依赖旧 `PARTIAL_STREAM_ERROR` 码判断协议失败的日志消费者，已在双语文档和变更日志说明。
- 工具与历史边界：不完整工具批次仍不派发、不重试；已确认工具历史按原样进入重试请求；失败的部分输出只留在第一次尝试的流块与会话记录，不进入下一次请求的 `messages`。工具调用块开始后不再可能获得可重试的 `PARTIAL_STREAM_ERROR`。
- 回退：恢复 `src/adapter.ts` 与相关测试、文档差异即可回到旧行为，无数据迁移、无配置/权限变更。未改 `lib/`、未安装到 profile、未提交或发布。

## AC 自检结果

| AC | 结果 | 证据 |
|---|---|---|
| AC-001 | 通过 | `stream-drop-retry.test.mjs` 第 1 条策略检查通过；`retry-integration.test.mjs` 精确策略断言通过。 |
| AC-002 | 通过 | `stream-drop-retry.test.mjs` 第 2 至 6 条覆盖输出前、文本后、思考后重试各两次请求，连续失败三次、等待 2000/4000 ms；定向套件通过。 |
| AC-003 | 通过 | 同文件第 7 至 11 条：`content_filter`、畸形 SSE、自定义中继 EOF、工具块开始后超时、工具块开始后未归类失败均只一次请求且码不可重试；原 `bridge-stream` 与 `retry-integration` 正负对照通过。 |
| AC-004 | 通过 | 同文件第 2 至 4 条断言首请求失败片段保留、下一请求 `messages` 相同且 JSON 不含失败片段；既有已确认工具历史用例通过。 |
| AC-005 | 通过（自检） | 修复前新测试 11 fail；隔离构建后新测试 11 pass、定向 132 pass、全量 609 项中 608 pass / 1 既有可选 pnpm 夹具 skip / 0 fail；`tsc --noEmit`、构建、`git diff --check` exit 0；六份公开文档同步。 |

## 实际命令与结果

环境：Windows，Node `v24.18.0`，TypeScript `5.9.3`；工作区 `D:\project\opencode-free-model-dsh`（HEAD `a066ee7d…`），隔离构建副本 `%TEMP%\t0010-issue8-staging`（由 `git archive HEAD` 解包、叠加候选文件、`node_modules` junction 复用）。未在真实工作区运行清理/构建，保留旧 `lib/`。

- 基线（修复前，2026-12-23）：`node_modules\.bin\tsc.CMD -p tsconfig.json --noEmit` → exit 0；`node --test tests/bridge-stream.test.mjs tests/retry-integration.test.mjs` → 83 pass、0 fail，exit 0。
- 修复前红灯：`node --test tests/stream-drop-retry.test.mjs`（旧 `lib/`）→ tests 11，pass 0，fail 11，exit 1（失败点见上）。
- 修复后隔离构建：`node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` → exit 0；`node node_modules/typescript/bin/tsc -p tsconfig.json` → exit 0，生成 staging `lib/`。
- 修复后定向：`node --test tests/stream-drop-retry.test.mjs tests/bridge-stream.test.mjs tests/retry-integration.test.mjs tests/bridge-cancellation.test.mjs tests/request-diagnostics.test.mjs tests/proxy-rotation.test.mjs tests/catalog-v2.test.mjs tests/current-protocol.test.mjs tests/official-cooldown-policy.test.mjs` → 132 pass、0 fail、0 skip，exit 0。
- 修复后全量：`node --test tests/*.test.mjs`（staging）→ 609 tests，608 pass，0 fail，1 skip（既有 `real pnpm pack fixture is compatible with archive validator` 可选夹具），exit 0；纳入最终记录后的复跑 duration_ms 15202.9843（此前同结果运行 duration_ms 14881.6637）。
- 静态检查：工作区 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` → exit 0；`git diff --check` → exit 0（仅有工作区 LF→CRLF 转换提示，无空白错误）。10 个业务/测试/公开文档候选与 staging 副本的 SHA-256 逐项一致（下表）。

## 候选文件与指纹

SHA-256；任务记录和索引属于过程记录，不计入业务候选。`AGENTS.md` 的 +1 行是用户原有未提交改动，不属于本候选且未被修改。`lib/` 未改、未纳入候选；重启或升级后重新构建即可获得新逻辑。

| 文件 | SHA-256 |
|---|---|
| [src/adapter.ts](../../../src/adapter.ts) | `a7312486026b1c1f5b302abe88a9657b7c4c73f25edc74206e6e8b9538d6ec81` |
| [tests/bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `f378d0c661a287770437c8ca284a5d13a77c3f747a9dc44fae12807bb297e437` |
| [tests/retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) | `42dd011da19ee82bafde2348222bbc4e9a0b100ed5ee8c6ec794636ed6e8190f` |
| [tests/stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs) | `505186404020b425af0b58de5eff3e7a04be6766faeea42f63b75b8ad88c16f0` |
| [README.md](../../../README.md) | `63f0a1faec00c74ef2c7d3103eb4d714ffea62bf79085f1e569f59371df47967` |
| [README.us.md](../../../README.us.md) | `ed0cba9bc99a9d74bfc946e58b5ef3896ac5c30d5e5877d0051574a242d3fde6` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `6f000f4ec7cb6714e8035b807a95e249a3630b9a7b177b9fa34056cc2ba8b984` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `235c491bb7b0754346729e586ea6441d87c7301f58c59584971fda1d424a54a8` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `39389b765f8666e04a97bd5587b2e12282c0dadba93dd3b473562292c8dcb43c` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `7edeb68ae8bd07ea067c43f82755e694cab2000952da52973b8d3ac8430ffe36` |

## 未完成、风险与审查重点

- 未运行真实 DSH 桌面端到端轮次、真实上游断流探测或 GUI 验收；测试只模拟已核对的 DSH normal 策略和适配器输出，不执行真实宿主工具。DSH 0.3.0-rc.4 的 `assistant/attempt` 与 `llm-retry` 结论来自安装包源码只读核对，不等同于现场验收。
- 工作区 `lib/` 仍是旧构建产物（按项目规则只在隔离目录构建），直接在工作区跑新增测试会命中旧逻辑；需先构建或使用隔离副本。未安装到桌面 profile，运行中的插件尚未获得此修复；发布和实际安装须另行授权。
- 全量测试中 1 项既有可选 `pnpm pack` 夹具跳过，与本次改动无关；未运行 `pnpm`（仅 Node 直接构建与测试）、未做真实打包、发布或独立审查。
- 剩余风险：`STREAM_FAILED` 是适配器 catch 的通用失败类别，未归类的前置本地异常若发生也会被归入并让 DSH 在原两次预算内重试；本次未改变这一既有归类，只让传输断流恢复，未观察到由本次改动引入的新副作用。`PARTIAL_STREAM_ERROR` 的公共语义收窄和输出后重试需要审查者对双语文档、日志消费者与 DSH 版本边界复核。
- 审查重点：失败码映射是否只对 `STREAM_FAILED` 产生可重试 `PARTIAL_STREAM_ERROR`；工具块开始后是否绝不进入重试；确定性协议失败是否仍一次请求；预算与退避是否未变；候选指纹、隔离构建与测试范围是否对应。
