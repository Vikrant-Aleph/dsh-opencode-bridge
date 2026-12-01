# T-0003 文档风格优化

- 类型：docs / governance
- 生命周期：`IN_PROGRESS`
- 责任角色：主开发 Agent；待独立审查者；最终验收人
- 用户目标：未来项目文档必须用 `humanizer-zh`；用它改写所有原来的文档；已满足或不需要改的不改。
- 本轮范围：按 `SPEC-002` / `PLAN-002` 执行持久规则、全量非 TASK 文档改写、双语同步、CHANGELOG 和验证；不修改业务源码。
- 禁区：不覆盖未提交改动；不处理第三方/生成/历史受保护内容；不新增无关功能；不改事实；不提交/push/发布；不调用真实服务。
- 基准 HEAD：`5e9081e7923899aa05d8b57ad54a2b3d51117291`
- 工作区：`D:\project\opencode-free-model-dsh`，`main`，存在既有未提交改动；见 [`PROGRESS.md`](PROGRESS.md)。
- 当前有效规格：[`SPEC-002`](SPEC-002.md) `APPROVED`（`SPEC-001` 保留）
- 当前有效计划：[`PLAN-002`](PLAN-002.md) `APPROVED`（`PLAN-001` 保留）
- 批准：用户于 2026-12-01 明确批准 `SPEC-002`、`PLAN-002`、范围、持久化、CHANGELOG、验证和隔离验证；批准不包含提交、推送、发布或真实服务调用。
- 当前候选代码/文档状态：文档改写进行中；业务源码不变。
- 当前实施报告：[`IMPLEMENTATION-001`](IMPLEMENTATION-001.md)。
- 最新审查：无；未进入独立审查。
- 进度：[`PROGRESS.md`](PROGRESS.md)
- 决策：暂无独立 DECISIONS；`SPEC-002` §9 的待确认项已由用户批准。
- 集成 / 发布：`NOT_MERGED` / `NOT_RELEASED`
- 下一步：文档改写和语义对照已完成；最终隔离链被既有 `src/catalog.ts` typecheck 错误阻塞，待该无关改动修复后复跑完整链。
