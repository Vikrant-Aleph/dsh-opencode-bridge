# FreeUsageLimitError：复现与诊断修复

- 日期：2026-11-29（Asia/Shanghai）。用户报告模型请求显示 “Free usage limit reached”，期望得到模型回复。
- 状态：**诊断修复已随 GitHub `v1.2.4` 发布；官方客户端也出现免费使用限制错误，具体原因待确认。** 未做正式验收，没有修改已安装插件或 profile。发布验证见[交付记录](#github-v124-交付记录)。
- 范围：首轮授权本地调查、针对性修复与回归，未发真实推理请求。随后用户明确授权用官方客户端测试，见[补充实测](#授权后的官方客户端实测)。未付费、变更授权或协议，也未重新发桥接请求。这是单个错误分类模块的局部修复，不属于 [T-0001](../tasks/T-0001-engineering-foundation/TASK.md) 的治理候选，也没有对应的独立审查问题 ID。

## 证据与结论

基线：`main` / `D:\project\opencode-free-model-dsh`，HEAD `8f5a32fdf5f8438023bc3865c0a3e85d74ad34e2`。运行中的 DSH Desktop 为 `0.2.2-rc.5`；Cordis Inspect 定位已挂载的 OpenCode Bridge，包版本 `1.2.3`，其错误分类模块与隔离基线构建字节一致。Inspect 显示 schema 默认值，不将其当作用户实际配置；这次请求走直连由日志确认。

| 假设 | 证据与判断 |
|---|---|
| 失败由本地冷却、目录缓存或网络连接错误直接产生 | 最近的同类记录在 `2026-11-29 19:11:04 +08:00`：聊天模型 `deepseek-v4.1-flash-free`，直连收到了 `429 / FreeUsageLimitError`，`outputStarted=false`、`retryEligible=false`。目录曾有独立刷新失败，但不是本次 HTTP 错误的直接来源；本地出口冷却在发请求前会返回 `EGRESS_COOLING`，不是实际的 HTTP 429。 |
| 上游额度确实耗尽 | 同一日志记录的 `serverRetryAfterMs=46138000`，对应约 `2026-11-30 08:00 +08:00`；11 月 26 日两个相隔数小时的记录也指向同一 UTC 日界，且历史有不同模型及辅助请求报告同类错误。该模式与上游时间窗口相符，不能证明配额耗尽、IP 归因或何时恢复。历史已有同一错误类型用于其他拒绝的记录（[技术说明](../../TECHNICAL.md#L179-L187)、[README](../../README.md#L58-L87)）。首轮未做实时对照；[后续官方实测](#授权后的官方客户端实测)也未确认上游具体触发条件。 |
| 1.2.3 引入本地重试或分类回归 | `git diff --exit-code 75e6cc6..HEAD -- src/http-errors.ts src/retry-after.ts src/proxy-pool.ts` 退出 `0`。版本仍有其他请求构造改动；没有对真实上游做版本 A/B，因此不能排除外部接口变化或请求差异。 |
| 插件日志把拒绝类型当作确定的配额原因 | 用合成 `Response` 固定返回用户报告文案、HTTP 429 和秒数形式的 `Retry-After`，不发网络请求。适配器如实输出 `FREE_USAGE_LIMIT`，但旧分类直接写出 `reason=quota_exceeded`。回归用例在旧代码明确失败，确认这是本地误标根因，不是模型请求被拒的根因。 |

调用链：[出口池只转发本次 429](../../src/proxy-pool.ts#L426-L458) → [适配器解析 HTTP 错误](../../src/adapter.ts#L389-L435) → [HTTP 模块分别生成失败码和诊断原因](../../src/http-errors.ts#L52-L99) → [适配器记录脱敏诊断并返回终止失败](../../src/adapter.ts#L560-L592)。`FREE_USAGE_LIMIT` 不在[宿主重试白名单](../../src/adapter.ts#L181-L188)中；已有回归覆盖下一次手动发送仍走上游。原始日志未复制到仓库；这里只保留时间、模型、错误分类和等待提示。

## 修改与兼容性

- [HTTP 错误分类](../../src/http-errors.ts#L52-L61)：只将 `FreeUsageLimitError` 的诊断原因改为 `free_usage_limit`；保留固定端点不可用消息的优先级，并保留独立的明确配额类型/措辞分类。用户看到的上游提示、失败码、等待元数据、重试、出口与持久化策略不变。若有仓库外日志消费者按 `quota_exceeded` 筛选此类错误，需同时识别新值或按 `code=FREE_USAGE_LIMIT` 筛选；未核实外部消费者。本次不重写历史日志。
- [分类单测](../../tests/http-errors.test.mjs#L64-L77)与[适配器回归](../../tests/request-diagnostics.test.mjs#L137-L163)：覆盖混用类型、明确配额、端点不可用、单次请求、完整失败提示、等待只进诊断及日志不含原始错误正文。没有新增依赖、改变版本、公共失败契约或配置。
- 同步 [排查说明](../../README.md#L165-L175) / [English](../../README.us.md#L165-L175)、[错误处理](../../TECHNICAL.md#L168-L178) / [English](../../TECHNICAL.us.md#L169-L179)、[未发布变更](../../CHANGELOG.md#L7-L12) / [English](../../CHANGELOG.us.md#L7-L12)。若需回退，只撤销本任务的源码、测试和对应说明差异，不涉及数据迁移。

## 验证

Windows / Git `2.51.1.windows.1` / Node `24.18.0` / npm `11.16.0` / TypeScript `5.9.3` / 测试依赖 `@deepseek-ai/dsh-llm 0.2.2-rc.3`。用 `git archive HEAD` 展开到 `%TEMP%/dsh-free-usage-194cdbc2b9034ba2ba10e0bacf0f98a2/tree`，只借用本工作区现有依赖，构建产物在隔离目录生成。全套检查额外复制工作区已有的 GitHub 配置测试和 CI 定义做兼容验证，未修改其原件。没有复制真实配置和日志。

| 检查 | 实际结果 |
|---|---|
| 旧实现 + 新回归 | `node --test --test-name-pattern='upstream free-usage refusal' tests/request-diagnostics.test.mjs` 退出 `1`；实际 `quota_exceeded`，期望 `free_usage_limit`。基线用随 DSH 提供的 pnpm `11.28.5` / Node `24.21.0` 调用类型检查和构建，两脚本完成；pnpm 的脚本前依赖验证拒绝操作指向工作区的依赖 junction，未改它。候选改用已有依赖跑原 npm 脚本。 |
| 干净安装 | 在独立 `clean` 目录执行 `pnpm install --offline --frozen-lockfile --ignore-scripts`：退出 `1`，`ERR_PNPM_NO_OFFLINE_TARBALL`，缺 `@deepseek-ai/dsh-brand@0.2.2-rc.3`。未访问 registry；没有干净安装通过的证据。 |
| 候选类型、构建与针对性回归 | `npm.cmd run typecheck`、`npm.cmd run build`、`node --test tests/request-diagnostics.test.mjs tests/http-errors.test.mjs tests/current-protocol.test.mjs tests/official-cooldown-policy.test.mjs tests/proxy-rotation.test.mjs tests/retry-integration.test.mjs` 均退出 `0`；67 项通过。 |
| 候选全套 | `npm.cmd test` 退出 `0`，52 文件共 487 项，486 通过、0 失败、1 默认跳过。另设置 `RELEASE_TEST_PNPM` 指向 DSH 随附的 pnpm 脚本，用对应 Node 执行 `node --test --test-name-pattern='real pnpm pack fixture' tests/release-check.test.mjs`，退出 `0`，1 项通过；仅打包合成夹具，未打包或发布候选。 |
| 工作区 | `git diff --check` 通过；暂存区为空，只核对本任务差异，不处理已有下载统计及治理改动。 |

候选识别（相对工作区路径，原始文件 SHA-256；本记录不计入候选）：

```text
9e1f0e0ec50ab09cf7482a310dd5bcbcdc129bfd8618d54f5097c253ca61d57b  src/http-errors.ts
f5434c6c523239f1ce6858cd55abfb76fc8acf11ca617fd8ef3601e88e0c2c0c  tests/http-errors.test.mjs
060440ce54a819213f451452644731dcacdb1f26a014b11ea82a260b2f6a3010  tests/request-diagnostics.test.mjs
0a62b1962cb744ab7b12f37b2079419eda1f3f93c18e4c895f90f33dd4244381  README.md
f8e8b6cdb520f0a1a07a2a0e7a534ff1230ce0351d0f487defdb8476742fd3d0  README.us.md
3dc80f1b519567526b1dd9b01bcf447a14ce52c88cffadc6fff973e8fab5984c  TECHNICAL.md
827d915764fc608516ebbcfa61b3bf282579b6d251af0d5eb15b8dc464be9e1c  TECHNICAL.us.md
ab4c19d5e8ffbd32c9df692f89502e58c567e332e6d002ed993851dac6750587  CHANGELOG.md
4d7af3693d28c73c1013622af5f1fcac504367b3a4de3827e732d1c882700eb8  CHANGELOG.us.md
```

## 授权后的官方客户端实测

用户明确授权后，使用同一台 Windows 机器上已有的 [OpenCode 官方 v2.3.2 发布版](https://github.com/anomalyco/opencode/releases/tag/v2.3.2)。本地 `opencode-windows-x64.zip` 的 SHA-256 `8ad59f1992a0594d8bd72b5ed3be1f5bfffcd9d1756853eec7e5d3141c25be1f` 与 GitHub Release API 公布的摘要相同，解压的可执行文件与 ZIP 内条目字节一致，`--version` 确认为 `opencode v2.3.2`。

用临时工作目录、临时 HOME/XDG/数据库和仅含必要系统变量的环境运行；不继承用户配置、凭据、会话或代理环境变量；关闭项目配置、分享和自动更新，工具权限设为拒绝。仅运行一轮官方 CLI 推理，命令记录如下（需上述隔离配置）：

```text
opencode.exe --standalone --log-level error run --format json --title "Official client synthetic check" --model opencode/deepseek-v4.1-flash-free "Reply with exactly VERIFY_OK. Do not call tools."
```

| 路径 | 时间（北京时间） | 脱敏结果 |
|---|---|---|
| DSH Bridge 1.2.3（此前已有日志，未重发） | 19:11:04 | 明确 `HTTP 429 / FreeUsageLimitError`，无输出，等待提示 46,138 秒。 |
| 官方 CLI 2.3.2（上述单轮） | 19:31:25–19:31:27 | CLI 退出码 `1`，未超时，事件只有 `step_start`、`error`，无模型文本。错误输出命中 `FreeUsageLimitError` / `Free usage limit reached` 匹配规则；保留的结构化摘要没有 HTTP 状态码或 `Retry-After`，不推定官方侧也已确认 HTTP 429。 |

官方客户端也能独立出现同类错误，说明该症状不只发生在桥接器。两者使用同一台机器、同一模型，但相隔约 20 分钟，提示不同，未核实公网出口是否相同，也未同时重发桥接请求。此次不是严格 A/B，不能证明两次失败的具体原因一致，更不能认定配额耗尽。没有保存原始输出、请求或临时会话数据。此次仅补充验证记录，未修改代码或安装候选；前述离线自检仍只适用于原候选。

## 用户报告换 IP 后的复测

2026-11-29 19:37:21–19:37:23（北京时间），按用户要求，在其报告换 IP 后，用同一份官方 CLI v2.3.2（可执行文件 SHA-256 未变）、同一隔离配置、同一模型和同一条合成提示再执行上述命令一次。CLI 退出码 `1`，未超时；只有 `step_start`、`error` 事件，无模型文本。此次从 CLI 的结构化错误中读取到 **HTTP `429`**，错误输出同时匹配 `FreeUsageLimitError` 和 `Free usage limit reached`；未提取到 `Retry-After`。只保留脱敏摘要，清理了临时会话数据。

19:31 和 19:37 两轮官方测试都失败，没有观察到换 IP 后恢复。本次能确认官方侧的 HTTP 状态；上次的摘要未保留该字段，不能追认其状态。换 IP 由用户报告，未采集或独立核实公网 IP；桥接日志没有更新，本次也未重发桥接请求。结果不能确认配额耗尽、限额按 IP 计算或两轮触发了同一具体条件。

## 待确认与交接

未在当前 GUI 发起新请求，尚无上游恢复或该候选实机生效的证据。若需要立即推理，可选用已获授权、当前可用的模型提供方；若稍后重试，可参考桥接当时记录的上游等待提示，但它不保证恢复。具体限制原因应以 OpenCode 正式渠道提供的信息为准。

上述本地自检记录形成时，代码尚未集成。[T-0001 的实施报告](../tasks/T-0001-engineering-foundation/IMPLEMENTATION-001.md)仍只适用于原治理候选，不能作为本次插件行为的验证证据。

## GitHub v1.2.4 交付记录

- 用户明确授权同时纳入工作区其他可发布改动，仅发 GitHub Release；npm 由用户手动发布。隔离候选纳入诊断修复、回归、双语文档、普通 CI、审计和治理任务记录，共 29 个差异文件（含版本清单）。三个统计文件的工作区 blob 与基准一致，无内容差异；12 项未跟踪临时材料留在本地，未接触请求转储内容。现有发布流程和依赖锁定未修改。
- 本地隔离验证：`npm.cmd run typecheck`、`npm.cmd run build`、启用 pnpm 打包夹具的 `npm.cmd test` 均通过，487/487；`pnpm 11.28.5 pack`、发布检查器和校验和通过。此处使用已有依赖；GitHub 两条工作流另在干净环境完成 locked install。暂存时复核凭据模式，仅命中已识别的模拟值；T-0001 的 7 个 C1 文件在暂存区指纹保持一致。
- 以非强制原子推送将 `main` 和 `v1.2.4` 同步为 [`5e9081e7923899aa05d8b57ad54a2b3d51117291`](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/commit/5e9081e7923899aa05d8b57ad54a2b3d51117291)。[普通检查](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/46260447776)和[标签发布](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/46260447796)均成功。[GitHub Release](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.2.4)于 `2026-11-29 20:05:57 +08:00` 公开；双语正文与候选生成的发行说明一致。
- 重新下载 [安装包](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/download/v1.2.4/dsh-opencode-bridge-1.2.4.tgz)及 [SHA256SUMS](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/download/v1.2.4/SHA256SUMS)。包 SHA-256：`4889436ba1a842859ad9b3f56bb27d2e2f439723ca377a3a59d6464f92eccfa1`；与 GitHub 摘要及清单一致。首轮本地逐项核验识别出 Windows `core.autocrlf` 的换行差异；关闭该隔离快照的转换、以 LF 重建后，发布检查器逐字节复验全部 76 个文件通过。未降低检查或替换发布资产。
- 未执行 npm 发布、DSH 安装或线上推理验证。发布当时在隔离副本操作，本段为发布完成后的本地记录，不在已发布标签内。手动发 npm 建议直接用上述已验证的 GitHub 包。
- 2026-11-29 20:17 +08:00，按用户要求将原工作区 `main` 就地快进到 `5e9081e`。先按文件与发布前指纹核对并在副本演练，只更新 5 个需同步的版本文件；21 个已匹配文件字节不变，3 份发布后追加的本地记录保留，未接触 12 项未跟踪临时材料。`npm.cmd pkg get version` 返回 `1.2.4`，`node scripts/release-check.mjs --tag v1.2.4` 通过；未提交或推送新的差异，未执行 `npm publish`。
