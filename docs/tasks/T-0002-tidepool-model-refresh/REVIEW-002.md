# T-0002 REVIEW-002 独立审查：V2 单源目录候选

- 任务：T-0002 Tidepool Alpha Free 模型不可用与模型刷新排查。
- 审查轮次：独立审查第 2 轮（`REVIEW-002`）；审查时间 2026-12-01（Asia/Shanghai，本轮约 18:37–18:55）。
- 审查对象：[IMPLEMENTATION-002](IMPLEMENTATION-002.md)（V2 迁移候选）；替代前轮的探测候选，[REVIEW-001](REVIEW-001.md) 只适用于被替代候选。
- 有效依据：[SPEC-002](SPEC-002.md)（`APPROVED`，用户要求“迁移到 V2，行为保持和官方客户端一致，不做可用性探测”）、[PLAN-002](PLAN-002.md)（`APPROVED`）；`SPEC-001`/`PLAN-001` 及其实施/审查仅历史。[TASK.md](TASK.md) 生命周期 `IN_REVIEW`。
- 基准 / 候选：`main` @ `5e9081e7923899aa05d8b57ad54a2b3d51117291`；候选为**未提交工作区差异**（与任务相关的 10 个已跟踪文件，+170/−102；`git diff --stat` 共 13 个，另 3 个为预存无关差异）+ 未跟踪的 [catalog-v2.test.mjs](../../../tests/catalog-v2.test.mjs)。未提交、未推送、未部署；profile 未检查、未变更。
- 审查方式：只读审查源码与记录；未修改业务源码、未改写实施报告、未改共享 `INDEX.md`；临时构建/测试副本已删除。

## 1. 恢复结果与范围

- 已读 `AGENTS.md`、[任务索引](../INDEX.md)、[任务协议](../PROTOCOL.md)、T-0002 的 `TASK.md`/`SPEC-001`/`SPEC-002`/`PLAN-001`/`PLAN-002`/`IMPLEMENTATION-001`/`IMPLEMENTATION-002`/`PROGRESS.md`/`FIXES.md`/`REVIEW-001`，以及 `src/catalog.ts`、`src/index.ts`、`src/adapter.ts`、`src/proxy-pool.ts`、相关测试与发布文档。
- 生效基准无冲突：`SPEC-002`/`PLAN-002` 是唯一现行版本；`SPEC-001`/`PLAN-001`/`IMPLEMENTATION-001`/`REVIEW-001` 均已被 `TASK.md` 标注为历史或仅适用于被替代候选，未发现把失效版本当生效依据。
- 候选范围可识别：`git diff --stat` 13 个已跟踪文件（其中 3 个为预存无关差异，见下）；新增未跟踪 `tests/catalog-v2.test.mjs`；旧探测候选的未跟踪 `tests/catalog-availability.test.mjs` 已随功能删除。
- 工作区既有无关差异（未审、未触碰）：`assets/npm-downloads.*`（porcelain `M`，无内容差异）、`docs/free-usage-limit/TASK.md`、`docs/tasks/T-0001-engineering-foundation/TASK.md`（v1.2.4 交付轮）、`artifacts/`。审查期间另出现无关未跟踪任务目录 `docs/tasks/T-0003-doc-style-optimization/`（并发工作），未读取、未改动。

## 2. 候选绑定核对（SHA-256，逐项与 IMPLEMENTATION-002 对照）

| 文件 | 实测 SHA-256 | 一致 |
|---|---|---|
| `src/catalog.ts` | `22bd610cc0483c41b663aa79d9e41343eb34e38e7824ac52d4d3115f375572f5` | 是 |
| `src/index.ts` | `fa2c6e43fb21cd212c11c1c052b9bec6d6816d3ebcae2a3bf8ac5574e5919694` | 是 |
| `tests/catalog-v2.test.mjs`（未跟踪） | `203186567fe495c786760f7c944329cf427757d56bbd2bb8e485399274bc4b08` | 是 |
| `tests/catalog-refresh.test.mjs` | `ec15fb40681a0edb9836b0450e50b24f5893910d0c4abee843f0974ea82b66a8` | 是 |
| `tests/catalog-lifecycle.test.mjs` | `95e6da6215f72b4d975ee2f7b919cb37565023f665768475afe6f31494f5be79` | 是 |
| `README.md` | `bfb2d13842664c4d37ecac110e77e5386cca647b755fe5c405193419d0292d5b` | 是 |
| `README.us.md` | `814d5056c7b013e24a7a424c17e2ecc56d3768e9fe4dc7780a21830946c9f084` | 是 |
| `TECHNICAL.md` | `138ca998b6e65a5d9750c51cdb92e26215b7800b72a16bb857a41dd01caa26ab` | 是 |
| `TECHNICAL.us.md` | `fd29ead1ba5f50bc8d8d5548a2377cb001493232ef4e37b324cdaa610765fffb` | 是 |
| `CHANGELOG.md` | `7833f94cfc69d3b917db916f6823ea1709ee9011ab88a9ab9713c0a129094f80` | 是 |
| `CHANGELOG.us.md` | `34f5d421316379e32ebf3e27d5c9a2f08ed6f041a32db4ef0b19261d169acab9` | 是 |

- 审查前后两次测量一致，候选在审查期间未被改动。
- 实施报告准确性：除“旧候选对照”一项无法复现（旧候选文件已不存在，见 §6）外，指纹、定向/全量计数、官方快照结果、本地包哈希、差异完整性均与独立实测一致；未发现“把计划写成已完成”或测试结论对应旧提交的情况。

## 3. 独立验证记录（真实命令、退出码）

环境：Windows；Node `v24.18.0`；TypeScript 5.9.3；会话沙箱 `workspace-write`。构建/测试在仓库副本内完成（复制后删除），未改原工作区 `lib/`、`node_modules` 与锁文件。

| # | 检查 | 命令 / 范围 | 结果 |
|---|---|---|---|
| 1 | 类型检查 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`（原工作区） | PASS，exit 0 |
| 2 | 隔离构建 | 副本内 `node ../node_modules/typescript/bin/tsc -p tsconfig.json` | PASS，exit 0 |
| 3 | 定向离线 | 副本内 `node --test --test-isolation=none tests/catalog-v2.test.mjs tests/catalog-refresh.test.mjs tests/catalog-lifecycle.test.mjs` | **36 / 36 PASS**，exit 0 |
| 4 | 全量离线（标准命令） | 副本内 `node --test "tests/*.test.mjs"` | **492 total / 491 pass / 0 fail / 1 skipped**，exit 0；skip 为既有 `RELEASE_TEST_PNPM` 门控 |
| 5 | 差异完整性 | `git diff --check` | PASS，exit 0（仅 LF→CRLF 警告） |
| 6 | 官方 V2 快照映射 | 自建脚本：真实编译的 `FreeModelCatalog.list()` + `research/opencode-src` 内置快照作为 `fetch` 响应 | PASS：132 条 `opencode` 记录、130 条 `chat`；插件选中 **9** 条、其中 **4** 条支持图像；全部带 `api=https://opencode.ai/inference/openai/v1` 与 `reasoning_content`；无外网请求 |
| 7 | 本地包校验 | `npm.cmd pack --offline --ignore-scripts --json --cache <临时缓存> --pack-destination package-check` + `node scripts/release-check.mjs --tag v1.2.4 --archive-dir package-check` | PASS：76 文件；`dsh-opencode-bridge-1.2.4.tgz` SHA-256 `0830529d0f667dfea2e2d2287004d90f0948b3ca4df9ff118680a95efd3cf3f7`，与实施报告一致 |
| 8 | 官方契约核对 | 本地官方源码 `research/opencode-src`（commit `723e0a9`，v2.3.0）`packages/core/src/models-dev.ts` L505–508、L582–606、L615–617 | 目录路径、`type=chat,decision,image,video`、`If-None-Match`/304 语义与实现一致；仅默认源不做 V1 回退（与插件一致） |
| 9 | 测试删除/削弱核对 | `git diff -U0` 检查 `-test(` / `-assert` | 仅 URL 断言随目录源更新；无测试或既有断言被删除；探测测试随功能移除 |

- 沙箱限制如实记录：受限沙箱下标准 `node --test` 无法派生测试子进程（`EPERM`，与历史记录同类，非产品失败）；第 4 项经一次性放宽后按项目标准命令完成。第 3 项用 `--test-isolation=none`。
- **未调用真实 V2/推理服务**；第 6 项只读本地官方快照。实施报告声明的真实线上可用性不在本轮验证范围。

## 4. 需求 / 验收矩阵（SPEC-002 / PLAN-002）

| 需求 | 结论 | 主要证据 |
|---|---|---|
| REQ-201 / AC-201 V2 单源、无探测 | PASS | `src/catalog.ts` L37 单一 V2 URL；L184–215 只请求该 URL；无 `/models` 探测、无推理凭据/项目头。生命周期测试（L291）断言初始/轮询/更新只发目录请求；`grep` 确认源码无 `verifyModelAvailability`/`availability` 探测残留 |
| REQ-202 / AC-202 免费聊天模型与能力 | PASS | `chatModel`（L224）校验 `opencode`、`type=chat`、`chat-completions`、双零 token 价（含付费阶梯/非 token 单位）、文本输入、deprecated、`extraModels`；V2 映射测试覆盖路由、文本/图像、推理强度、回放字段、长度；官方快照结果 132/9/4 独立复现；其他 provider/类型/付费模型未纳入 |
| REQ-203 / AC-203 刷新与宿主通知 | PASS | ETag 条件请求（L116、L192）、304 不读体不发通知、显式 `refresh()` 无条件、无 ETag 的 200 清除验证器、解析失败不污染快照/ETag；测试 L394/L417；TTL/backoff/并发/取消/卸载既有测试全部通过 |
| REQ-204 / AC-204 推理边界 | PASS | 适配器、重试、代理池源码未改（`git diff` 仅 `index.ts` 注释）；`catalog-v2` 推理测试断言原模型 ID、`chat/completions` 路由、400 透传、无自动重试、模型仍在目录 |
| 记录与文档（PLAN-002 W-204） | 部分 PASS（见 R-006） | TECHNICAL/README/CHANGELOG 中英与实现一致，文档一致性测试随全量通过；问题台账 FIXES 仍有被替代候选的“当前处理”表述 |

- 未发现 P0/P1/P2 代码缺陷；V2 映射、ETag 刷新、无探测回归与推理边界均有真实测试与独立证据。
- 前轮 R-001/R-002 的修复已核实（TASK 表述不再矛盾；`SPEC-001` 与 PLAN/TASK 指针存在）；R-003/R-004/R-005 的目标探测功能已整体移除，其最终处置见 R-006。

## 5. 发现清单

### R-006（P3，记录一致性）：FIXES 台账在 V2 轮仍以现在时描述已删除的探测与开关，R-005 状态自相矛盾

- 文件/位置：[FIXES.md](FIXES.md) L14–16（V2 状态表）、L26（历史矩阵 R-005=`DEFERRED`）、L57/L65（旧探测测试与 `throttleScope` 修改）、L72–80（R-005“当前处理”）、L90/L105–106（旧指纹/旧计数）；[IMPLEMENTATION-001](IMPLEMENTATION-001.md) L6。
- 触发条件：复审者或验收人按台账核对 R-004/R-005 的现状。
- 实际结果：
  - L14–16 写 R-004/R-005 为 `FIXED_PENDING_REVIEW`（探测路径已移除），L26 与 L78 仍写 R-005 `DEFERRED`；
  - L77 仍称“在 TECHNICAL 中英明确写出边界、`verifyModelAvailability:false` 关闭方式”，但当前 `TECHNICAL.md`/`TECHNICAL.us.md` 已无该开关（grep 未命中），当前候选也无探测路径；
  - L57/L105–106 的 15/15、48/48、504 对应已删除的 `tests/catalog-availability.test.mjs`，未标为历史；
  - IMPLEMENTATION-001 L6 说“当前候选指纹以 FIXES 为准”，与 FIXES L8“当前候选以 IMPLEMENTATION-002 为准”冲突。
- 预期行为：同一问题只保留一个现行状态；V2 轮应明确 R-003…R-005 因功能移除而结束（或标历史），不引用不存在的开关与测试。
- 影响：台账可能让复审误判 R-005 仍未解决或误以为存在关闭选项；不影响代码与运行行为。
- 根因线索：V2 轮在上轮修复台账上追加，未把被替代候选的“当前处理”改为历史。
- 最小修复建议：把 R-003…R-005 明细标为“历史（探测候选）”；R-005 统一为“随功能移除而结束”；删除 `verifyModelAvailability:false` 的现行表述；在 IMPLEMENTATION-001 顶部注明 V2 轮以 IMPLEMENTATION-002 为准（或由 TASK 指针单点说明）。
- 复验方法：通读 FIXES，检查每个 R 只有一个现行状态；`grep verifyModelAvailability TECHNICAL*` 应为空；台账引用的测试文件存在（或明确标历史）。

### R-007（P3，待确认的需求范围）：SPEC-002 对“与官方客户端一致”的收窄未获逐项确认

- 文件/位置：[SPEC-002](SPEC-002.md) L13（对齐范围与不移植项）、[PLAN-002](PLAN-002.md) L13（风险）；对照本地官方源码 `research/opencode-src/packages/core/src/models-dev.ts` L549–555（`retryTransient` 2 次）、L582–586（发送 `User-Agent`）、L615–617/L649–656（内置快照作为冷启动下限）。
- 触发条件：用户按原话“行为保持和官方客户端一致”理解目录发现行为。
- 实际结果：插件只对齐目录来源、ETag/304 与不探测网关；不移植官方内置快照/磁盘缓存，目录请求不发 `User-Agent`，刷新内也不做官方那两次瞬时重试（失败后靠 60s 退避）。`SPEC-002` 把这些列为明确非目标，但记录中只有用户“迁移到 V2 …”的原话，没有对“不移植内置快照/不重试/不加 UA”的逐项确认。
- 预期行为：要么负责人明确接受该范围，要么补齐这些一致性项（属于新变更，不在本候选内）。
- 影响：冷启动取源失败时插件无模型下限（官方有内置快照）；瞬时错误最多延迟一个退避周期；若目录服务对 `User-Agent` 有要求，发现会持续失败。当前无证据表明这些已在真实环境发生。
- 根因线索：用户指令较宽，规格在实施时收窄为可验证的最小对齐范围。
- 最小修复建议：请负责人确认该范围（推荐）；若要求更强一致，另立任务补内置快照/重试/UA，不在本轮改。
- 复验方法：对照官方源码与 `src/catalog.ts` L184–215；核对 SPEC/PLAN 的非目标文字与用户确认记录。

### R-008（P3，测试覆盖）：ETag/条件刷新的少数边界没有永久断言

- 文件/位置：`tests/catalog-refresh.test.mjs` L394–428（ETag 主路径与失败验证器）、`src/catalog.ts` L106–129（`update` 合并）与 L184–215（`fetchModels`）。
- 触发条件：后续修改条件请求/通知逻辑。
- 实际结果：已覆盖首次 200 → 304 续期不通知、显式刷新无条件、200 无 ETag 清除验证器、失败不污染验证器；**未覆盖**：200 返回相同投影但新 ETag 时不应通知、304 时 ETag 的保留/更新语义、显式 `refresh()` 与在途条件请求合并时的行为（代码注释已声明“除非已有共享请求”，AC-203 的“可绕过”在该窗口内由并发合并语义决定）。
- 预期行为：这些边界至少各有一条断言，防止后续改动引入多余通知或绕过条件请求。
- 影响：当前行为经代码审阅正确，但未来回归不会被 CI 捕获。
- 最小修复建议：补 1–2 条测试（同内容新 ETag 不通知；`refresh()` 在途合并时的返回与请求次数），复用现有 mock 时钟/ETag 夹具。
- 复验方法：新增用例在当前实现通过，并在移除对应判断时失败。

## 6. 未验证事项与剩余风险

- **未验证线上 V2 端点**：本轮按 TASK/SPEC 的范围只使用官方内置快照与离线 mock；`experimental/v2.0` 的线上形状、ETag 行为、当前免费模型集合未实测。官方源码（v2.3.0，`723e0a9`）与内置快照是契约依据，但不证明服务此刻可用。
- **未在运行中的 DSH/profile 验证**：候选未安装；选择器、`registration.replace`、宿主刷新未实测；profile 版本未检查。
- **官方对照无法复现**：实施报告称用旧指纹恢复探测候选后两项新测试失败；旧候选文件已不存在，本轮无法独立复现该对照（不影响当前候选结论）。
- **目录契约依赖 `research/opencode-src`**：该目录被 git 忽略，任务记录中的契约引用不能仅从仓库复现；官方源码版本/提交需随记录保留（当前报告已写 `723e0a9`）。
- **V2 实验接口**：上游可能变更路径/字段；无 V1 回退是 SPEC 的明确选择，冷启动失败时无模型（官方有内置快照）；已在 R-007 提请确认。
- **模型集合变化**：官方快照的 46 个零价免费聊天条目中，37 个被默认 `deprecated` 过滤（其中 4 个同时缺 `chat-completions` 路由），默认选中 9 个；与取证轮 V1 的 11 个不同。迁移目的如此，但属用户可见变化。
- 未执行 `pnpm install --frozen-lockfile`/pnpm 标准链路；未发布、未提交。
- 既有无关工作区差异与新增 T-0003 未纳入本候选、未审内容。

## 7. 结论：通过

- 通过理由：SPEC-002 的四条 REQ/AC 均有实现、真实离线测试与独立证据支撑；候选指纹与实施报告一致；类型检查、定向 36/36、全量 492/491/0 fail（1 个既有门控 skip）、官方快照 132/9/4、本地包 76 文件与哈希、差异完整性均可独立复现；未发现 P0/P1/P2 缺陷，未发现测试被削弱、实施报告失真或候选与报告不符。
- 发现均为 P3：R-006 属记录台账，R-007 属需负责人确认的规格范围，R-008 属可选测试补强；不构成发布阻断门槛。
- **“审查通过”不等于正式验收、合并或发布**：候选仍未安装、未集成、未发布，线上 V2 与运行中 DSH 的真实体验仍缺；R-007 的规格范围需有权人确认，不能由审查者代为接受。

## 8. 下一步建议

仅一步：请负责人授权把当前候选（绑定本 `REVIEW-002`）构建并安装到**隔离 profile**，在运行中的 DSH 内做一次真实 V2 目录/ETag 的只读端到端复验（确认目录请求、304 续期、选择器与刷新行为），并同时答复 R-007 的范围确认、决定 R-006/R-008 是否随附处理；复验与确认齐备后再进入最终验收、任务收尾与归档。审查者不代为构建、安装、验收或接受风险。
