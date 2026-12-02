# T-0006 · AUDIT-001 模型连接对照

日期：2026-12-02（Asia/Shanghai）。对应 [SPEC-001](SPEC-001.md)；工作区 `main@ac18b34` + T-0005 C1；官方源码 `723e0a9105c2ab103a5138429d8c3f508416a5c3`。只对照本地检出和合成用例，不推断现时网关行为。

| 连接环节 | 对照证据 | 判定和边界 |
|---|---|---|
| 目录与刷新 | [官方 V2](../../../research/opencode-src/packages/core/src/models-dev.ts#L549-L617)、[桥接目录](../../../src/catalog.ts#L36-L45) | 已有同源 V2、内置快照/缓存、ETag 和同轮重试。官方自定义源与回退行为不属于当前插件配置；不把「官方」等同于复制全部发现策略。桥接仍只收明确输入、输出都为零价的免费聊天模型；[官方输出收费测试](../../../research/opencode-src/packages/core/test/plugin/provider-opencode.test.ts#L2037-L2051) 说明两者不能无条件合并。 |
| 模型选择与路由 | [官方选择](../../../research/opencode-src/packages/core/src/session/runner/model.ts#L81-L120)、[官方协议选择](../../../research/opencode-src/packages/core/src/models-dev.ts#L252-L287)、[桥接准备](../../../src/adapter.ts#L195-L215) | 官方显式模型失效不直接回退，桥接仍允许手填/未知 ID 走配置基址。分类为公共兼容差异，改前须确认；不扩大到 Responses 或其他模型类别。 |
| 请求与能力 | [官方请求编码](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L869-L916)、[官方预算](../../../research/opencode-src/packages/core/src/session/model-request.ts#L95-L104)、[桥接请求](../../../src/adapter.ts#L329-L363) | 同为 OpenAI Chat；Flash 的 Max 映射到 `reasoning_effort`。待核对目录 token 字段、流用量开关及其它 reasoning 字段的可复现输入。现有 `minOutputTokens` 和附件、凭据、代理的配置/信任边界不随对照自动改变。目录和推理 UA 当前分别固定两个版本；不能仅凭目录版本改推理传输常量。 |
| 网络、取消与超时 | [官方 HTTP](../../../research/opencode-src/packages/ai/src/route/transport/http.ts#L95-L145)、[官方默认时限](../../../research/opencode-src/packages/ai/src/schema/options.ts#L47-L65)、[桥接请求信号](../../../src/adapter.ts#L320-L328)、[桥接原生传输](../../../src/bun-transport.ts#L219-L238) | 已知缺口：发请求和 reader 挂起时的宿主取消不完整，原生依赖 `wreq-js@3.2.0` 声明 `signal`，其请求与 body 取消各有生命周期。验证头部等待、读取挂起、资源释放和超时分类；不连带改现用的全程时限默认值。 |
| SSE 与用量 | [官方 SSE 组帧](../../../research/opencode-src/packages/ai/src/route/framing.ts#L38-L89)、[官方用量](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L960-L1003)、[DSH 用量契约](../../../node_modules/@deepseek-ai/dsh-llm/lib/types/types.d.ts#L159-L181) | 待修：桥接目前按行处理，尚未完整支持多行 SSE；用量缺 choice-level、缓存写/别名和总量。官方的输入包含缓存，DSH 的输入不含缓存，需转换，不能直接复制。 |
| 结束、失败与恢复 | [官方结束原因](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L929-L957)、[官方 EOF](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L1325-L1346)、[官方重试测试](../../../research/opencode-src/packages/core/test/session-runner.test.ts#L6508-L6542) | 官方路由未收到 `finish_reason` 视为断流；显式失败、过滤和未知原因不算成功。桥接用宿主已有终态表达；自定义中继保留 `[DONE]` 兼容。HTTP/SSE 共享错误分类、`length` 后的官方会话续接与普通重试仍分别核对。 |
| 工具 | [官方结束与工具](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L1269-L1306)、[桥接工具](../../../src/adapter.ts) | 官方可从 `stop` 等场景拿到已确认工具，也支持缺字段后的补全策略。桥接保持明确的 `tool_calls` 才派发整批、仍由 DSH 审查和执行，不模仿可能触发真实工具的新模式。 |

## DSH 恢复的已知边界

桌面宿主包为 `0.2.2-rc.5`，工作区开发依赖为 `0.2.2-rc.3`，早期 peer 只是声明。rc.5 已安装源码中，`dsh-agent-loop/src/agent.ts` 485–503、548–610 显示失败流先写为 `assistant/attempt`，宿主有重试决定时，同一步生成新的 attempt；只有成功的 assistant 结算后才会触发本地工具批次。732–748 从当前会话消息面重建请求，已提交的工具结果可回放，失败流不进模型请求；这不等于任意新调用都能按语义去重。

`dsh-llm-retry/src/index.ts` 184–237 允许在现有预算内按错误码重试，等待可取消；`dsh-client-ui-chat/src/client/conversation-nodes/assistant.ts` 303–329、373–382 显示普通 Chat 按 turn/step 更新同一节点，开始重试时不保留失败片段为单独消息。`dsh-session/src/index.ts` 811–831 明示追加日志不等同磁盘同步落盘。上述结论来自安装源码，未修改、未执行真实 profile，也未验收运行中聊天界面。
