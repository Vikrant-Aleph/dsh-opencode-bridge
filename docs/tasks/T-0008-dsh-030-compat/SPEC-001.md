# SPEC-001 普通会话自动启用 Code Mode

- T-0008；版本 001；状态 `APPROVED`。用户明确批准离线原型，沿用 `main` / HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a` 上的未提交兼容候选。
- 目标宿主：DSH `0.3.0-rc.1`。 [Issue #6](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/6) 的加载修复仍保留；本轮验证的是加载恢复后，普通会话如何按所选 provider 使用 Code Mode。

| 验收项 | 可观察行为 |
|---|---|
| AC-001 | 普通会话选桥接模型，首次模型步骤就有 `execute`；其他 provider 的 Agent 和子 Agent 不因它而获得该工具。不要求切换 PTC 预设。 |
| AC-002 | 模型切换、Agent 销毁和插件卸载会撤下工具；既有 PTC 根注册表不被替换。宿主的非 Agent 工具目录可列出注册名，但无有效步骤不能执行。 |
| AC-003 | `execute` 只访问当前步骤声明、且调用时仍可见的工具；`skill` 与 `subagent` 保持直连，不接受额外的沙箱或超时参数。嵌套调用继续经过 DSH 的审批和 guard。 |
| AC-004 | 两个并行 Agent 的 SDK 与实际绑定不串线；适配器保留现有 `execute` 名称和两字段参数。一个同名的非桥接工具不触发 Code Mode。 |
| AC-005 | 旧版冻结依赖回归通过；缺少可选执行器仍可导入。新版在隔离目录使用正式 0.3.0-rc.1 注册表和合成请求验证。 |

不变更默认模型、预设、依赖和配置契约。不装入日常 profile，不请求真实上游，不提交或发布。保留宿主对工具的限制：限制 `execute` 的预设不被强制开启。真实 Desktop/Node PTC 工作者、持久状态和上游对话的验证不在本轮范围。
