# T-0002 SPEC-001 网关可用性交叉检查（需求规格）

- 任务：T-0002；状态：**APPROVED**。
- 批准依据：用户 2026-12-01 15:28（Asia/Shanghai）对“网关可用性交叉检查”方案回复“批准”；执行方案见 [PLAN-001](PLAN-001.md)。
- 追补说明：本规格在实施与独立审查（[REVIEW-001](REVIEW-001.md) R-002）之后补建，用于补齐“标准任务应有自包含 SPEC”的协议结构；**REQ-101…108 与 APPROVED 的 [PLAN-001](PLAN-001.md) 完全一致，未新增、未放宽、未替换任何验收条件**。审查修复轮补充的实现语义（R-004 探测的 request 作用域、R-005 信任边界记录）在正文标注为修正项，不改变验收条件；历史结论文档不受影响。
- 关联证据：[TASK.md](TASK.md)、[PROGRESS.md](PROGRESS.md) 取证轮、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)、[FIXES.md](FIXES.md)。

## 原始意图

用户选择 **Tidepool Alpha Free** 时收到 `Upstream request failed: Model is unavailable.`。取证确认：`https://models.opencode.ai/api.json` 仍把 `tidepool-alpha-free` 作为免费、非 `deprecated` 条目发布，但推理网关的 `/models` 不含它、推理请求返回 HTTP 400；同一请求体换 `seaglass-alpha-free` 成功。目录的 `status` 不是可用性信号。用户批准插件在刷新目录时用网关实时列表过滤这类条目。

## 目标

- 选择器、模型发现与适配器列表不再提供“目录仍发布、网关不服务”的模型。
- 过滤不降低可用性：任何检查失败都保留目录条目。
- 不改变推理请求形状、错误码、重试策略与目录源。

## 非目标

- 不伪造模型可用性，不对 `Model is unavailable` 重试，不替换目录源。
- 不新增账号/付费能力，不改变 `provider.api` 路由解析。
- 不在本规格内改变“官方客户端不发 `/models`”的保真取向之外的其它请求。
- 不涉及部署、发布或 profile 安装。

## 正常行为

1. 每次目录刷新成功后，按候选模型（成本 0 且非 `deprecated`）的 `provider.api` 分组（缺省用配置 `baseUrl`），对每组 `GET <api>/models`。
2. 每个不同基址每次刷新至多一次请求；最多检查 4 个基址；其余基址视为未验证。
3. 网关列表成功且不含某 id 时，该条目不出现在快照、`listModels` 与模型发现中；列表包含时保留。
4. `extraModels` 中的显式 id 在过滤后仍追加（用户显式选择优先）。
5. 配置 `verifyModelAvailability` 默认 `true`；`false` 时不发探测、行为等同 1.2.4。
6. 探测携带与推理相同的身份头（授权、UA、client、project、session、trace）。
7. 探测的 429 为 request 作用域，不给推理制造出口冷却；传输失败仍按主机级不可达标记出口（审查修复 R-004 补充的行为语义，见 [FIXES.md](FIXES.md)）。

## 异常行为（fail-open）

- 网络失败、非 2xx、JSON 无效、结构无效、空列表、身份头构造失败、超时（10s 或 `fetchTimeoutMs` 的较小值）、刷新取消/dispose：该基址条目全部保留，记录警告（dispose 取消不记失败）。
- 探测失败不使目录刷新失败；目录失败仍保留上一份快照并 60s 重试（既有语义）。
- 过滤后的快照仍按“内容变化才 `onUpdated` / `registration.replace`”提交。

## 兼容与安全边界

- 触发检查后，目录每次刷新会额外发出 1–4 个 GET；这是对“官方客户端不发该请求”取向的有意例外，已批准并写入 TECHNICAL。
- 探测目标来自目录的 `provider.api`，与推理路由同一信任边界；但它在用户未选择模型时周期性发生，且携带配置的授权头。该边界记录于 TECHNICAL 与 [FIXES.md](FIXES.md) R-005，若需收紧（仅同源探测）须另行批准。
- 不新增依赖、不改变 Node 版本要求、不改公共导出签名（`FreeModelCatalog` 仅新增可选字段）。

## 需求与验收

| 编号 | 需求 | 验收条件 | 证据 |
|---|---|---|---|
| REQ-101 | 过滤网关不服务的模型 | 列表成功且缺该 id → 不出现在 `listModels`、模型发现与快照；列表含有的保留 | `catalog-availability` 第 1 条；`catalog-lifecycle` 默认配置测试 |
| REQ-102 | 检查失败不改可用性 | 网络/HTTP/JSON/结构/空列表/头构造失败/超时/取消 → 保留条目；超时与失败记 warn，dispose 取消不记失败 | 5 条 fail-open、头构造、超时、dispose 测试 |
| REQ-103 | 请求边界 | 每基址至多一次、最多 4 个基址、未验证基址不参与、空列表按失败 | 按基址测试、4 基址上限测试、空列表测试 |
| REQ-104 | 身份一致 | 探测头由 `buildHeaders` 生成，与推理一致 | 生命周期测试断言授权头与 client 头 |
| REQ-105 | 可关闭 | `verifyModelAvailability:false` 不探测、保留条目 | 单测“未启用不探测”；生命周期关闭测试 |
| REQ-106 | 显式覆盖优先 | `extraModels` 中被隐藏的 id 仍出现 | `extraModels` 测试 |
| REQ-107 | 既有语义不变 | TTL、backoff、并发、取消、dispose、`onUpdated`、`replace` 保持 | 既有 `catalog-refresh`/`catalog-lifecycle` + 全量套件 |
| REQ-108 | 文档与记录同步 | TECHNICAL/README/CHANGELOG 中英、任务记录与指纹 | 文档一致性测试、[FIXES.md](FIXES.md) |

## 验证方式

- 离线：单元/契约测试、生命周期集成测试、全量 `node --test "tests/*.test.mjs"`、类型检查、隔离构建。
- 真实只读：隔离构建对真实目录与网关做 1 次目录 GET + 1 次 `/models` GET（无推理请求），确认 `tidepool-alpha-free` 被隐藏、`seaglass-alpha-free` 保留。
- 不要求真实推理、profile 安装或发布属于本规格的验收条件；它们属于后续部署/验收决定。
