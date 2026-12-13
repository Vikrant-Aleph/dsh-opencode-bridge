# IMPLEMENTATION-003 自动标题延后到轮次结束

- T-0008 / C4，2026-12-13（Asia/Singapore）。基准 `main` / `1adc9819dbc1cd3692eb81502c8fb8eba717381a`，叠加 T-0007 与 C3。候选未提交；用户要求在新特性确认发版前不写公开文档，本报告只作为审查材料。
- 本报告在标题功能上补充 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)；C3 的加载、Code Mode、图片字段和旧版兼容内容不变，其指纹仍适用。

## 问题与目标

DSH 的会话标题服务在主请求头提交后立即排入标题模型调用，不等回复结束。OpenCode Bridge 因此会在主请求之外同时发出第二个上游请求；回复失败时这个标题请求也已经花费，并且仍会生成标题。用户要求：回复完成后再生成标题；失败或取消时保留已有默认标题，不再补发请求。其他模型、手动刷新标题不受影响。

## 行为

- 只拦截经过桥接适配器、`purpose: 'session-title'` 的自动标题请求；普通对话请求不经过这道门。
- 用已提交的 `session/event` 跟踪轮次：`turn/start` 标记运行中，`turn/end` 只在 `reason.kind === 'completed'` 时放行。
- 当前没有运行中的轮次（例如轮次结束后手动刷新标题，或标题服务在轮末重新排程）直接放行，保持原行为。
- 轮次失败、取消、阻塞或达到最大 token：标题请求不发送，已有的本地 default 标题保留。
- 等待期间标题服务自身的超时或取消信号会结束等待并按跳过处理。
- 插件在轮次中途加载时，首次查询读取一次会话日志恢复 `turn/start` / `turn/end` 边界；会话销毁和插件卸载会释放等待中的请求。
- 标题服务的超时从它创建调用时开始计时，等待回复也计入；回复时长超过标题插件 `timeoutMs` 时标题可能被跳过。

## 改动

| 文件 | 改动与原因 |
|---|---|
| [title-gate.ts](../../../src/title-gate.ts) | 新增事件驱动的标题闸门：按会话跟踪轮次、等待完成、处理取消与销毁、必要时单次扫描日志。不访问网络。 |
| [adapter.ts](../../../src/adapter.ts) | 新增 `titleTurn` 选项；`streamWithModel` 在序列化/发送前只对标题请求询问闸门，拒绝时抛 `TITLE_SKIPPED`，不发请求。 |
| [index.ts](../../../src/index.ts) | 在 apply 中创建闸门并登记卸载；把 `titleTurn` 传给适配器。服务不可用时不注入，保持旧行为。 |
| [title-gate.test.mjs](../../../tests/title-gate.test.mjs) | 轮次完成、失败/取消、无运行轮次、中途加载、会话销毁、插件卸载、无事件宿主共 7 项。 |
| [title-deferral.test.mjs](../../../tests/title-deferral.test.mjs) | 失败跳过不发请求、成功放行、聊天不询问闸门、无会话/无闸门保留旧行为、闸门异常回退共 5 项。 |

未改标题服务的提示词、标题长度、路由或超时配置，也未改其他模型。公开 README、TECHNICAL、CHANGELOG 按用户要求暂不更新。

2026-12-14 发布补充：用户随后授权发布 `1.4.0` 并更新公开文档，中英文 README、TECHNICAL、CHANGELOG 已改为描述当前两条 Code Mode 路径和标题延后；本节“暂不更新”只适用于当时。

## 验证

- 环境：Windows x64，Node `24.21.0`，pnpm `11.28.5`；依赖按 `pnpm-lock.yaml` 安装。
- `pnpm typecheck`、`pnpm build`：通过。
- `pnpm test`：593 项，592 通过、1 跳过、0 失败；新增专项 12 项全部通过。
- 已构建并安装到 `desktop` 的 C4 归档：`artifacts/desktop-c4-c634de1a/dsh-opencode-bridge-1.3.1.tgz`，SHA-256 `583145a253999299279ef017a256c1f3025b7dc839228f7048c9f14c72aa9bcc`。插件管理器返回 `application: applied`，`include:dsh-opencode-bridge` 为 `active`；安装的 `title-gate.js` 与构建产物同为 `2df43bdcb652ab3e519d5738a384fa56b0260b743c37b01d7a950385da28de5a`。
- 用户实机报告标题问题“似乎已经修好了”。本轮没有提取 C4 后的标题/轮次事件时序，也没有核对失败轮次是否确实未发标题请求；该项仍属用户观察，不算结构化证据。
- 回滚备份：`C:\Users\Vikrant\.dsh\backups\T-0008-C4-20261213-2306`（C3 插件目录、C3 tarball、profile 清单）。

## 未验证与风险

- 真实 Desktop 上的标题时序、失败轮次零请求、长回复超时行为尚未用日志确认。
- 被跳过时宿主标题服务会记录一条 `automatic title generation failed` 警告；这是宿主日志，不是桥接诊断日志。
- 闸门依赖 `session/event` 与 `session/disposed`；宿主缺少这些事件时闸门返回 undefined，标题恢复旧行为，不会阻断对话。
- 标题服务的超时没有因延后而调整；超长回复可能没有标题。
- 未独立审查，未提交、未推送、未发布。

## 审查重点

1. 轮次边界与标题请求排入的相对顺序，尤其是首个请求和同轮后续步骤。
2. 失败/取消后是否真的零上游请求，以及是否只保留 default 标题。
3. 标题服务超时、用户切换模型、用户新消息替代旧标题任务时，等待是否被正确释放。
4. 手动刷新标题和轮次结束后排程的请求是否仍按原行为执行。
5. 其他模型/其他供应商是否完全不受影响。

## 候选指纹

SHA-256；C4 新增或修改的文件。C3 未变文件见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)。

```text
1821d75b9f6d27e60bcd0f5525aac4fd847244a45b60f5910825bc17873911f7  src/title-gate.ts
91b0bdd5bf89d6605b2caac7caafb888966c64c065264385ddc3dbd4f97f1a11  src/adapter.ts
dc85dd05b3c085140eef3e7893a5655e5f8bdaf47f1b544e5a8d4fd9dbd9046d  src/index.ts
1787bd3b605fd494413331a298fdff7e73194e3c8610b5d5a83cab36da145b8b  tests/title-gate.test.mjs
370a9e6d23062a2d81c0a6fb4d57435b8900458a4d64b4e5015fdf9d6aed854d  tests/title-deferral.test.mjs
```
