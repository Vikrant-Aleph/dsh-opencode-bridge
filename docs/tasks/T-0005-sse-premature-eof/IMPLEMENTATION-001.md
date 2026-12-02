# T-0005 · IMPLEMENTATION-001 SSE 提前结束修复

日期：2026-12-02（Asia/Shanghai）。候选 C1：`main` 基准 `ac18b3451aae48db4fe8dee250a5b501aac6da65` 上的工作区差异，未提交、未暂存。对应 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)，无前版。

## 复现与根因

[既有审计 F-001](../../../AUDIT-001.md#L68-L70) 已复现文本流中断。此次在 Windows 用 `git archive HEAD` 建隔离副本，以已有依赖构建原版。原版 `lib/adapter.js` 的 SHA-256 为 `41dbb6e9f752e9f0434897ea4a0cc9f3f6c561b87b33953098f71874f37853e5`，和桌面 profile 的 1.3.0 安装文件一致；桌面宿主包版本为 `0.2.2-rc.5`，离线测试依赖的 DSH LLM 包为 `0.2.2-rc.3`。`git blame` 显示 SSE EOF 落入成功结算的代码早于 1.3.0 目录迁移。

最小场景：替换 `fetch`，用一个返回 HTTP 200 的 `ReadableStream` 逐字节提供 SSE。Max 样本确认请求发出 `reasoning_effort: "max"`，随后收到一段合成思考和用量，未收到任何结束标记就干净关闭。Default 样本确认请求不发 `reasoning_effort`，收到部分正文和用量，最后一个结束帧在 JSON 中途截断。空流及仅收到非字符串 `finish_reason` 也作为反例。

原版四种输入都返回 `finish`，其中 `reason.kind` 为 `stop`。根因是 SSE reader 在 EOF 时结束迭代，适配器跳出循环时不区分显式结束与连接直接关闭；原有检查只拦截未完成的工具批次。含正文和正常结束原因的 Max 对照能完成；缺少标记的 Default 样本也误报成功，说明本地误报不依赖推理挡位。离线样本不能据此判断线上 Max 为什么更易出现此症状。现有诊断日志中的 HTTP 503 和传输错误与本症状没有可关联的请求，不能当作本次断流证据。

## 实际改动与兼容性

- [适配器](../../../src/adapter.ts#L439-L507) 记录 `[DONE]`，只接受非空字符串作为 `finish_reason`。先沿用工具批次校验，再拦截没有任一结束标记的 EOF。复用已有 `PROVIDER_STREAM_ERROR` 分支；已发出文本或思考时继续使用 `PARTIAL_STREAM_ERROR`，保留已发出的片段，不自动重放。
- [流测试](../../../tests/bridge-stream.test.mjs) 扩展按字节分片的夹具，验证上述四种异常以及带结束原因、不带 `[DONE]` 的 Max 响应、`length`、尾部用量、仅带 `[DONE]` 的文本和两类截断工具批次。
- [中文技术说明](../../../TECHNICAL.md#L172-L179)、[英文技术说明](../../../TECHNICAL.us.md#L173-L180) 和[中文变更日志](../../../CHANGELOG.md#L7-L11)、[英文变更日志](../../../CHANGELOG.us.md#L7-L11)已同步。没有改请求协议、模型参数、超时、依赖、持久化或宿主 API；只纠正无有效结束标记的 EOF 被判为成功。

## 实施自检

Windows / Node.js `24.18.0` / TypeScript `5.9.3`，2026-12-02。所有构建及测试在隔离副本中进行，源工作区的构建产物未覆盖。命令中省略 test reporter 的日志路径参数。

| 命令 | 结果 |
|---|---|
| 原版 `node --test tests/bridge-stream.test.mjs` | 连续三次退出 1，每次 8 通过、4 失败，四项均为实际 `stop`、预期 `error`。 |
| 候选 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` | 退出 0。 |
| 候选 `node scripts/clean.mjs`，随后 `node node_modules/typescript/bin/tsc -p tsconfig.json` | 均退出 0；隔离构建无孤儿产物。 |
| 候选 `node --test tests/bridge-stream.test.mjs` | 退出 0，12 通过（AC-001、AC-002）。 |
| 候选 `node --test 'tests/*.test.mjs'` | 退出 0，523 通过、0 失败、1 跳过。取消、错误分类和重试回归均通过（AC-003）；未设置 `RELEASE_TEST_PNPM`，可选打包夹具跳过。 |
| 工作区 `git diff --check`，另核对新增任务记录链接和候选指纹 | 通过；候选六个文件与隔离副本逐文件 SHA-256 一致。 |

没有执行干净的 frozen install：CI 固定的 pnpm `11.28.5` 不在本地 Corepack 缓存，离线查询受阻；原版构建使用缓存 pnpm `12.23.0` 的 `run`（触发已有依赖的自动校验），候选构建直接调用现有 TypeScript。没有运行真实 OpenCode 请求，也未在桌面 profile 安装候选或复查 GUI。本次证明的是桥接的误报分支，不能恢复上游已丢失的输出，也不能确认用户那次中断由上游、代理还是其他路径触发。带显式结束标记但没有正文的响应以及代码模式过滤工具的既有行为未改。独立复核重点见 [FIXES](FIXES.md)。

## 候选指纹

以下为 C1 工作区文件的 SHA-256（不是 Git blob 哈希）。任务过程文档和索引不纳入指纹；原有工作区改动及暂存区均不属于 C1。隔离副本只叠加下列六个文件。

| 路径 | SHA-256 |
|---|---|
| [adapter.ts](../../../src/adapter.ts) | `13c3a0257092166318dd9b7f4ef6eea3f76b3fd1609f67aebea266132a5ac46d` |
| [bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `550730bcabf8fe5f97ca61497a2ae6725d99d2a5b0ea2e9486bec737a57f8447` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `0fbf5df9d5eb225fd513337ac5533e84c357e9f568a24c61993b40400b4714d1` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `ede0e417410398ba5f14e1f51b52fbd49143c8c90de709a0705e7476febc3662` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `9d188f18f42a3acbaf1e4c217bdc6f9fa7904e074af6f8814fc04af4e9a9d065` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `9563e52202c2d4df2adc94c097071da8ef7319ba8eae2980fc475e0427f8bc24` |
