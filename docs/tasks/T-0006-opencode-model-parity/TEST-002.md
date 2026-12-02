# T-0006 · TEST-002 C8 主开发自检（非独立复核）

日期：2026-12-03（Asia/Shanghai）。**性质声明：本文件是主开发 Agent 的实施方自检，不是独立复核。** 独立复核代理因模型额度耗尽而停止（交接见 [PROGRESS](PROGRESS.md)），R-004、R-008、R-009 等在 C7/C8 上修复的问题因此保持 `FIXED_PENDING_REVIEW`，不由本文件提升为 `VERIFIED`。REVIEW-001～004 为前任独立复核者绑定 C2～C6 的产出，结论不受影响。

## 候选与环境

C8（[IMPLEMENTATION-007](IMPLEMENTATION-007.md)）：`main@ac18b3451aae48db4fe8dee250a5b501aac6da65` + 16 文件未提交差异，含 `wreq-js@^3.3.0` 升级。验证在 Git 归档创建的隔离副本（`%TEMP%\opencode-sse-fb6487df3a614efda227cc2c0b2e8626\repo`）执行，候选文件与主工作区逐项 SHA-256 一致（见[实施报告指纹](IMPLEMENTATION-007.md#指纹)）；node_modules 只读复用主工作区（已装 `wreq-js@3.3.0`）。Windows / Node `24.18.0` / TypeScript `5.9.3`。输入全部为内存夹具与 `127.0.0.1` 回环；未调用真实推理、未改运行 profile。

## 自检结果

| 检查 | 结果 | 覆盖 |
|---|---|---|
| `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`；`node scripts/clean.mjs`；全新编译 | 均退出 0 | 构建 |
| `node --test tests/bridge-stream.test.mjs tests/retry-integration.test.mjs tests/bridge-cancellation.test.mjs tests/bun-transport.test.mjs tests/http-errors.test.mjs` | **112 通过、0 失败、0 跳过**（原生头部取消、显式重定向 manual/error/follow、429/500 错误体取消全部实际执行） | R-001～R-007 回归；R-004 路由分类与原生选项；R-009 全部非法形状 |
| `node --test 'tests/*.test.mjs'` | **576 项：575 通过、0 失败、1 项可选打包夹具跳过**（`RELEASE_TEST_PNPM` 未设置） | 全量 |
| 隔离副本内运行 [native-cancel-loopback.mjs](fixtures/native-cancel-loopback.mjs)（`wreq-js@3.3.0`） | 五种模式 `jsSettled: true` 且 `socketClosedInWindow: true`（含四种原生配置） | R-008 取消后对端连接关闭 |
| 停止复核代理后主工作区与隔离副本候选指纹复验、`git diff --check`、任务记录链接与尾随空白检查 | 均通过 | 记录完整性 |

3.2.0 同一夹具的反例（四种原生配置均不关闭）见 [TEST-001](TEST-001.md)。R-004 的原生跨源重定向 `Host` 头差异仅记录（[TEST-001](TEST-001.md)），未改依赖行为。

## 剩余风险

未做真实网关、HTTPS、代理下的传输验证；未在运行中的 DSH profile 安装候选或验收 GUI 的原位重试展示；未做干净全新依赖安装。C7/C8 待真正可用的独立复核后再关闭对应问题；本自检不替代 REVIEW-005。
