# INVESTIGATION-001 标题延后门控的作用范围

- 任务：T-0016。基准：`main@bd047096a414c1522bc192491248024ef386b067`。记录时间：2026-12-28 21:10（Asia/Singapore）。
- 环境：本机运行 DSH `0.4.0-rc.1`；只读检查安装包内的客户端与标题服务源码以及本插件源码。

## 结论

**不是无条件影响所有会话。** 插件的延后逻辑只在标题请求最终路由到本插件的 `OpenCodeFreeAdapter` 时生效；它不会拦截或延后其他 adapter 的标题请求，也不会延后任何会话的主回复。

但存在一条容易误解的跨会话路径：DSH 的会话标题默认走共享“辅助模型”，而不是固定跟随当前会话的主模型。如果共享辅助模型或 `Session titles` 任务覆盖被设置为 OpenCode Bridge 的模型，那么即使会话主模型是其他 provider，该会话的自动标题请求也会进入本插件 adapter，从而被延后或在未完成轮次时跳过。此时现象看似“影响所有会话”，实际影响的是所有经由共享辅助模型路由到本插件的标题请求。

如果标题任务选择 `primary`、固定到其他 provider，或共享辅助模型处于默认 `automatic` 且 `deepseek-account`/`deepseek-official` 候选可用，则该会话的标题不经过本插件门控。需要结合当前 DSH 的共享辅助模型和 Session titles 设置判断本机实际路由；本次只读核对未取得可据以确认当前选择的非敏感设置值，不能仅凭源码断言本机所有会话都受影响。

## 插件侧证据

- [adapter.ts](../../../src/adapter.ts) 的 `streamWithModel()` 只在 `options.purpose === 'session-title'`、存在 `titleTurn` 且存在 `sessionId` 时调用门控；返回 false 后抛出 `TITLE_SKIPPED`。聊天请求和其他 purpose 不调用。其他 provider 的 adapter 不会经过这个类。
- [index.ts](../../../src/index.ts) 的 `titleGate` 仅作为 `titleTurn` 选项注入本插件构造的 adapter；没有把门控注册到 DSH 的标题服务或其他 adapter。
- [title-gate.ts](../../../src/title-gate.ts) 的 `ctx.on('session/event')` 与 `session/disposed` 监听器确实观察所有会话，但回调只维护每会话的 `TurnState` 与等待者，不调用 DSH 的调度或改变其他请求。`wait()` 只由本插件 adapter 的标题请求调用；有 `turn/start` 时等到 `turn/end`，`completed` 以外或取消时返回 false。观察所有会话不等于延后所有会话。

## DSH 0.4.0-rc.1 标题路由证据

- 安装的 `@deepseek-ai/dsh-session-title-llm/src/index.ts`：`bindSessionTitleModel()` 声明 `session-title` 槽，`defaultModel: 'auxiliary'`、`defaultEffort: 'lowest'`（第 167-174 行）；`executeSessionTitleLlm()` 通过该槽解析 route，并以 `purpose: 'session-title'`、`sessionId: request.session.id` 调用 `ctx.llm.prepareCall(...).stream(...)`（第 236-258 行）。
- 安装的 `@deepseek-ai/dsh-session-title-first-prompt-llm/src/index.ts` 与 `dsh-base/cordis.patch.yml`：默认挂载 first-prompt 标题 provider，绑定同一辅助模型槽；标题的 `automatic` 触发由 `dsh-session-title` 在记录到主请求 header 后发起。
- 安装的 `@deepseek-ai/dsh-auxiliary-model/src/index.ts`：共享配置 `model` 默认 `automatic`，默认候选依次为 `deepseek-account/deepseek-flash`、`deepseek-official/deepseek-flash`（第 97-103 行）；`select()` 先读任务覆盖，否则读任务默认 `auxiliary`（第 224-244 行），`automatic` 依候选可用性选择，均不可用时回退到会话主请求的 route。任务覆盖若指向固定 `{ provider, model }`，则直接使用该路由，不经过共享候选。
- `dsh-session-title` 在自动生成前从主请求 header 记录 `route` 并传给 provider，provider 再用它作为 `auxiliary` 组路由约定的 `primary` 回退参数；这只是回退，不是固定跟随主模型。

## 影响判定与建议

- 会话主模型是 OpenCode Bridge：标题通常也走本插件（除非标题覆盖到其他 provider），受门控是预期行为。
- 会话主模型不是 OpenCode Bridge，但共享辅助模型或 Session titles 固定为 OpenCode Bridge：标题仍走本插件，门控会生效，影响只限于标题请求，不阻塞主回复。
- 会话主模型和标题路由都不是 OpenCode Bridge：本插件不参与该标题请求，没有延后。
- 本次没有改代码。若希望把门控严格限定在“主模型使用 OpenCode Bridge 的会话”，需要另行设计并在会话主请求 route 上取条件；在此之前可先核对 DSH 设置中的共享辅助模型与 Session titles 选项。
