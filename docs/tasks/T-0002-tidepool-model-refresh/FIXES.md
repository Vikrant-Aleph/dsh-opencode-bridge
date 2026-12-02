# T-0002 FIXES 审查问题台账

- 任务：T-0002；源报告：[REVIEW-001](REVIEW-001.md)（已替代的探测候选）、[REVIEW-002](REVIEW-002.md)（V2 实施候选）、[REVIEW-003](REVIEW-003.md)（R-007 候选）、[REVIEW-004](REVIEW-004.md)（目录等待与调度复审）。四份报告保留原文。
- 台账更新：2026-12-02（Asia/Shanghai）；责任人：主开发 Agent。
- 当前有效依据：[SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md) 的 V2 边界，及用户为 R-007 批准的 [SPEC-003](SPEC-003.md) / [PLAN-003](PLAN-003.md)。历史授权和审查证据仅适用于当时的候选。
- 基线 / 候选：当前 `main` @ `3b374889d02b0459527ec5c100460fb28bc93d1c`；`D:\project\opencode-free-model-dsh` 未提交工作区差异。以 [IMPLEMENTATION-003 的 REVIEW-003 修复后指纹](IMPLEMENTATION-003.md#L54-L75) 为比较基准，叠加[本轮候选增量](#review-004-局部修复)。历史报告的包哈希不适用于本轮。其他分支、只含提交的副本和其他 worktree 不会自动取得这些文件。未提交、未推送、未部署。
- 状态口径：`OPEN` / `CONFIRMED` / `FIXED_PENDING_REVIEW` / `VERIFIED` / `REJECTED` / `DEFERRED`。**主开发不自行标 `VERIFIED`**；只有下表是现行状态。
- 当前接手入口为 [TASK.md](TASK.md) 和 [PROGRESS.md](PROGRESS.md)。[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 和 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 分别绑定旧探测候选和 V2 实施基准；下文的 REVIEW-002 修复轮记录早于 R-007 授权。

## V2 候选的处理状态

| ID | 当前状态 | 复审依据 |
|---|---|---|
| R-001、R-002 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-003 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-004、R-005 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-006 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-007 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-008 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-009 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-010 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-011 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-012 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-013 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |
| R-014 | `VERIFIED` | [REVIEW-005](REVIEW-005.md) 逐项复验。 |

## 历史：已被替代的网关探测候选（REVIEW-001）

本节记录探测方案修复轮当时的状态、测试与指纹，不是 V2 的现行要求或复审材料。旧开关、探测代码和探测测试随候选被替代而移除；历史计数不能作为当前证据。

### 当时的处理矩阵

| ID | 原严重度 | 核实结论 | 当时优先级 | 当时状态 | 当时处理摘要 |
|---|---|---|---|---|---|
| R-001 | P3 | 属实（TASK.md 自相矛盾） | P3 | FIXED_PENDING_REVIEW | 改写“剩余风险”，区分“隔离构建真实只读端到端”与“运行中 profile 未验证” |
| R-002 | P3 | 属实（标准任务缺 SPEC） | P3 | FIXED_PENDING_REVIEW | 新建 SPEC-001（等同已批准 REQ/AC，不改变需求）；PLAN-001 与 TASK 增加有效规格指针 |
| R-003 | P3 | 属实（边界无永久测试） | P3 | FIXED_PENDING_REVIEW | 新增 4 条边界测试：探测超时、dispose、4 基址上限、`{models:[…]}`+非 2xx body 释放（429 回归见 R-004） |
| R-004 | P3 | 属实（探测 429 会使出口冷却） | P3 | FIXED_PENDING_REVIEW | 探测改为 request 作用域；新增“旧实现失败/新实现通过”的回归测试；传输失败冷却写为有意的既有语义 |
| R-005 | P3 | 属实（信任边界扩大，需负责人接受） | P3 | DEFERRED | 在 TECHNICAL 中英明确记录边界与关闭方式；同源限制属方案变更，未获授权，留待负责人决定 |

### R-001：任务证据表述矛盾

- 首次发现：[REVIEW-001](REVIEW-001.md) §5；审查轮次 1。
- 核实：属实。原 L97“未做真实网关下的端到端验证”与 L85“真实网关只读端到端……tidepool 被隐藏”冲突；代码与记录不受影响。
- 根因：实施后补记真实只读验证时，沿用了取证轮“未做真实验证”的旧措辞。
- 修改位置：[TASK.md](TASK.md)“待确认 / 剩余风险”与“下一步建议”。
- 验证：通读同一节，“未在运行中的 DSH profile 内做端到端验证（仍装 1.2.3）”与“隔离构建的真实网关只读端到端见验证节”并列，不再矛盾。
- 复验方法：核对 TASK.md“验证”第 2 条与“剩余风险”最后两条。

### R-002：缺少 SPEC-001

- 首次发现：[REVIEW-001](REVIEW-001.md) §5；审查轮次 1。
- 核实：属实。任务从调查演化为标准变更，未补建自包含规格；`PLAN-001` 未声明对应 SPEC（[PROTOCOL](../PROTOCOL.md) 对标准任务的要求）。
- 根因：批准发生在实施前夕，记录结构沿用调查期形态。
- 修改位置：新增 [SPEC-001.md](SPEC-001.md)（状态 `APPROVED`，注明为批准后追补、需求未变）；[PLAN-001.md](PLAN-001.md) 顶部增加“有效规格”指针；[TASK.md](TASK.md) 顶部增加“有效规格”指针。
- 验证：SPEC 的 REQ-101…108 与 PLAN-001 逐项一致；未新增、未放宽验收；文档链接测试通过。
- 复验方法：对照 PLAN-001 与 SPEC-001 的需求表；核对 TASK 顶部指针。

### R-003：旧探测边界缺少永久测试

- 首次发现：[REVIEW-001](REVIEW-001.md) §5（审查者已用离线脚本手工补验行为正确）；审查轮次 1。
- 核实：属实。原 10 条测试未覆盖探测超时、dispose、4 基址上限、`{models:[…]}` 形状、非 2xx body 释放。
- 根因：实施按方案覆盖主路径与常见失败，未把审查者手工补验的边界固化。
- 当时的修改位置：旧候选 `tests/catalog-availability.test.mjs`（现已被 V2 测试替代）新增 4 条边界测试（另有 1 条 429 回归属 R-004）：
  - `a probe deadline keeps every catalog entry and logs a warning`（mock `AbortSignal.timeout` 为 20ms，探测挂起后按截止失败，保留全集并 warn）；
  - `disposing while a probe is in flight rejects without a warning or a commit`（dispose → `AbortError`，不提交、不记失败 warn）；
  - `bounds the probe fan-out to four API bases and keeps the unverified ones`（6 个基址仅探测前 4 个，第 5/6 基址条目保留）；
  - `accepts the bare models array form and cancels a rejected listing body`（`{models:[…]}` 与 503 body cancel）；
  - 429 回归测试见 R-004。
- 当时的验证：旧测试文件定向 **15/15**；全量 **503 通过、1 跳过、0 失败**。测试文件随旧功能移除，不要求用 V2 代码复跑。

### R-004：旧后台探测写入出口冷却

- 首次发现：[REVIEW-001](REVIEW-001.md) §3 第 8 项、§5；审查轮次 1。
- 核实：属实且可复现。原 `fetchWithPool` 默认 `throttleScope='egress'`：探测收到 429（`retry-after:120`）会把唯一出口置为 cooling、`waitAt=120000`，随后推理得到 `EGRESS_COOLING` 被推迟。传输失败仍走 `pool.failed`（15s），与“主机不可达时推理同样失败”一致，保留。
- 根因：探测复用了元数据抓取的默认记分，未像推理那样区分请求级限流。
- 当时在 `fetchAvailability` 中把列表限流改为请求级；网络失败的出口冷却规则当时未改。V2 中整个探测函数已删除。
- 当时的测试断言列表 429 不冷却出口；在隔离副本临时移除 `throttleScope` 后观察到 **14 通过、1 失败**，恢复后通过。相关探测用例不适用于 V2。

### R-005：旧探测向目录声明的基址发送身份头

- 首次发现：[REVIEW-001](REVIEW-001.md) §5；审查轮次 1。
- 核实：属实。实现按 `provider.api` 分组探测，最多 4 个基址，携带 `authorization: Bearer <apiKey>` 与身份头；即使用户未选择该基址的模型也会周期发生。目录本已是推理路由的信任来源（选中模型时推理也向 `provider.api` 发送同样的头），因此不是新增信任对象，但新增了“无需选择、周期性、静默”的触发方式。
- 根因：REQ-104 要求身份一致；批准方案未讨论第三方/异源基址的范围限制。
- 当时暂缓同源限制，旧版技术文档曾记录关闭开关和风险。该方案没有部署；V2 删除了探测和开关，当前状态只看上表。

### 当时的候选指纹

基线 HEAD 同上；未提交。修复后实测 SHA-256：

| 文件 | SHA-256 | 相对实施轮 |
|---|---|---|
| `src/catalog.ts` | `89861d5f60ccf6e9a971939351fcd86235c931353b06d88a3f43679c4a88a5d1` | 变（R-004） |
| `src/index.ts` | `b4bf6ae2dab91cf2af62daae50f843b59deb28eb3f21bde926157fc918d46c58` | 未变 |
| `tests/catalog-availability.test.mjs` | `a1b70a2ea9612e5cefb8a629b6c56b784cddd5f1e529965e2643477c840b017a` | 变（R-003/R-004，10→15 条） |
| `tests/catalog-lifecycle.test.mjs` | `4f62d8cb9ad14b9152756432b366e3ad63ad6db71b0670e13c6f2c1dab4ca8dc` | 未变 |
| `TECHNICAL.md` | `43786bf03142a45332ee22f4f2e3669aa4590905eab540bf3b5aabbddf9d7b12` | 变（R-004/R-005） |
| `TECHNICAL.us.md` | `30a9aa1a36173a81e0fcb5afbbc59cfbdbf953be567e4fa00c14d3586741198c` | 变（R-004/R-005） |
| `README.md` / `README.us.md` | `6feb2f6353c0a16fbc2ad38839c952654a81bc098e93b00c73352312b4e61355` / `ae9cbb4fdcde0709ef35f685312d85e83962d40dcda5d294e5032f71b963d13f` | 未变 |
| `CHANGELOG.md` / `CHANGELOG.us.md` | `4a6d6ab5b9fb9fdd91d959500ef5381a8c07c9169dfa088ee5c81a18e8d27fc2` / `244df5f0a367c5c345c51fc137b4a59ffae7d399a670fe632039605a887203da` | 未变 |

任务记录新增/更新：[SPEC-001.md](SPEC-001.md)（新）、[PLAN-001.md](PLAN-001.md)、[TASK.md](TASK.md)、[PROGRESS.md](PROGRESS.md)、本文件。[REVIEW-001.md](REVIEW-001.md) 与 [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md) 未改写。

### 当时的验证命令与结果（2026-12-01，Asia/Shanghai）

| 检查 | 命令 / 范围 | 结果 |
|---|---|---|
| 类型检查 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`（原工作区） | PASS exit 0 |
| 隔离构建 | 隔离副本 `node scripts/clean.mjs; tsc -p tsconfig.json` | PASS exit 0 |
| 定向（修复后） | `node --test tests/catalog-availability.test.mjs tests/catalog-lifecycle.test.mjs tests/catalog-refresh.test.mjs` | **48 / 48 PASS** exit 0 |
| 全量离线（修复后） | `node --test "tests/*.test.mjs"` | **504 total / 503 pass / 0 fail / 1 skipped** exit 0（skip=`RELEASE_TEST_PNPM`） |
| 旧行为对照 | 隔离副本移除 `throttleScope` 后重建并运行 429 测试 | **失败**（14 pass / 1 fail）；恢复后通过 |
| 真实只读端到端 | 隔离构建 + 真实目录/网关（1 次目录 GET + 1 次 `/models` GET，无推理请求） | PASS：目录 11 个免费非 deprecated → 最终 10 个，tidepool 隐藏、seaglass 保留 |
| 文档一致性 | `doc-links` / `anchor-links` / `evidence-links` / `references` / `alignment` / `changelog` / `readme-version` / `presentation-copy` | **33 / 33 PASS** |
| 差异完整性 | `git diff --check` | PASS exit 0（仅 CRLF 警告） |

未运行：`pnpm install --frozen-lockfile`、pnpm 标准链路、`RELEASE_TEST_PNPM` 打包门控、profile 安装与运行中 DSH 端到端、其他平台/出口。未提交、未推送、未发布。

## REVIEW-002 局部修复（2026-12-01，Asia/Shanghai）

### R-006：历史台账被误读为当前状态

- 首次发现：[REVIEW-002 §5](REVIEW-002.md#L70-L83)，原 P3，核实属实，维持 P3。旧明细的“当前处理”和复审建议沿用了探测候选的时态，与 V2 的状态表冲突；不是运行缺陷。
- 修改：本台账将旧状态、旧指纹、计数和已删除测试统一收进历史探测候选段。R-005 不再等待同源方案或风险接受；V2 的产品基准及局部修复指纹从 [TASK.md](TASK.md) 找到。两个历史实施报告和独立审查报告保留原文，不回写旧报告里的相对时态。
- 复验：仅用本台账首表读取现行状态；旧测试清单及数字只能在历史段找到。[技术说明](../../../TECHNICAL.md) 与[英文技术说明](../../../TECHNICAL.us.md) 不包含旧开关，当前生产源码不含探测函数。

### R-007：与官方客户端对齐的范围

- 首次发现：[REVIEW-002 §5](REVIEW-002.md#L85-L94)，原 P3，维持 P3。当时差异属实，是否计为缺陷曾待需求确认；用户随后明确批准补齐，状态转为 `FIXED_PENDING_REVIEW`。
- 当时证据：官方本地源码 `723e0a9` 的 [ModelsDev](../../../research/opencode-src/packages/core/src/models-dev.ts#L548-L595) 在单轮请求中可重试两次并显式设置客户端 `User-Agent`，且[冷启动](../../../research/opencode-src/packages/core/src/models-dev.ts#L649-L656) 优先读取持久缓存和内置快照。桥接当时的[目录请求](../../../src/catalog.ts) 不显式设置官方 `User-Agent`，[失败处理](../../../src/catalog.ts) 保留内存快照并统一退避 60 秒。
- 处理：用户授权后按 [SPEC-003](SPEC-003.md) / [PLAN-003](PLAN-003.md) 实现持久缓存与内置快照、同轮瞬时重试和固定目录 UA，见 [IMPLEMENTATION-003](IMPLEMENTATION-003.md)。REVIEW-003 的 R-011 又修正了服务器等待语义。仍不移植官方多提供者目录、KV 或其他客户端身份；未做真实服务验证。

### R-008：条件刷新的永久覆盖

- 首次发现：[REVIEW-002 §5](REVIEW-002.md#L96-L104)，原 P3，维持 P3。用户说明已通过测试；审查对应的工作区并没有这三种边界的独立断言。核实是覆盖缺口，不是运行缺陷，未改生产逻辑或验收标准。
- 补强：[同投影测试](../../../tests/catalog-refresh.test.mjs#L430-L449) 覆盖 200 返回同一投影但不同 ETag 时不发送更新通知、采用新 ETag，以及无 ETag 的 304 保留该验证器；[合并测试](../../../tests/catalog-refresh.test.mjs#L451) 覆盖显式刷新加入在途条件请求，双方共享 304 后的快照，不额外发请求、不重复通知。
- 反证：在三个独立控制副本里分别改编译产物为「同投影也通知」「304 后清掉验证器」「显式刷新绕过在途请求」，用 `node --test --test-name-pattern=… tests/catalog-refresh.test.mjs` 单跑对应测试，三次均因断言失败而 exit 1；真实候选通过。控制副本没有改动源码、正式验证副本或打包产物。

### 复验与候选差异

- 相对 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 的 11 个指纹，唯一产品候选差异是 [catalog-refresh.test.mjs](../../../tests/catalog-refresh.test.mjs) 新增上述两项测试，SHA-256 从 `ec15fb40681a0edb9836b0450e50b24f5893910d0c4abee843f0974ea82b66a8` 变为 `f930e67db8f913fda8f93a752919d805845d313e31afd9297890dc20e09fa69b`；其余 10 个指纹不变，11 个均与测试副本一致。过程记录只更新本台账、[TASK.md](TASK.md) 与 [PROGRESS.md](PROGRESS.md)，无暂存改动。无需新实施报告。
- Windows，Node `24.18.0`、TypeScript `5.9.3`、npm `11.16.0`；隔离副本 `%TEMP%\opencode-review002-daba1e3a4a234a1585c7a84983352122` 复用已有依赖。工作区旧差异和其他任务未触碰。

| 本轮检查 | 命令与结果 |
|---|---|
| 类型 / 构建 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`、`node scripts/clean.mjs`、`node node_modules/typescript/bin/tsc -p tsconfig.json`，均 exit 0。 |
| 定向测试 | `node --test tests/catalog-v2.test.mjs tests/catalog-refresh.test.mjs tests/catalog-lifecycle.test.mjs`：**38/38**，exit 0。 |
| 全量离线 | `node --test --test-reporter=dot --test-reporter=spec --test-reporter-destination=stdout --test-reporter-destination=offline-suite.log 'tests/*.test.mjs'`：**493 通过、0 失败、1 跳过**，exit 0；跳过既有 `RELEASE_TEST_PNPM` 门控。 |
| 本地包 | `npm.cmd pack --offline --ignore-scripts --cache <隔离缓存> --pack-destination package-check`、`node scripts/release-check.mjs --tag v1.2.4 --archive-dir package-check`、`node scripts/release-checksum.mjs package-check` 及同命令加 `--verify`，均 exit 0。包 76 文件，SHA-256 `0830529d0f667dfea2e2d2287004d90f0948b3ca4df9ff118680a95efd3cf3f7`，与已审查的包相同。 |
| 差异 / 原记录 | `git diff --check` exit 0（仅换行警告）；本地脚本核对现行状态表、旧探测开关已移除、90 个本地链接目标存在；两个历史实施报告与原始审查报告的 SHA-256 前后一致。 |

该轮未运行干净依赖安装、真实目录或推理请求、运行中 DSH 验证；当时的复审范围是 R-006 的历史/现行分界及 R-008 的测试差异（历史）。

## REVIEW-003 发现项处理（2026-12-02，Asia/Shanghai）

### R-009：TASK.md 现行指针过期（P2）

- 核实：属实，记录与恢复问题，不是运行缺陷。审查时 [TASK.md](TASK.md) 仍指向 `SPEC-002`/`IMPLEMENTATION-002`、旧 HEAD 和“R-007 待确认”；[FIXES.md](FIXES.md) 的 R-007 历史段仍用现在时说 `OPEN`。根因是 V3 轮只更新 FIXES/PROGRESS，没有同步 TASK 指针。
- 修复：TASK 顶部改为 `SPEC-003`/`PLAN-003`、`IMPLEMENTATION-003`、当前 HEAD 和 R-007 已批准；结论段把 REVIEW-002 轮的“仅补测试”标为历史；剩余风险与下一步改为等待 REVIEW-003 复审。R-007 历史段改为过去时，原始审查和实施报告未改。
- 复验：从 TASK 顶部可直接读到 `SPEC-003`、`IMPLEMENTATION-003`、`3b37488…` 和 R-009–R-013 待复审；本地链接检查通过。

### R-010：候选与包哈希过期（P2）

- 核实：属实，审查时的 HEAD `d656589` 与报告基线 `5e9081e` 不符，两个 CHANGELOG 和包哈希也已变化。复审环境里 CHANGELOG 还含 T-0003 的未提交横幅条目；当前工作区中该条目已随 `c50270f` 提交，`git diff` 仅剩 T-0002 的 V2 一行，因此共享文档归属已可区分。
- 修复：按实际 HEAD `3b374889…` 重新计算 14 个候选文件与包哈希，写入 [IMPLEMENTATION-003 的修复后绑定](IMPLEMENTATION-003.md#review-003-修复后的候选绑定2026-12-02)。CHANGELOG/TECHNICAL 的并行条目注明属于 T-0003/T-0004，不计入 T-0002 行为。未改写原实施报告的历史表格，只追加现行绑定。
- 复验：重算每个文件 SHA-256 与报告表一致；本地包重新生成并校验，包哈希与报告一致。

### R-011：`Retry-After` 未延续到自动刷新（P2）

- 核实：属实且可复现。审查脚本以 `503 + Retry-After: 300` 得到 60 秒后再次请求；原因是重试包装器只用该值决定“本轮是否立即重试”，[失败处理](../../../src/catalog.ts#L145-L153) 固定写 60 秒，[定时器](../../../src/catalog.ts#L227-L240) 又按 60 秒或刷新间隔唤醒。
- 修复：非 2xx 响应解析 `retryAfterMs` 并随错误带出（[catalog.ts](../../../src/catalog.ts#L255-L261)）；失败时 `retryAt = now + max(60s, 服务器等待)`，上限沿用最大刷新间隔（[catalog.ts](../../../src/catalog.ts#L145-L153)）；定时唤醒改为跟随 `retryAt`，未到期不调用取源（[catalog.ts](../../../src/catalog.ts#L227-L240)）。显式 `refresh()` 保持立即重试的既有契约，文档写明这一区别。
- 反证与验证：新增[回归测试](../../../tests/catalog-refresh.test.mjs) `automatic refresh waits out a server Retry-After longer than the local backoff`。用 REVIEW-003 同源的旧编译产物运行该测试，在“60 秒不得请求”处失败、exit 1；新候选通过。TYPE 检查、定向 56/56 通过。
- 边界：429 仍由代理池冷却；若目录 429 响应带 `Retry-After`，现在同样延长自动刷新等待。显式刷新可绕过等待，是用户主动操作；[SPEC-003](SPEC-003.md) AC-303 已明确自动刷新等待、显式刷新可立即重试。

### R-012：生成脚本不校验 revision（P3）

- 核实：属实。脚本只校验 40 位格式，把传入 revision 写进文件头；旧脚本对错误 revision 仍打印成功并写出文件（控制副本 exit 0）。
- 修复：[脚本](../../../scripts/update-catalog-bootstrap.mjs#L7-L20) 先用 `git -C <checkout> rev-parse HEAD` 比较 revision，再要求 `snapshot.txt` 与 `LICENSE` 相对 HEAD 无改动；任一不满足即失败。
- 复验：正确 revision 的 `--check` exit 0；`000…0` 在同一 checkout 上 exit 1 并给出 HEAD 不一致信息。

### R-013：缓存安全边界缺少永久断言（P3）

- 核实：属实，属于覆盖缺口。代码已有版本、时间、大小、ETag 和路由校验，但测试只覆盖缺失、损坏、不可写和一个异源主机。
- 修复：在[缓存回退测试](../../../tests/catalog-refresh.test.mjs) 增加表驱动用例：明文 HTTP、URL 凭据、查询、片段、`version:1`、未来时间、数组注册表、无引号 ETag、超过 2 MiB 的缓存。每个用例断言回退内置快照、不加载 `foreign`、离线启动保持，且不发送条件请求。
- 复验：12 个回退用例全部通过；定向 56/56。旧候选本来就拒绝这些输入，因此这一项不以旧实现失败作反证。

### 本轮验证

| 检查 | 实测 |
|---|---|
| 类型 / 构建 | 工作区 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`；隔离副本 `node scripts/clean.mjs` 后 `node node_modules/typescript/bin/tsc -p tsconfig.json`，均 exit 0。 |
| 定向离线 | 隔离副本 `node --test --test-isolation=none tests/catalog-refresh.test.mjs tests/catalog-v2.test.mjs tests/catalog-lifecycle.test.mjs`：**56/56**，exit 0。 |
| 全量离线 | 隔离副本 `node --test --test-reporter=dot --test-reporter=spec --test-reporter-destination=stdout --test-reporter-destination=offline-suite.log 'tests/*.test.mjs'`：**512 总计 / 511 通过 / 0 失败 / 1 跳过**，exit 0；跳过既有 `RELEASE_TEST_PNPM` 门控。 |
| 旧行为反证 | 旧编译产物的 R-011 测试失败（exit 1）；旧脚本接受错误 revision（exit 0）。均使用独立临时副本，未改正式候选。 |
| 快照可复现 | `node scripts/update-catalog-bootstrap.mjs research/opencode-src 723e0a9105c2ab103a5138429d8c3f508416a5c3 --check`：40 个免费 Chat Completions、9 个非 deprecated，exit 0。 |
| 本地包 | 重新打包并通过 `release-check`、`release-checksum` 与 `--verify`；80 文件，哈希见实施报告。 |
| 差异 / 记录 | `git diff --check` exit 0（仅换行警告）；历史审查与实施报告字节未变；未暂存、未提交、未发布。 |

未运行干净依赖安装、真实 V2/推理请求、运行中 profile 冷启动或跨平台验证。R-011 的线上目录行为仍以模拟响应为准。

剩余风险（未新增授权，未改）：

- 响应体读取中途断流不在同轮重试范围内，会直接进入失败退避；SPEC-003 的“传输失败”未明确覆盖该阶段，本轮不扩大范围。
- 网络目录下发的推理路由仍按 V2 原值使用；`cacheRoutesAllowed` 只约束本地缓存，属既有信任边界。
- 显式 `refresh()` 可立即重试，不受服务器等待约束；这是用户主动操作，已在规格和文档中写明。

## REVIEW-004 局部修复

2026-12-02（Asia/Shanghai）。接手时 HEAD 和 14 个文件的 SHA-256 均与 [REVIEW-004](REVIEW-004.md#L5-L9) 所指的候选一致。下列修正不改 AC-303、公开接口或推理与代理策略，无需新的实施编号。首表中的 `VERIFIED` 仅转录上一候选已有的独立结论，不代表本轮候选通过复审。

| ID | 首次发现 / 优先级 | 核实与根因 | 修改与复验 |
|---|---|---|---|
| R-011 | [REVIEW-003](REVIEW-003.md#L95-L104)；原 P2，仍 P2，涉及 AC-303 | [REVIEW-004](REVIEW-004.md#L39-L44) 两条属实：单次定时器上限误用于服务器期限；显式失败会用本地退避覆盖较长的服务器期限。补测还确认显式成功清除局部退避时也会丢失服务器期限。 | [目录失败分支与调度](../../../src/catalog.ts) 分开保存本地退避和服务器期限，仅单次定时器受 Node 上限约束。显式刷新仍可立即取源，但成功或失败都不能缩短尚未到期的服务器等待。[三个回归用例](../../../tests/catalog-refresh.test.mjs#L553-L610) 验证分段唤醒、期限前后取源次数，以及两个自动入口和显式刷新之间的交互。 |
| R-014 | [REVIEW-004](REVIEW-004.md#L46-L50)；原 P2，仍 P2 | 属实。旧候选在第 350 秒仍保有 240 秒快照有效期，却在下一毫秒再唤醒。根因是失败分支只看已过去的退避时刻。未测量实际 CPU 消耗。 | [周期调度](../../../src/catalog.ts) 按快照过期、本地退避与服务器等待中最晚的期限计算延迟。[回归用例](../../../tests/catalog-refresh.test.mjs#L611) 断言下次唤醒为第 590 秒，并检查在途请求合并及卸载清理。 |

**候选绑定。** `main` @ `3b374889d02b0459527ec5c100460fb28bc93d1c`，`D:\project\opencode-free-model-dsh` 未提交差异。在 [14 文件旧表](IMPLEMENTATION-003.md#L60-L75) 上替换以下两条 SHA-256；其余 12 个文件未变。包 SHA-256：`bea167d9e1d2f5baae5b1c10914e0c4b8d75cc12c1e604f1133803eeb8c3ab05`。其他分支或 worktree 不会自动取得这些差异。

| 文件 | 旧 SHA-256 | 本轮 SHA-256 |
|---|---|---|
| [catalog.ts](../../../src/catalog.ts) | `fcc17e4cd51f626a146363fa5ac766c61f3ece75bed744ced92308d25a2c9f09` | `a87036dcd1977ee9df71dd2ff5dc8cbecaee1a4f89ddf0bb8b482fd41008909a` |
| [catalog-refresh.test.mjs](../../../tests/catalog-refresh.test.mjs) | `3eb791cf17ec112a933c86434a4aa89a665386269f230764f8a4b1e6529bd45a` | `1562fa121f11ad997f44c10ac08e2e3dde3e66c2792618ed86feca726c5a3d68` |

**验证。** Windows，Node `24.18.0`，TypeScript `5.9.3`；在 `%TEMP%\opencode-review004-23b053c5f91b4de8a150f6add2cfd7ba` 复用已有依赖，未改工作区构建产物。

| 检查 | 命令与结果 |
|---|---|
| 旧候选反证 | 将新测试复制到隔离副本，先以未改的复审基准源码编译。`node --test --test-name-pattern='long server waits\|unsuccessful explicit\|successful explicit refresh updates\|busy polling' tests/catalog-refresh.test.mjs`：4 条针对性断言失败，exit 1。 |
| 类型及构建 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`、`node scripts/clean.mjs`、`node node_modules/typescript/bin/tsc -p tsconfig.json`，均 exit 0。 |
| 定向 / 全量 | `node --test --test-reporter=dot --test-reporter=spec --test-reporter-destination=stdout --test-reporter-destination=catalog-suite.log tests/catalog-refresh.test.mjs tests/catalog-v2.test.mjs tests/catalog-lifecycle.test.mjs`：60/60；同样的 reporter 参数（输出改为 `offline-suite.log`）执行 `'tests/*.test.mjs'`：516 总计，515 通过，0 失败，1 跳过（既有 `RELEASE_TEST_PNPM` 门控）。均 exit 0。 |
| 快照与本地包 | 用隔离副本脚本和已有上游检出运行 `--check`（revision `723e0a9105c2ab103a5138429d8c3f508416a5c3`），40 条、9 条非弃用；`npm.cmd pack --offline --ignore-scripts --silent --cache .npm-review-cache --pack-destination package-check`、`node scripts/release-check.mjs --tag v1.2.4 --archive-dir package-check`、`node scripts/release-checksum.mjs package-check` 及其 `--verify` 均 exit 0；包内 80 文件。 |

`git diff --check` 通过（仅换行警告）；14 个文件与隔离副本逐字节一致，4 份审查和 3 份实施报告前后 SHA-256 一致，包指纹与台账一致。尚未执行干净依赖安装、跨平台、真实 V2 服务或实际 profile 验证。服务器期限仍是当前实例的内存状态，不改变磁盘缓存格式。无驳回、暂缓或需新增授权的发现项；未提交、安装或发布。
