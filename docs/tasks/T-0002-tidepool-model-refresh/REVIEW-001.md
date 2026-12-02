# T-0002 REVIEW-001 独立审查：网关可用性交叉检查

- 任务：T-0002 Tidepool Alpha Free 模型不可用与模型刷新排查。
- 审查轮次：独立审查第 1 轮（`REVIEW-001`）；审查时间 2026-12-01（Asia/Shanghai，本轮约 16:10–16:45）。
- 审查对象：[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 及其绑定的工作区未提交候选。
- 有效依据：[TASK.md](TASK.md)（本任务无 `SPEC-00N.md`，见 R-002）、[PLAN-001](PLAN-001.md)（`APPROVED`，用户 2026-12-01 15:28 “批准”）、[PROGRESS.md](PROGRESS.md)。
- 基准 / 候选：`main` @ `5e9081e7923899aa05d8b57ad54a2b3d51117291`（v1.2.4）；候选为**未提交工作区差异** + 未跟踪的 `tests/catalog-availability.test.mjs` 与 `docs/tasks/T-0002-tidepool-model-refresh/`。未提交、未推送、未部署；运行中的 profile 仍为 1.2.3。
- 审查方式：只读审查业务源码与记录；未修改业务源码、未改写实施报告、未改动共享 `INDEX.md`；仅新增本报告，并使用仓库外/临时副本做验证（结束后已删除）。

## 1. 恢复结果与范围

- 已读 `AGENTS.md`、[任务索引](../INDEX.md)、[任务协议](../PROTOCOL.md)、T-0002 `TASK.md`/`PLAN-001`/`IMPLEMENTATION-001`/`PROGRESS.md`/`TEST-001.md`、实际 `git status`/`git diff`/`HEAD`，以及 `src/catalog.ts`、`src/index.ts`、`src/proxy-pool.ts`、`src/adapter.ts`、`src/opencode-protocol.ts`、相关测试与 `TECHNICAL*.md`/`README*.md`/`CHANGELOG*.md`。
- 未发现把更高编号未批准草案或失效实施报告当作生效基准的情况：`PLAN-001` 为唯一批准方案，`IMPLEMENTATION-001` 为唯一对应实施报告。
- 工作区既有无关未提交项（非本候选，未审内容、未触碰）：`assets/npm-downloads.{json,svg}`（porcelain `M`，无内容差异，属 stat/换行缓存）、`docs/free-usage-limit/TASK.md`、`docs/tasks/T-0001-engineering-foundation/TASK.md`（属 v1.2.4 交付轮记录）、`artifacts/`（未跟踪历史产物）。`docs/tasks/INDEX.md` 同时含前轮发布状态更新与本任务索引行。
- 候选范围可识别：`git diff --stat` 12 个已跟踪文件、210 insertions / 29 deletions；新增未跟踪 `tests/catalog-availability.test.mjs`（107 行）与任务目录原有 5 份文档（本报告为新增第 6 份）。`lib/` 被 `.gitignore` 忽略且在工作区未重建（与实施报告一致），因此本审查在隔离副本内构建后运行测试。

## 2. 候选绑定核对（SHA-256，逐项与 IMPLEMENTATION-001 对照）

| 文件 | 实测 SHA-256 | 与报告一致 |
|---|---|---|
| `src/catalog.ts` | `d7376a58c9a93a1d3542af0d3a99cdb0c4b2594776677f9b0540d993649abbac` | 是 |
| `src/index.ts` | `b4bf6ae2dab91cf2af62daae50f843b59deb28eb3f21bde926157fc918d46c58` | 是 |
| `tests/catalog-lifecycle.test.mjs` | `4f62d8cb9ad14b9152756432b366e3ad63ad6db71b0670e13c6f2c1dab4ca8dc` | 是 |
| `tests/catalog-availability.test.mjs` | `72869408bf332da13184beaa34544d04492d68b5da5aa045feb36a3fe1a8d9f8` | 是 |
| `TECHNICAL.md` | `b0ed77786a6b77bdfca33a1ac651f6b50bc85f2701800d2105c6fc1c8304d91b` | 是 |
| `TECHNICAL.us.md` | `99d703e9455ad579c55cb32e0a1a07a754bbc57fbaf071786e201d2a514aa33e` | 是 |
| `README.md` | `6feb2f6353c0a16fbc2ad38839c952654a81bc098e93b00c73352312b4e61355` | 是 |
| `README.us.md` | `ae9cbb4fdcde0709ef35f685312d85e83962d40dcda5d294e5032f71b963d13f` | 是 |
| `CHANGELOG.md` | `4a6d6ab5b9fb9fdd91d959500ef5381a8c07c9169dfa088ee5c81a18e8d27fc2` | 是 |
| `CHANGELOG.us.md` | `244df5f0a367c5c345c51fc137b4a59ffae7d399a670fe632039605a887203da` | 是 |

结论：实施报告记录的 10 个候选指纹与工作区一致，候选未在报告后被改动；报告中的命令结论对应本候选。

## 3. 独立验证记录（真实命令、退出码）

环境：Windows；Node `v24.18.0`；TypeScript 5.9.3；Git 2.51.1；会话沙箱 `workspace-write`。测试在仓库副本（`.review-tmp`，复制后删除）内构建运行，未改原工作区 `lib/`、`node_modules` 与锁文件。

| # | 检查 | 命令 / 范围 | 结果 |
|---|---|---|---|
| 1 | 类型检查 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`（原工作区） | PASS，exit 0 |
| 2 | 隔离构建 | 副本内 `node ../node_modules/typescript/bin/tsc -p tsconfig.json` | PASS，exit 0，生成 `lib/` |
| 3 | 定向回归 | 副本内 `node --test --test-isolation=none tests/catalog-availability.test.mjs tests/catalog-lifecycle.test.mjs tests/catalog-refresh.test.mjs` | **43 / 43 PASS**，exit 0 |
| 4 | 全量离线 | 副本内 `node --test "tests/*.test.mjs"`（标准隔离模式） | **499 total / 498 pass / 0 fail / 1 skipped**，exit 0；skip 为 `release-check.test.mjs` 的 `RELEASE_TEST_PNPM` 门控，与历史一致 |
| 5 | 差异完整性 | `git diff --check` | PASS，exit 0（仅 LF→CRLF 警告） |
| 6 | 真实只读端到端 | 自建脚本：真实 `FreeModelCatalog` + 真实目录/网关（1 次目录 GET + 1 次列表 GET，无推理请求） | PASS：目录 146 模型、11 个免费非 deprecated；网关列出 109；最终快照 **10** 个，`tidepool-alpha-free` 被隐藏、`seaglass-alpha-free` 保留（与 IMPLEMENTATION-001 完全一致） |
| 7 | 边界补充验证（离线 mock） | 自建脚本覆盖 AC-102 超时、AC-103 四基址上限、探测期间 dispose | 超时：保留全部条目并 warn ×1；四基址：仅 4 次探测、第 5/6 基址条目保留；dispose：`AbortError`、不提交、不记失败 warn |
| 8 | 出口状态副作用（离线 mock） | 自建脚本：探测返回 429（`retry-after: 120`）/网络错误/503 | 429 → 唯一出口 `cooling`、`waitMs=120000`、`RATE_LIMIT`；网络错误 → `cooling` 15s、`TRANSPORT_ERROR`；503 → 不变（见 R-004） |

- 沙箱限制如实记录：受限沙箱下标准 `node --test` 因无法派生 Node 子进程返回 `spawn EPERM`（与 TEST-001 历史记录同类，非产品回归）；第 3 项用 `--test-isolation=none` 完成，第 4 项经一次性放宽后按项目标准命令完成。在同一受限沙箱逐文件运行时，两个依赖 `spawnSync node/git` 的测试（`changelog.test.mjs`、`downloads-publish.test.mjs`）曾因 `EPERM` 失败；放宽后随全量套件通过，说明是环境限制而非产品失败。
- 真实只读验证只发 2 个 GET（目录、网关 `/models`），**未发推理请求、未使用凭据、未消耗额度**；未在运行中的 DSH profile 内验证。
- 未发送任何真实对话、附件或密钥；未复制原始日志。

## 4. 需求 / 验收矩阵（依据 PLAN-001 REQ-101…108）

| 需求 | 结论 | 主要证据 |
|---|---|---|
| REQ-101 过滤网关不服务条目 | PASS | 单测第 1 条；生命周期默认配置测试（adapter/discovery 均无该模型）；真实只读端到端复现 10 个且 tidepool 被隐藏 |
| REQ-102 检查失败/超时/取消不改可用性 | PASS | 网络/HTTP/JSON/无效结构/空列表 5 条 fail-open + 头构造失败 1 条；审查者补验超时保留全集 + warn；dispose 期间不提交、不记失败 warn |
| REQ-103 请求边界（每基址 1 次、最多 4 个、未验证不参与、空列表按失败） | PASS | 按 base 分组测试；审查者补验 6 个基址仅探测前 4 个、其余条目保留；空列表按失败有测试 |
| REQ-104 身份一致（`buildHeaders`） | PASS | `src/index.ts` L237–248 传入 `buildHeaders(recipe, mintSessionId(), mintRequestId(), …)`；生命周期测试断言 `authorization: Bearer public` 与 `x-opencode-client: cli` |
| REQ-105 `verifyModelAvailability:false` 等同 1.2.4 | PASS | 单测“未启用不探测”；生命周期测试断言不请求 `/models` 且保留条目；`src/index.ts` 仅在开启时传 `availability` |
| REQ-106 `extraModels` 显式优先 | PASS | 过滤在追加之前（`src/catalog.ts` L252–267）；单测断言被隐藏条目经显式配置重新出现 |
| REQ-107 既有语义不变 | PASS | 定向 43/43、全量 499/498/0 fail；既有断言未被删除或放宽；TTL/backoff/并发/取消/dispose/`onUpdated`/`replace` 路径未改 |
| REQ-108 文档与记录同步 | PASS | TECHNICAL 中英（可用性说明 + 配置行）、README 中英、CHANGELOG 中英 `[未发布]`/`[Unreleased]`；链接/锚点/版本类测试随全量通过；实施报告与指纹一致 |

- 未发现 P0/P1/P2 功能缺陷；`catalog.ts` 的 fail-open、分组、基址上限、`extraModels` 顺序与 `index.ts` 的默认开关均与批准方案一致。
- 实施报告准确性核对：文件指纹、定向/全量计数、真实只读端到端（含 `GET https://opencode.ai/inference/openai/v1/models`、109 个、最终 10 个、tidepool 隐藏）均与独立实测一致；未发现“把计划写成已完成”或测试结论对应旧提交的情况。

## 5. 发现清单

### R-001（P3，文档一致性）：TASK.md 对“是否做过真实网关端到端验证”的表述自相矛盾

- 文件/位置：[TASK.md](TASK.md) L85–86 与 L97。
- 触发条件：读者依据 TASK.md 判断现有证据边界。
- 实际结果：L85 记载“真实网关只读端到端（实现后）……最终 10 个，tidepool 被隐藏”，本轮审查独立复现；L97 却写“实现尚未部署到运行中的 profile（仍为 1.2.3），也未做真实网关下的端到端验证”。
- 预期行为：两句应分别表述“已在隔离构建做过真实网关只读端到端”与“未在运行中的 DSH/profile 内验证”，避免读者误判证据不存在。
- 影响：仅影响验收沟通与证据可追溯性，不影响代码行为。
- 根因线索：L97 沿用早期“未做真实验证”的表述而未随 L85 更新。
- 最小修复建议：改写 L97 为“未在运行中的 DSH profile 内做端到端验证；隔离构建的真实网关只读端到端结果见 L85”。
- 复验方法：通读 TASK.md 验证段与剩余风险段措辞一致。

### R-002（P3，流程/记录）：标准类任务缺少 `SPEC-00N.md`，且 PLAN-001 未声明对应生效 SPEC

- 文件/位置：`docs/tasks/T-0002-tidepool-model-refresh/`（无 `SPEC-001.md`）；[PLAN-001](PLAN-001.md) L1–7；[PROTOCOL](../PROTOCOL.md) L8、L21、L34。
- 触发条件：按任务协议复核“标准”任务的生效需求基线。
- 实际结果：任务属“标准变更（多文件、公共行为变化）”，但需求与验收分裂在 `TASK.md`（结论/修复决定）与 `PLAN-001`（REQ-101…108）中；`PLAN-001` 未引用生效 `SPEC`。`TEST-001.md` 第 7 行亦自述“无 SPEC-00N.md”。
- 预期行为：标准任务应有自包含的 `SPEC`，`PLAN` 明确对应生效 `SPEC`。
- 影响：需求批准与追溯依赖已批准的 `PLAN-001` 与 TASK 叙述，仍可核实（本轮据此完成矩阵），故不阻断；但结构上不符合协议。
- 根因线索：任务从“调查/取证”演化为“实现”时未补建规格。
- 最小修复建议：在 `TASK.md` 记录该偏差与批准依据，或在任务目录补一份自包含 `SPEC-001`（引用已批准的 REQ/AC，不改变需求）。
- 复验方法：核对 `TASK.md` 有效指针与 `PLAN-001` 的对应关系。

### R-003（P3，测试覆盖）：批准方案中两条 AC 的边界路径没有永久测试

- 文件/位置：`tests/catalog-availability.test.mjs`、`tests/catalog-lifecycle.test.mjs`；对应 [PLAN-001](PLAN-001.md) REQ-102/103。
- 触发条件：后续修改 `fetchAvailability` 的超时/取消/基址上限逻辑。
- 实际结果：现有测试覆盖过滤/保留、5 种 fail-open、按基址一次、未验证基址、`extraModels`、关闭开关、头构造失败；**未覆盖**探测超时、探测期间取消/dispose、4 个基址上限、`{models:[…]}` 列表形状、非 2xx 响应体释放。审查者用离线脚本补验了其中超时/四基址/dispose 三条，当前行为正确（见 §3 第 7 项），但未固化为测试。
- 预期行为：这些边界至少各有一条永久断言，使 CI 能在回归时失败。
- 影响：未来重构可能无声破坏 fail-open 或请求上限，CI 不会报警。
- 根因线索：实现按方案写了 10 条用例，边界专项未补。
- 最小修复建议：补充 2–3 条测试（超时→保留全集且 warn；6 个基址→仅 4 次探测；`dispose` 期间→拒绝且不提交），复用现有 mock 时钟与 fetch 夹具。
- 复验方法：新增用例在旧实现上应失败/在新实现上通过，并随全量套件运行。

### R-004（P3，设计副作用，影响待真实验证）：后台可用性探测会写入出口冷却状态

- 文件/位置：`src/catalog.ts` L288（探测复用 `fetchWithPool`，未传 `throttleScope`）；`src/proxy-pool.ts` L435（`pool.failed`）、L441–447（默认 `scope='egress'` → `pool.rateLimited`）、L249–284；推理侧同样读取该池（`src/adapter.ts` L389–401）。
- 触发条件：后台 `/models` 探测返回 429，或发生传输失败，而此时用户刚好发起推理。
- 实际结果：离线复现——探测 429（`retry-after: 120`）后唯一出口进入 `cooling`、`waitMs=120000`；网络错误后 `cooling` 15s。推理请求若在该窗口发出，会得到 `EGRESS_COOLING` 并被宿主按重试策略推迟（`src/adapter.ts` L561、L569）。
- 预期行为：可选的后台元数据探测不应让用户推理承担额外失败/延迟，或至少该耦合应被明确记录并接受。
- 影响：`opencode.ai` 传输失败通常意味着推理也不可达（同一主机），429 则可能只是列表接口限流；因此实际影响有限且未在真实环境复现。目录 GET 已有同类行为（属既有模式），本项为新增触发点。
- 根因线索：探测与目录抓取共用 `fetchWithPool` 的默认 egress 记分，未像推理那样区分 `request`/`egress` 作用域。
- 最小修复建议：评估让探测不计入出口健康（或显式传 `throttleScope` 判定），或在 TECHNICAL/风险段明确写出该耦合；不必在本轮阻断。
- 复验方法：在隔离环境构造“目录成功、列表 429”并观察下一次推理是否出现 `EGRESS_COOLING`；或单测断言探测不影响 `pool.waitMs()`。

### R-005（P3，安全边界，待确认）：探测向目录声明的任意 `provider.api` 主动发送身份头

- 文件/位置：`src/catalog.ts` L237–239（按目录 `provider.api` 分组）；`src/index.ts` L244（`buildHeaders` 含 `authorization: Bearer <apiKey>`）。
- 触发条件：目录条目声明了第三方/异常 `provider.api`，且 `verifyModelAvailability` 默认开启。
- 实际结果：每次刷新会对每个不同基址（最多 4 个）主动 GET `<api>/models`，携带配置的授权头与身份头，**即使用户从未选择该基址的模型**。默认 `apiKey` 为公开值 `public`；若用户配置了真实密钥，暴露面会扩大到目录所声明的所有基址。
- 预期行为：至少与既有信任边界一致并被记录；更稳妥的是只探测与 `config.baseUrl` 同源的基址，或在探测时省略授权头（但会弱化 REQ-104 身份一致性）。
- 影响：目录本就是推理路由的信任来源（推理同样会向 `provider.api` 发送密钥），故非新增信任边界；新增的是“无需用户选择、周期性、静默”的触发方式。
- 根因线索：REQ-104 要求与推理同一身份头，方案未讨论目录基址的范围限制。
- 最小修复建议：在 TECHNICAL 记录该边界，或限制探测基址必须是配置的推理源；如维持现状，由负责人明确接受。
- 复验方法：以 mock 目录声明无关基址，观察探测请求的 URL 与头部。

## 6. 未验证事项与剩余风险

- **未在运行中的 DSH/profile 内验证**：候选未安装（profile 仍 1.2.3）；真实用户路径（选择器刷新、`registration.replace`、路由顺序）只在测试与只读目录/列表层面验证。这是任务自身的既定边界，不是本轮发现。
- **上游状态随时间变化**：本轮只读复现与实施轮一致；若网关恢复服务 `tidepool-alpha-free`，它会重新出现（按设计，非缺陷）。
- **fail-open 抖动**：列表检查失败的那次刷新会把此前隐藏的条目重新放回快照，下一次成功又移除，可能引发一次额外的 `registration.replace`。计划接受 fail-open，但未把它写成“列表可能在一个周期内来回变化”的显式代价。
- **分区/出口差异**：只测了当前网络与默认出口；代理轮换、IPv6、其他地区、`/models` 分页或超大响应未验证（实施报告已列）。
- **环境**：未执行 `pnpm install --frozen-lockfile` 干净安装与 pnpm 标准链路；标准全量测试需一次性放宽沙箱才能派生测试子进程（历史同类环境限制）。`lib/` 为构建产物且被忽略，单独 `pnpm test` 前必须先构建（CI 顺序已满足）。
- **既有无关工作区差异**（assets stat 差异、`docs/free-usage-limit/TASK.md`、T-0001 记录、`artifacts/`）未纳入本候选、未审其内容；不得与本轮改动混同。

## 7. 结论：通过

- 通过理由：批准方案的 8 条 REQ/AC 均有代码、测试与独立证据支撑；候选指纹与实施报告一致；类型检查、定向 43/43、全量 499/498/0 fail（1 个既有门控 skip）与真实只读端到端均可独立复现；未发现 P0/P1/P2 缺陷，也未发现测试被削弱、实施报告失真或候选与报告不符。
- 发现均为 P3：R-001/R-002 属记录与流程一致性，R-003 属测试补强，R-004/R-005 属需负责人确认的设计边界；不满足“阻断发布”的门槛。
- **“审查通过”不等于正式验收、合并或发布**：本任务仍未部署、未集成、未发布，运行中 DSH 的真实端到端复验仍缺；P3 未修复不构成通过条件，但 R-004/R-005 若维持现状需有权人明确接受。

## 8. 下一步建议

仅一步：请负责人授权把当前候选（绑定本 `REVIEW-001`）构建并安装到**隔离 profile**，在运行中的 DSH 内做一次真实端到端复验（确认 `availability verified` / `model not served by the gateway; omitted` 日志、选择器与刷新行为），同时决定 R-001/R-003 是否随附修复、R-004/R-005 是否接受；复验通过后再进入最终验收、任务收尾与归档。审查者不代为执行构建、安装或验收。
