# T-0002 REVIEW-004：目录缓存与重试修复复审

**结论：未通过。** 当前候选与实施记录、隔离构建和本地包已重新对应；上一轮的 300 秒等待用例通过。但自动刷新仍会在两个边界提前发请求（R-011），不满足 AC-303。另有一处定时器会在快照仍有效时每毫秒唤醒（R-014）。本轮只新增本报告，不改业务源码、任务指针、原实施报告或共享索引。

## 范围与候选

- 复审日期：2026-12-02（+08:00）。对象为 [IMPLEMENTATION-003 修复后绑定](IMPLEMENTATION-003.md#L54-L91)，不是同报告上半部分的历史候选。工作区 `D:\project\opencode-free-model-dsh`，`main`，基准与实际 HEAD 均为 `3b374889d02b0459527ec5c100460fb28bc93d1c`；产品候选未暂存、未提交。
- 按 [索引](../INDEX.md)、[TASK](TASK.md#L5-L9)、[PROGRESS](PROGRESS.md#L117-L122) 和 [FIXES](FIXES.md#L153-L180) 恢复范围。以 [SPEC-003](SPEC-003.md) / [PLAN-003](PLAN-003.md) 为本轮对齐依据，保留 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md) 的 V2 单源、免费模型映射与推理边界；不恢复第一轮网关探测。未见单独决策或检查点文件改变上述指针；[REVIEW-003](REVIEW-003.md) 仅作复审输入。
- 实测 14/14 产品文件 SHA-256 与[修复后指纹表](IMPLEMENTATION-003.md#L60-L75)逐项一致，且与独立构建副本逐项相同。范围为表中的 10 个已跟踪文件（两个源码、两个测试、六个双语文档），以及四个未跟踪文件：[缓存模块](../../../src/catalog-cache.ts)、[内置快照](../../../src/catalog-bootstrap.ts)、[生成脚本](../../../scripts/update-catalog-bootstrap.mjs)、[V2 测试](../../../tests/catalog-v2.test.mjs)。不包括其他任务记录、下载统计状态或历史产物。双语变更日志相对 HEAD 各只新增本任务一条；横幅和文风条目已在基准中。

## 独立验证

Windows / Node `v24.18.0`，复用工作区依赖，构建、打包在隔离副本。没有访问线上目录或推理服务，没有安装插件或改动运行中 profile。

| 检查 | 命令与结果 |
|---|---|
| 类型 / 构建 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`；副本内 `node ../node_modules/typescript/bin/tsc -p tsconfig.json`；均 exit 0。 |
| 定向 | 副本内 `node --test --test-isolation=none tests/catalog-refresh.test.mjs tests/catalog-v2.test.mjs tests/catalog-lifecycle.test.mjs`：56/56，exit 0。 |
| 全量 | 副本内 `node --test "tests/*.test.mjs"`：512 总计、511 通过、0 失败、1 跳过（既有打包夹具门控），exit 0。 |
| 来源 | `node scripts/update-catalog-bootstrap.mjs research/opencode-src 723e0a9105c2ab103a5138429d8c3f508416a5c3 --check`：40 条、9 条非弃用，exit 0；改传 40 个零，明确报 HEAD 不匹配，exit 1。未改上游检出。 |
| 本地包 | `npm.cmd pack --offline --ignore-scripts --silent --cache .npm-review-cache --pack-destination package-review`；`node scripts/release-check.mjs --tag v1.2.4 --archive-dir package-review`；`node scripts/release-checksum.mjs package-review` 和同命令加 `--verify`；均 exit 0。80 文件；SHA-256 `1646dd25d302218e99c407e06f3c1e6c8e7aaeeae3efd4f87b9dfa5d9234196f`，与修复后记录一致。 |
| 差异 / CI | `git diff --check` exit 0（换行警告）；`git diff --quiet HEAD -- package.json pnpm-lock.yaml .github` exit 0。普通 [CI](../../../.github/workflows/checks.yml) 为 PR/main push、只读仓库权限及 frozen install；[发布流程](../../../.github/workflows/release.yml) 由 `v*` 标签触发，构建只读，只有发布步骤所在任务可写。未触发 CI 或发布。 |
| 补充行为验证 | 在隔离目录用 `node --input-type=module` 导入真实编译的 `FreeModelCatalog`，替换 `fetch` 和时钟/定时器，无外网。脚本 exit 0 并记录三个可重复的缺陷现象，见下。 |

## 验收矩阵

| 验收 | 复审结果 |
|---|---|
| AC-301 | 通过（离线）。[宿主模拟](../../../tests/catalog-lifecycle.test.mjs#L317-L334) 先见随包名单，后见远程替换；[缓存用例](../../../tests/catalog-refresh.test.mjs#L559-L629) 覆盖重启、过期验证、坏缓存回退与不可写路径。 |
| AC-302 | 通过（离线）。缓存读回按当前设置重新投影；304 持久续期，不重复通知；新增表驱动用例检查版本、时间、大小、ETag、结构和路由边界。失败保留既有列表。 |
| AC-303 | **未通过。** 同轮限次、指数退避、整体截止、取消及 300 秒自动等待用例通过；长等待被截断、失败的显式刷新覆盖原等待，另有定时器过密唤醒。 |
| AC-304 | 通过（离线）。目录 UA 固定，目录请求不带推理身份头；生命周期测试使用不同推理 UA 和合成密钥；未见推理源码或路由策略变更。 |
| AC-201–204（仍适用部分） | 单一 V2 目录、免费模型及能力投影、ETag 与通知、显式推理 400 原样返回且不踢出模型，均有离线断言；刷新等待例外见 AC-303。 |

上一轮 R-009、R-010、R-012、R-013 已独立核实：入口指针已更新；候选与包重新绑定；生成脚本拒绝错误 revision；缓存边界已加入并通过永久测试。R-011 仅部分解决。R-006 的历史与现行台账仍可区分，R-008 的 ETag 同投影和并发合并用例仍通过；R-007 的缓存和 UA 已验证，等待行为跟随 R-011。未改写问题台账状态。

## 发现

### R-011（P2，仍未关闭）：自动刷新仍可早于服务器等待期限

- 位置：[catalog.ts 的失败分支](../../../src/catalog.ts#L145-L154)、[HTTP 错误携带等待值](../../../src/catalog.ts#L255-L261)。符合 [AC-303](SPEC-003.md#L9) 的预期是显式调用可立即尝试，但自动请求不得早于尚未到期的服务器期限。
- **长等待被截断。** 离线返回 503，`Retry-After: 2147484`。首次 `list()` 发出一次请求；模拟时间推进 `2147483647` 毫秒再调用 `list()`，实测发出第二次请求，距服务器指定时刻还有 353 毫秒。更长的合法等待会被截掉更多。根因是把 Node 单次定时器上限用于服务器等待期限本身，而不是仅用于单次唤醒。
- **显式失败缩短已生效的自动等待。** 离线返回 503，`Retry-After: 300`；第 1 秒显式 `refresh()`，让它收到无等待头的 403；第 61 秒 `list()` 已发出第三次请求。预期此时只有原始请求和允许的显式请求。失败分支重算并覆盖旧期限，导致一次显式失败解除后续自动等待。既有 300 秒回归只覆盖没有中途失败显式刷新的场景。
- 影响：同一运行实例中的按需或周期刷新可能提前联系目录服务；缓存仍可读，不表明推理会失败。最小修复：分开维护未到期的服务器期限和本地失败退避；长等待分段调度，每次唤醒重新核对期限。复验上述两条，并同时检查 `list()` 和周期取源在期限前不增加请求、到期后才恢复；保留 300 秒回归与显式请求例外。

### R-014（P2）：快照仍新鲜时，失败后的调度反复设置 1 毫秒定时器

- 位置：[catalog.ts 的 `tick()`](../../../src/catalog.ts#L231-L242)。触发：默认 300 秒轮询；首次取源成功，第 290 秒显式刷新成功，紧接着另一次显式刷新返回 403。原定时器第 300 秒醒来，转为等待第 350 秒的失败退避期限。
- 实测：到第 350 秒，快照仍有约 240 秒有效期；`tick()` 因快照新鲜不取源，但 `failed` 仍为真且 `retryAt` 已过去。继续触发三次定时回调，下一次延迟均为 `1` 毫秒，取源总数仍为 3。预期无须取源时应睡到下一个满足刷新条件的时刻。由代码可推导，在真实时钟下这段时间会反复无效唤醒；本轮未测 CPU 消耗。
- 最小修复：调度同时考虑快照有效期和失败期限，不在任一条件尚不允许取源时安排 1 毫秒轮询。复验上述假时钟序列，断言第 350 秒后的下次唤醒时间与快照过期一致，并验证无重叠、卸载会清掉定时器。

## 未验证事项与下一步

未执行干净依赖安装、pnpm 打包门控、跨平台和线上验证；未在实际 DSH profile 验证冷启动或选择器。上游目录为实验端点，离线结果不代表线上可达或模型可推理。此前的旧产物反证未独立重跑，本轮的三项补充检查直接针对现行构建。

**下一步建议：** 负责人将当前 14 文件候选、本报告和 R-011、R-014 交给主开发 Agent，按“审查问题核实、根因修复与验证”处理。复审范围为自动等待、显式刷新交互、周期调度、相关回归与更新后的候选绑定；当前结论不授权合并、部署或发布。
