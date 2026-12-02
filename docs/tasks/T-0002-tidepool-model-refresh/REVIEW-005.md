# T-0002 REVIEW-005：目录自动等待与周期调度复审

**结论：通过，可以结束本候选的审查循环。** R-011 和 R-014 的原触发条件均已通过独立复验，未发现新增阻断项。此结论针对下述候选和约定的离线门禁，不等于正式验收、合并或发布。

## 范围和候选绑定

- 复审日期：2026-12-02（+08:00）。工作区 `D:\project\opencode-free-model-dsh`，`main`，实际 HEAD `3b374889d02b0459527ec5c100460fb28bc93d1c`。产品差异未暂存、未提交。
- 按[索引](../INDEX.md)、[任务入口](TASK.md#L5-L9)、[进度](PROGRESS.md#L124-L128)恢复。有效依据为 [SPEC-003](SPEC-003.md) / [PLAN-003](PLAN-003.md)，以及仍适用的 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)。[第一轮](REVIEW-001.md)探测方案已撤回；[第二轮](REVIEW-002.md)、[第三轮](REVIEW-003.md)、[第四轮](REVIEW-004.md)及[台账](FIXES.md)用于追踪原问题，不把旧包当作本轮候选。
- 现行候选是 [IMPLEMENTATION-003 的 14 文件基准表](IMPLEMENTATION-003.md#L60-L75)加[台账两项指纹替换](FIXES.md#L216-L221)：[catalog.ts](../../../src/catalog.ts) `a87036dcd1977ee9df71dd2ff5dc8cbecaee1a4f89ddf0bb8b482fd41008909a`，[catalog-refresh.test.mjs](../../../tests/catalog-refresh.test.mjs) `1562fa121f11ad997f44c10ac08e2e3dde3e66c2792618ed86feca726c5a3d68`。实测其余 12 个指纹均未变，14 个文件与验证副本逐一一致。累计范围为 10 个已跟踪源码、测试及双语文档，另有四个未跟踪产品文件（缓存、随包快照、生成脚本、V2 测试，见基准表）。排除其他任务文档、下载统计和历史产物。此次只有两项局部修复，现有实施报告加台账已能绑定候选，不需要另起实施编号。

## 逐项复验

| ID | 结论与证据 |
|---|---|
| R-001 | 可标 `VERIFIED`。任务入口现已区分历史线上取证、当前离线实现与未做的 profile 验证。 |
| R-002 | 可标 `VERIFIED`。本轮批准的规格和计划有明确指针；旧探测规格和计划仅保留作历史。 |
| R-003 | 可标 `VERIFIED`（探测撤回）。不再需要探测专属超时、扇出等用例；现行目录有截止、取消和生命周期用例。 |
| R-004 | 可标 `VERIFIED`（探测撤回）。目录发现不请求网关列表，不会因旧探测的 429 改写出口状态；未把现行目录的代理池行为算作旧探测。 |
| R-005 | 可标 `VERIFIED`（探测撤回）。[生命周期测试](../../../tests/catalog-lifecycle.test.mjs#L299-L334)验证固定目录源，且不转发推理凭据和项目头；旧同源限制暂缓记录不再是当前事项。 |
| R-006 | 可标 `VERIFIED`。台账首表为现行状态，旧开关、旧计数和暂缓状态均有历史边界。 |
| R-007 | 可标 `VERIFIED`。批准范围已落实；冷启动快照、持久缓存、单轮重试和目录 UA 的离线测试通过；服务器等待见 R-011。 |
| R-008 | 可标 `VERIFIED`。[ETag 测试](../../../tests/catalog-refresh.test.mjs#L445-L488)覆盖同投影采用新验证器但不通知、304 保留验证器、显式刷新合并在途条件请求。 |
| R-009 | 维持 `VERIFIED`。任务入口指向实际 HEAD、有效规格和本轮增量。 |
| R-010 | 维持 `VERIFIED`。重新核对 14 项 SHA-256，并独立重打包匹配当前台账。 |
| R-011 | 可标 `VERIFIED`。见下文；AC-303 的等待边界通过。 |
| R-012 | 维持 `VERIFIED`。官方检出与正确 revision 的 `--check` 成功，错误 revision 明确以 HEAD 不匹配退出。 |
| R-013 | 维持 `VERIFIED`。[缓存边界测试](../../../tests/catalog-refresh.test.mjs#L673-L704)已运行，拒绝不合规记录并回退；缓存校验未被本轮弱化。 |
| R-014 | 可标 `VERIFIED`。见下文；原 1 毫秒空转未复现。 |

**R-011（P2）。** [目录失败处理](../../../src/catalog.ts#L146-L158)单独保留服务器期限；显式成功仅清除本地退避，失败不会缩短已有服务器期限。两个自动入口按[最晚期限](../../../src/catalog.ts#L189-L197)判定，只有[单次定时器](../../../src/catalog.ts#L237-L247)按 Node 上限分段。独立重跑[回归用例](../../../tests/catalog-refresh.test.mjs#L537-L609)：300 秒等待不被 60 秒轮询抢跑；超长等待在最大定时器分段处不发请求；显式成功和失败均不撤销既有等待，期限到达才恢复。此外，用真实编译目录类和离线 503 模拟，仅启用按需刷新：第 1 秒的显式请求收到更短的 5 秒提示，第 299.999 秒请求数仍为 2，第 300 秒增为 3，exit 0。

**R-014（P2）。** [回归用例](../../../tests/catalog-refresh.test.mjs#L611-L635)重放原 300 秒 TTL 场景：第 290 秒显式成功并紧接一次失败，第 350 秒请求数仍为 3，下次唤醒安排在第 590 秒而非 1 毫秒后。到期时显式调用与定时刷新共享一个请求，卸载后定时器为零。调度与按需入口共用期限规则，不再依赖相互冲突的失败标志。新增四条用例断言取源次数、定时器时刻和清理，不只检查最终返回列表。

未发现新缺陷。AC-301/302/304（启动、缓存、通知和目录请求隔离）及仍适用的 V2 单源、映射和推理边界由定向及全量用例复验。旧 `DEFERRED` 仅在历史探测段保留，现行表没有驳回或暂缓项，无需代为接受风险。由维护方按本报告同步台账与任务入口，本轮不改原记录。

## 实测门禁与限制

Windows / Node `v24.18.0`，使用工作区现有依赖，在独立副本构建、测试和打包。

| 验证 | 命令及结果 |
|---|---|
| 类型与构建 | `node ../node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`；同命令去掉 `--noEmit`，均 exit 0。 |
| 定向 | `node --test tests/catalog-refresh.test.mjs tests/catalog-v2.test.mjs tests/catalog-lifecycle.test.mjs`：60/60，exit 0。 |
| 全量 | `node --test 'tests/*.test.mjs'`：516 总计，515 通过、0 失败、1 跳过（既有 `RELEASE_TEST_PNPM` 门控），exit 0。 |
| 快照 | `node scripts/update-catalog-bootstrap.mjs research/opencode-src 723e0a9105c2ab103a5138429d8c3f508416a5c3 --check`：40 条、9 条非弃用，exit 0；改传 40 个零，预期 exit 1。 |
| 本地包 | `npm.cmd pack --offline --ignore-scripts --silent --cache .npm-review-cache --pack-destination package-review`，再运行 `node scripts/release-check.mjs --tag v1.2.4 --archive-dir package-review`、`node scripts/release-checksum.mjs package-review` 及同命令加 `--verify`，均 exit 0。80 个文件；SHA-256 `bea167d9e1d2f5baae5b1c10914e0c4b8d75cc12c1e604f1133803eeb8c3ab05`。 |
| 差异 | `git diff --check` exit 0，仅换行警告；14 项产品指纹与隔离副本一致。 |

未访问真实目录或网关、未安装到 DSH、未验证运行中 profile、跨平台或干净依赖安装；未重跑台账中的旧产物对照，本轮直接复跑现行候选的回归。服务端等待保存在当前实例内存中，不承诺跨重启继承；目录响应体中途断流仍走失败退避。本轮未改业务源码、未集成、未发布。

**下一步建议：** 负责人以本报告、现行 14 文件指纹和本地包校验记录办理最终验收，并同步任务状态与问题台账；不自动合并或发布。
