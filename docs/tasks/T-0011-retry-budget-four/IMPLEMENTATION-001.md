# IMPLEMENTATION-001 普通重试预算调整为四次

- 任务：T-0011。实施序号：001。候选：C1。日期：2026-12-23（Asia/Singapore）。
- 对应规格与方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)，均 `APPROVED`（随用户直接指令“把次数改成4吧”生效）。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `cd17ebea60a2855d10f0e9b66162364d9da4d875`（`v1.4.2` 发布记录提交）。候选未提交、未暂存；工作区干净起始，未触碰前序 `T-0010` 文档或用户其他文件。
- 关系：本任务是在 `v1.4.2` 发布后的独立参数调整；`T-0010` 的实现、审查、验收与发布证据保持原样，本报告不重写其内容。工作区 `lib/` 未重建；验证在隔离副本 `%TEMP%\t0011-retry-budget-staging` 中从当前候选源码构建。
- 验证环境：Windows，Node `v24.18.0`，TypeScript `5.9.3`；隔离副本由 `git archive HEAD` 解包、叠加本轮改动文件、以 junction 复用现有 `node_modules`。无真实上游、凭据或 profile。

## 实际改动与原因

- [adapter.ts](../../../src/adapter.ts#L200-L205)：`resolveRetryPolicy` 的 `maxRetries: 2` 改为 `maxRetries: 4`；`mode: 'normal'`、`retryableCodes`、`initialDelayMs: 2000`、`maxDelayMs: 900000`、`jitterRatio: 0.2` 全部保持。原因：用户确认希望提高普通重试次数，同时保留现有 15 分钟服务器等待语义与退避配置；不采用官方客户端的 10 次/10 秒本地上限组合，因为那需要独立上限字段并会改变等待行为。
- [retry-integration.test.mjs](../../../tests/retry-integration.test.mjs#L44-L70)：精确策略断言改为 `maxRetries: 4`；连续 `RATE_LIMIT` 失败用例改为 5 次请求、四个延迟 `[2000,4000,8000,16000]`；官方 `STREAM_CLOSED` 恢复上限从三次改为五次请求；15 分钟 `providerRetryAfterMs` 用例改为四次 900000 ms、五次请求。`normalContract` 的本地等待改为与 DSH `localDelay` 相同的抖动公式（默认种子 0.5），保持与既有契约一致。
- [stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs#L76-L144)：策略检查改为 `maxRetries=4`；输出前/后传输断流连续失败停止于 5 次请求、四次延迟；抖动端点测试改为四项预期（`random()=0`: 1600/3200/6400/12800 ms；`random()=1`: 约 2400/4800/9600/19200 ms，毫秒取整后断言）。不可重试分类、本地异常、工具块开始后失败、消息历史不重放等既有用例保持。
- 公开文档同步：[README.md](../../../README.md) / [README.us.md](../../../README.us.md) 由“最多自动重试两次”改为“四次/four automatic retries”；[TECHNICAL.md](../../../TECHNICAL.md) / [TECHNICAL.us.md](../../../TECHNICAL.us.md) 更新 `max 4` 与官方预算说明；[CHANGELOG.md](../../../CHANGELOG.md) / [CHANGELOG.us.md](../../../CHANGELOG.us.md) 在 `[未发布]` 新增“普通重试预算从 2 次提高到 4 次”的变更条目，并说明首次请求后最多 5 次请求、保留 15 分钟等待上限和原有退避。历史 v1.4.2 条目未改。

## 行为、兼容与回退

- 策略：`mode: normal`、`maxRetries: 4`、`retryableCodes: ['RATE_LIMIT','EGRESS_COOLING','STREAM_CLOSED','STREAM_FAILED','PARTIAL_STREAM_ERROR']`、`initialDelayMs: 2000`、`maxDelayMs: 900000`、`jitterRatio: 0.2`。一个步骤最多 5 次请求（1 次首次请求 + 4 次重试）；默认种子下四次本地等待为 2000/4000/8000/16000 ms，总名义等待约 30 秒，抖动范围约 24–36 秒。服务器给出的可重试等待仍最多接受 15 分钟且不加抖动；超过上限的 normal 请求不重试。
- 未改失败码分类、工具保护、取消、配置 schema、RPC、依赖或持久化数据；原有不可重试边界继续由 `bridge-stream`/`retry-integration`/`stream-drop-retry` 用例覆盖。没有数据迁移。
- 回退：把 `src/adapter.ts` 的 `maxRetries` 改回 2，恢复本轮两个测试、六份公开文档和任务记录即可恢复 `v1.4.2` 行为。

## AC 自检结果

| AC | 结果 | 证据 |
|---|---|---|
| AC-001 | 通过 | `retry-integration.test.mjs` 精确策略断言（mode、maxRetries 4、白名单、退避参数）与 `stream-drop-retry.test.mjs` 策略断言通过。 |
| AC-002 | 通过 | `retry-integration.test.mjs` 5 次请求/四个 2000–16000 ms 延迟、四次 900000 ms 提示；`stream-drop-retry.test.mjs` 传输断流 5 次/四延迟与 `random()=0/1` 端点通过。 |
| AC-003 | 通过 | `bridge-stream`、`retry-integration`、`stream-drop-retry` 原有不可重试码、工具块开始后、取消、本地异常和协议失败用例在定向/全量中通过。 |
| AC-004 | 通过（自检） | 双语文档与 `[未发布]` 日志已同步；隔离 `tsc --noEmit`、`tsc` 构建、定向 160 项、全量 616 项（615 pass、1 既有可选 pnpm 夹具 skip、0 fail）与 `git diff --check` 通过；历史文件未改。 |

## 实际命令与结果

环境：Windows，Node `v24.18.0`，TypeScript `5.9.3`；候选与隔离副本路径见上。工作区未执行构建，`lib/` 保持 `v1.4.2` 旧产物。

- 基线红灯（`%TEMP%\t0011-retry-budget-baseline`，`v1.4.2` 构建 + 更新后的 `stream-drop-retry.test.mjs`、`retry-integration.test.mjs`）：`node --test tests/stream-drop-retry.test.mjs tests/retry-integration.test.mjs` → 58 tests，49 pass，9 fail，0 skip，exit 1。失败包括旧策略 `maxRetries:2`、旧 3 次请求/2 延迟及旧提示 3 次请求，证明确需修改策略。
- 隔离类型检查/构建：`node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` → exit 0；`node node_modules/typescript/bin/tsc -p tsconfig.json` → exit 0。
- 定向（`stream-drop-retry`、`retry-integration`、`bridge-stream`、`bridge-cancellation`、`request-diagnostics`、`proxy-rotation`、`proxy-pool`、`socks-config`、`catalog-v2`、`current-protocol`、`official-cooldown-policy`）：160 pass、0 fail、0 skip，exit 0，duration_ms 740.7823。
- 全量（`node --test tests/*.test.mjs`，staging）：616 tests，615 pass，0 fail，1 skip（既有 `real pnpm pack fixture is compatible with archive validator` 可选夹具），exit 0，duration_ms 14598.0936。
- 静态：`git diff --check` exit 0（仅有工作区行尾提示）；候选 9 文件 SHA-256 与 staging 副本逐项一致。

## 候选文件与指纹

SHA-256；`docs/tasks/` 与 `docs/tasks/INDEX.md` 属于过程记录，不计入业务候选。`lib/` 未改。

| 文件 | SHA-256 |
|---|---|
| [src/adapter.ts](../../../src/adapter.ts) | `814406549a6457924149911718ccf25b07af55bac0e30576f0cd091c70b50c13` |
| [tests/retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) | `33f41c6b68076f834379e3555dfe0097f2eab31f09dd639a48804133e03a2ce1` |
| [tests/stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs) | `6232c1cd3fe189fc08735fde7c0ab7b3026fb32bbf791a8c3ca19025b7ddc130` |
| [README.md](../../../README.md) | `e3cdefc3716e66e0f6289e6af386beaf679f544e94c7cc1623b0a457b6e74ff1` |
| [README.us.md](../../../README.us.md) | `0cb62b3a7dfc4bbdf2515dc089f966f62676611e0336b6678b552987e559902a` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `229b97ea08adf36599340145ed86699f592e41cf5d093c8a79da99496de60e63` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `e343144c1ad75a77d10a91f23929da80b784c1ff5ea83450e97098d2432869d3` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `6796d7bc02635c7c63480c91bcf2e2a6f9764cd4ed4d04bfb4f079630afd05e1` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `5e8f6559e859b73ad6709b49ebd45b15e01d3f9f595dee5854edb58fff33f9e5` |

## 未完成、风险与审查重点

- 未运行真实 DSH 桌面端到端轮次、真实上游、profile 安装或 GUI；未送独立审查、未正式验收、未提交、未推送、未发布；已发布 `v1.4.2` 仍是 2 次重试，工作区 `lib/` 仍是它的构建产物，运行中插件未获得候选。
- 剩余行为影响：连续可重试失败的持续时间从约 6 秒（3 次请求）增加到约 30 秒（5 次请求，抖动约 24–36 秒）；仅改次数，未把本地退避上限改为 10 秒，也未把预算改为官方客户端的 10 次。若未来需要完全对齐官方客户端，应作为单独公共策略变更重新确认。
- 审查重点：`maxRetries` 精确为 4 且其他策略字段未变；请求/延迟数量边界是否覆盖；15 分钟提示和不可重试分类是否未受影响；公开文档与 `[未发布]` 日志是否只描述新候选而不改写历史 v1.4.2 记录。
