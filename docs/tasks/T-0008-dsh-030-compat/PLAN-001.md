# PLAN-001 按 Agent 引入具名 PTC 工具

- T-0008；版本 001；状态 `APPROVED`；对应 [SPEC-001](SPEC-001.md)。
- 基准：`main` / HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a`；C2 继承 C1 的加载、图片目标字段兼容，不覆盖之前的安装。

1. W-006 / AC-001、AC-002：按宿主迁移指南，用 `AgentToolRegistry` 提供具名工具。根据 `agent/created`、已提交的 `model/selection`、根注册表变动和现有 Agent 初始化刷新。`agent/pre-step` 在声明捕获之后，不适合注册该步要用的工具。现有 PTC 根不改。
2. W-007 / AC-003、AC-004：具名 `PtcToolRegistry` 不调用 `mountRoot()`。提示词段与程序都取宿主同一个 `ToolStep`；新旧工具定义不混用。程序只接受旧的两个参数，沿用宿主 pipeline。适配器对新版读取宿主提示词，不再额外渲染第二份 SDK。
3. W-008 / AC-005：在隔离目录对照 C1/C2，运行新版真实注册表集成测试和旧版完整测试。将代码指纹、命令和未实测项目写入实施报告，再交独立审查。

回退：只撤销 C2 的 scoped 接入及其适配器增量和专项测试，保留 C1 的加载容错、直接声明回退和图片兼容。日常 profile 不受本轮候选影响。
