# T-0002 REVIEW-003 独立审查：V2 目录缓存与单轮重试

- 任务：T-0002 Tidepool Alpha Free 模型不可用与模型刷新排查。
- 审查轮次：独立审查第 3 轮（`REVIEW-003`）；审查时间 2026-12-01（Asia/Shanghai，本轮约 22:25–22:55）。
- 审查对象：[IMPLEMENTATION-003](IMPLEMENTATION-003.md)（R-007 对齐候选）。
- 有效依据：[SPEC-003](SPEC-003.md)（`APPROVED`，补充 [SPEC-002](SPEC-002.md)）、[PLAN-003](PLAN-003.md)（`APPROVED`）；[SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md) 和探测候选材料仅历史。
- 基准 / 候选：报告写 `main` @ `5e9081e`，**实际 HEAD 为 `d656589`**（`docs: adopt humanizer for project documentation`）；候选为工作区未提交差异，任务相关 14 个文件 + 未跟踪 `tests/catalog-v2.test.mjs`。未提交、未推送、未部署；profile 未检查、未变更。
- 审查方式：只读审查源码、差异、记录与测试；未修改业务源码、未改写实施报告、未改共享 `INDEX.md`；临时构建/测试副本已删除。

## 1. 恢复结果与范围

- 已读 `AGENTS.md`、[任务索引](../INDEX.md)、[任务协议](../PROTOCOL.md)、T-0002 的 `TASK.md`、`SPEC-001/002/003`、`PLAN-001/002/003`、`IMPLEMENTATION-001/002/003`、`PROGRESS.md`、`FIXES.md`、`REVIEW-001/002`，以及 `src/catalog.ts`、`src/catalog-cache.ts`、`src/catalog-bootstrap.ts`、`src/index.ts`、`scripts/update-catalog-bootstrap.mjs`、相关测试和发布文档。
- 生效基准：`SPEC-003`/`PLAN-003` 补充 `SPEC-002`/`PLAN-002`，是当前 R-007 工作的有效依据；未发现把未批准草案当生效版本。**`TASK.md` 的指针仍停在 `SPEC-002`/`IMPLEMENTATION-002`，见 R-009。**
- 工作区另有并行差异（未审、未触碰）：`assets/dsh-opencode-bridge-updated-*.webp`、`CHANGELOG` 的 README 横幅条目、`docs/tasks/T-0003-doc-style-optimization/`、`sandbox-probe.txt`、`.tmp-asset-round/`。其中 **CHANGELOG 的两条横幅文本混在本候选文件里**，导致候选绑定不一致（R-010）。
- 候选范围可识别：`git diff --stat` 15 个已跟踪文件（其中 `assets/*.webp` 属其他任务）；T-0002 相关为 14 个文件；旧探测候选的 `tests/catalog-availability.test.mjs` 已随功能删除。

## 2. 候选绑定核对（SHA-256）

| 文件 | 实测 / 报告 | 一致 |
|---|---|---|
| `src/catalog.ts` | `b93c01e2…6faec` / 同 | 是 |
| `src/catalog-cache.ts` | `a289898d…83b1cd` / 同 | 是 |
| `src/catalog-bootstrap.ts` | `5b9843d2…ee5899` / 同 | 是 |
| `src/index.ts` | `974cc697…597fe8` / 同 | 是 |
| `scripts/update-catalog-bootstrap.mjs` | `8a3d0d5f…dc0d` / 同 | 是 |
| `tests/catalog-v2.test.mjs` | `20318656…4b08` / 同 | 是 |
| `tests/catalog-refresh.test.mjs` | `25595641…4cf5` / 同 | 是 |
| `tests/catalog-lifecycle.test.mjs` | `df33502a…be92b` / 同 | 是 |
| `README.md` | `bdf9a97b…9b48` / 同 | 是 |
| `README.us.md` | `61732341…778b` / 同 | 是 |
| `TECHNICAL.md` | `1dfd480d…f7c2` / 同 | 是 |
| `TECHNICAL.us.md` | `7e862d76…fefe` / 同 | 是 |
| `CHANGELOG.md` | `fc4cacb6…a23b` / `3c5834d5…02db` | **否** |
| `CHANGELOG.us.md` | `1980b24e…9b3a` / `5ee576fd…ecff` | **否** |

- 差异原因可定位：当前 `CHANGELOG.md` L13 与 `CHANGELOG.us.md` L13 含其他任务的“README 横幅改为圆角”条目；报告写“14 个候选文件与隔离验证副本逐字节一致”“其他任务并行差异未纳入”，与现状不符。
- 当前重新打包：80 文件、`release-check` 通过，包 SHA-256 `d6500ae270bb3af6cc17c070a953654d8720f742a844fee157e06f4582a656ab`；报告为 `e1af79f3…4c42`。**包的哈希已过期**（R-010）。
- 报告基线 `5e9081e` 与当前 HEAD `d656589` 不一致；候选实际叠在含 humanizer 提交的工作区上，无法只按报告基线复现文档字节。

## 3. 独立验证记录（真实命令、退出码）

环境：Windows；Node `v24.18.0`；TypeScript 5.9.3；会话沙箱 `workspace-write`。构建/测试在仓库副本内完成（复制后删除），未改原工作区 `lib/`、`node_modules` 与锁文件。

| # | 检查 | 命令 / 范围 | 结果 |
|---|---|---|---|
| 1 | 类型检查 | 原工作区 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` | PASS，exit 0 |
| 2 | 隔离构建 | 副本内 `node ../node_modules/typescript/bin/tsc -p tsconfig.json` | PASS，exit 0 |
| 3 | 定向离线 | 副本内 `node --test --test-isolation=none tests/catalog-refresh.test.mjs tests/catalog-v2.test.mjs tests/catalog-lifecycle.test.mjs` | **46 / 46 PASS**，exit 0 |
| 4 | 全量离线 | 副本内 `node --test "tests/*.test.mjs"` | **502 total / 501 pass / 0 fail / 1 skipped**，exit 0；skip 为既有 `RELEASE_TEST_PNPM` 门控 |
| 5 | 差异完整性 | `git diff --check` | PASS，exit 0（仅 LF→CRLF 警告） |
| 6 | 快照可复现 | `node scripts/update-catalog-bootstrap.mjs research/opencode-src 723e0a9105c2ab103a5138429d8c3f508416a5c3 --check` | PASS，exit 0：40 条免费 Chat Completions、9 条非 deprecated；快照 SHA-256 `5d5740c7…f9f1`，生成文件 SHA-256 `5b9843d2…5899` |
| 7 | 真实快照缓存往返 | 真实编译的 `FreeModelCatalog` + 官方内置快照作为 GET 响应 | PASS：132 条 `opencode` 记录 → 9 个模型（4 个图像）；缓存 119,581 字节、132 条 registry；重启后 0 次网络请求，模型 ID 一致 |
| 8 | 本地包 | `npm.cmd pack --offline --ignore-scripts --cache <临时缓存> --pack-destination package-check` + `release-check --tag v1.2.4` | PASS：80 文件；包哈希 `d6500ae2…56ab`（与报告不同，见 R-010） |
| 9 | Retry-After 越界 | 自建脚本：503 + `Retry-After: 300`，记录 `retryAt` 并在 61 秒后再调用 `list()` | 首次 1 次请求、`retryAt` 偏移 60,000 ms；61 秒时第 2 次请求 —— **早于服务器要求的 300 秒**（R-011） |

- 沙箱限制：受限沙箱下标准 `node --test` 无法派生测试子进程（`EPERM`，与历史记录同类，非产品失败）；第 4 项经一次性放宽后按项目标准命令完成。
- **未调用真实 V2/推理服务**；第 7 项只读本地官方快照。真实 profile 冷启动、线上目录/UA 行为未验证。

## 4. 需求 / 验收矩阵（SPEC-003）

| 需求 | 结论 | 主要证据 |
|---|---|---|
| REQ-301 / AC-301 冷启动有目录 | PASS | `loadLocal` 先读缓存、缺失/无效时读 `bundledCatalog`；冷启动生命周期测试先返回内置模型，随后返回远程序列；真实快照缓存往返独立通过；过期/离线时保留快照 |
| REQ-302 / AC-302 缓存与通知 | PASS（验证有缺口，见 R-013） | 缓存保存 registry、成功时间、ETag，读回按当前 `includeDeprecated`/`extraModels` 重新投影；304 续期不通知；坏缓存、异源路由、不可写路径回退/不破坏内存；凭据/查询/片段/大小/版本校验在代码中但缺少测试 |
| REQ-303 / AC-303 单轮瞬时重试 | **部分 PASS** | 传输错误、408、5xx 同轮最多两次；200/400 ms 指数退避加抖动；10 秒整轮截止；响应体取消；429 保持代理池；永久错误和无效结构不重试。**失败条款：408/5xx 带 `Retry-After` 时，整轮结束后仍按 60 秒自动重试，早于服务器要求的等待**（R-011） |
| REQ-304 / AC-304 目录 UA | PASS | 目录 GET 固定 `opencode/latest/2.3.0/cli`；生命周期测试用不同推理 UA/合成密钥，断言目录请求不含授权/项目头；推理协议未改 |
| 记录与候选绑定（PLAN-003 W-304） | **未满足** | `TASK.md` 过期（R-009）；CHANGELOG 哈希、包哈希与当前工作区不符（R-010） |

- 未发现影响推理协议、凭据隔离或普通离线回归的 P1 缺陷；V2 映射、ETag、缓存主路径与 UA 测试均有真实断言。

## 5. 发现清单

### R-009（P2，记录/当前指针）：TASK.md 仍指向旧规格、旧候选和“R-007 待确认”

- 文件/位置：[TASK.md](TASK.md) L5、L6、L7、L8、L9、L72、L77、L80–L82。
- 触发条件：按项目恢复顺序从 `TASK.md` 获取当前有效规格、授权和候选。
- 实际结果：L8 只写 `SPEC-002`/`PLAN-002`；L6 写 HEAD `5e9081e`；L9 写当前候选以 `IMPLEMENTATION-002` 为基准；L5/L77/L80–L82 仍说 R-007 范围待负责人确认。实际已有 `SPEC-003`/`PLAN-003` 批准、HEAD `d656589`、候选 `IMPLEMENTATION-003`，`FIXES.md` 已把 R-007 标为 `FIXED_PENDING_REVIEW`；L72 还说生产代码未变化。`FIXES.md` L123 的历史段也仍以“当前是 OPEN”描述 R-007。
- 预期行为：TASK 的生效规格、授权、当前候选、HEAD 与未决风险应和 FIXES/PROGRESS 一致；历史段只写过去时。
- 影响：接手者按 TASK 会复核错误的规格/候选，或重复请求已获批准的授权；影响恢复与验收，不影响运行代码。
- 根因线索：V3 轮为“不改历史记录”只更新了 FIXES/PROGRESS，没有同步 TASK 的现行指针。
- 最小修复建议：更新 `TASK.md` 的生效规格/计划、最新授权、当前候选、HEAD 与剩余风险/下一步；把 FIXES 的 R-007 历史段改成过去时，不重写原实施/审查报告。
- 复验方法：从 TASK 顶部能直接找到 `SPEC-003`、`IMPLEMENTATION-003`、`d656589` 和 R-007 的当前状态。

### R-010（P2，候选绑定）：实施报告的两个 CHANGELOG 哈希和包哈希已不适用于当前工作区

- 文件/位置：[IMPLEMENTATION-003](IMPLEMENTATION-003.md) L4、L33–L50；`CHANGELOG.md` L13、`CHANGELOG.us.md` L13；当前 `git status` 与本地包。
- 触发条件：按报告哈希/包哈希验收当前候选。
- 实际结果：14 个候选中 12 个哈希一致；`CHANGELOG.md` 实测 `fc4cacb693a922336b369a291f7e9bcf7ad1a1e7acc824ae54438f5bdc37a23b`（报告 `3c5834d55de6b47043bcba2a962997a7708287c3b60fa647893be191039a02db`），`CHANGELOG.us.md` 实测 `1980b24e1413ad92cf888c54caa6ea96a61cfe025f9c3df3ac3a94a6a50c9b3a`（报告 `5ee576fdfa0d4a1d7d6111afe7453e31d4e2ade53174c88eb739423b8ddbecff`）；当前包 80 文件、哈希 `d6500ae270bb3af6cc17c070a953654d8720f742a844fee157e06f4582a656ab`，报告写 `e1af79f37552bb2ca1ddea1999ac77578780a1a859312285c3ff959875034c42`；报告基线 `5e9081e7923899aa05d8b57ad54a2b3d51117291`，实际 HEAD `d6565894312b3b12c9808f2d2035b672470adf59`。当前 CHANGELOG 含一条与本候选范围无关的“README 横幅改为圆角”条目，工作区另有对应的横幅资产改动与并行任务目录，报告却称并行差异未纳入。
- 预期行为：报告记录的 HEAD、文件哈希、包哈希应能唯一绑定当前候选；共享文档中的并行改动应隔离或明确记录。
- 影响：验收无法确认“被审查的字节”就是当前候选；打包证据失效；若直接提交，会把其他任务的 CHANGELOG 条目带入 T-0002。
- 根因线索：V3 报告生成后，并行 T-0003 改了同一 CHANGELOG；报告仍以旧的 HEAD/文件状态为基线。
- 最小修复建议：以实际 HEAD `d656589` 和当前文件/包重量绑定；与 T-0003 协调横幅条目的归属（拆分或明确合并候选）；更新报告，不改写历史实施/审查。
- 复验方法：重新计算 14 个文件与包哈希并与报告一致；确认 CHANGELOG 的每条新增都能归到对应任务。

### R-011（P2，规格符合性）：408/5xx 的 `Retry-After` 在整轮结束后没有被遵守

- 文件/位置：`src/catalog.ts` L282–L303（`catalogFetch`）、L145–L153（失败后 `retryAt = Date.now() + 60_000`）；[SPEC-003](SPEC-003.md) L9“不抢跑服务器明确要求的等待”；`TECHNICAL.md` §3「失败」与 `TECHNICAL.us.md` L141。
- 触发条件：目录返回 408 或 5xx，且带大于 60 秒的 `Retry-After`（或 `Retry-After-ms`）。
- 实际结果：本轮内不立即重试（符合），但返回错误后 `retryAt` 固定为 60 秒；下一次定时/按需刷新在 60 秒时再次请求。独立脚本以 `Retry-After: 300` 验证：首次 1 次请求、`retryAt` 偏移 60,000 ms、61 秒时发生第 2 次请求。技术文档同时写“不提前重试”与“60 秒后再试”，两处相抵。
- 预期行为：自动刷新等待至少达到服务器明确要求的时长，或由有权人明确修改规格/文档接受 60 秒上限。
- 影响：服务器要求退避时仍被周期性请求，可能延长限流或导致出口被拒；目录刷新反复失败。不影响已缓存模型的使用。
- 根因线索：重试包装器只把 `Retry-After` 用于“本轮是否立即重试”，没有把等待值传回 `update`/调度；代理池只对 429 冷却。
- 最小修复建议：让 `catalogFetch` 把解析到的等待值随错误带出，失败时 `retryAt = max(60s, wait)`（或进入等待存储/池冷却）；补一条“60 秒时不得请求、等待到期后才请求”的测试；同步修正文档表述。若决定保留 60 秒，应改规格并取得负责人确认。
- 复验方法：同一脚本/测试用 `Retry-After: 300` 推进 60 秒，断言请求次数不增加；推进到 300 秒后才增加。

### R-012（P3，可复现性）：生成脚本不校验传入的官方 revision

- 文件/位置：`scripts/update-catalog-bootstrap.mjs` 开头与 `--check` 分支。
- 触发条件：用任意 checkout 和任意 40 位 revision 运行脚本，或复核报告所称“与检查出的提交无内容差异”。
- 实际结果：脚本只校验 revision 的格式并写进文件头，不运行 `git rev-parse`；`--check` 只比较生成文本与现有文件。revision 与 checkout 的实际 HEAD 可以不一致，报告中的来源声明无法由脚本证明。
- 预期行为：脚本验证 checkout 的 HEAD 等于传入 revision（或明确标注 revision 由调用者提供、不做验证）。
- 影响：来源/许可归属可能被错标；快照可复现性依赖人工核对。不影响运行行为。
- 最小修复建议：在脚本中执行 `git -C <checkout> rev-parse HEAD` 并与 revision 比较，不一致时失败；或在文件头和文档中说明不校验。
- 复验方法：用正确/错误 revision 各跑一次，错误时应失败（若实现校验）。

### R-013（P3，测试覆盖）：缓存的凭据/查询/片段/大小/版本校验没有永久断言

- 文件/位置：`src/catalog-cache.ts` L28–L31（版本、时间、ETag）、`src/catalog.ts` L314–L326（`cacheRoutesAllowed`）；`tests/catalog-refresh.test.mjs` 的坏缓存用例。
- 触发条件：后续改动缓存读取/路由校验。
- 实际结果：测试覆盖缺失、损坏、不可写和异源主机；**未覆盖** `base_url` 带用户名/密码、查询、片段，缓存超过 2 MiB，`version` 不为 2，`updatedAt` 为未来时间。代码当前会拒绝这些输入，但没有测试钉死。
- 预期行为：这些安全/边界分支至少各有一条断言。
- 影响：未来回归可能放宽缓存校验且 CI 不报警；属于本地文件，影响有限。
- 最小修复建议：加表驱动测试，构造上述缓存并断言回退内置快照、不加载异源模型。
- 复验方法：移除对应校验时测试应失败。

## 6. 未验证事项与剩余风险

- **未验证线上 V2 端点与运行中 profile**：本轮只读本地官方快照/离线 mock；真实冷启动、目录 UA、ETag、缓存写入在 DSH profile 内的行为未实测。
- **响应体读取中的传输失败不参与同轮重试**：`catalogFetch` 只包住 `fetch`（响应头前）；`response.json()` 中途断流会直接进入 60 秒退避。规格写“传输失败”，是否包含响应体读取待确认；当前无测试。
- **网络目录路由未做缓存同级的官方源校验**：`cacheRoutesAllowed` 只约束磁盘缓存；线上 `api.chat-completions.base_url` 仍按目录原值用于推理（V2 既有行为）。属既有信任边界，不是本轮新增。
- **其他任务并行**：T-0003 的 CHANGELOG/资产改动与 T-0002 共享工作区；本轮未纳入审查，R-010 需协调。
- **未运行**：干净依赖安装、pnpm 标准链路、`RELEASE_TEST_PNPM` 打包门控（既有 skip）、真实服务、真实 profile、CI 实跑。
- **报告中的旧候选对照无法独立复现**：控制副本和旧编译产物不在当前仓库；只能核对当前候选与测试。

## 7. 结论：有条件通过

- 代码主路径（V2 缓存、冷启动、ETag、重试、UA、失败保留）通过了 46/46 定向、502/501/1 全量、真实快照缓存往返与类型检查；没有发现 P0/P1 代码缺陷，也没有测试被删除或单纯弱化。
- 未满足的条件：
  1. **R-011**：408/5xx 的 `Retry-After` 超过 60 秒时仍会在 60 秒重试，AC-303 的“不抢跑服务器明确要求的等待”未满足；需修正实现或由负责人修改规格。
  2. **R-010**：当前两个 CHANGELOG 哈希与包哈希不匹配，报告基线 HEAD 也不对；须重新绑定并隔离 T-0003 的共享文档改动。
  3. **R-009**：`TASK.md` 仍指向 `SPEC-002`/`IMPLEMENTATION-002` 和“R-007 待确认”，须同步现行指针。
- R-012/R-013 为 P3，可与上述修复一并处理，不作为通过条件。
- **“有条件通过”不等于验收、合并或发布**；修复与重新绑定后需要复审 R-009/R-010/R-011。

## 8. 下一步建议

仅一步：请负责人把当前候选、本 `REVIEW-003` 和 `R-009/R-010/R-011` 交给主开发 Agent，按“审查问题核实、根因修复与验证”修正 Retry-After 等待语义、重量绑定候选/包哈希并同步 TASK 指针；完成后复审这三项，再讨论 profile 真实体验与最终验收。审查者不代为修复、绑定或验收。
