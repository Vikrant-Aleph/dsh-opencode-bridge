# T-0006 · REVIEW-001 C2 首阶段独立复核

日期：2026-12-02（Asia/Shanghai）。本轮按 [SPEC-001](SPEC-001.md) 和 [PLAN-001](PLAN-001.md) 审查 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 绑定的 C2。候选基于 `main@ac18b3451aae48db4fe8dee250a5b501aac6da65`，是承接 T-0005 C1 的七文件未暂存差异。复核时，原工作区和独立副本的七个 SHA-256 均与[实施报告指纹](IMPLEMENTATION-001.md#候选指纹)一致。官方源码检出为 `723e0a9105c2ab103a5138429d8c3f508416a5c3`。下文插件源码行号以固定的 C2 副本为准；主工作区随后开始 C3，不把其变更纳入本轮。

**结论：未通过。** 无 P0，一项 P1。官方路由的常见单终态路径和输出前的有限重试有离线证据，但后续帧可以覆盖已收到的失败或过滤终态；在特定序列中，过滤前缓冲的工具调用会被交给宿主。建议先修正终态及工具批次判定，再对新候选独立复验。

## 发现

证据分级：**A** 为固定 C2 上独立执行的离线试验；**B** 为候选、官方或已安装宿主源码核对；**C** 为实施方自检，本轮未独立重跑。

### R-001 · P1 · 后续结束原因能覆盖失败并放出工具批次（A+B）

[适配器](../../../src/adapter.ts#L487-L514)先聚合工具增量，每遇到非空字符串就覆盖 `finishReason`，只在读取结束后用最后一个值确认工具和分类错误。合成官方流中，`error → stop`、`content_filter → stop`、`未知原因 → stop` 均得到 `stop`；`stop → 未知原因` 则反向变成可重试的 `STREAM_CLOSED`。合法工具增量后接 `content_filter → tool_calls` 时，C2 发出一个完整工具块并以 `tool-calls` 结算；去掉最后一个终态时则得到 `TOOL_BRIDGE_INCOMPLETE`，没有工具块。试验未运行宿主工具。宿主源码显示成功结算后才可能执行这些块，因此权限仍归 DSH，但适配器已错误地交付了本不应确认的调用。

[官方协议](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L929-L957)在解析时处理 `error` 和 `network_error`；[官方状态机](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L1269-L1303)保留首个终态，并且不以过滤或长度截断确认挂起的工具。复验须覆盖冲突终态的两个顺序、失败后的零工具块，以及正常终态后仍可读取用量的对照。

### R-002 · P2 · 截断帧可能被接受，合法多行终态可能丢失（A+B）

[C2 SSE reader](../../../src/adapter.ts#L685-L709)按行交付 `data:`，不等事件结束空行，也不拼接同一事件的多个 `data:` 字段。单行 `stop` 只有行尾换行、没有事件结束空行就 EOF 时，C2 返回 `stop`；把同一个合法 `stop` JSON 拆成同一事件内的两行 `data:` 后接 `[DONE]`，却得到 `STREAM_CLOSED`。`data: null` 后续还有正常 `stop` 时，C2 也会失败为 `STREAM_FAILED`。[官方组帧](../../../research/opencode-src/packages/ai/src/route/framing.ts#L38-L89)以 SSE 事件为单位，并丢弃 `null` 保活。完整组帧已列在后续范围，本轮证据不能覆盖这些 AC-002 边界；建议将上述场景加入组帧回归。

### R-003 · P2 · 未识别的旧式工具增量落入输出前重试（A+B）

标准 `delta.tool_calls` 在未确认时走 `TOOL_BRIDGE_INCOMPLETE`，不派发、不重试；单独收到旧式终态 `function_call` 也不可重试。但仅收到 `delta.function_call`，随后 `[DONE]` 且无 `finish_reason` 时，C2 [只收集 `tool_calls`](../../../src/adapter.ts#L462-L514)，没有记录这段工具输出，最终得到 `STREAM_CLOSED`。在 normal 策略模拟中共发三次请求，没有派发工具块。这不是工具副作用重复；它说明“未确认工具不重试”的保护只覆盖已识别的工具形状。若保留不支持旧协议的策略，可用离线反例验证至少不会将已识别的旧式批次当成空流重试。

### R-004 · P2 · 重定向和自定义中继的语义边界（A+B）

[C2 路由选择](../../../src/adapter.ts#L364-L367)先取 `meta.api ?? recipe.baseUrl`，再按初始目标是否为精确的 `https://opencode.ai` origin 分类。现有夹具覆盖官方目录地址、自定义仿似域名和配置回退。用带模拟最终 URL 的响应检查跨 origin 的两个方向，分类都随初始 URL；这证明当前实现不看最终响应来源，不证明任一真实传输会跟随重定向。自定义中继保留仅 `[DONE]` 完成的兼容性，也仍可能把单独的显式失败 `finish_reason` 判作 `stop`；这与 SSE 顶层 `error` 对象会终止响应不同。文档宜明确哪些是官方专用判定、哪些是保留的中继行为，不把本轮扩成未经确认的中继契约改动。

## 验证与复验范围

- **A：环境和候选。** Windows，Node `24.18.0`，TypeScript `5.9.3`；宿主开发依赖 `@deepseek-ai/dsh-llm` 为 `0.2.2-rc.3`。由固定 HEAD 的 `git archive` 创建独立临时目录，只叠加[指纹表](IMPLEMENTATION-001.md#候选指纹)中的七个文件；依赖复用原工作区已有的只读输入，未安装依赖。复核副本在本机 `%TEMP%\dsh-review-c2-625477aeae1444a5a903b950e8dfba70`，不占主开发的隔离目录。复验应先核 SHA-256，不从当前 C3 工作区覆盖这些文件。
- **A：命令和结果。** 原工作区进入 C3 前执行 `git diff --check`，退出 0。独立副本用 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` 和 `node node_modules/typescript/bin/tsc -p tsconfig.json`，均退出 0。为 `node --test --test-reporter=dot tests/bridge-stream.test.mjs tests/retry-integration.test.mjs tests/bridge-cancellation.test.mjs` 注入拒绝未替换 `fetch` 的预加载代码，54 项通过，退出 0。额外试验使用内存 `Response` 和合成 SSE，最多记录终态、工具块数及尝试次数；通过适配器的注入传输短路网络，未执行工具或保存请求正文。
- **A：重试正负对照。** 合成官方真 EOF 中，Max 思考和 Default 正文均保留部分输出，返回 `PARTIAL_STREAM_ERROR`，normal 模拟只请求一次。标准未确认工具批次以及正文后、工具块开始后取消，也都只有一次尝试，取消返回 `ABORTED`。空真 EOF 和无输出未知终态得 `STREAM_CLOSED`，连续失败最多三次；无输出的显式 `error`、`network_error`、`content_filter` 和 `function_call` 终态均为 `PROVIDER_STREAM_ERROR`，只请求一次。现有[流测试](../../../tests/bridge-stream.test.mjs#L39-L109)的 Max/Default 真 EOF 用的是自定义基址，官方专测主要覆盖 `[DONE]`；上述独立试验另外覆盖了官方真 EOF。
- **B：宿主范围。** [策略模拟](../../../tests/retry-integration.test.mjs#L44-L85)不运行实际 DSH。已安装 `0.2.2-rc.5` 的 `dsh-llm-retry/src/index.ts` 184–237 行核实了 normal 白名单、预算及可取消等待；`dsh-agent-loop/src/agent.ts` 548–610 行显示先结算失败尝试，从宿主取得重试决定，工具只在成功结算后执行。这些证据不能确认当前 profile 的监听已经启用，也不验证 GUI。插件代码、安装宿主源码与可运行模拟的版本和证明范围应分开记录。
- **C：未独立重跑。** [实施报告](IMPLEMENTATION-001.md#本地验证)中的 C1 定向反证和 C2 全量结果（534 通过、1 项可选打包夹具跳过）是实施方证据，不把 C1 的全量结果用于 C2。本轮没有干净安装、真实推理、原生传输集成或现有 profile 联调。复核未修改 profile，未启用请求转储，记录不包含真实请求或凭据。新增终态诊断用固定摘要；既有请求转储开关、启动日志及宿主会话持久化不在本轮的全链路脱敏证明范围内。

AC-001 已核对与首阶段有关的官方协议、路由和宿主证据，未重新遍历 [AUDIT-001](AUDIT-001.md) 的所有连接环节。AC-002 的常见单终态行为通过离线检查，受 R-001 阻断，R-002 和 R-004 限定证据范围。AC-003 只在适配器及 normal 策略模拟层证明了已支持的输出前恢复，R-003 为适用范围例外。[D-001](DECISIONS.md) 的输出后恢复和普通 Chat 展示不属于 C2，即使后续候选获准实施也需单独验证。
