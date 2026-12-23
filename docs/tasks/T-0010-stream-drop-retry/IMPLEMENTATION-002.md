# IMPLEMENTATION-002 审查后修正传输边界与退避契约

- 任务：T-0010。实施序号：002。候选：C2。日期：2026-12-23（Asia/Singapore）。
- 对应生效规格与方案：[SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)，均为 `APPROVED`（用户 2026-12-23 直接指令处理 [REVIEW-001](REVIEW-001.md) 真实且属于现有授权范围的问题）。
- 关系：[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 记录 C1，保留历史原文；本报告是 C2 的重新交付证据并取代其验收证据适用性（尤其更正“等待为 2000/4000 ms”的表述）。[REVIEW-001](REVIEW-001.md) 与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 不改写、不覆盖；R-001、R-002 的当前状态见 [FIXES](FIXES.md)。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `a066ee7de30337e3ffbd9dbed13bed42138cad6a`。候选未提交、未暂存；工作区保留用户原有 `AGENTS.md` +1 行差异。
- 验证环境：Windows，Node `v24.18.0`，TypeScript `5.9.3`；从 `git archive HEAD` 解包到 `%TEMP%\t0010-reviewfix-staging`，叠加 C1+C2 候选文件，`node_modules` 以 junction 复用；未安装依赖、未调用真实上游、凭据或 profile。C1 基线构建位于 `%TEMP%\t0010-issue8-staging`。

## 本轮根因与修复前证据

### R-001：泛非 `LlmError` 落入可重试 `STREAM_FAILED`

REVIEW-001 核实为真；C1 的 catch 将非 `EgressCoolingError`、非 `LlmError`、非 `TimeoutError` 的普通异常统归为 `STREAM_FAILED`，而该码已列入策略。重复调用方工具名（`planTools` 在 `fetch` 前抛出普通 `Error`）、调用方回调异常、dispatcher 配置异常因此也会让 DSH 在原预算内重跑确定性失败。本轮在 C1 构建上运行新增负对照：三项均为 `calls=3`（预期 1），与 REVIEW-001 探针 `fetchCalls=0 / STREAM_FAILED / retryable=true` 一致。修复方式是只在传输/读取边界识别真实失败，而不是把传输码从白名单退回（那会重新失去 Issue #8 的目标行为）。

### R-002：退避模拟与报告缺少宿主抖动

REVIEW-001 核实为真；只读核对的 `%TEMP%\dsh-issue8-ref\@deepseek-ai\dsh-llm-retry\src\index.ts`（DSH `0.3.0-rc.4`）中 `localDelay` 使用随机抖动，而 C1 的 `normalContract` 固定返回名义延迟，报告写作“等待为 2000/4000 ms”。正确口径为：名义基数 2000/4000 ms，`random()=0` 时 1600/3200 ms，`random()=1` 时约 2400/4800 ms，`random()=0.5` 时 2000/4000 ms；服务器提供且不超过上限的 `providerRetryAfterMs` 直接使用，不加抖动；超过上限的 normal 模式不重试。R-002 不涉及生产实现；修复限于测试模拟、SPEC-002 与本报告的证据更正。

## 实际改动与原因

- [proxy-pool.ts](../../../src/proxy-pool.ts#L383-L392) 新增并导出 `TransportFailure` 与 `asTransportFailure`。`fetchWithPool` 的无池路径与有池 `doFetch` 调用只在真实 fetch 失败时包装；dispatcher 获取/缺失错误保持原错误类型，不变成可重试传输失败；取消/超时在 `signal.aborted` 时不包装，保持原原因。对应 R-001、REQ-002。
- [adapter.ts](../../../src/adapter.ts#L642-L668) 在 catch 中解开 `TransportFailure` 得到原始错误与消息，保留 `EgressCoolingError`、`LlmError`（含 `PROVIDER_STREAM_ERROR`/`STREAM_CLOSED`）、TimeoutError 与取消判定。只有包装过的非取消传输失败归为 `STREAM_FAILED`（输出后非工具为 `PARTIAL_STREAM_ERROR`）；其他普通异常为不可重试 `UNKNOWN`。工具块开始后传输失败为 `TOOL_BRIDGE_INCOMPLETE`；诊断 transport code 仍取原始 cause。响应读取在 [adapter.ts](../../../src/adapter.ts#L833-L840) 仅将非取消 reader 失败包装为 `TransportFailure`。
- [stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs) 现有 11 条扩展为 18 条：新增重复调用方工具名、调用方回调异常、dispatcher 配置异常三项负对照（零 `fetch`、一次尝试、`UNKNOWN`）；新增真实 `fetch` 拒绝正对照（`STREAM_FAILED` 可重试且 `transportCode=ECONNRESET`）；新增工具块开始后的 `TransportFailure` 对照与内部未归类失败 `UNKNOWN` 对照；`normalContract` 改为 DSH 抖动公式，新增 `random()=0` 与 `random()=1` 端点测试，默认 `random()=0.5` 为受控中点。旧 11 条测试与 `bridge-stream`/`retry-integration` 的既有正负结论保留。
- 公开文档同步：[TECHNICAL.md](../../../TECHNICAL.md) / [TECHNICAL.us.md](../../../TECHNICAL.us.md) 明确只有传输/读取边界未归类失败进入新增重试面，其他本地异常保留 `UNKNOWN`；[CHANGELOG.md](../../../CHANGELOG.md) / [CHANGELOG.us.md](../../../CHANGELOG.us.md) 在 `[未发布]` 同步同一句与 R-001 的范围。README 的现有描述未与新行为冲突，没有改动。新增 [SPEC-002](SPEC-002.md)、[PLAN-002](PLAN-002.md)、[FIXES](FIXES.md) 与本报告；旧审查/实施报告保持原文。

## 行为、兼容与回退

- 策略集合仍是 `RATE_LIMIT`、`EGRESS_COOLING`、`STREAM_CLOSED`、`STREAM_FAILED`、`PARTIAL_STREAM_ERROR`；`mode: normal`、`maxRetries: 2`、2000/900000/0.2 不变。没有新增白名单码或提高预算。
- `TransportFailure` 是 `src/proxy-pool.ts` 内部导出类型；`fetchWithPool` 失败调用方看到的错误消息保持原文本，但真实 fetch 失败的类型由原始 `TypeError` 等变为 `TransportFailure`（`cause` 保留原文），adapter 已解包；既有 `proxy-pool` 测试与 `socks-config` 错误文案断言通过。直接 `catch` 外部的消费者若依赖原错误 `name`，需知情：本轮只在共享 helper 中改变传输失败包装类型。  
- 失败码变化：本地准备/回调/dispatcher 普通异常由 C1 的 `STREAM_FAILED` 变为 `UNKNOWN` 且不重试；真实传输 / 读取失败仍为可重试 `STREAM_FAILED` / `PARTIAL_STREAM_ERROR`；输出后的协议失败仍为 `PROVIDER_STREAM_ERROR`；工具块后传输失败为 `TOOL_BRIDGE_INCOMPLETE`。无配置、数据迁移或权限变更。
- 回退：撤销本轮 C2 的 `proxy-pool.ts`、`adapter.ts`、`stream-drop-retry.test.mjs`、TECHNICAL/CHANGELOG 双语差异及新增任务记录即可回 C1；若回 C0 则同时撤销 C1 差异，保留用户原有 `AGENTS.md`。未改工作区 `lib/` 或 profile。

## AC 自检结果

| AC | 结果 | 证据 |
|---|---|---|
| AC-001 | 通过 | `stream-drop-retry.test.mjs` 策略测试；`retry-integration.test.mjs` 精确策略断言；C2 隔离构建通过。 |
| AC-002 | 通过 | 同文件第 2–6、17、18 条：输出前/文本后/思考后重试 2 次请求并成功；连续失败 3 次；默认与端点抖动断言。 |
| AC-003 | 通过 | 同文件第 7–16 条：协议/过滤/工具/取消保持单次；工具块后失败不可重试；本地三类异常 `UNKNOWN`、零 fetch、单次；真实 fetch 拒绝仍 `STREAM_FAILED` 可重试；原 `bridge-stream`/`retry-integration` 正负对照通过。 |
| AC-004 | 通过 | 同文件第 2–4 条：两次请求 `messages` 相同、无失败 marker，首次保留片段；既有工具历史用例通过。 |
| AC-005 | 通过（自检） | 隔离 `tsc --noEmit`/`tsc` exit 0；新测试 18/18；定向 160/160；全量 616 项中 615 pass、1 既有可选 pnpm 夹具 skip、0 fail；本机 HTTP 半流探针两请求成功；公开文档与记录同步。 |

## 实际命令与结果

环境：Windows，Node `v24.18.0`，TypeScript `5.9.3`；工作区未构建（`lib/` 保留旧产物），以下隔离副本 `%TEMP%\t0010-reviewfix-staging` 由 `git archive HEAD` 加全部候选文件解包，链接已装 `node_modules`。

- C1 修复前（`%TEMP%\t0010-issue8-staging` 的 C1 `lib/`）：初始新测试 17 项 → 13 pass、4 fail，exit 1；3 项 R-001 负对照 `actual 3 !== expected 1`；另 1 项为 `random()=1` 浮点表示（2400.0000000000005）与整数断言比较失败，测试按毫秒取整后修正。
- C2 隔离：`node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` → exit 0；`node node_modules/typescript/bin/tsc -p tsconfig.json` → exit 0。
- C2 新测试：`node --test tests/stream-drop-retry.test.mjs` → 18 pass、0 fail，exit 0。
- C2 定向：`stream-drop-retry`、`bridge-stream`、`retry-integration`、`bridge-cancellation`、`request-diagnostics`、`proxy-rotation`、`catalog-v2`、`current-protocol`、`official-cooldown-policy`、`proxy-pool`、`socks-config` → 160 pass、0 fail、0 skip，exit 0。
- C2 全量：`node --test tests/*.test.mjs`（staging）→ 616 tests，615 pass，0 fail，1 skip（既有 `real pnpm pack fixture is compatible with archive validator` 可选夹具），exit 0，duration_ms 15042.7475。
- 本机 HTTP 半流探针（仅 127.0.0.1 回环，无真实上游）：`requests=2, calls=2`；第一次 `PARTIAL_STREAM_ERROR`、保留 `local-fragment`、在策略中可重试；第二次 `stop`、`recovered`，exit 0。
- 静态检查：`git diff --check` → exit 0（仅有 LF→CRLF 提示）；候选 SHA-256 与 staging 副本一致（下节）。旧 `REVIEW-001`/`IMPLEMENTATION-001` 未修改。

## 候选文件与指纹

SHA-256；任务记录与索引为过程记录，不计入业务候选。`AGENTS.md` 用户原有 +1 行不属于候选且未改。`README.md`/`README.us.md` 与两个既有测试文件和 C1 指纹相同；其余文件为 C2 更新内容。

| 文件 | SHA-256 |
|---|---|
| [src/adapter.ts](../../../src/adapter.ts) | `2b868453250405f0ddafceb3fe8b140e68615776abb815bde6772d74897c5ed7` |
| [src/proxy-pool.ts](../../../src/proxy-pool.ts) | `1ff9963403ff1e92877891411ad33c7c758f51f86fb9a0c18554cc1ab25a47dd` |
| [tests/bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `f378d0c661a287770437c8ca284a5d13a77c3f747a9dc44fae12807bb297e437` |
| [tests/retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) | `42dd011da19ee82bafde2348222bbc4e9a0b100ed5ee8c6ec794636ed6e8190f` |
| [tests/stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs) | `d2c52eb971ca328f0675f85190bdf053305d241bee230d2970d45aa023b056fb` |
| [README.md](../../../README.md) | `63f0a1faec00c74ef2c7d3103eb4d714ffea62bf79085f1e569f59371df47967` |
| [README.us.md](../../../README.us.md) | `ed0cba9bc99a9d74bfc946e58b5ef3896ac5c30d5e5877d0051574a242d3fde6` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `e42a8e279c66fdb9e41a4f97e5f694f9ed1b7b384383c4019da5092835e24bd9` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `5302d7dc5bda9220c2f30cbf2c34bc92b9a9a413bc0e9d5fab2d94f21d71d97d` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `2d01c3b4e9def73b4bb3f5034b82b2df434f6248e2439d45cdf8c6fd7b74f10c` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `fb8ec254f8ee68ebdf6842e02967558a91fb47d87fc31383d78a691e06a18c64` |

## 未完成、风险与审查重点

- 未运行真实 DSH 桌面轮次、真实上游、profile 安装或 GUI；证据为源码核对、离线测试和 127.0.0.1 回环探针，不代替现场验收。未做干净依赖安装或打包发布。
- 工作区 `lib/` 仍是旧构建产物（按项目规则只在隔离目录构建）；运行中插件未获得 C2，构建、安装、集成与发布仍需另行授权。
- 剩余风险：共享 `fetchWithPool` 的真实 fetch 失败现在抛 `TransportFailure`，外部直接调用 error 对象的代码若依赖原 `name` 会受影响，消息与 cause 保留；`adapter` 已解包，原有调用方/测试未见影响。`STREAM_FAILED` 仍是原始无包装异常的保留码；只有经 `TransportFailure` 边界或已识别的官方断流进入可重试路径。DSH 0.3.0-rc.4 结论来自临时源码而非锁定依赖或 CI 测试。
- 审查重点：R-001 的真实 fetch/读取失败是否仍可重试而本地准备/回调/dispatcher 异常是否保持一次；`TransportFailure` 对 LlmError/超时/取消的保留；R-002 的模拟公式与报告口径是否一致；候选指纹、隔离构建、全量与回环证据及旧报告是否未被改写。主开发未标 `VERIFIED`，等待独立复审。
