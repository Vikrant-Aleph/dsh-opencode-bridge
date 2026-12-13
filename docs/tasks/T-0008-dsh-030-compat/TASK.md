# T-0008 DSH 0.3.0-rc.1 兼容

- 日期：2026-12-13（Asia/Shanghai），发布更新 2026-12-14。类型：兼容修复。生命周期：`IN_REVIEW`。集成 / 发布：`MERGED` / `RELEASED`（`v1.4.0`，发布提交 `857c972`）。最终验收仍待 R-002、R-009、R-012 复审。
- 来源：用户 2026-12-13 决定把本机 DSH 更新到 `0.3.0-rc.1`（nightly 通道当前版本），并要求随后开发与测试。前置：[T-0007](../T-0007-optional-ptc-load/TASK.md) 的可选 PTC 执行器容错。
- 基准：`main`，HEAD `857c972`（`v1.4.0`），包含 T-0007 与 C4。工作区 `D:\project\opencode-free-model-dsh`。
- 当前源码候选：C4 / `1.4.0` 已提交并发布，已按用户批准安装到 `desktop`。标题延后见 [IMPLEMENTATION-003](IMPLEMENTATION-003.md)；C3 的加载与 Code Mode 见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 和 [TEST-001](TEST-001.md)，进度见 [PROGRESS](PROGRESS.md)。用户 2026-12-14 授权更新公开文档并发布 `1.4.0`。
- 生效规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。用户批准离线原型：跟随所选 provider、不全局暴露工具、不要求切换 PTC 预设。
- 授权变更：用户明确允许以 C3 替换 `desktop` 的 C1，随后批准安装 C4（标题延后）、更新公开文档并发布 `1.4.0`。已提交发布提交、推送 main 与 tag，由 tag 工作流创建 GitHub Release；不发布 npm。未代发推理请求。
- 已知 0.3.0 API 漂移（本地对 `0.3.0-rc.1` 类型检查得出）：
  - `ToolRunContext.toolSet` 移除，旧 `execute` 无法再借用当前步骤工具集。
  - `ToolsService.register` 去掉 `{ when }`，逐 provider 激活不再存在；新增 scoped registry / `include`。
  - 新 PTC 注册表只接受 TypeScript runtime；旧 executor 路径保持其支持的语言。
  - `ImageRequestTarget.maxBytes` 改为 `maxImageBytes` 与 `imageTargetBytes`。
- 审查：[REVIEW-001](REVIEW-001.md) 仅适用 C2；[REVIEW-002](REVIEW-002.md) 对 C3/C4 为有条件通过；[REVIEW-003](REVIEW-003.md) 复审 R-001 至 R-015，R-010 至 R-015 见 [FIXES](FIXES.md)。真实 Desktop、PTC 持久状态与上游对话未列为本轮验收，不据离线测试宣称已恢复免费对话。
- 已接受残余风险（用户 2026-12-14 00:31）：R-010 失败轮次后的极端迟到自动标题按 best-effort 处理；R-011 长轮次可能没有标题。两项不再作为合并/发布阻断项，但保留在 FIXES。
- 发布前门禁：R-012 的公开文档已更新并通过文档测试/`release-check`，待复审；R-014 的 0.3.0-rc.1 隔离夹具必须手工复跑并记录；R-015 明确 T-0008 审查不覆盖 T-0007 的独立验收，T-0007 仍为 `IN_REVIEW`。
- 复审结论：REVIEW-003 已结束本轮代码审查循环（无新 P0/P1，R-001/R-003/R-005/R-006/R-008/R-013/R-014/R-015 已复核）；R-002、R-009 仍为最终验收/真实 Desktop 条件，R-012 文档已更新待复审。发布已完成，但不得据此标记 `ACCEPTED` 或最终验收。
