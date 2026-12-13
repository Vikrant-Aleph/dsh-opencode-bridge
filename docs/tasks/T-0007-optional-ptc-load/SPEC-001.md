# SPEC-001 可选 PTC 执行器缺失时的插件加载

- 任务：T-0007。版本：001。状态：`APPROVED`（用户 2026-12-13 直接指令范围内的最小修复）。
- 基准：HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a`，候选 C1。

## 原始意图

Issue #6 报告：DSH 0.2.3-alpha.4 + `dsh-opencode-bridge@1.3.1` 下插件配置为启用但运行时未加载，`fiberPhase` 为 `null`，设置里没有免费模型，日志每次启动都出现：

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@deepseek-ai/dsh-tool-executor-ptc'
        imported from ...\dsh-opencode-bridge\lib\code-mode.js
```

报告把根因指向 `lib/code-mode.js` 的顶层静态导入，并给出两条路线：最小容错导入，或完整迁移到 `@deepseek-ai/dsh-tool-registry-ptc`。

## 目标

1. 宿主不提供可选包 `@deepseek-ai/dsh-tool-executor-ptc` 时，插件入口仍能完成模块加载并注册模型发现与 LLM 适配器。
2. 该情况下 Code Mode 关闭并退回直接声明，日志留下可诊断的 `warn`，不静默失败。
3. 宿主提供该包时，1.3.1 的 Code Mode 行为不变。
4. 不改公共契约：`package.json` 的可选 peer、插件配置、线上工具声明形状、权限与沙箱流程都不变。

## 非目标

- 迁移到 `@deepseek-ai/dsh-tool-registry-ptc`，或在 DSH 0.2.3-alpha.3+ 上恢复 Code Mode。
- 修改线上 `execute` 的名称、描述和参数形状。
- 新增运行时依赖、版本号变更、发布或安装到 profile。

## 正常与异常路径

- 正常：宿主提供 PTC 运行时与执行器包。加载期导入成功，`createCodeMode` 注册 `execute`，按 provider 过滤，SDK 用真实 output schema 渲染。
- 正常：宿主没有 PTC 运行时。保持 1.3.1 的 `info` 分支，返回 `undefined`。
- 异常：宿主没有执行器包。导入失败被捕获，`createCodeMode` 记一条 `warn` 并返回 `undefined`，适配器声明直接工具。
- 异常：包存在但导入失败（传递依赖缺失、模块损坏等）。同样降级并记录原因，不做重试，不影响插件其余部分。
- 边界：模块级只导入一次，失败结果缓存；后续请求不重复尝试，也不改变已注册的模型发现。

## 兼容与安全

- 权限与沙箱不降低：Code Mode 关闭时工具调用仍由 DSH 派发和校验。
- `peerDependencies` 保持可选；不因缺少该包拒绝安装。
- 顶层 `await import()` 依赖宿主以 ESM 方式加载插件。DSH 当前按 ESM 导入（Issue 日志的 `ERR_MODULE_NOT_FOUND` 来自 ESM 解析），但未在真实 0.2.3-alpha.4 宿主上实测，列入剩余风险。

## 需求与验收

- REQ-001：执行器包不可解析时，`lib/index.js` 导入成功且导出非空。
- REQ-002：该情况下 `createCodeMode` 返回 `undefined`，并产生一条含错误码/原因的 `warn`。
- REQ-003：执行器包可用时，`execute` 仍只注册一次，`when` 只对配置的 provider 为真。
- REQ-004：类型检查、构建与既有测试不回归。

- AC-001：模拟包缺失的子进程导入 `lib/index.js` 成功，`createCodeMode` 返回 `undefined`，日志含 `ERR_MODULE_NOT_FOUND`。测试：`tests/code-mode-optional-ptc.test.mjs` 第 1 条。
- AC-002：依赖完整时，`createCodeMode` 返回 handle，注册一次 `execute`，provider 判定符合预期。测试：同文件第 2 条。
- AC-003：修复前构建运行 AC-001 测试失败，错误与 Issue 日志一致；修复后通过。
- AC-004：`pnpm typecheck`、`pnpm build`、`pnpm test` 通过，既有测试保持通过。
- AC-005：中英文技术文档与 README 如实描述回退条件和 0.2.3-alpha.3+ 的 Code Mode 缺失。
