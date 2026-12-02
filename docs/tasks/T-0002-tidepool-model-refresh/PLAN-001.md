# T-0002 PLAN-001 网关可用性交叉检查

- 任务：T-0002；关联结论见 [TASK.md](TASK.md)，取证见 [PROGRESS.md](PROGRESS.md)「取证轮 EVIDENCE」。
- 有效规格：**[SPEC-001](SPEC-001.md)**（批准后为补齐协议结构而追补，内容与本计划 REQ-101…108 一致；需求未变）。
- 状态：**APPROVED**（用户 2026-12-01 15:28 Asia/Shanghai 对“网关可用性交叉检查”方案回复“批准”）。
- 类型：标准变更（多文件、公共行为变化）；不改模型调用协议，不新增依赖。
- 基线：`main` @ `5e9081e7923899aa05d8b57ad54a2b3d51117291`，`dsh-opencode-bridge@1.2.4`。

## 目标与非目标

**目标**：选中目录发布但网关不服务的模型（如 `tidepool-alpha-free`）时，不应再让用户拿到 `Upstream request failed: Model is unavailable.`；插件在刷新目录时用网关的实时列表过滤掉这类条目。

**非目标**：不伪造模型可用性、不对 400 重试、不改变 inference 请求形状、不替换目录源、不引入付费/账号能力、不清理历史快照语义。

## 证据依据

- 2026-12-01 实测：目录 146 模型/55 免费/11 非 deprecated 免费，含 `tidepool-alpha-free`；`GET https://opencode.ai/inference/v1/models` 200/109，**不含 tidepool、含 seaglass**；最小 POST tidepool 400 `Model is unavailable`，同请求 seaglass 200。
- 说明：目录 `status` 不是可用性信号（H-006 证实），因此不能只靠目录过滤。

## 需求与验收

| 编号 | 需求 | 验收条件 |
|---|---|---|
| REQ-101 | 过滤网关不服务的模型 | 网关列表获取成功且缺某 id → 该 id 不出现在 `listModels`、discovery 与选择器快照；列表含有的保留 |
| REQ-102 | 检查失败不改可用性 | 网络/HTTP/JSON 无效/空列表/超时/取消 → 保留目录全集（fail-open），记 `warn`，不改变既有“失败保留旧快照”语义 |
| REQ-103 | 请求边界 | 每个不同的模型 API 基址每次刷新至多 1 次 GET；最多检查 4 个基址；未成功验证的基址不参与过滤；空列表按失败处理 |
| REQ-104 | 身份一致 | 探测携带与推理相同的身份头（授权、UA、client、project、session、trace），由 `buildHeaders` 生成 |
| REQ-105 | 可关闭 | `verifyModelAvailability:false` 时不发探测，行为等同 1.2.4 |
| REQ-106 | 显式覆盖优先 | `extraModels` 中的 id 即使被过滤也会追加回来（用户显式选择） |
| REQ-107 | 既有语义不变 | TTL、60s backoff、并发共享、取消、dispose、`onUpdated`、`registration.replace`、目录失败保留旧快照均保持 |
| REQ-108 | 文档与记录同步 | TECHNICAL 中英、README 中英、CHANGELOG Unreleased 中英、TASK/PROGRESS/IMPLEMENTATION 更新 |

## 方案

- `catalog.ts`：新增可选 `availability: { baseUrl, headers }`；`fetchModels` 先构建候选，再按候选的 `provider.api`（缺省用 `baseUrl`）分组，每组 `GET <api>/models`；只过滤“该基址验证成功且 id 缺失”的条目。
- 探测使用独立 10s 截止（`min(fetchTimeoutMs, 10s)`）与 `AbortSignal.any`，失败仅影响该基址，不影响目录提交。
- 过滤发生在 `extraModels` 追加之前，保证显式覆盖有效。
- `index.ts`：新增 `verifyModelAvailability`（默认 `true`），用 `buildHeaders(recipe, mintSessionId(), mintRequestId(), { tracing, attribution })` 懒构造探测头。
- 日志：成功 `info`（host、listed 数）；失败或隐藏 `info`/`warn`，不含 body/凭据。

## 文件边界

- 改：`src/catalog.ts`、`src/index.ts`、`tests/catalog-lifecycle.test.mjs`、`TECHNICAL.md`、`TECHNICAL.us.md`、`README.md`、`README.us.md`、`CHANGELOG.md`、`CHANGELOG.us.md`、任务记录。
- 新增：`tests/catalog-availability.test.mjs`、`PLAN-001.md`、`IMPLEMENTATION-001.md`。
- 不改：inference 请求体/头、重试策略、超时默认、代理池行为、`opencode-protocol.ts`。

## 风险与回退

- 风险：网关 `/models` 瞬时缺项会把可用模型隐藏最多一个刷新周期；以 fail-open、只对验证成功基址生效、可配置关闭、日志留痕控制。空列表不算有效。
- 风险：额外请求改变“官方不探测”的既有取向；由维护者批准并写入文档，`verifyModelAvailability:false` 可恢复。
- 回退：删除该选项与调用即可回到 1.2.4 行为；无持久化迁移。

## 验证

- `tsc --noEmit`；隔离 clean+tsc build；新增/更新测试；全量 `node --test "tests/*.test.mjs"`；`git diff --check`；文档链接测试。
- 不调用真实服务（契约已由取证轮确认）；不提交、不发布。
