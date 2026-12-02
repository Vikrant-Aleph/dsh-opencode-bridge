# T-0006 · REVIEW-005 C8 独立复核

日期：2026-12-03（Asia/Shanghai）。复核时，[TASK](TASK.md) 指向 [IMPLEMENTATION-007](IMPLEMENTATION-007.md)，当前候选 C8，基准为 `main@ac18b3451aae48db4fe8dee250a5b501aac6da65`。依据 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)、[D-001](DECISIONS.md) 与 [D-002](DECISIONS.md)；[TEST-002](TEST-002.md) 是主开发自检，按其自身声明不作为本轮独立证据。前四轮 [REVIEW-001](REVIEW-001.md)～[REVIEW-004](REVIEW-004.md) 绑定 C2～C6，只作反例来源；[TEST-001](TEST-001.md) 的 3.2.0 反例与 3.3.0 对照沿用，另在本轮独立重跑。官方源码检出为 `723e0a9105c2ab103a5138429d8c3f508416a5c3`（`2.3.0`），本轮直接核对了其中工具增量 schema，无未提交改动。以下插件行号指固定 C8 副本。

**结论：通过。** 无 P0，无新问题。R-001～R-003、R-005～R-007 在 C8 上独立回归通过；R-004 与 R-009 的原修复经本轮独立反例与官方 schema 核对成立；R-008 在 3.3.0 回环夹具下四种原生配置均关闭对端连接。附带的范围边界（真实网关、HTTPS/代理、干净全新安装、宿主验收）与既有记录一致，不因本轮通过而消除。

证据分级：**A** 为固定 C8 上独立运行的离线试验或回环试验；**B** 为候选、官方源码、锁文件与依赖源码核对；**C** 为实施方自检，本轮不作为独立证据引用。

## R-004 · P2 · 重定向语义与路由分类（A+B）

- **路由分类跟随选定路由（A）。** 官方基址合成流中用伪造 `response.url`（指向 `redirected.invalid`）复跑：一次请求、正文增量保留、终态 `STREAM_CLOSED`。分类不读最终响应 URL，与 [C7 路由选择](../../../src/adapter.ts#L375-L378)按初始 endpoint origin 判定的行为一致；专项中的 redirect 用例同步覆盖。
- **原生重定向语义（A）。** 本机回环上，源服务 307 跳向另一端口的目标服务，POST 携带合成 `Authorization`：默认 `follow` 跟随、保留 POST、跨源后 `Authorization` 不再到达目标（Node 内置 fetch 与插件原生传输一致）；显式 `manual` 透传 307 与 `Location`，`error` 拒绝（`RequestError`）。显式选项确实经 [原生传输](../../../src/bun-transport.ts#L221-L238)转发给 `wreq.fetch`。
- **`Host` 头差异仅记录（A）。** 同一回环中，目标服务观察到的 `Host`：Node 用目标主机端口；原生传输沿用源主机端口（本轮 49293/49292 两个端口的观测）。该差异与 [TEST-001](TEST-001.md#L24-L29) 记录一致，属 `wreq-js@3.3.0` 依赖行为，候选未修改也未宣称修复。本轮证据限于本机回环，不外推真实网关或代理。
- R-004 关闭的是「解析分类随重定向改变」与「显式 redirect 选项被丢弃」两个原反例面；原生 `Host` 差异按台账维持「仅记录」，不因本轮通过转为已对齐。

## R-008 · P1 · 3.3.0 取消后对端连接关闭（A+B）

- **夹具独立重跑（A）。** 隔离副本中运行 [native-cancel-loopback.mjs](fixtures/native-cancel-loopback.mjs)，传入副本内 `wreq-js@3.3.0` ESM 入口：五种模式（Node 对照、原生独立请求、原生持久 Transport、`readTimeout`、关闭专属池）均 `jsSettled: true` 且 `socketClosedInWindow: true`。与 [TEST-002](TEST-002.md) 自检结果一致，但为本轮独立执行。
- **升版范围（B）。** [package.json](../../../package.json) 仅 `optionalDependencies.wreq-js` 由 `^3.2.0` 改 `^3.3.0`；[pnpm-lock.yaml](../../../pnpm-lock.yaml) 差异逐行核对，仅 `wreq-js` 与九个平台绑定条目的版本和 integrity 哈希变化，无其他条目改动。依赖差异纯净。
- **证据边界。** 夹具是本机 `127.0.0.1` HTTP 回环，1.5 秒观察窗，证明「取消后对端连接在窗口内关闭」，不证明 HTTPS、代理或真实网关下的释放，也不证明连接永不泄漏（窗口外由夹具显式清理）。3.2.0 同夹具四种原生配置不关闭的反例见 [TEST-001](TEST-001.md#L14-L22)，本轮未再降版本复跑（工作区已装 3.3.0，降版不在授权内）。另本轮未做干净全新安装：[IMPLEMENTATION-007](IMPLEMENTATION-007.md#L14) 记录的安装器「Unexpected store location」重建属于实施方环境事件，本轮以隔离副本上全量回归通过作替代证据，全新安装下的行为仍未独立验证。

## R-009 · P1 · 数组形状工具槽整批拒绝（A+B）

- **反例独立复现于 C8（A）。** 两个合法槽（`read`、`pwsh`）之后发送 `delta.tool_calls: [[]]`，再发送 `tool_calls` 终态：一次请求、零工具增量、零工具块、终态 `TOOL_BRIDGE_INCOMPLETE`。数组形状的槽不再借默认槽 0 混入已缓存身份，与 [C7 槽校验](../../../src/adapter.ts#L524-L538)的 `Array.isArray(call)` 拒绝分支一致。同反例在 C6 上的原行为（仍输出两块）见 [REVIEW-004](REVIEW-004.md#L15-L19)。
- **官方 schema 核对（B）。** [官方增量 schema](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L293-L304) 的 `tool_calls` 是结构对象数组，`id`、`function.name`、`function.arguments` 为可空字符串；数组不是合法槽形状。整批拒绝与官方「终态确认前缺字段槽不放行」的语义方向一致，且早于任何槽交给 DSH。
- 专项中的数字 ID/名称、非法索引/参数、缺 ID/名称等其余非法形状用例（`tests/bridge-stream.test.mjs` 第 212–224 行的五个反例组）全部通过，零派发。

## R-001～R-003、R-005～R-007 回归（A）

五个专项测试在隔离副本独立执行，112 通过、0 失败、0 跳过；另以独立探针重放历史反例：`error` 后接 `stop` 不可变成功（`PARTIAL_STREAM_ERROR`）、过滤终态不放出工具批次、终态后的工具增量不派发、旧式 `delta.function_call` 一次请求即 `PROVIDER_STREAM_ERROR` 不重试、数字 `finish_reason` 为畸形（非 `STREAM_CLOSED`）、同帧未知终态保留正文与思考各一增量后 `STREAM_CLOSED`、同事件多行 `data:` 可拼接、行尾无事件结束空行不确认成功。覆盖与前四轮反例的对应面一致。

## 环境与命令

- **环境。** Windows，Node `24.18.0`，TypeScript `5.9.3`（副本 `node_modules/typescript` 同版本），副本内已装 `wreq-js@3.3.0` 与 `@deepseek-ai/dsh-llm@0.2.2-rc.3`。输入全部为内存夹具与本机 `127.0.0.1` 回环；未调用真实推理，未改运行 profile，未提交或发布。
- **副本。** `git archive HEAD` 解包至本机临时目录，叠加 16 个候选文件；主工作区与副本逐项 SHA-256 均与[指纹表](IMPLEMENTATION-007.md#指纹)一致（16/16，含 `src/response-body.ts` 等未跟踪文件）。node_modules 复制主工作区快照（junction 在本机临时区对 Node realpath 不可解析，物化为扁平布局后 `wreq-js` 原生绑定可正常加载；此为复核环境差异，不影响候选本身）。副本路径 `%TEMP%\dsh-WBEEAY\dsh-review-c8-eb601f479da5`。
- **命令与结果。** `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` 退出 0；`node scripts/clean.mjs` 后全新编译退出 0。五个专项（bridge-stream、retry-integration、bridge-cancellation、bun-transport、http-errors）带「未替换全局 fetch 即抛错」的预加载守卫执行，退出 0。全量 `node --test 'tests/*.test.mjs'`：测试执行环境（DSH 沙箱）禁止子进程管道 stdio，`node --test` 默认按文件派生子进程被 EPERM 拒绝，改用逐文件独立进程执行：572 项注册测试中 568 通过、0 候选相关失败；另 2 项失败（`changelog` 的 release-notes 提取、`downloads-publish` 文件级）均为 `spawnSync` EPERM 环境受阻，其中 release-notes 的等效断言已在本轮以直接运行 `scripts/release-notes.mjs` 补齐（退出 0、双语正文完整）；`project-identity` 1 项跳过同为 `execFileSync` EPERM（`git unavailable`），属环境受阻而非候选行为。`RELEASE_TEST_PNPM` 未设置的打包夹具跳过为既定可选跳过。对账：实施方记录 576 项（575+1 跳过）= 本轮 572 项注册 + 4 项（`downloads-publish` 在阻塞于其内部 spawn 的文件级替代计数），全部差异可归因沙箱限制，无候选相关的失败。取消夹具结果见 R-008 节。`git diff --check` 退出 0。
- **C。** 实施方 [IMPLEMENTATION-007](IMPLEMENTATION-007.md) 与 [TEST-002](TEST-002.md) 的命令记录未在本轮作为独立证据引用；其结论凡与 A 级重跑重合的（专项 112、全量 575+1、夹具五行为）已获独立确认。

## 与验收项的对应

AC-001：R-004/R-008/R-009 相关的对照面（路由分类、原生重定向语义、取消连接释放、工具槽 schema）有本轮独立证据；原生 `Host` 差异与真实网关/HTTPS/代理下的行为维持「仅记录/未验证」边界。AC-002：终态覆盖、组帧、旧式工具、数组及类型非法槽的反例全部独立复现并确认拒绝或正确终态。AC-003：恢复路径的适配器层行为经专项回归；D-001 的输出后重试、预算与取消排除沿用前轮证据，本轮未运行真实宿主。C5 用量的「最新用量生效」边界按 [REVIEW-004](REVIEW-004.md#L25) 记录维持，不重开。

R-004、R-008、R-009 可由主开发在台账更新为 `VERIFIED`（R-004 的原生 `Host` 差异部分按「仅记录」维持）。本通过不等于任务验收：未验收、`NOT_MERGED`、`NOT_RELEASED` 维持，剩余风险（真实网关、代理、HTTPS、干净全新安装、宿主 GUI 原位重试展示）按既有记录保留，是否进入 `REPORT` 由有权用户决定。
