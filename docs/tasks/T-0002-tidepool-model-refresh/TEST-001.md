# T-0002 TEST-001 专项测试与回归验证报告

- 任务：T-0002 Tidepool Alpha Free 模型不可用与模型刷新排查（验证范围：`docs/tasks/T-0002-tidepool-model-refresh/TASK.md`）
- 轮次：专项测试（纯验证，不修改业务逻辑；不伪造 IMPLEMENTATION）
- 日期：2026-12-01（Asia/Shanghai）；本轮执行时间 2026-12-01T13:31–13:45 +08:00
- 测试责任：AI 专项测试 Agent；来源任务责任：主开发 Agent
- 关联有效规格：**无 SPEC-00N.md**；本轮要求直接来自 T-0002 [TASK.md](TASK.md)；生命周期 `IN_REVIEW / BLOCKED`；**无 PLAN / 无 IMPLEMENTATION / 无代码候选**；无正式验收
- 编号说明：T-0002 未定义 REQ/AC 编号；本轮按任务协议建立 `REQ-*` / `AC-*` 映射，来源锚点指向 TASK.md 行号与源码位置。本轮编号不复用、不写回业务规格。

## 1. 测试目标与范围

**目标**：在不调用真实服务、不修改业务逻辑的前提下，独立复核 T-0002 的结论（C1–C4）、假设状态（H-001…H-008）、调用链与模型刷新语义、修复决定，并对相关现有测试做回归验证，区分“已离线验证”“既有行为”“异常边界”“待确认”。

**范围内**：

- 静态读取：`src/catalog.ts`、`src/adapter.ts`、`src/http-errors.ts`、`src/index.ts`、`src/proxy-pool.ts`；CI `.github/workflows/checks.yml`；`docs/tasks/PROTOCOL.md`、`docs/development.md`；相关测试。
- 全仓搜索：`Tidepool` / `tidepool-alpha-free` / `Model is unavailable` / `model_unavailable` / `Upstream request failed`。
- 离线验证命令：见 §4。确定性虚拟时钟、mock fetch、无真实网络。
- 最小合成复现：临时 Node ESM 脚本（`C:\Users\Vikrant\AppData\Local\Temp\opencode\t0002-synthetic-repro.mjs`，不在仓库内），用真实编译产物 `FreeModelCatalog` + `OpenCodeFreeAdapter` + `httpError`，mock catalog/inference URL，合成 `tidepool-alpha-free` 免费模型。
- 持久化记录：本报告 + [PROGRESS.md](PROGRESS.md) 追加验证记录。

**范围外 / 未做**：

- 不修改 `src/`、`tests/`、配置、公共契约、文档业务内容；**本轮仓库内只新增本验证记录**（`TEST-001.md` + `PROGRESS.md` 追加），**不新增测试代码或测试基础设施**（现有测试已覆盖；覆盖缺口列入 §7 作为建议，未获授权不实施）。
- 不调用真实 OpenCode / DSH inference / catalog 服务；不访问外网；不用真实账号/密钥；不改 DSH profile；不安装/升级依赖；不 `pnpm install`。
- 不提交、不 push、不合并、不发布、不打 tag；不清理/改动他人未提交文件与 `artifacts/`。
- 不判定用户症状最终根因；不验证 DSH 外层模型 picker 行为；不验证真实上游 `tidepool-alpha-free` 可用性。
- 构建/测试产物只在隔离临时目录（`C:\Users\Vikrant\AppData\Local\Temp\opencode\t0002-isolated`）；原工作区只做只读 typecheck。

**授权依据**：用户本轮要求“安全本地测试、仅授权范围内新增测试、不擅自修改业务逻辑” + T-0002 授权“仅在现有工作区内调查、最小修复、离线回归与持久化记录；不调用真实服务、不提交、不推送、不发布、不改 profile、不改公共契约”。未发现需要升级授权的情况。

## 2. 测试对象（候选绑定）

- 分支 `main`；HEAD `5e9081e7923899aa05d8b57ad54a2b3d51117291`；工作区 `D:\project\opencode-free-model-dsh`。
- 包 `dsh-opencode-bridge@1.2.4`（package.json version 1.2.4；HEAD/tag v1.2.4 见 T-0002 基线）；`@deepseek-ai/dsh-llm@0.2.2-rc.3`（node_modules 实际版本）。
- **候选 = 当前工作区 HEAD + 既有未提交差异；本轮不产生新代码候选。** 下述未提交项在本轮开始时已存在，**本轮未修改、未清理、未 stash、未 restore**；`src/`、`tests/`、配置、锁文件零改动（`git diff --name-only` 复核；`git diff --check` exit 0）。
- 本轮开始时的未提交范围（**porcelain status** 显示 6 个 tracked `M` + 2 个 untracked；**内容 diff** 仅 3 个 docs 文件 16 insertions / 6 deletions；assets 3 项 `M` 但 `git diff` 无内容差异、git blob 与 HEAD 相同，疑似 stat 缓存（core.autocrlf=true + .gitattributes eol=lf + core.fscache=true）；未内容修改）。工作文件 SHA-256（文件字节，非 git blob）：
  - porcelain `M`, no content diff:
    - `assets/npm-downloads.json` sha256 `a93feeac30c97bf6e36ae8ca50fcf52340ca6c06f11f5decfcd8c2ce0c27da8d`（git blob == HEAD）
    - `assets/npm-downloads.svg` sha256 `409fc149b618dd7b1f89d634b6e44411c2bf2ec2250aab0b3d661f6469ce607c`（git blob == HEAD）
    - `assets/npm-downloads.us.svg` sha256 `fdabb32c2ba28471c0142fb8318f07d08bd0f750ded4f9acdb737baa0a777a36`（git blob == HEAD）
  - porcelain `M`, content diff:
    - `docs/free-usage-limit/TASK.md` sha256 `17d8a15ec695bf086c04a31e18ff0b58cece10d71b8359b7c92980f941f0a06a`（+11/-2）
    - `docs/tasks/INDEX.md` sha256 `6b472f726fe6b46b75eb79e166a070447084957b27164604b931659cc7caf838`（+4/-3）
    - `docs/tasks/T-0001-engineering-foundation/TASK.md` sha256 `375f48c531cfa78892ac3849709b4b529b16f48eda75c74efa4ac97d1ab7d2b5`（+1/-1）
  - untracked: `artifacts/`（17 个文件，含 issue5 取证、release 检查包与 SHA256SUMS；本轮未触碰；SHA-256 于测量时记录，详见会话记录，不复制进本报告以避免冗余）；`docs/tasks/T-0002-tidepool-model-refresh/`（`TASK.md` sha256 `ae577684a8dc82df41539eeda1a3f8bd1d2597a5f3ab1daa84e0d0bf26cdd5a7`、`PROGRESS.md` sha256 `a25a34c01fad2db65274150c7a9ad8f15362d4caad2d0ecf8f17ec5c11cc2af0` 测量时）。
  - 上述 T-0002 两份文档的 sha256 为本轮**编辑前**测量值；本轮向 PROGRESS.md 追加记录并新增 TEST-001.md，不改动 TASK.md 与他人内容。暂存区：无（`git diff --cached` 为空）。
- 隔离测试副本：从当前工作区复制，排除 `.git` / `node_modules` / `artifacts` / `lib`，`node_modules` 以目录联结(junction)复用原工作区；**不改原工作区 node_modules、不改锁文件**；构建在副本内生成 lib；测试后保留临时目录待清理（本轮不删除他人临时文件）。

## 3. 风险驱动测试计划（级别与覆盖）

按风险排序，优先高影响/高概率/历史易错路径；不以覆盖率代替行为正确性。

| 级别 | 范围 | 本轮执行 |
|---|---|---|
| 单元（纯逻辑/边界/错误映射） | catalog 过滤、排序、extraModels、TTL、backoff、schema clamp、httpError 分类、retry policy、消息/诊断边界 | 复用现有 node:test（确定性 mock clock + mock fetch，无真实时间/网络）；§4 |
| 集成（模块真实契约/数据流/错误传播/资源释放） | FreeModelCatalog↔adapter↔registration.replace↔registerModelDiscovery↔DSH dsh-llm 契约；取消/超时/并发/dispose | 现有 catalog-refresh + catalog-lifecycle + retry-integration 等；合成复现；DSH 源码核对 |
| 契约 | providerRetryPolicy、StreamChunk finish/error shape、LlmError code/status、AdapterRegistrationHandle.replace、registerModelDiscovery、registration.replace 不取消 prepared | 代码 + 测试 + 已安装 @deepseek-ai/dsh-llm@0.2.2-rc.3 源码核对 |
| 端到端 / 真实服务 | 真实 Tidepool 模型、真实 `models.opencode.ai`、真实 opencode.ai 推理、真实 DSH 外层 picker、真实 profile | **未运行**：不调用真实服务授权；列为 §7 人工验证 |
| 构建/安装 | read-only typecheck、clean+tsc build（隔离）、pnpm 标准顺序 | typecheck + build 通过；`pnpm install --frozen-lockfile` 未运行（离线/不改依赖）；`pnpm test` 脚本等价以 node --test 运行；**不宣称 pnpm 全链路** |
| 打包 | release-check / pnpm pack | **不适用**本轮；相关测试随全量运行（release-check.test.mjs）；`RELEASE_TEST_PNPM` 门控测试跳过 |
| 人工验证 | 真实环境脱敏取证清单 | 未执行；T-0002 §“最少脱敏复现材料”与 §7 |

异常/边界覆盖（适用时）：空/无效输入、结构错误、JSON 损坏、HTTP 错误、网络失败、超时(30s total incl body)、取消(单 caller / pre-aborted / dispose)、并发共享、重复请求、late result、valid empty list、部分/流式中断（相邻套件）、旧 DSH 无 replace、onUpdated 抛错、disposed。断网/部分成功/流式中断/升级迁移/兼容性在相关套件中存在；真实断网与 DSH 外层缓存未在真实环境验证。

## 4. 执行命令与结果（真实命令、退出码、计数）

时间均为 2026-12-01 Asia/Shanghai；shell Windows PowerShell 5.1.26100.9818；`&&` 不支持，用 `;`。**pnpm 不在 PATH**；pnpm 11.28.5 经 DSH 随附 `C:\Users\Vikrant\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs` 调用。Node v24.18.0（PATH）/ 随附 node.exe v24.18.0；TypeScript 5.9.3；git 2.51.1.windows.1。沙箱 `danger-full-access`；**离线，无真实网络**。

| # | 检查 | 真实命令 / 范围 | 退出码 | 结果 |
|---|---|---|---|---|
| 1 | diff integrity | `git diff --check`（工作区） | 0 | PASS；仅 CRLF→LF warnings；无空白错误 |
| 2 | 改动范围 | `git status --porcelain=v1`、`git diff --name-only`、`git diff --stat` | 0 | 无 `src/`/`tests/`/配置/锁文件改动；本轮仅新增本记录 |
| 3 | 只读 typecheck | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`（原工作区） | 0 | PASS；不写产物 |
| 4 | 隔离 build | 隔离副本 `node scripts/clean.mjs; node node_modules/typescript/bin/tsc -p tsconfig.json` | clean 0 / tsc 0 | PASS（等价 `pnpm build` = clean + tsc；fresh 副本无 orphan） |
| 5 | **T-0002 相关回归** | 隔离副本 `node --test tests/catalog-refresh.test.mjs tests/catalog-lifecycle.test.mjs tests/http-errors.test.mjs` | 0 | **PASS tests=43 pass=43 fail=0 cancelled=0 skipped=0 todo=0** ~0.69s；无网络 |
| 6 | **全量离线回归** | 隔离副本 `node --test "tests/*.test.mjs"`（build 后；CI 同形：typecheck→build→test） | 0 | **tests=487 pass=486 fail=0 cancelled=0 skipped=1 todo=0** ~8.9s；**不宣称“全量全绿”**；唯一 skipped=`real pnpm pack fixture is compatible with archive validator`（`skip: !process.env.RELEASE_TEST_PNPM`，release-check.test.mjs L159；CI 不设此 env） |
| 7 | **最小合成复现** | `node C:\...\t0002-synthetic-repro.mjs`（真实 lib；mock URL；无网络；assert 全过） | 0 | PASS；证据 JSON 见 §5/§6 与会话输出 |
| 8 | pnpm 标准顺序（尝试） | 隔离副本 `node pnpm.mjs run typecheck` | 0（脚本仍运行） | pnpm 11 `verifyDepsBeforeRun` 触发 install-before-scripts：`[ERR_PNPM_UNSAFE_MODULES_DIR] Refusing to remove ...node_modules...not a strict subdirectory of project root` + `[WARN] ...Set verifyDepsBeforeRun:false`；**未改任何文件**；为避免依赖同步，本轮改用 #3/#4/#5/#6 等价命令。**未运行 `pnpm install --frozen-lockfile` / `pnpm test` 全链路** |
| 9 | 全仓搜索 | grep `Model is unavailable|model_unavailable|tidepool|Tidepool` / `Upstream request failed` | — | 源码无生成该文案；`Model is unavailable` 仅出现在 T-0002 文档/本轮记录；`Upstream request failed` 仅 `http-errors.ts` L54 对 **Endpoint is unavailable** 的正则；仓库无内置 `Tidepool Alpha Free` / `tidepool-alpha-free` |

### 历史基线对照（不当作本轮通过证据）

T-0002 PROGRESS 上一轮（同一 HEAD、**read-only 沙箱**、`--test-isolation=none`）记录：相关 43/43；全量 465 pass / 16 fail / 2 skipped / 483 total（1 spawnSync node EPERM + 1 spawnSync git EPERM + 14 SOCKS/network）；标准隔离 spawn EPERM；read-only typecheck + 隔离 tsc PASS；`ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`。**本轮环境不同（danger-full-access + 默认 test isolation + 隔离副本 + 离线 mock）**；上述 16 个环境失败**本轮未复现**，但**不据此证明上一轮为产品回归**，亦不将其“修复”。本轮全量 total=487 vs 历史 483：环境差异下计数不同（历史记录明确标注非全量通过、无基线对照），本轮以实际输出为准。

## 5. 需求与验收映射矩阵

分类：**核心验收**（T-0002 结论/约束，必须通过）/ **既有行为回归** / **异常边界** / **可选覆盖**。状态：**PASS-本轮离线验证** / **PASS-代码+测试** / **待确认** / **不适用** / **未运行**。“证据”区分事实（实际命令/源码）与推断。REQ 编号本轮新建。

| REQ | AC | 来源锚点 | 场景（输入/环境） | 预期结果与通过条件 | 级别/分类 | 状态 | 证据 |
|---|---|---|---|---|---|---|---|
| REQ-001 症状记录忠实、不伪造正常响应 | AC-001.1 用户症状与待确认如实记录；不宣称根治/正常响应 | TASK.md L9, L43, L51-56 | 选择 Tidepool Alpha Free 显示 `Upstream request failed: Model is unavailable.`；期望正常；怀疑模型失效+列表未刷新 | 离线部分可验证；**最终根因待确认**；不伪造“正常响应” | 核心验收 | 待确认（离线子项 PASS） | 代码/C4；合成复现不复现真实上游不可用 |
| REQ-002 文案来源 | AC-002.1 该文案不在本仓库生成；原始 upstream message 透传 | C1; H-003 排除; L13 | 全仓搜索 + 合成上游 400 | 无本地生成；message 原样 | 核心验收 | PASS-本轮离线验证 | grep；http-errors.ts L72-80；合成复现 message===`Upstream request failed: Model is unavailable.` |
| REQ-003 model id 原样 | AC-003.1 `tidepool-alpha-free` 原样进 inference 请求 body.model | C1; L39 | 合成目录含 tidepool-alpha-free；调用 stream | body.model===`tidepool-alpha-free`；endpoint `<api>/chat/completions` | 核心验收 | PASS-本轮离线验证 | adapter.ts L339-345；复现 verbatimModel；inference URL |
| REQ-004 未知模型不本地拒绝 | AC-004.1 未知 id 不本地拒绝、仍发上游、用 prepared snapshot；prepareCall 冻结 | L39; C2 既有 unknown model/snapshot | stream model `not-in-catalog-model`；prepareCall 后 mutate catalog | 仍 POST 上游 body.model 原样；prepared 冻结 API/能力 | 核心验收/既有回归 | PASS-代码+测试 + 本轮离线验证 | adapter.ts L199-216,L265,L362；复现；image-adapter.test.mjs（unknown/prepared unknown snapshot；prepared call freezes...） |
| REQ-005 上游 model-unavailable 映射 | AC-005.1 合成 HTTP 400 `{"error":{"message":"Upstream request failed: Model is unavailable.","type":"server_error"}}` → 无输出 chunk + finish.kind=error + code=PROVIDER_HTTP_ERROR + status=400 + message 原样 | C1; L13 | mock inference 400 | outputStarted=false；无 output chunk；finish reason kind=error；不 retry | 核心验收 | PASS-本轮离线验证 | adapter.ts L425-436,L554-592；http-errors.ts L88-100；复现 syntheticModelUnavailable |
| REQ-006 调用链/分类引用 | AC-006.1 链路 adapter→httpError→LlmError→finish 与行号锚点准确；`upstreamType=server_error`；reason=`upstream_http_error`；diagnostics 无 body/凭据 | C1 L13; H-008; http-errors.ts L52-100 | 读码 + httpError 直调 | 分类与链路一致；日志仅 diagnostic（无原始 body/message；error 文本固定 `Upstream HTTP <status>: <reason>`） | 核心验收 | PASS-代码+测试 | adapter.ts L350-435,L560-592；http-errors.test.mjs；复现 h008 |
| REQ-007 retry 策略 | AC-007.1 providerRetryPolicy mode=normal maxRetries=2 retryableCodes=[RATE_LIMIT,EGRESS_COOLING] backoff 2000/900000/0.2；PROVIDER_HTTP_ERROR 不可重试；model-unavailable 不 retry；retryEligible=!outputStarted&&∈{RATE_LIMIT,EGRESS_COOLING} | C1 L13; adapter.ts L180-188,L569 | 读码 + retry-integration | 与 DSH 契约一致；本插件不自行重试；DSH host 层仍可按 policy（仅这两码）重试 | 核心验收 | PASS-代码+测试 + 本轮离线验证 | adapter.ts L181-188; L566-592; retry-integration.test.mjs L60-64 等；复现 retryPolicy |
| REQ-008 无模型可用性特判 | AC-008.1 `Model is unavailable` 未被特别分类；只有固定 `Endpoint is unavailable.`(可选 `Upstream request failed: ` 前缀)→`endpoint_unavailable`；其余 400→`upstream_http_error`；用户可见 message/code 不变 | H-008 属实未修复; http-errors.ts L52-62 | httpError 直调对比 | model-unavailable→upstream_http_error；endpoint→endpoint_unavailable；message/code 不变 | 既有行为 + 覆盖缺口 | PASS-本轮离线验证（H-008 仍未修复） | http-errors.ts L52-62; http-errors.test.mjs L64-77; 复现 h008 |
| REQ-009 刷新无可复现缺陷 | AC-009.1 测试路径中 H-002 排除；C2 | C2; H-002 排除; L14 | 合成 + 现有测试 | 无缺陷证据 | 核心验收 | PASS-本轮离线验证 | 43/43 + 486/487 + 合成 |
| REQ-010 add/remove/re-add | AC-010.1 合成 `tidepool-alpha-free`→`other-free`→`tidepool-alpha-free`：每轮 refresh 恰一次取源（共 3）；onUpdated 序列正确；listModels 同步；adapter listModels 无额外 HTTP | C2; PROGRESS L17-20 | 3 轮 mock 目录 | catalogCalls=3；updates=[[tidepool-alpha-free],[other-free],[tidepool-alpha-free]]；snapshot/listModels 一致 | 核心验收 | PASS-本轮离线验证 | 复现；catalog-refresh.test.mjs（add/remove/metadata/adapter listModels）；catalog-lifecycle |
| REQ-011 既有覆盖清单 | AC-011.1 增删/元数据变化/valid empty/失败保留旧快照/并发/取消/超时/onUpdated/registration.replace/旧 DSH 降级/unknown model/snapshot | C2; PROGRESS L21 | 读测试 + 全量运行 | 均存在且通过 | 既有行为回归 | PASS | catalog-refresh.test.mjs; catalog-lifecycle.test.mjs; image-adapter.test.mjs; retry-integration.test.mjs |
| REQ-012 目录源语义 | AC-012.1 固定 `https://models.opencode.ai/api.json`；只读 `data.opencode.models`；结构校验（含 row 必须 object）；只留 `cost.input===0&&cost.output===0`；默认排除 `status==='deprecated'`（includeDeprecated 可保留免费 deprecated）；localeCompare 排序；extraModels 追加（去重，不覆盖）；**不用 gateway /models 交叉检查**；`provider.api` 覆盖 inference base | L33; catalog.ts | 读码 + 测试 | 一致；id=meta.id 或 key；name=meta.name 或 id；modalities/limit/efforts/interleaved/reasoningField 映射 | 核心验收/既有回归 | PASS-代码+测试 | catalog.ts L58-65,L207-250; catalog-refresh（only input AND output zero; extra models; invalid containers; includeDeprecated）; index.ts L111-145 配置 |
| REQ-013 缓存语义 | AC-013.1 list TTL=refreshIntervalMs||300000；refresh 强制取源；并发共享一次 inFlight；单 caller 取消不取消共享；pre-aborted 拒绝；disposed 拒绝 | L34; catalog.ts L115-170 | 虚拟时钟 + 并发 + abort | 一致 | 既有回归/异常边界 | PASS | catalog-refresh.test.mjs（caches 5min; concurrent; aborting one caller; pre-aborted） |
| REQ-014 失败语义 | AC-014.1 network/HTTP/JSON/structure 保留整份旧快照；60s backoff（list + scheduled retry min(interval,60000)）；不删除；仅完整合法成功替换；**valid empty list 清空**；late/disposed 不发布；initial failure 返回当前（空）；explicit refresh 可立即重试；onUpdated 抛错不破坏 | L35; catalog.ts L151-163,L190-200 | mock 失败 + late + empty + throw | 一致 | 既有回归/异常边界 | PASS | catalog-refresh.test.mjs（network/HTTP/malformed/invalid; backoff 60s; valid empty; initial failure; late not published; observer failed） |
| REQ-015 调度语义 | AC-015.1 start 立即预取 + completion-relative 无重叠；失败 60s；refreshIntervalMs=0 关闭周期保留启动预取+on-demand（TTL 仍 300s）；正数最小 60s；modelRefreshIntervalMs 默认 300000/min0/max2147483647/step1；schema + normalize clamp；start 幂等 | L36; index.ts L75-76,L127; catalog.ts L59-71,L172-200 | 虚拟时钟 + schema | 一致；0-interval on-demand 仍按 TTL 取源 | 既有回归/配置校验 | PASS | catalog-refresh.test.mjs; catalog-lifecycle.test.mjs; index.ts Config; normalizeModelRefreshIntervalMs |
| REQ-016 通知语义 | AC-016.1 onUpdated 仅 JSON 内容变化；registration.replace(providers) 原子替换同 adapter routes；不 unregister；不取消已选/已 prepared；route order 可能变；旧 DSH 无 replace → warn once + adapter/discovery 仍读新快照 | L37; index.ts L227-245; dsh-llm src/index.ts L324-440 | mock registration + old DSH + prepared | 一致 | 核心验收/契约 | PASS-代码+测试 | index.ts L234-244; catalog-lifecycle.test.mjs; dsh-llm@0.2.2-rc.3 源码 |
| REQ-017 模型发现 | AC-017.1 registerModelDiscovery(`opencode-bridge`,...)；namespace=settings ns 非每 model id；与 adapter listModels 共享 catalog 无重复 HTTP；输出 id/name/contextWindow/maxTokens；signal；dispose 拒绝；DSH 契约 @deepseek-ai/dsh-llm@0.2.2-rc.3 | L38; index.ts L339-368 | mock ctx + discover | 一致；实际 DSH 版本未在真实 profile 验证 | 契约 | PASS-代码+测试 | index.ts L339-368; catalog-lifecycle.test.mjs; dsh-llm 源码 L584-602；registerConfigurableProviders settingsNs |
| REQ-018 catalog 抓取失败 vs 推理不可用 | AC-018.1 C3：`fetch failed` keeping cached（如 cached=11）与 inference model-unavailable 是两个独立现象；保留旧列表是防空目录设计，**不能证明上游已删模型**；真实环境观察无法离线复验 | C3; H-004; L15-16,L35,L56 | 读码 + T-0002 脱敏日志记录（非本轮重读原始日志） | 一致；H-004 环境中已观察；是否导致本次选择待确认 | 核心验收（代码）+ 待确认（真实） | 代码 PASS；真实环境待确认 | catalog.ts L151-163 + logger；T-0002 PROGRESS L16 |
| REQ-019 假设状态保真 | AC-019.1 H-001 待确认；H-002 在已测试路径排除；H-003 排除；H-004 环境已观察+待确认+代码意图；H-005 待确认（extraModels 显式设计）；H-006 待确认（仅过滤 deprecated+非零成本；需真实 schema）；H-007 待确认（路由未改；需真实上游/provider.api）；H-008 属实未修复非阻塞 | H 表 L20-29 | 读码 + 测试 + 不能离线证实处标待确认 | 状态不升级 | 核心验收（诚实标注） | PASS（状态保真） | T-0002 H 表；本轮复核 |
| REQ-020 修复决定 | AC-020.1 不修改生产代码；不删 Tidepool；不加重试；不 fallback 目录源；不改 unknown-model/重试/公共契约；不强制刷新 DSH 外层缓存；不伪造正常响应；H-008 留后续独立小任务 | L41-45 | 复核 diff + 未新增代码 | 无业务改动 | 核心验收 | PASS | git diff；本轮仅文档 |
| REQ-021 持久化与不伪造 | AC-021.1 本轮未改 src/tests/配置/契约；无新 IMPLEMENTATION；不宣称独立审查/最终验收；不复制原始日志/凭据/私密对话/真实请求转储；不动他人未提交与 artifacts/ | L47-49; PROTOCOL; AGENTS | 复核 | 一致 | 核心验收 | PASS | 本报告 + PROGRESS 追加；git status 复核 |
| REQ-022 既有行为无回归 | AC-022.1 无源码/测试变更前提下相关 43 + 全量 486/487(1 skip) 通过；不放宽容差、不删测试、不 mock 核心、不伪造 | 本轮要求 | 命令结果 | 通过即既有行为保持 | 既有行为回归 | PASS | §4 |
| REQ-023 待确认清单 | AC-023.1 无法离线确认项如实标待确认；保留 T-0002 最少脱敏复现材料清单 | L51-63 | — | 不臆造 | 覆盖缺口 | 待确认 | §7 |
| REQ-024 环境差异如实 | AC-024.1 pnpm 不在 PATH、pnpm 11 verify-deps-before-run、历史沙箱 spawn EPERM/SOCKS、未做干净安装、未验证真实网络/其他平台/DSH 版本 | PROGRESS L9-10,L40,L55; 本轮 | 记录 | 不宣称全链路/全平台 | 环境 | PASS（如实记录） | §4 |

## 6. 合成复现证据（本轮实际输出摘要）

临时脚本 + 真实编译 lib + mock URL + `Response.json` + 无网络；全部 assert 通过，exit=0；输出（节选，无凭据）：

```json
{
  "ok": true,
  "catalogCalls": 3,
  "updates": [["tidepool-alpha-free"],["other-free"],["tidepool-alpha-free"]],
  "rounds": [
    {"snapshot":["tidepool-alpha-free"],"listModels":["tidepool-alpha-free"]},
    {"snapshot":["other-free"],"listModels":["other-free"]},
    {"snapshot":["tidepool-alpha-free"],"listModels":["tidepool-alpha-free"]}
  ],
  "verbatimModel": ["tidepool-alpha-free","not-in-catalog-model","tidepool-alpha-free"],
  "syntheticModelUnavailable": {"kind":"error","code":"PROVIDER_HTTP_ERROR","status":400,"message":"Upstream request failed: Model is unavailable.","outputChunks":0},
  "h008": {"modelUnavailableReason":"upstream_http_error","endpointUnavailableReason":"endpoint_unavailable"},
  "retryPolicy": {"mode":"normal","maxRetries":2,"retryableCodes":["RATE_LIMIT","EGRESS_COOLING"],"initialDelayMs":2000,"maxDelayMs":900000,"jitterRatio":0.2}
}
```

注：这是**合成复现**——复现了错误传播与刷新行为，**不复现真实上游不可用**，不证明真实 `tidepool-alpha-free` 状态。未 mock 被验证的核心（用真实 FreeModelCatalog/OpenCodeFreeAdapter/httpError）；仅 mock 网络边界。**对关键结论已给出代码依据，且现有测试独立覆盖**；本轮未为“旧实现会失败”做基线对照（无修复、无源码改动；C1/C2 在当前实现上验证，T-0002 自身已含合成复现记录）。

## 7. 覆盖缺口 / 未验证环境 / 人工步骤 / 待确认

**覆盖缺口（非本轮缺陷，未获授权不实施）**：

- 无永久测试钉死 `Model is unavailable` 分类（H-008）；无永久测试钉死该上游文案透传（仅本轮临时合成复现 + 现有 endpoint-unavailable 测试）。建议后续独立小任务。
- 无真实服务测试；无真实 DSH profile/picker 外层缓存测试；无真实 `models.opencode.ai` schema 样本测试。
- `RELEASE_TEST_PNPM` 门控打包测试本轮跳过；`pnpm install --frozen-lockfile` 未运行（离线 + 不改依赖）；pnpm 全链路未宣称；**clean install 未验证**。
- 上一轮在 read-only 沙箱记录的 spawn EPERM/SOCKS 环境失败本轮未复现，但**未在该沙箱重验**；CI（ubuntu + node24 + pnpm11.28.5 + frozen install）**未在本地运行**，仅核对 checks.yml。
- 未验证真实网络/代理/断网、真实 SOCKS、其他 Node（仅 24.18.0；声明下限 >=20.18.1 未逐版本验证）、其他 OS（仅 Windows）、其他 DSH 版本（仅 0.2.2-rc.3 实装；旧 DSH 无 replace 经 mock 验证）。

**人工验证 / 需有权人提供的脱敏材料（T-0002 L58-63，不能离线确认）**：

1. 时间、DSH 版本、插件 1.2.4 是否实际加载、provider、**model id**（是否 `tidepool-alpha-free` 而非显示名 `Tidepool Alpha Free`）。
2. 强制刷新后模型列表是否仍含该 ID；`modelRefreshIntervalMs`、`extraModels`、`includeDeprecated`、`providers`；是否旧 DSH 无 `AdapterRegistrationHandle.replace`。
3. `models.opencode.ai` 是否可达；目录中该 ID 的脱敏 `cost/status/name/provider.api`（不要贴凭据）；`[catalog] ready/failed` 与 `registration.replace` 脱敏日志。
4. 一次失败的 HTTP status、`error.type`、`error.message`、request id；同一最小请求换已知可用模型的 A/B；**不要发送真实对话或密钥**。
5. 当前 `provider.api` / `baseUrl`（脱敏，去凭据/签名）；网络/代理；DSH 外层是否有独立缓存。

**待确认（不臆造）**：C4 用户症状最终根因；H-001/H-004(是否导致本次)/H-005/H-006/H-007；真实目录 schema；真实上游响应；DSH 外层行为。

## 8. 失败证据与分类（本轮）

**本轮无产品回归、无测试失败。** 如实记录：

- 唯一 skipped=1：`real pnpm pack fixture is compatible with archive validator`（显式 `skip:!process.env.RELEASE_TEST_PNPM`；非失败；CI 不启用）。**分类：可选覆盖未运行**，非 flaky。
- pnpm 尝试观察：`[ERR_PNPM_UNSAFE_MODULES_DIR]` + `verifyDepsBeforeRun` install-before-scripts；**脚本仍运行且 typecheck exit0；未改任何文件；非产品回归**；本轮改用等价直接命令。**分类：环境/工具链行为**。
- PowerShell 5.1：`&&` 不支持（ParserError）；改用 `;`；**与产品无关**。
- 历史（非本轮）：T-0002 记录的 read-only 沙箱 spawn EPERM + SOCKS 环境失败、`ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`；**环境阻塞，非产品回归；本轮环境不同未复现；不声称已修复**。
- 分类口径：本次新增回归=0；既有失败=0（本轮）；环境/权限阻塞=仅上述 pnpm/沙箱工具链备注 + 未运行项；不稳定(flaky)=本轮无证据（单次干净运行 + 确定性 mock；**不以反复重跑碰巧通过作为验收**）；测试自身缺陷=0。

## 9. 测试质量审查

- **真实行为/契约/副作用**：相关测试断言真实 FreeModelCatalog/adapter/DSH 契约输出（snapshot 内容、fetch 次数、onUpdated、registration.replace 次数/routes/同 adapter、timer 数、disposed、stream chunk 序列、finish shape、错误码/status/message、日志脱敏），非仅检查“调用过”。
- **关键断言有效**：虚拟时钟验证 TTL/backoff/clamp；mock fetch 计数验证取源次数与无重复 HTTP；abort/late/dispose 验证资源释放与不发布；deepEqual 精确比较；错误路径验证不 leak 凭据/body；本轮合成复现用真实编译产物 + 真实错误类型，断言 message 原样/无输出/不重试/分类。
- **异常与清理**：失败保留、invalid structure、malformed JSON、HTTP、network、timeout、cancel、partial stream（相邻套件）、onUpdated 抛错、unload 反向 dispose、timer 清理、AbortError 均覆盖；`t.after` dispose/rm；临时目录隔离。
- **不削弱测试**：本轮未删测试、未扩容差、未跳过核心检查、未 mock 被验证核心、未改测试记录假数据；skipped 仅既有显式门控。
- **“旧实现会失败”**：本轮无修复/无源码改动，不适用基线对照；C1/C2 结论由当前实现 + 现有测试 + 合成复现独立支撑。（历史 T-0002 自身合成复现不作为本轮证据。）
- **确定性**：mock Date.now/setTimeout/clearTimeout/fetch；隔离 temp；无测试顺序依赖；无真实时间/网络/生产状态。历史沙箱下的环境性失败不计入产品结论。

## 10. 建议修复任务（交主开发 Agent；本轮不执行）

按 T-0002 修复决定，**本轮不修改业务代码**。非阻塞建议（需另行确认授权，不在本轮）：

1. **FIX-H-008（可选独立小任务）**：在 `http-errors.ts` `reason()` 增加 `model_unavailable` 诊断分类（保持 message/code/status 不变、不改 retryableCodes、不改公共契约），并加永久测试钉死 `Model is unavailable.` 分类与透传。来源 AC-008；证据 http-errors.ts L52-62 + 本轮复现。**不是根治用户症状**。
2. **取证任务（非代码修复）**：在已授权网络/真实服务 + 隔离 profile 下，按 §7 收集脱敏证据，区分 H-001/H-004/H-005/H-006/H-007；若目录源失败评估网络/代理或目录源策略（**需确认公共契约**）；若上游已下线，从 UI 改选当前可用模型（不要求插件伪造响应）。来源 REQ-019/REQ-023。
3. 不建议：删 Tidepool、加 model-unavailable 重试、fallback 目录源、改 unknown-model/重试/公共契约、强制刷新 DSH 外层缓存（无证据 + 部分属重大变更需确认）。沿用原问题 ID。

## 11. 测试门禁结论（本轮专项测试）

**本轮专项测试门禁：通过（带范围）。** 依据：相关 43/43；全量离线 486 pass / 1 显式 skip / 0 fail（不宣称“全量全绿”）；read-only typecheck PASS；隔离 clean+tsc build PASS；合成复现 PASS；diff integrity PASS；**本轮无新增回归、无测试自身缺陷、无业务改动**；历史环境性失败如实标注未复现且非产品回归；未运行项（pnpm install 全链路、RELEASE_TEST_PNPM 打包门控、真实服务、真实 DSH profile、CI 实跑、clean install、其他平台/版本）如实列出。

**≠ T-0002 验收。** 截至本报告（离线轮）T-0002 生命周期为 `IN_REVIEW / BLOCKED`；C4 与 H-001/H-004/H-005/H-006/H-007 等仍待确认；无独立审查、无正式验收、无集成/发布。**“测试通过 ≠ 所有需求均满足”**；最终仍须按有效验收规格（此处为 T-0002 结论 + 待确认项）判断，且本轮任务本身即“不修改生产代码”。

> 后续（2026-12-01 取证轮）：用户另行授权真实服务取证，`BLOCKED` 已解除，C4/H-001/H-006 已确认，见 [TASK.md](TASK.md) 与 [PROGRESS.md](PROGRESS.md) 的“取证轮 EVIDENCE”。本报告仅记录离线轮，未据此改写。

## 12. 证据与可访问边界

- 本报告（本文件）；[PROGRESS.md](PROGRESS.md) 追加验证记录；原 [TASK.md](TASK.md) 未改。
- 原工作区 `D:\project\opencode-free-model-dsh`（branch main, HEAD 5e9081e...；既有未提交项未动；本轮新增本记录；**未提交**）。
- 临时证据（不在仓库；不含凭据/私密内容）：隔离副本 `C:\Users\Vikrant\AppData\Local\Temp\opencode\t0002-isolated`；合成脚本 `C:\Users\Vikrant\AppData\Local\Temp\opencode\t0002-synthetic-repro.mjs`。**不跨 worktree 共享未提交记录**；跨 agent 交接需提供上述路径与边界。
