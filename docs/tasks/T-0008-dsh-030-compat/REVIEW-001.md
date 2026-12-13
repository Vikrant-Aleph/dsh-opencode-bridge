# REVIEW-001 C2 离线原型独立审查

- T-0008，2026-12-13（Asia/Singapore）。审查者：独立子代理 `scoped-review`（Command Code DeepSeek）；本文件由主开发据返回的审查结果整理。审查只读，没有修改源码或 profile。
- 适用候选：C2，`main` / `1adc9819dbc1cd3692eb81502c8fb8eba717381a` 加 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 指纹所列未提交内容，不直接适用于后续 C3。
- 结论：**可作为已批准范围内的离线原型**，未发现阻断原型的问题，不作为真实 Desktop 安装或发布结论。
- 独立复跑：隔离目录执行 `node --test tests/scoped-code-mode-host.mjs`，1 通过、0 失败；核对实际 0.3.0-rc.1 Agent loop、ToolsService、PtcToolRegistry 与 prompt assembly 源码。模型步骤先固定选择和工具声明再发 `agent/pre-step`，故注册点选择合理。确认跨 Agent 并行隔离、宿主 guard、两字段输入和旧版回退。

| ID | 审查发现 |
|---|---|
| R-001 | 启动时若 `agents` 尚未装载，C2 的早期能力检查会使 scoped 路径一直关闭，直到插件重载。 |
| R-002 | PTC worker 保留状态，但宿主的丢失提醒按原始程序定义的身份判断；包装条目无法选中该提醒。 |
| R-003 | 审查期间实现和测试已有小幅变更，需复核报告指纹与实际候选一致。 |
| R-004 | 过渡版本 0.2.3-alpha 系列 API 有相似路径，但未做运行复验。 |
| R-005 | Agent 创建通知可能已捕获，插件卸载后该回调若仍更新注册表，会因名称已注销而打断 Agent 创建。 |
| R-006 | 完整提示词覆盖可能压掉 SDK，但不改变已捕获的工具声明；C2 此时仍会在线上提供 `execute`。 |
| R-007 | 官方按 Agent 注册表有非 Agent 目录视图。`execute` 名称在同 scope 仍会参与冲突判断。 |
| R-008 | 旧版默认套件不执行 0.3 集成测试；缺服务时回退的旧测试名称容易误解。 |
| R-009 | 系统测试没有真实 TS 沙箱、取消和审批弹窗；需补充参数和非原步骤保护断言。 |

当前处理状态见 [FIXES](FIXES.md)。
