# T-0002 进度

## 恢复与工作区

- 日期：2026-12-01（Asia/Shanghai）；责任：主开发 Agent；分支 `main`；HEAD `5e9081e7923899aa05d8b57ad54a2b3d51117291`；工作区 `D:\project\opencode-free-model-dsh`。
- 已读根 [AGENTS.md](../../../AGENTS.md)、[任务索引](../INDEX.md)、[任务协议](../PROTOCOL.md)、[开发说明](../../development.md)、[package.json](../../../package.json)、[catalog.ts](../../../src/catalog.ts)、[adapter.ts](../../../src/adapter.ts)、[index.ts](../../../src/index.ts)、[http-errors.ts](../../../src/http-errors.ts)、相关测试、git 状态和最近提交；已用 `dsh-doc` 核对已安装 DSH `@deepseek-ai/dsh-llm@0.2.2-rc.3` 的 `registerAdapter` / `registerModelDiscovery` / `AdapterRegistrationHandle.replace` 源码。
- 开始时已有未提交改动，**未修改、未清理、未 stash、未恢复**：`assets/npm-downloads.json`、`assets/npm-downloads.svg`、`assets/npm-downloads.us.svg`、`docs/free-usage-limit/TASK.md`、`docs/tasks/INDEX.md`、`docs/tasks/T-0001-engineering-foundation/TASK.md`；未跟踪 `artifacts/`。本轮新增仅任务记录和索引项。跨 worktree 不共享这些未提交文件。
- 未调用真实 OpenCode / DSH inference / catalog 服务，未改 profile，未安装依赖，未提交/推送/发布。诊断只使用 `opencode_bridge_log` 脱敏读取；原始日志、凭据、私密对话未复制。
- `pnpm` 不在 PATH；使用 DSH 随附 Node `24.18.0` 与 pnpm `11.28.5` 路径核对，但 pnpm 脚本前依赖验证曾输出 `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`，未改 node_modules。类型检查改用 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`；构建/测试在隔离副本中进行，未在原工作区构建。
- 本轮临时目录与 `.pnpm-store` 为本轮产物，最终核验后移除；不触碰已有 `artifacts/` 与他人文件。

## 已完成

1. 基线：package `dsh-opencode-bridge@1.2.4`、HEAD/tag `v1.2.4`、Node 24.18.0、TypeScript 5.9.3、DSH LLM 0.2.2-rc.3；无网络干净安装未执行。
2. 全仓搜索：源码/文档无 `Tidepool Alpha Free`、`tidepool-alpha-free`、`Model is unavailable`；`Upstream request failed` 无本地生成。相关任务 `docs/free-usage-limit/TASK.md` 与本问题不同；没有载入无关归档。
3. 读取当前脱敏插件日志：model `tidepool-alpha-free`，auxiliary/chat 均 `PROVIDER_HTTP_ERROR`、HTTP 400、`upstream_http_error`、`outputStarted=false`、`retryEligible=false`；route `/inference/openai/v1/chat/completions`；本仓库记录未含用户所引确切文案。目录另有 `refresh failed; keeping cached models error=fetch failed cached=11`。未复制原始日志。
4. **最小合成复现**（临时 Node ESM，不发网络，不修改生产源码）：真实 `FreeModelCatalog` + `OpenCodeFreeAdapter`；mock catalog URL 与 inference URL；`Response.json`。合成 `tidepool-alpha-free` free 模型；三轮目录 add/remove/re-add；然后上游 HTTP 400 `Upstream request failed: Model is unavailable.`。实际输出：
   - `catalogCalls=3`；`updates=[["tidepool-alpha-free"],["other-free"],["tidepool-alpha-free"]]`；列表每轮正确；
   - inference model `tidepool-alpha-free`；`finish.reason.kind=error`；`PROVIDER_HTTP_ERROR`；`status=400`；message 原样；无输出 chunk；
   - **合成复现了用户错误传播，但不复现真实上游不可用，也未复现刷新 bug**。
5. 相关现有测试审阅：增删/元数据/空目录/失败保留/并发/取消/超时/onUpdated/registration.replace/unknown model/snapshot 等。
6. 结论保存在 [TASK.md](TASK.md)；**生产代码、测试、公共契约未改，无修复可回滚**。

## 验证命令与结果

时间均为 2026-12-01 Asia/Shanghai；Node DSH 随附 `node.exe` v24.18.0；仓库 HEAD 如上；隔离副本从当前工作区复制、排除 `node_modules/.git/artifacts/lib`，复用现有 node_modules，不改锁文件；退出码如下。

| 检查 | 命令/范围 | 结果 |
|---|---|---|
| diff integrity | `git diff --check` | PASS（exit 0；仅 CRLF warnings） |
| read-only typecheck | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` | PASS（exit 0） |
| isolated compile | `node node_modules/typescript/bin/tsc -p <isolated>/tsconfig.json` | PASS（exit 0） |
| relevant regressions | `node --test --test-isolation=none <isolated>/tests/catalog-refresh.test.mjs <isolated>/tests/catalog-lifecycle.test.mjs <isolated>/tests/http-errors.test.mjs` | **PASS 43 / 43**（exit 0；无网络） |
| full baseline in sandbox | `node --test --test-isolation=none <isolated>/tests/*.test.mjs` | **not full pass**: 465 pass / 16 fail / 2 skipped / 483 total；1 `spawnSync node EPERM` + 1 `spawnSync git EPERM` + 14 SOCKS/network failures；不将这些计为产品回归；无基线对照 diff 且 no-isolation 可能影响测试隔离 |
| standard full baseline attempt | `node --test <isolated>/tests/*.test.mjs` | BLOCKED by sandbox `spawn EPERM` for every test file；未运行完整测试体；not pass |
| synthetic repro | temporary Node ESM above | PASS assertions + printed evidence；无真实网络 |
| clean install | pnpm frozen-lockfile | 未执行/未验证；无网络授权 |
| real service | — | 未调用；用户症状真实上游根因未验证 |

标准项目顺序 `pnpm install --frozen-lockfile → pnpm typecheck → pnpm build → pnpm test` 未能完整按原命令执行：pnpm 不在 PATH，随附 pnpm 会先验证/清理依赖，且本沙箱 spawn EPERM；实际执行了等价只读 typecheck、隔离 tsc build、relevant/full offline tests 子集。不宣称 `pnpm test` 通过。

## 未决 / 阻塞

- 阻塞确认用户症状根因：缺真实 `Model is unavailable` 状态/类型/请求 ID、真实目录 `tidepool-alpha-free` 脱敏条目、`models.opencode.ai` 可达性、真实配置、DSH 版本/外层模型缓存、网络/代理；且本轮不调用真实服务。
- 完整套件在本 Windows 沙箱存在既有/环境性 spawn 与 SOCKS 问题；与本问题无代码修改，不宣称修复。
- 无独立审查、无正式验收、无集成/发布。

## 专项测试轮 TEST-001（2026-12-01 Asia/Shanghai；本轮专项测试 Agent）

- 验证范围：本任务 TASK.md；纯验证，不改业务逻辑；离线、不调真实服务；完整报告见 [TEST-001.md](TEST-001.md)。本轮仓库内只新增本记录 + TEST-001.md，不改 src/tests/配置/契约/TASK.md；不动他人未提交与 artifacts/；未提交、未推送。
- 测试对象：main @ 5e9081e7923899aa05d8b57ad54a2b3d51117291；dsh-opencode-bridge@1.2.4；@deepseek-ai/dsh-llm@0.2.2-rc.3；Node v24.18.0；TS 5.9.3；pnpm 11.28.5（随附，不在 PATH）；Windows PS 5.1；danger-full-access；既有未提交项见 TEST-001 §2；无新代码候选。
- 结果（真实命令，退出码见 TEST-001 §4）：read-only typecheck PASS；git diff --check PASS（CRLF 警告）；隔离 clean+tsc build PASS；相关回归 `node --test tests/catalog-refresh.test.mjs tests/catalog-lifecycle.test.mjs tests/http-errors.test.mjs` **43/43 PASS**；全量 `node --test "tests/*.test.mjs"` **487 total / 486 pass / 0 fail / 1 skipped**（skip=RELEASE_TEST_PNPM 门控 release-check L159）；合成复现（真实 FreeModelCatalog+OpenCodeFreeAdapter+httpError，mock URL，无网络）PASS：C1 透传 + PROVIDER_HTTP_ERROR/400/no-output/no-retry；H-008 upstream_http_error vs endpoint_unavailable；add/remove/re-add catalogCalls=3 + onUpdated 序列 + listModels 同步 + verbatim model id + unknown passthrough。
- 独立复核 T-0002 结论：C1/C2/C3 代码级确认；C4 与 H-001/H-004/H-005/H-006/H-007 仍待确认；H-002/H-003 在已测试路径排除；H-008 属实未修复；修复决定“不修改生产代码”维持。
- 环境差异如实：本轮 danger-full-access + 默认 test isolation + 隔离副本 + 离线 mock，历史 read-only 沙箱 spawn EPERM/SOCKS 16 失败未复现（非产品回归、非已修复）；本轮无失败/无 flaky/无测试缺陷；pnpm 11 verifyDepsBeforeRun 触发 install-before-scripts（拒绝移除外部 node_modules，未改文件，改用等价直接命令）；`pnpm install` / `pnpm test` 全链路 / RELEASE_TEST_PNPM / 真实服务 / 真实 profile / CI / clean install 未运行；PowerShell 5.1 不支持 &&。
- 测试门禁：本轮专项测试通过（带范围，见 TEST-001 §11）；**不等于 T-0002 验收**；生命周期保持 IN_REVIEW / BLOCKED；无独立审查/正式验收/集成/发布。

## 取证轮 EVIDENCE（2026-12-01 14:06–14:42 +08:00；用户授权真实服务）

- 授权：用户“授权执行收集证据任务”。仅对公共上游做只读目录/网关查询与最小合成推理探测；未提交、未推送、未发布、未改 profile 配置、未改公共契约、未安装依赖。
- 环境：profile `desktop`；**已装插件 `dsh-opencode-bridge@1.2.3`（仓库 HEAD 为 1.2.4）**；`cordis.patch.yml` 中该插件配置仅 `trimCompletedReasoning: false`，其余默认（`modelRefreshIntervalMs=300000`、`extraModels=[]`、`includeDeprecated=false`、`providers=['opencode-bridge']`、`logLevel=warn`）；无自定义 `baseUrl`/`provider.api`。该配置文件含其他插件的明文凭据，**本轮未复制**。
- 已装 1.2.3 与仓库 1.2.4 的 `lib` 比对：`catalog.js`、`adapter.js`、`index.js`、`proxy-pool.js` SHA-256 相同；`http-errors.js` 仅差 `FreeUsageLimitError` 独立分类（1.2.4 新增）。结论对 1.2.3 适用。

| # | 命令/操作 | 结果 |
|---|---|---|
| 1 | `Resolve-DnsName` / `Test-NetConnection` / `curl`（models.opencode.ai、opencode.ai） | DNS 正常（Cloudflare 104.18.x）；TCP 443 可达；`curl` TLS 25s 超时、`http=000`；同一时段 Node plain fetch 先 `UND_ERR_CONNECT_TIMEOUT` 后成功 → 链路间歇不稳 |
| 2 | `node t0002-catalog-transport-probe.mjs`（真实 `createBunFetch` + plain fetch） | plain fetch：HTTP 200、6,616,883 字节、146 模型、55 免费（44 deprecated / 11 非 deprecated）；tidepool 存在、`status=null`、`cost 0/0`、`provider.api=opencode.ai`、`limit 1048576/131072`、`release_date 2026-11-18`。Bun 形状 GET 返回 405 —— 该封装默认 `method: POST`，是探测脚本未传 GET 的产物，非产品缺陷（生产只用 POST） |
| 3 | `node t0002-catalog-shape.mjs` | 非 deprecated 免费恰 11 个；tidepool 字段无可用性标志；seaglass 形状相同（`release_date 2026-11-26`） |
| 4 | `opencode_bridge_log stat/read` | 05:08:34Z、05:09:33Z 两组共 4 次 tidepool 请求：HTTP 400、`PROVIDER_HTTP_ERROR`、`reason=upstream_http_error`、`upstreamType=server_error`、`outputStarted=false`、`retryEligible=false`；06:17–06:25Z `refresh failed fetch failed cached:11`；06:31:15Z `[catalog] ready {"freeModels":11,"changed":false,"ids":"beam-free,big-pickle,deepseek-v4.1-flash-free,flint-40b-free,hy4-flash-free,iceman-free,mimo-v2.6-flash-free,nemotron-3.5-lightning-free,nemotron-3.5-super-vl-free,seaglass-alpha-free,tidepool-alpha-free"}` |
| 5 | `node t0002-inference-ab.mjs`（真实 adapter；官方 UA/头；合成单句） | bun/A tidepool：400 `PROVIDER_HTTP_ERROR`、message 原样、0 输出；bun/B seaglass：200、`stop`、54 字符；plain/A tidepool：400 同上；plain/B seaglass：429 `FREE_USAGE_LIMIT` |
| 6 | `node t0002-gateway-models-probe.mjs` | `GET /inference/v1/models` 与 `/inference/openai/v1/models` 均 200、109 模型、**无 tidepool**、**有 seaglass**；原始 tidepool POST 400 `{"error":{"type":"server_error","message":"Upstream request failed: Model is unavailable."}}`，`x-opencode-log-id: 01a23053-5570-7de9-a3b4-6e2b699f1cc3` |
| 7 | `opencode_bridge_log level info` → 等待一个刷新周期 → `level warn` | 仅为取证临时提高运行时日志级别，已恢复 `warn`；无持久化改动 |

- **结论**：上游目录发布 `tidepool-alpha-free`（免费、非 deprecated），但推理网关 `/models` 不含它、请求返回 400 `Model is unavailable`；同一请求体换 `seaglass-alpha-free` 成功。插件列表与目录一致，刷新无缺陷。H-001 证实（推理侧）；H-002/H-003/H-005/H-007 排除；H-004 环境存在但非本次根因；H-006 证实（目录无可用性字段，`status=null`）；H-008 属实未改。
- **副作用披露**：探测共 4 条最小合成推理请求（tidepool ×2 失败、seaglass ×1 成功、plain seaglass ×1 429），消耗少量免费额度；未发送真实对话、附件或凭据。运行时日志级别临时改动已恢复。
- **未运行/未验证**：其他 egress/IP、其他账号、付费通道、DSH 外层 picker 缓存、上游为何保留目录条目；离线全量未重跑（本轮未改代码，沿用 [TEST-001.md](TEST-001.md) 结果）。
- **状态**：T-0002 生命周期由 `IN_REVIEW / BLOCKED` 更新为 `IN_REVIEW`（阻塞条件已解除）；取证轮无代码修复候选、无独立审查、无正式验收、无集成/发布。

## 实施轮 IMPLEMENTATION-001（2026-12-01 15:28 起；用户“批准”）

- 授权：用户对“网关可用性交叉检查”方案回复“批准”；[PLAN-001](PLAN-001.md) APPROVED。仍不提交、不推送、不发布、不安装/替换 profile 插件、不改推理公共契约。
- 改动：`src/catalog.ts`（`availability` 选项、按 `provider.api` 分组探测、fail-open、日志）、`src/index.ts`（`verifyModelAvailability` 默认 true、`buildHeaders` 身份头）、`tests/catalog-lifecycle.test.mjs`（夹具与两条集成测试）、新增 `tests/catalog-availability.test.mjs`（10 条）、TECHNICAL/README/CHANGELOG 中英。
- 验证（隔离副本；原工作区只读 typecheck）：typecheck exit 0；clean+tsc build exit 0；定向 `catalog-availability + catalog-lifecycle + catalog-refresh` **43/43 PASS**；全量 `node --test "tests/*.test.mjs"` **499 total / 498 pass / 0 fail / 1 skipped**（skip=RELEASE_TEST_PNPM）；`git diff --check` exit 0。
- 行为变化：默认刷新会多发一次（最多四次）`GET <api>/models`，并隐藏网关未列出的目录条目；`verifyModelAvailability:false` 恢复旧行为；推理请求、错误码、重试、目录源未改。
- 真实网关只读端到端（实现后，无推理请求）：隔离构建的 `FreeModelCatalog` + 真实目录/网关；目录 11 个免费非 deprecated，网关列出 109 个，最终快照 10 个，`tidepool-alpha-free` 被隐藏、`seaglass-alpha-free` 保留；日志 `availability verified` + `model not served by the gateway; omitted`。
- 未部署：profile 仍为 1.2.3；未在运行中的 DSH 内验证；未提交/推送/发布；待独立审查与验收。
- 候选绑定与指纹见 [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)。

## 审查修复轮 FIXES（2026-12-01 16:53 起；依据 REVIEW-001）

- 依据：[REVIEW-001.md](REVIEW-001.md)（原文未改，结论仍为“通过”）；逐项处理见 [FIXES.md](FIXES.md)。
- R-001（文档矛盾）：属实，改写 [TASK.md](TASK.md) 剩余风险表述 → `FIXED_PENDING_REVIEW`。
- R-002（缺 SPEC）：属实，新增 [SPEC-001.md](SPEC-001.md)（等同已批准 REQ/AC，需求未变），PLAN/TASK 增加有效规格指针 → `FIXED_PENDING_REVIEW`。
- R-003（边界测试）：属实，新增 4 条边界测试（超时、dispose、4 基址上限、`{models:[…]}`+非 2xx body 释放）；429 回归归 R-004 → `FIXED_PENDING_REVIEW`。
- R-004（探测 429 冷却出口）：属实，探测改为 request 作用域；新增测试并做旧实现失败对照（旧代码 14/15，新代码 15/15）；TECHNICAL 记录传输失败仍标记出口的既有语义 → `FIXED_PENDING_REVIEW`。
- R-005（向目录声明基址发送身份头）：属实，属批准方案外的信任边界问题；已在 TECHNICAL 中英记录边界与关闭方式，行为未改；同源限制需另行批准 → `DEFERRED`，待负责人接受或批准方案。
- 修复后验证：类型检查 exit 0；隔离 clean+tsc build exit 0；定向 **48/48 PASS**；全量 **504 total / 503 pass / 0 fail / 1 skip**；文档一致性 **33/33 PASS**；`git diff --check` exit 0；真实只读端到端复跑一致（10 个、tidepool 隐藏）。
- 此轮为局部修复，未生成新版 `IMPLEMENTATION`；[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md) 保留，探测候选指纹见 [FIXES.md](FIXES.md)。未提交/推送/发布/部署；未自行标 `VERIFIED`。

## V2 迁移轮（2026-12-01，Asia/Shanghai）

- 用户明确要求跟随官方客户端迁移到 V2，不做可用性探测。[SPEC-002](SPEC-002.md) 和 [PLAN-002](PLAN-002.md) 生效；旧探测候选不再用于验收。
- V2 单源及 ETag 已实现；移除后台探测、未发布的探测开关和相应测试，保留显式推理与原模型刷新生命周期。R-004/R-005 对应探测路径不再存在，见 [FIXES.md](FIXES.md)。
- V2 实施时的自检结果、旧候选对照、包校验和当时的指纹见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)。只使用隔离构建、本地官方目录快照和离线测试；未部署、未调用生产服务。

## REVIEW-002 修复轮（2026-12-01，Asia/Shanghai）

- 独立审查通过 V2 实施基准；本轮核对后仅补 ETag 回归测试和任务记录，未改生产代码、规格或方案。[REVIEW-002](REVIEW-002.md) 与历史实施报告保持不变。
- R-006 已把旧探测记录与现行状态分开。用户说明 R-008 已通过测试；本轮将缺失断言固化到永久测试并通过隔离复验。两项均待独立复审。R-007 的冷启动缓存、单轮重试和显式 `User-Agent` 对齐范围仍待负责人确认。
- 基准、增量指纹、测试反证、全量结果和本地包校验见 [FIXES.md](FIXES.md)。当前候选仍在本工作区、未提交；未做外网请求、依赖重装、安装或发布。

## R-007 对齐轮（2026-12-01，Asia/Shanghai）

- 用户明确批准补齐缓存、单轮重试和 `User-Agent`。[SPEC-003](SPEC-003.md) 与 [PLAN-003](PLAN-003.md) 补充原 V2 范围；不恢复可用性探测。原 [TASK.md](TASK.md) 和历史报告未改。
- 当前候选为 [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 所绑定的未提交工作区差异。目录启动持久缓存与随包快照、同轮重试和固定目录 UA 已实现；未触碰推理协议。R-007 已在 [FIXES.md](FIXES.md) 标为 `FIXED_PENDING_REVIEW`。
- 已通过定向、全量离线测试和本地包校验，证据集中在实施报告。未调用真实服务，未安装、部署或发布。此轮引入磁盘写入和取源重试，需要独立审查。

## REVIEW-003 修复轮（2026-12-02，Asia/Shanghai）

- 独立审查 [REVIEW-003](REVIEW-003.md) 对 R-007 候选给出“有条件通过”，提出 R-009–R-013。用户要求逐项核实并修复真实缺陷；本轮未扩大授权范围。
- R-009–R-013 均核实属实并按严重度处理：TASK 指针、候选绑定、`Retry-After` 等待为 P2，脚本来源校验和缓存边界测试为 P3。生产代码只改 [catalog.ts](../../../src/catalog.ts) 的失败调度和错误携带，以及[生成脚本](../../../scripts/update-catalog-bootstrap.mjs)的来源校验；未改推理、凭据或代理策略。
- R-011 的旧行为已用 REVIEW-003 同源编译产物复现：300 秒 `Retry-After` 在 60 秒时仍请求。新回归测试在旧产物失败、新候选通过。全量 512 总计 / 511 通过 / 0 失败 / 1 跳过。
- 当前候选按 HEAD `3b374889…` 重新绑定，14 个文件与本地包哈希见 [IMPLEMENTATION-003](IMPLEMENTATION-003.md#review-003-修复后的候选绑定2026-12-02)。R-009–R-013 均为 `FIXED_PENDING_REVIEW`，未自行标 `VERIFIED`；仍待独立复审，未提交、未推送、未部署。

## REVIEW-004 修复轮（2026-12-02，Asia/Shanghai）

- [REVIEW-004](REVIEW-004.md) 未通过：R-011 的长等待及显式刷新边界未解决，新增 R-014（快照新鲜时反复唤醒）。已在旧源码上复现，含显式成功在内的四条新回归均失败；修复后均通过。
- 修复只涉及目录的自动等待与周期调度及对应测试。定向 60/60，全量 515 通过、0 失败、1 跳过；本地包和指纹见 [FIXES.md](FIXES.md#review-004-局部修复)。[IMPLEMENTATION-003](IMPLEMENTATION-003.md) 保留作比较基准，未重写历史报告。
- R-011、R-014 待独立复审；上一候选 R-009、R-010、R-012、R-013 的独立复验结果已记入台账。未改验收标准、推理策略、线上服务或实际 profile；未提交、未部署。
