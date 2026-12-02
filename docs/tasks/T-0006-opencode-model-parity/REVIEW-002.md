# T-0006 · REVIEW-002 C3 独立复验

日期：2026-12-02（Asia/Shanghai）。复验时，[TASK](TASK.md) 指向 C3 的 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)，有效规格和计划为 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)，输出后恢复按获批的 [D-001](DECISIONS.md)。C3 是 `main@ac18b3451aae48db4fe8dee250a5b501aac6da65` 上承接 C2 的九文件未暂存差异。原工作区与独立临时副本的九个 SHA-256 均匹配[候选指纹](IMPLEMENTATION-002.md#候选指纹)。固定副本后已通知主开发继续下一阶段；下列插件行号和结果都对应该副本，不适用于后续候选。官方源码检出为 `723e0a9105c2ab103a5138429d8c3f508416a5c3`，该检出无未提交改动。

**结论：未通过，无 P0。** R-001、R-002、R-003 的原反例已修复；R-004 保持开放。另发现 P1：一个带 `tool_calls` 终态的混合批次中，缺少工具名的槽位和有效槽位仍一起输出。D-001 的常见重试路径、预算和取消排除在适配器及 normal 策略模拟层成立，但不能据此确认所有未确认工具都被拦截，也不能视为真实宿主验收。

证据分级：**A** 为固定 C3 上独立运行的离线证据；**B** 为候选及固定官方源码核对，宿主部分引用先前的源码核对；**C** 为实施方自检，本轮未独立重跑。

## C2 原问题复验

| ID | C3 复验结论 | 证据 |
|---|---|---|
| R-001 / P1 | 原反例已修复（A+B） | `error`、过滤、未知原因或 `network_error` 后接 `stop`，均不能变成成功；成功终态后的冲突原因也不被当作可恢复断流。合成合法工具增量后接 `content_filter → tool_calls` 或 `stop → tool_calls`，均失败且不发工具增量；终态之后才来的工具增量也被拒绝。正常显式确认工具仍能输出，普通 `stop` 后的用量也保留。[终态检查及工具门槛](../../../src/adapter.ts#L449-L530)。混合批次缺字段属于下一节 R-005。 |
| R-002 / P2 | 原反例已修复（A+B） | 一字节分片下，LF、CRLF 和 CR 均可拼接同一事件的多行 `data:`，并忽略 `null`、注释和保活。只有行结束而无事件结束空行的 `stop` 不会确认成功。完整事件里的坏 JSON 后接合法 `stop`，已有输出时仍是不可重试的 `PARTIAL_STREAM_ERROR`。自定义中继保留逐行处理和仅 `[DONE]` 结算。[SSE reader](../../../src/adapter.ts#L718-L757)。仅验证组帧，不验证读取挂起时取消或资源释放。 |
| R-003 / P2 | 原反例已修复（A+B） | 官方流中，单独的 `delta.function_call` 随后 EOF、`[DONE]` 或现代 `tool_calls` 终态，均未进入重试或派发。无输出时终态为 `PROVIDER_STREAM_ERROR`，另有已发出正文的样本返回 `PARTIAL_STREAM_ERROR`，两者只请求一次。[旧式调用检查](../../../src/adapter.ts#L467-L483)。 |
| R-004 / P2 | 开放（A+B） | 用带模拟响应 URL 的夹具复验两个跨 origin 方向，仍按初始目标分类。[路由选择](../../../src/adapter.ts#L364-L367)没有读取最终响应 URL。未执行真实重定向或原生传输联调；自定义中继已有语义不计作官方对齐。 |

## C3 新发现

### R-005 · P1 · `tool_calls` 终态仍可放出缺少工具名的混合批次（A+B）

在官方路由构造两个标准工具槽：一个有合法 ID、已声明的名称和参数，另一个有 ID 和参数但没有名称。随后的 `finish_reason: tool_calls` 使适配器发出两个完整工具块，其中一个名称为空，最终为 `tool-calls`。只去掉终态的对照返回 `TOOL_BRIDGE_INCOMPLETE`，不发工具块。整个试验未执行宿主或工具，不能断言实际副作用已经发生。

[适配器](../../../src/adapter.ts#L509-L529)将缺字段的槽也加入缓冲；只检查最终原因是否是 `tool_calls`，未在[发出整批](../../../src/adapter.ts#L537-L566)前验证每个槽是否具备协议身份。固定版本的[官方解析器](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L1211-L1239)把缺少 ID 或名称的槽暂存；[终态确认](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L1271-L1291)会拒绝仍有缺字段槽的批次。这与 DSH 负责工具名称查找、参数 schema 和权限不同：这里缺的是拼接后的协议字段。复验应以混合批次整体无工具块、无重试为负对照，并保留完整并行批次的正对照。

### R-006 · P2 · 重试白名单还可接收未识别为官方断流的输入（A+B）

官方 JSON 中的数字 `finish_reason` 被 C3 当成没有原因；有正文后仍返回 `STREAM_CLOSED`，连续失败时模拟发三次。固定版本的[官方 choice schema](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L322-L330)允许字符串或空值，不接受数字。另用自定义中继的合成 reader 在零输出时直接抛 `LlmError`，代码为 `STREAM_CLOSED`，同样被重试白名单接受；同类注入在另一个已有输出的官方流样本中被改为 `PARTIAL_STREAM_ERROR`。这不证明默认 Node 或原生传输会生成该类型错误。

[终态处理](../../../src/adapter.ts#L467-L483)未区分已知字段类型错误和缺失，[catch](../../../src/adapter.ts#L591-L604)仅在已有输出时用 `IncompleteOfficialStream` 严格控制是否保留代码。建议用合法缺失、非法类型和非官方同名错误做对照，确保 D-001 新增的 `STREAM_CLOSED` 来源受控，同时保留已存在的限流与 egress 策略。

### R-007 · P2 · 未知终态与正文同帧时，失败前缀不含该帧正文（A+B）

同一官方帧同时带正文和未知字符串终态时，返回可恢复的 `STREAM_CLOSED`，但没有正文增量。将同样的正文与终态拆成两个事件，重试分类相同，正文增量则被保留。[C3](../../../src/adapter.ts#L467-L495)在读正文前抛出未知终态错误；[官方解析器](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L1139-L1207)可先保留该帧正文，再由[会话步骤](../../../research/opencode-src/packages/core/src/session/runner/step.ts#L211-L221)将 `unknown` 结算为失败。已发出的旧片段不受影响；本项是该帧正文的保留差异。若有意不接受同帧正文，应在对照中记录界限，不把它写成已与官方对齐。

## D-001 验证及范围

- **A：预算和排除。** normal 策略仍是最多两次重试，白名单仍为 `RATE_LIMIT`、`EGRESS_COOLING`、`STREAM_CLOSED`。Max 思考或 Default 正文后真 EOF、已输出后收到未知终态或显式 `network_error`，均保留已发出的片段并进入 `STREAM_CLOSED`；连续失败最多三次请求。已缓存标准工具但没有确认时，EOF、`[DONE]`、未知终态和 `network_error` 都返回 `TOOL_BRIDGE_INCOMPLETE`，只请求一次且不出工具块。普通 provider 错误、已有输出后的注入 reader 错误和自定义中继 EOF 都不可重试。调用方预取消为零请求；已发生的一次请求中，正文或思考后取消、工具块开始后取消都以 `ABORTED` 结算，未产生工具增量。
- **A+B：已结算工具历史。** 给两次模拟尝试提供同一份已结算工具历史时，两次投影都保留原工具 ID，失败正文不进入第二个请求。这证明桥接编码行为及模拟结果，不能证明宿主实际重建、已提交工具的语义去重、普通 Chat 替换或磁盘同步。[AUDIT-001](AUDIT-001.md#dsh-恢复的已知边界)的已安装 rc.5 源码核对支持先写 `assistant/attempt`、再由宿主按原预算重试的设计；本轮没有运行实际宿主、登录 profile 或进入 GUI。未验证宿主等待阶段的实际取消计时器。
- **A：环境及命令。** Windows，Node `24.18.0`，TypeScript `5.9.3`，复用已有 `@deepseek-ai/dsh-llm` 开发依赖 `0.2.2-rc.3`。从固定 HEAD 的 `git archive` 建新副本，叠加九个候选文件；本机副本在 `%TEMP%\dsh-review-c3-8c805a3a38764f1c91c2f3228b79935d`。在该副本执行 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`、`node node_modules/typescript/bin/tsc -p tsconfig.json`，均退出 0。注入拒绝未替换 `fetch` 的预加载代码，再跑 `node --test --test-reporter=dot tests/bridge-stream.test.mjs tests/retry-integration.test.mjs tests/bridge-cancellation.test.mjs`，72 项通过，退出 0。另用一字节分片、内存 `Response`、注入传输和预算模拟运行 47 个样本，42 项预置断言通过，另外 5 项为探索观察；随后针对 R-005、R-006、R-007 加断言复核，退出 0。样本从标准输入执行，未写入工作区测试文件，未联网、执行工具或转储真实请求。
- **C：未独立重跑。** C2 基线上执行 C3 用例的 47 通过、15 失败，以及 C3 全量 552 通过、1 项可选打包夹具跳过，均来自[实施报告](IMPLEMENTATION-002.md#验证及剩余范围)。本轮未做干净安装、真实宿主和 GUI 集成、原生传输重定向或线上验证，未改 profile 或启用请求转储。

AC-001 只复核首阶段有关的固定官方对照。AC-002 的三个 C2 反例已修复，仍受 R-005 阻断，R-004 未关闭。AC-003 的 D-001 常见行为有离线证据，R-006、R-007 限定恢复证明范围；本轮不作正式验收或发布判断。