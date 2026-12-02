# T-0002 IMPLEMENTATION-001 网关可用性交叉检查

- 任务：T-0002；关联 [TASK.md](TASK.md)、[PLAN-001](PLAN-001.md)、取证 [PROGRESS.md](PROGRESS.md)「取证轮 EVIDENCE」。
- 权威依据：用户 2026-12-01 15:28（Asia/Shanghai）对“网关可用性交叉检查”方案回复“批准”；[PLAN-001](PLAN-001.md) 为 APPROVED。
- 候选：工作区未提交差异，基线 `main` @ `5e9081e7923899aa05d8b57ad54a2b3d51117291`；包版本保持 `1.2.4`；未提交、未推送、未部署。
- 后续说明：本报告记录**实施轮**候选与指纹；第 1 轮审查后的局部修复（R-001…R-005）见 [FIXES.md](FIXES.md)，当前候选指纹以该文件为准，本报告不覆盖。
- 环境：Windows；Node v24.18.0；TypeScript 5.9.3；`dsh-opencode-bridge@1.2.4` 源码；离线（本轮实现后未调用真实服务）。

## 候选文件与指纹（SHA-256，实现后）

| 文件 | SHA-256 | 变更 |
|---|---|---|
| `src/catalog.ts` | `d7376a58c9a93a1d3542af0d3a99cdb0c4b2594776677f9b0540d993649abbac` | 新增 `availability` 选项、按 API 基址探测与过滤、fail-open、日志 |
| `src/index.ts` | `b4bf6ae2dab91cf2af62daae50f843b59deb28eb3f21bde926157fc918d46c58` | 新增 `verifyModelAvailability`（默认 true）；用 `buildHeaders` 构造探测身份头 |
| `tests/catalog-lifecycle.test.mjs` | `4f62d8cb9ad14b9152756432b366e3ad63ad6db71b0670e13c6f2c1dab4ca8dc` | 夹具支持 `/models`；新增默认过滤与关闭检查两条集成测试 |
| `tests/catalog-availability.test.mjs` | `72869408bf332da13184beaa34544d04492d68b5da5aa045feb36a3fe1a8d9f8` | 新增 10 条单元/契约测试 |
| `TECHNICAL.md` | `b0ed77786a6b77bdfca33a1ac651f6b50bc85f2701800d2105c6fc1c8304d91b` | §3 可用性说明、§7 配置行 |
| `TECHNICAL.us.md` | `99d703e9455ad579c55cb32e0a1a07a754bbc57fbaf071786e201d2a514aa33e` | 同英文 |
| `README.md` | `6feb2f6353c0a16fbc2ad38839c952654a81bc098e93b00c73352312b4e61355` | 功能要点补充交叉校验 |
| `README.us.md` | `ae9cbb4fdcde0709ef35f685312d85e83962d40dcda5d294e5032f71b963d13f` | 同英文 |
| `CHANGELOG.md` | `4a6d6ab5b9fb9fdd91d959500ef5381a8c07c9169dfa088ee5c81a18e8d27fc2` | `[未发布]` 新增条目 |
| `CHANGELOG.us.md` | `244df5f0a367c5c345c51fc137b4a59ffae7d399a670fe632039605a887203da` | `[Unreleased]` 新增条目 |

任务记录：[TASK.md](TASK.md)、[PLAN-001.md](PLAN-001.md)、[PROGRESS.md](PROGRESS.md)（本轮追加）、本文件。未触碰他人未提交文件与 `artifacts/`。

## 实际改动与原因

1. **`src/catalog.ts`**
   - `CatalogOptions.availability?: { baseUrl, headers }`：仅当调用方提供时启用，独立调用方/测试保持“目录唯一来源”。
   - `fetchModels`：先收集候选（仍按免费 + 非 deprecated 过滤），再按 `provider.api`（缺省 `baseUrl`）分组，最多 4 个基址，每组 `GET <api>/models`；只有“该组验证成功且 id 缺失”的条目不进入快照。
   - `fetchAvailability`：独立 10s 截止（`AbortSignal.any` + `AbortSignal.timeout`），与刷新共享取消信号；网络/HTTP/JSON/空列表/头构造失败均按组 fail-open；dispose 取消不记 warn。
   - `listedModelIds` 接受 `{data:[{id}]}` 与 `{models:[...]}`；`originOf` 只记录 host；`normalizeApiBase` 去掉尾部斜杠。
   - 过滤在 `extraModels` 追加之前，显式条目仍可覆盖。
2. **`src/index.ts`**
   - 新配置 `verifyModelAvailability`（schema 默认 `true`，类型接口同步）。
   - 传给 catalog 的 `availability.baseUrl = config.baseUrl`，`headers` 用 `buildHeaders(recipe, mintSessionId(), mintRequestId(), { tracing, attribution })` 懒构造，保证与推理同一身份；失败只影响探测。
3. **测试**：新增 10 条可用性测试（过滤/保留、五种 fail-open、按基址一次、未验证基址保留、extraModels、未启用不探测、头构造失败）；生命周期夹具支持 `/models` 并新增两条集成断言（默认过滤 + 关闭）。
4. **文档**：TECHNICAL 中英说明“目录不是可用性来源”、分组探测与 fail-open；配置表加行；README 功能要点同步；CHANGELOG 未发布条目。

## AC 结果

| AC | 结果 | 证据 |
|---|---|---|
| AC-101 过滤网关不服务条目 | PASS | `catalog-availability` 第 1 条；`catalog-lifecycle` 默认配置测试（adapter/discovery 均无该模型） |
| AC-102 失败不改可用性 | PASS | 网络/HTTP/JSON/无效结构/空列表 5 条 fail-open；头构造失败 1 条 |
| AC-103 请求边界 | PASS | 每基址一次、按 base 分组、未验证基址保留；空列表按失败 |
| AC-104 身份一致 | PASS | 生命周期测试断言 `/models` 带 `authorization: Bearer public`、`x-opencode-client: cli` |
| AC-105 可关闭 | PASS | `verifyModelAvailability:false` 不探测、保留条目 |
| AC-106 extraModels 优先 | PASS | 被隐藏条目经显式配置重新出现 |
| AC-107 既有语义 | PASS | 既有 catalog-refresh 22 条 + lifecycle 原测试 + 全量套件 |
| AC-108 文档同步 | PASS | 中英文更新；全量套件中的链接/一致性测试通过 |

## 命令与结果（2026-12-01，Asia/Shanghai）

| 检查 | 命令 | 结果 |
|---|---|---|
| 类型检查 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`（原工作区） | PASS exit 0 |
| 构建 | 隔离副本 `node scripts/clean.mjs; node node_modules/typescript/bin/tsc -p tsconfig.json` | PASS exit 0 |
| 定向测试 | 隔离副本 `node --test tests/catalog-availability.test.mjs tests/catalog-lifecycle.test.mjs tests/catalog-refresh.test.mjs` | **43 / 43 PASS** exit 0 |
| 全量离线 | 隔离副本 `node --test "tests/*.test.mjs"` | **499 total / 498 pass / 0 fail / 1 skipped** exit 0（skip 为 `RELEASE_TEST_PNPM` 门控） |
| 差异完整性 | `git diff --check` | PASS exit 0（仅 CRLF 警告） |
| 真实网关只读端到端 | 隔离构建 + 真实 `FreeModelCatalog`（`availability` 开启；1 次目录 GET + 1 次 `GET https://opencode.ai/inference/openai/v1/models`，**无推理请求**） | PASS：目录 11 个免费非 deprecated；网关列出 109 个；最终快照 **10 个**，`tidepool-alpha-free` 被隐藏，`seaglass-alpha-free` 保留；日志 `availability verified {listed:109}` 与 `model not served by the gateway; omitted` |

真实只读端到端输出（2026-12-01 15:5x +08:00，与取证轮同一环境）：

```text
ids: beam-free, big-pickle, deepseek-v4.1-flash-free, flint-40b-free, hy4-flash-free,
     iceman-free, mimo-v2.6-flash-free, nemotron-3.5-lightning-free,
     nemotron-3.5-super-vl-free, seaglass-alpha-free
tidepool: false   seaglass: true   count: 10
```

构建与测试只在隔离副本（`C:\Users\Vikrant\AppData\Local\Temp\opencode\t0002-isolated`）进行；原工作区 `lib/` 未重建，未改 `node_modules`/锁文件。

## 兼容性与行为变化

- 默认行为变化：目录刷新会多发 1 次（最多 4 次）`GET <api>/models`，并可能隐藏网关未列出的条目。`verifyModelAvailability:false` 恢复 1.2.4 行为。
- 推理请求体/头、错误码、重试策略、超时默认、代理池、`provider.api` 解析均未改。
- 目录仍是唯一注册来源：检查不会新增模型；`extraModels` 仍可显式追加。
- 网关列表若瞬时缺项，对应模型最多隐藏一个刷新周期（5 分钟）；这是该方案的已知代价，已在 TECHNICAL 与 TASK 风险中记录。

## 未完成 / 风险 / 审查重点

- **未部署**：profile 仍装 1.2.3，未在运行中的 DSH 里做端到端验证；真实网关验证是隔离构建的**只读**目录+列表检查（无推理请求）。
- 未覆盖：`/models` 响应为分页/超大、网关需要不同身份、IPv6/代理出口下的列表差异；当前按单次 JSON 处理。
- 审查重点：fail-open 是否覆盖所有失败路径；按 base 分组与 4 个基址上限是否合理；`extraModels` 语义；默认开启的行为变化与文档表述；测试是否真正断言副作用（请求次数、头部、隐藏结果）。
- 未提交、未推送、未发布、未安装；无独立审查与正式验收。
