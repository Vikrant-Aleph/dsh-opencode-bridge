# REVIEW-001 T-0010 传输断流重试独立审查

- 任务：T-0010。审查轮次：001。日期：2026-12-23（Asia/Singapore）。
- 审查对象：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)，候选 C1；生效依据为 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)（均 `APPROVED`）。
- 基准与工作区：`main`，`D:\project\opencode-free-model-dsh`，HEAD `a066ee7de30337e3ffbd9dbed13bed42138cad6a`。
- 候选绑定：C1 仍为未提交、未暂存的工作区改动。独立重算的十个业务、测试和公开文档文件 SHA-256 均与实施报告一致。`AGENTS.md` 另有原有 `+1` 行差异，`docs/tasks/INDEX.md` 和任务目录为过程记录，均不计入候选。
- 结论：**有条件通过**。没有发现 P0 或 P1；核心适配器行为、构建和离线测试可复现。仍有两项 P2 和一项真实宿主验证缺口，见下文。本结论不是正式验收，也不表示已合并或可发布。

## 候选范围与基准核对

`git status --short --branch` 为 `main...origin/main`；HEAD 与任务和实施报告一致，没有暂存差异。本次候选为：

| 文件 | 审查时 SHA-256 |
|---|---|
| [src/adapter.ts](../../../src/adapter.ts) | `a7312486026b1c1f5b302abe88a9657b7c4c73f25edc74206e6e8b9538d6ec81` |
| [tests/bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `f378d0c661a287770437c8ca284a5d13a77c3f747a9dc44fae12807bb297e437` |
| [tests/retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) | `42dd011da19ee82bafde2348222bbc4e9a0b100ed5ee8c6ec794636ed6e8190f` |
| [tests/stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs) | `505186404020b425af0b58de5eff3e7a04be6766faeea42f63b75b8ad88c16f0` |
| [README.md](../../../README.md) | `63f0a1faec00c74ef2c7d3103eb4d714ffea62bf79085f1e569f59371df47967` |
| [README.us.md](../../../README.us.md) | `ed0cba9bc99a9d74bfc946e58b5ef3896ac5c30d5e5877d0051574a242d3fde6` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `6f000f4ec7cb6714e8035b807a95e249a3630b9a7b177b9fa34056cc2ba8b984` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `235c491bb7b0754346729e586ea6441d87c7301f58c59584971fda1d424a54a8` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `39389b765f8666e04a97bd5587b2e12282c0dadba93dd3b473562292c8dcb43c` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `7edeb68ae8bd07ea067c43f82755e694cab2000952da52973b8d3ac8430ffe36` |

[TASK](TASK.md) 只指向 `SPEC-001` / `PLAN-001` 和 `IMPLEMENTATION-001`，没有把更高编号草稿或旧实施报告作为本轮依据。`APPROVED` 及“用户直接指令”的记载来自任务记录；其原始对话不在本轮可访问材料中，本报告不另行认定授权范围。`AGENTS.md` 的差异也没有被描述成 C1 改动。

## 实际验证

为保持业务源码与忽略产物不变，`pnpm build` 不在原工作区执行。审查将工作区复制到 `%TEMP%\t0010-review-20261223`，排除 `.git`、旧 `lib/` 和 `research/`，`node_modules` 以只读依赖入口复用，再从候选源码全新编译。环境为 Windows、Node `v24.18.0`、TypeScript `5.9.3`。

| 检查 | 实际结果 |
|---|---|
| 原工作区 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` | exit 0，不生成文件 |
| 隔离副本 `node scripts/clean.mjs`、`node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`、`node node_modules/typescript/bin/tsc -p tsconfig.json` | 三次均 exit 0；生成新的隔离 `lib/` |
| 隔离副本定向套件：`stream-drop-retry`、`bridge-stream`、`retry-integration`、`bridge-cancellation`、`request-diagnostics`、`proxy-rotation`、`catalog-v2`、`current-protocol`、`official-cooldown-policy` | exit 0；132 pass、0 fail、0 skip |
| 隔离副本全量 `node --test`（`tests/*.test.mjs`） | exit 0；609 项，608 pass、0 fail、1 项既有可选 `pnpm pack` 夹具 skip |
| `git diff --check` | exit 0；只有 LF→CRLF 提示 |
| 独立指纹核对 | 十个业务、测试和公开文档文件与实施报告 10/10 一致 |

另外执行了两项只使用内存或本机回环的探针，没有调用真实模型、上游、凭据、profile 或安装：

- 本机 HTTP 服务器先发送一条带文本增量的 SSE，随后销毁连接；适配器实际收到传输错误，保留 `local-fragment` 块，以 `PARTIAL_STREAM_ERROR` 结束，该码在策略中可重试。这独立覆盖了真实 Node 传输错误到适配器分类的路径。
- 以重复调用方工具名构造一次请求：适配器在调用 `fetch` 前以 `STREAM_FAILED` 结束，`retryable=true`，`fetchCalls=0`。这是 R-001 的证据。

读取了 `%TEMP%\dsh-issue8-ref` 中已安装 `@deepseek-ai/dsh-llm-retry` 的 `0.3.0-rc.4` 源码：`src/index.ts:60-64` 对本地退避应用实际随机抖动，`:213-238` 按 `retryableCodes` 与 `maxRetries` 决定重试；同目录 `dsh-agent-loop/src/agent.ts:525-545` 失败时先结算 `assistant/attempt`，只有成功 finish 才进入 `:568-579` 的工具执行。未运行这些宿主模块。

## 需求与验收矩阵

| 需求 / AC | 审查结果 | 依据与边界 |
|---|---|---|
| REQ-001 / AC-001：策略含两个码，预算和退避不变 | 通过 | [策略](../../../src/adapter.ts#L127)及 [policy](../../../src/adapter.ts#L199-L206) 的集合、`normal`、两次上限、2000/900000/0.2 与测试精确断言一致。 |
| REQ-001 / AC-002：输出前、文本后、思考后断流按两次预算重试 | 通过（离线） | 新增测试第 2–6 条在合成流上得到两次请求、三次耗尽；本次实际回环也得到可重试的部分输出码。延迟的“精确 2000/4000 ms”问题见 R-002。 |
| REQ-002 / AC-003：不扩大重试面 | 部分满足 | 内容过滤、畸形 SSE、中继 EOF、工具块后超时及未归类失败都有一次请求的验证，输出后仍保留对应原码。但宽泛 catch 产生的本地非传输 `STREAM_FAILED` 也会重试，见 R-001。 |
| REQ-003 / AC-004：重试请求不包含失败片段，首次片段仍输出 | 通过（适配器与合成契约） | 新增测试核对两次请求的 `messages` 完全一致、第二请求不含 marker、首次保留文本/思考块；既有已确认工具历史用例通过。实际 DSH 的 attempt 结算只读核对，未现场验证。 |
| REQ-004 / AC-005：双语文档、类型检查、离线构建和测试 | 通过（验证证据有修正项） | 六份公开文档中英内容对应；类型检查、隔离构建、定向和全量测试均复现。实施报告中的精确退避表述不适用于真实宿主，见 R-002。 |

## 发现清单

### R-001 · P2 · 泛非 `LlmError` 被归为可重试 `STREAM_FAILED`

- **位置：** [adapter.ts](../../../src/adapter.ts#L127)、[失败归类](../../../src/adapter.ts#L648-L668)；一个实际抛错点在 [opencode-protocol.ts](../../../src/opencode-protocol.ts#L269-L276)。
- **触发条件：** 流路径中在 `fetch` 之前或之后抛出不是 `LlmError`、也不是 `TimeoutError` 的普通异常。例如调用方工具列表含重复名称时，`planTools` 在发请求前抛出 `Error('Duplicate caller tool names cannot be bridged.')`。日志器或其他前置对象抛普通异常也走同一归类。
- **实际结果：** catch 把这个错误归为 `STREAM_FAILED`，而该码已加入策略白名单。独立探针得到 `kind=error, code=STREAM_FAILED, retryable=true, fetchCalls=0`。接入该策略后，DSH 会为确定性本地失败再跑两次，累计增加约 4.8–7.2 秒的实际抖动等待；没有工具派发或数据写入。
- **预期：** REQ-002 只让响应读取或传输失败进入新增重试面。重复工具名等确定性调用准备错误应只失败一次并保持其非传输语义。
- **影响与根因：** catch 原本就把“未识别异常”统一写作 `STREAM_FAILED`，作为日志分类尚无问题；本次把这个宽口径类别直接加入 DSH 重试白名单，便扩大了重试范围。实施报告已把它列为剩余风险，但不能代替需求范围的核实。
- **最小修复建议：** 在传输和响应读取边界把真正的断流包装为可识别类型，或只把这类失败映射到新增的可重试流码；其他普通异常保留非重试失败码。补一个“发请求前抛本地异常仍只执行一次”的负对照，同时保留本次回环断流正对照。
- **复验方法：** 重跑上述重复工具探针，预期 `fetchCalls=0`、终态不可重试；再跑本机 HTTP 半流探针、新增 11 条及全量套件，确认真实传输断流仍可重试、工具块后仍不重试。

### R-002 · P2 · “normal 契约”退避模拟省略宿主抖动，精确时延证据与真实实现不符

- **位置：** [stream-drop-retry.test.mjs](../../../tests/stream-drop-retry.test.mjs#L31-L51)，尤其是固定返回基础退避的 `:48`；[IMPLEMENTATION-001 §实际命令与结果](IMPLEMENTATION-001.md#L48) 和 [AC-002 表](IMPLEMENTATION-001.md#L36) 的精确时延记载。
- **触发条件：** 用该模拟或实施报告核对实际 DSH 重试等待。已安装 `dsh-llm-retry@0.3.0-rc.4` 的 `src/index.ts:60-64` 使用 `1 - jitterRatio + 2 * jitterRatio * random()`；`:221-238` 再用该值计算本地等待。
- **实际结果：** 测试辅助函数把等待固定为 `[2000, 4000]`，忽略其刚断言的 `jitterRatio=0.2`；报告写“等待为 2000 ms、4000 ms”。按真实公式，两次基础窗口分别应为 1600–2400 ms 和 3200–4800 ms。预算次数仍是最多两次重试，没有发现生产代码少算或多算宿主等待。
- **预期：** 验证记录应区分名义基础退避与宿主实际范围；声称“模拟已核对契约”时应采用真实抖动公式或明确的播种值，不能把无抖动的固定时间写作真实等待。
- **影响与根因：** 这是测试模拟与证据表述的保真度问题，不改变适配器的策略参数；若只凭该断言验收，会误以为 2000/4000 ms 已被宿主实测。
- **最小修复建议：** 不改宿主或业务实现。将模拟改为宿主公式的可控随机输入并断言区间/播种结果，或在测试及报告中明确标为“抖动前名义值”；同步更正相应 AC 说明中的精确时延表述。
- **复验方法：** 用 `random()=0` 与 `random()=1` 分别核对 1600/2400 和 3200/4800 ms，检查报告不再把固定值称为真实 DSH 等待；重跑定向与全量测试。

## 未验证事项与剩余风险

- 未运行真实 DSH 桌面轮次、真实上游、profile 安装或 GUI，故“用户实际看到输出片段留在原位、随后步骤自动重跑、没有重复工具副作用”尚未现场验收。源码只证明策略读取和失败 attempt 的结算顺序，不能代替运行证据。
- DSH `0.3.0-rc.4` 的结论来自临时解包源码，不是仓库锁定的开发依赖或 CI 测试；项目 `package.json` 的 DSH 开发依赖仍是 `0.2.2-rc.3`。没有进行干净依赖安装或打包发布。
- 修复前的 11 项红灯由实施报告记录，本轮没有回到旧 `lib/` 重跑；本轮独立证据是修复后的源码构建、全套测试和两项探针。
- 候选不重建工作区 `lib/`、不安装到 profile。当前运行中的插件不会仅凭文件改动获得修复；构建、安装、集成与发布都属于后续授权动作。

## 结论条件与下一步建议

**有条件通过。** 适配器的两个目标策略码、输出前/后重试分类、工具批次保护、构建和离线回归已有独立证据，无 P0/P1。正式验收前应处理或由有权人明确接受 R-001、修正 R-002 的测试与报告表述，并补齐真实 DSH 宿主上的重试体验。R-001 是有限范围的 P2 重试面扩大，不足以判为阻断发布；在它仍开放时，不把它写成“完全未扩大重试面”。

**下一步建议：** 负责人将 C1、本报告及 `T-0010/R-001`、`T-0010/R-002` 交回主开发 Agent，用“审查问题核实、根因修复与验证”处理上述条件并保存真实修订记录；审查者不代修。满足条件后再安排最终验收、任务收尾与归档。
