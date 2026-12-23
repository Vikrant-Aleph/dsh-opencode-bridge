# PROGRESS T-0010

- 更新时间：2026-12-23（Asia/Singapore；复审后验收、`v1.4.2` 发布并归档）。主开发 Agent 负责调查、实现、测试、记录、验收与发布；工作区 `D:\project\opencode-free-model-dsh`，分支 `main`，发布前 HEAD `a066ee7de30337e3ffbd9dbed13bed42138cad6a`，发布提交 `88e663529494b43114347d10c0e40824cd75b6de`。当前生命周期 `DONE`（原地归档），集成 / 发布 `MERGED` / `RELEASED`（`v1.4.2`）。
- 工作区范围：开始时 `git status --short` 仅有用户原有 ` M AGENTS.md`（+1 行）；本任务未改该文件。当前候选 C2 处理 [REVIEW-001](REVIEW-001.md) R-001/R-002，文件与指纹见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)；C1 历史见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。任务记录在 `docs/tasks/T-0010-stream-drop-retry/` 和 [INDEX](../INDEX.md)，不纳入业务候选指纹。
- 外部操作：无外部网络探针、真实模型、凭据、profile 安装或发布。仅读取公开 issue 页面、仓库文件、安装的 DSH `0.3.0-rc.4` 源码和本机 127.0.0.1 HTTP 回环；回环仅使用合成 SSE。

## 工作项

| 工作项 | 状态 | 证据 / 完成内容 |
|---|---|---|
| W-001 策略码与预算 | DONE | `RETRYABLE_CODES` 追加 `STREAM_FAILED`、`PARTIAL_STREAM_ERROR`；`mode`、`maxRetries=2`、退避不变。 |
| W-002 失败分类收窄 | DONE | 只有 `STREAM_FAILED` 在非工具输出后改报 `PARTIAL_STREAM_ERROR`；协议类 `PROVIDER_STREAM_ERROR` 保留；`toolCallStarted` 后 `STREAM_FAILED` 改报 `TOOL_BRIDGE_INCOMPLETE`；日志文案按 `outputStarted`。 |
| W-003 离线回归 | DONE | 新增 `tests/stream-drop-retry.test.mjs`（11 条）；更新 `bridge-stream` 与 `retry-integration` 的预期失败码和策略清单。 |
| W-004 文档与记录 | DONE | README、TECHNICAL、CHANGELOG 中英同步；TASK/SPEC/PLAN/DECISIONS/PROGRESS/IMPLEMENTATION 与索引已写。 |
| 隔离构建与全量测试 | DONE | 见下方验证结果；工作区 `lib/` 未改。 |
| 独立审查 / 正式验收 | 复审通过 | C1 已由 REVIEW-001 有条件通过（无 P0/P1，R-001/R-002 为 P2）。REVIEW-002 已独立复审 C2 并判通过，审查循环结束；尚未正式验收，主开发不自行标 `VERIFIED`，复审由审查者记为 `VERIFIED`。 |
| C2 W-005（R-001）传输/本地边界 | DONE | `proxy-pool.ts` 新增 `TransportFailure` 并只包装真实 fetch/读取失败；`adapter.ts` 解包并保留原 `LlmError`/Timeout/取消/协议分类，其他本地异常改报 `UNKNOWN`（不可重试）；新增负对照与正对照。 |
| C2 W-006（R-002）抖动契约 | DONE | `stream-drop-retry.test.mjs` 的 `normalContract` 改为 DSH `localDelay` 公式与可注入 `random`；新增 `random()=0`=[1600,3200] ms、`random()=1`≈[2400,4800] ms 断言；SPEC-002/IMPLEMENTATION-002 更正名义值与范围，未改生产代码。 |
| C2 W-007 核验与文档 | DONE | C2 新测试 18 pass；定向 160 pass；全量 616 项 615 pass/1 skip/0 fail；本机 HTTP 半流探针两次请求成功；TECHNICAL/CHANGELOG 双语补充 `UNKNOWN`；FIXES、TASK、PROGRESS、IMPLEMENTATION-002 已落盘。 |

## 根因与验证摘要

- 修复前基线：`node_modules\.bin\tsc.CMD -p tsconfig.json --noEmit` 退出 0；`node --test tests/bridge-stream.test.mjs tests/retry-integration.test.mjs` 83 通过、0 失败。工作区旧 `lib/` 上运行新增 `tests/stream-drop-retry.test.mjs`：11 项全部失败（0 通过），覆盖策略缺少两个码、输出前/后均只请求一次、连续失败只请求一次，以及输出后协议失败被误报为 `PARTIAL_STREAM_ERROR`、工具块开始后失败被误报为 `PARTIAL_STREAM_ERROR`。
- 根因：适配器在 catch 中把 `outputStarted` 后几乎所有非工具失败统一改报为 `PARTIAL_STREAM_ERROR`，而 normal 策略白名单只包含 `RATE_LIMIT`、`EGRESS_COOLING`、`STREAM_CLOSED`。因此通用传输/读取异常先成为 `STREAM_FAILED` 或 `PARTIAL_STREAM_ERROR`，却被 DSH `llm-retry` 判定不合格；同时该码混入了内容过滤、畸形事件等确定性失败，不能直接加入白名单。
- DSH 证据：只读提取安装目录 `resources/app.asar` 内的 `@deepseek-ai/dsh-llm-retry@0.3.0-rc.4` 与 `@deepseek-ai/dsh-agent-loop@0.3.0-rc.4` 源码到 `%TEMP%\dsh-issue8-ref`：`dsh-llm-retry/src/index.ts` 以 `policy.retryableCodes.includes(failure.code)` 与 `maxRetries` 决定重试；`dsh-agent-loop/src/agent.ts` 在 `finish.kind === 'error'` 时先结算 `assistant/attempt`，再调用 `agent/request-error`，仅成功结算才执行工具；`dsh-session` 文档与 `known-event-types` 说明该事件不加入模型可见历史。
- 官方对照：仓库 `research/opencode-src` 的 `packages/core/src/model-retry.ts`、`packages/core/src/session/runner/step.ts` 对 `isInterruptedStream`（含读取中的 Transport 失败与 `incomplete-stream`）允许在已有输出后重试，和本修复方向一致。
- 修复后：在隔离 staging 中构建，新增 11 条通过；策略与相关流/取消/诊断/目录/代理测试 132 通过；全量 609 项中 608 通过、0 失败、1 项既有可选 pnpm 打包夹具跳过。纳入任务记录后的最终复跑耗时 15202.9843 ms，退出 0。类型检查（含工作区 `tsc --noEmit`）与隔离构建退出 0；`git diff --check` 退出 0（仅工作区行尾提示）；10 个业务/测试/公开文档候选与 staging 的 SHA-256 一致。详见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。

## 阻塞与下一步

- 阻塞：无。
- 边界：未运行真实 DSH 桌面端到端轮次、真实上游断流探测或 GUI 验收；测试只模拟已核对的 DSH normal 策略和适配器输出，不执行真实宿主工具。工作区 `lib/` 仍是旧构建产物，直接在原工作区跑新测试会命中旧 `lib/`；需先构建或使用隔离已构建副本。未送独立审查、未提交、未发布。
- 下一步：已由 [REVIEW-002](REVIEW-002.md) 完成独立复审，待负责人办理正式验收；若需集成或发布，由有权用户另行授权。

## REVIEW-001 后处理（2026-12-23）

- C1 审查后，用户直接要求核实并修复 REVIEW-001 中真实且属于现有授权范围的问题。台账见 [FIXES](FIXES.md)，C2 实施证据见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)，生效规格/方案为 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)；历史 `REVIEW-001`、`IMPLEMENTATION-001`、`SPEC-001`、`PLAN-001` 保持原文。
- R-001 核实：C1 构建 `%TEMP%\t0010-issue8-staging` 上，新增三项负对照中重复调用方工具名、发请求前回调异常、dispatcher 配置异常均 `calls=3`（应为 1），与 REVIEW-001 探针 `fetchCalls=0 / STREAM_FAILED / retryable=true` 一致。修复后三项均零 fetch、一次尝试、`UNKNOWN` 不可重试；真实 fetch 拒绝与读取断流仍可重试；同文件工具块后的传输失败为不可重试 `TOOL_BRIDGE_INCOMPLETE`，内部未归类失败为 `UNKNOWN`。
- R-002 核实：只读核对 DSH `dsh-llm-retry/src/index.ts:60-64,217-238` 的 `localDelay` 后，确认正确口径为名义基数 2000/4000 ms，`random()=0` → 1600/3200 ms，`random()=1` → 约 2400/4800 ms（JS 浮点 2400.0000000000005/4800.000000000001），`random()=0.5` → 2000/4000 ms；有效服务器提示不加抖动。测试模拟已改用该公式并注入种子，SPEC-002/IMPLEMENTATION-002 已更正 C1 报告的“等待为 2000/4000 ms”表述。
- C2 隔离验证（`%TEMP%\t0010-reviewfix-staging`，Node 24.18.0，TypeScript 5.9.3）：`tsc --noEmit`、`tsc` 构建 exit 0；`node --test tests/stream-drop-retry.test.mjs` 18 pass/0 fail；定向 11 个测试文件 160 pass/0 fail/0 skip；全量 `node --test tests/*.test.mjs` 616 tests、615 pass、1 既有可选 pnpm 夹具 skip、0 fail，exit 0，duration_ms 15042.7475。`git diff --check` exit 0（仅行尾提示）。
- 本机回环探针（合成 SSE，127.0.0.1）：`requests=2, calls=2`；首次 `PARTIAL_STREAM_ERROR`、保留 `local-fragment` 且可重试，第二次 `stop`、`recovered`，exit 0。日志保存在 `%TEMP%\t0010-reviewfix-loopback.log`，不含真实请求或凭据。
- 未完成/剩余风险：真实 DSH 桌面端到端轮次、真实上游、profile 安装或 GUI 未验收；`lib/` 未重建，运行中插件未获得 C2；无干净依赖安装或打包发布；共享 `fetchWithPool` 的真实传输错误类型包装为 `TransportFailure`（消息/cause 保留），adapter 已解包，外部直接消费者如依赖原 `name` 需知情。

## REVIEW-002 独立复审结果（2026-12-23）

- [REVIEW-002](REVIEW-002.md) 复审 C2：独立重建隔离 `lib/`，原工作区只读类型检查 exit 0，定向 160 pass、全量 616 项中 615 pass / 1 既有可选 skip / 0 fail，11 项候选指纹一致；重复工具探针得到不可重试 `UNKNOWN` 且零 fetch，本机 HTTP 半流首请求可重试 `PARTIAL_STREAM_ERROR`、第二请求 `stop`。
- R-001、R-002 均在 [FIXES](FIXES.md) 更新为 `VERIFIED`；无新阻断发现。复审结论为**通过**，审查循环结束，任务仍 `IN_REVIEW`，待正式验收；真实 DSH 宿主体验是验收时须明确的剩余验证边界，审查通过不授权合并、安装或发布。

## 正式验收与 v1.4.2 发布准备（2026-12-23）

- 正式验收与发布授权：用户在复审通过后直接指令“结束审查，归档任务，发布新版”，据此形成 [REPORT-001](REPORT-001.md)；任务转 `ACCEPTED`，按仓库 tag 流程准备 `v1.4.2`。npm publish 不在仓库发布流程内，未执行；真实 DSH 宿主体验等边界保留为发布剩余风险，不写成已现场验证。
- 版本变更：`package.json` 从 `1.4.1` 升为 `1.4.2`；双语 README 各 4 处版本针同步；双语 CHANGELOG 将本次修复移入 `[1.4.2] - 2026-12-23`，保留空 `未发布` / `Unreleased` 小节。未改锁文件、依赖或公共行为。
- 隔离验证：`%TEMP%\t0010-release-1.4.2` 从当前工作区复制源码并复用已装依赖；`tsc --noEmit`、隔离 `tsc` 构建 exit 0；全量 `tests/*.test.mjs` 616 项中 615 pass、0 fail、1 项既有可选夹具跳过，exit 0。
- 发布元数据：`node scripts/release-check.mjs --tag v1.4.2` → `Release validated: v1.4.2`；`release-notes.mjs 1.4.2` 生成双语正文，exit 0；`git diff --check` exit 0（仅行尾提示）。
- 本地候选包：`npm pack --pack-destination release-assets --json` exit 0；`release-check.mjs --tag v1.4.2 --root <隔离目录> --archive-dir <assets>` → `Release validated: v1.4.2 (86 files)`；生成并 `--verify` 复验 `SHA256SUMS`，均 exit 0。

## v1.4.2 发布结果（2026-12-23）

- 发布提交 `88e663529494b43114347d10c0e40824cd75b6de` 已推送 `main`；轻量 tag `v1.4.2` 指向同一提交并已推送。`main` 在发布前包含独立保留的用户 `AGENTS.md` 改动提交 `db51930`，未改其内容；发布提交纳入 T-0010 代码、测试、版本针、任务与验收记录。
- GitHub `Change checks` run [51321979634](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51321979634) 成功；`Tagged plugin release` run [51322024857](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51322024857) 成功，`build`、`publish` job 均 completed/success。
- GitHub Release [v1.4.2](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.2)（id `494482473`）已发布，`draft=false`、`prerelease=false`，发布时间 `2026-12-23T11:34:50Z`，目标提交为 `88e6635`。
- 发布资产：`dsh-opencode-bridge-1.4.2.tgz`（255603 字节，SHA-256 `223ead10cf83462d744440c9f34545e56a650c7b7067a8ff60e3d49e5a59a17c`）与 `SHA256SUMS`（96 字节，SHA-256 `c21041abcc93b756b66bb5b77820fed944b548e06b545fea5f1e994ecc925a8a`）。下载后 `release-checksum.mjs --verify` exit 0，提交 LF 树配归档 `lib/` 的 `release-check --archive-dir` 得到 `Release validated: v1.4.2 (86 files)`、exit 0；工作区 CRLF 副本的首轮 `client.js` 字节差异未改动发布资产。
- 任务已原地归档，索引移入历史区；TASK 标 `DONE`、`MERGED` / `RELEASED`。未发布 npm，未安装本地 profile；真实 DSH 宿主轮次等剩余风险保留。本段记录在已发布 tag 之后提交，不改写 tag 或 Release。
