# SPEC-001 标题门控仅作用于主请求使用本插件 provider 的会话

- 任务：T-0016。版本：001。状态：`APPROVED`（用户 2026-12-28 直接修复指令）。
- 基准：`main@a6ee4ca5321c03c35e046db4873bb1ad54f1831c`。

## 问题与目标

当前 `title-gate` 只要标题请求进入本插件 adapter 就会按会话轮次等待。DSH 0.4.0-rc.1 默认通过共享辅助模型生成标题；当共享辅助模型或 `Session titles` 任务覆盖指向 OpenCode Bridge 时，主模型不是本插件的会话也会被延后或跳过标题。

1. 标题门控只在会话主请求使用的 provider 属于本插件注册的 `providers`（配置为空时回落为 `opencode-bridge`）时等待轮次结束。
2. 主请求使用其他 provider 的会话，即使标题请求经共享辅助模型进入本插件 adapter，也立即返回可发送，不等待也不因轮次失败而跳过。
3. 保留本插件主模型会话的既有行为：轮次运行中等待完成，失败、取消、阻塞或达到 max token 时跳过，已无运行轮次时直接放行。
4. 主路由优先读取会话的 `requestHeader().config.provider`；该方法不存在或抛错时回退到实时 `request/header` 事件或会话日志快照中的最新 provider。无法确认主路由时不延后。
5. 增加离线回归测试，更新双语 README、TECHNICAL 与 CHANGELOG 的未发布说明。

## 非目标

- 不改变 DSH 如何选择标题模型，不拦截其他 adapter 的标题请求，也不改变主回复。
- 不把标题门控变成新的硬阻断，不改变 `TITLE_SKIPPED`、RPC、服务端、依赖或配置 schema。
- 不提交、推送、安装或发布本任务候选。

## 需求与验收

- REQ-001：仅配置的桥接 provider 被判为门控范围；其他主模型和无法确认的主路由立即放行。对应 AC-001、AC-003。
- REQ-002：桥接主模型会话的等待、完成放行、失败/取消跳过、运行前放行、mid-turn 恢复与释放行为保持。对应 AC-001、AC-004。
- REQ-003：主路由读取按 `requestHeader()`、实时 `request/header` 事件、日志快照顺序可靠回退，当前请求头优先于旧事件。对应 AC-002、AC-003。
- REQ-004：相关测试、全量测试、类型检查、隔离构建与双语说明更新完成。对应 AC-004。

- AC-001：旧构建 `lib/title-gate.js` 上新测试红灯，至少覆盖非桥接主模型、配置 provider 列表、事件回退与未知路由；新实现通过。
- AC-002：有/无 `requestHeader()` 两种场景下，桥接主模型会话在运行轮次等待并在完成后放行，非桥接主模型会话立即放行。
- AC-003：配置 `providers: ['route-one', 'route-two']` 时 `route-two` 等待而 `opencode-bridge` 不等待；当前 `requestHeader()` 为非桥接时不受旧 `request/header` 事件影响；无确认路由立即放行。
- AC-004：定向与全量测试通过，类型检查无诊断，隔离构建成功，`git diff --check` 通过，文档与任务记录一致。
