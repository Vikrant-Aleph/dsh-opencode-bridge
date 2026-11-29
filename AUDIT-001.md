# AUDIT-001：OpenCode Bridge 功能与工程基线

审计日期：2026-11-29（Asia/Shanghai）。性质：只读调查、离线验证和待决策结论；**不是修复、重构、验收或发布授权**。以下“已验证”仅指注明的本机静态证据、模拟请求或命令，不代表真实网关当日可用。

## 1. 现场与边界

- 仓库：`D:\project\opencode-free-model-dsh`；分支 `main`，跟踪 `origin/main`；基准 HEAD `8f5a32fdf5f8438023bc3865c0a3e85d74ad34e2`（2026-11-25，1.2.3 发布提交）。未 fetch，故未核验远端实时状态。
- 开始时已有工作区修改：`assets/npm-downloads.json`、`assets/npm-downloads.svg`、`assets/npm-downloads.us.svg`（`git status --porcelain=v2` 为 `.M`）；未跟踪 `artifacts/` 下 12 个文件，包括 issue5 的脚本/结果/图片与既有 release 校验文件。`lib/`、`node_modules/`、`research/` 及部分本地产物为忽略区域；没有将其视为干净环境证明。`git diff --stat`、`git diff --cached --stat` 均没有输出，不能据此否定 `git status` 报出的已有文件状态；没有读取或覆盖 `artifacts/` 中可能含私人内容的文件。
- 项目根目录无 `AGENTS.md`；`docs/` 仅有 `evidence/`，没有 `docs/tasks/INDEX.md`、编号任务目录或先前审计文件（按 Git 跟踪清单及目录检查）。`research/opencode-src/**/AGENTS.md` 属被忽略的第三方研究副本，不作为项目指令。没有可确认的任务编号或归档迁移规则。本报告采用用户给定的独立递增文件名 `AUDIT-001.md`，不建立并行任务索引，也不替代实施报告。维护规则实际位于 [TECHNICAL.md](TECHNICAL.md#L244-L258)：中英技术文档同步、独立 CHANGELOG、引用证据随包发布、重测上游常量；[docs/evidence/README.md](docs/evidence/README.md#L1-L13) 将既有实验注明为有日期的观测。
- 本轮只新增这份报告；没有 stash/reset/clean、迁移历史、改源码、触碰真实 profile、实际凭据、付费服务或生产数据。`git diff --check` 对已有已跟踪差异退出 0（不等于内容已审查）。

## 2. 项目与数据流

这是 DSH 的 `LlmAdapter` 插件，不是独立聊天服务。包入口和客户端/资源导出见 [package.json](package.json#L5-L76)，profile 注入见 [cordis.patch.yml](cordis.patch.yml#L1-L6)。宿主仍执行 agent loop、工具权限和分发；插件注册模型目录与适配器、投影输入、向 OpenCode 上游发请求、把流映射回 DSH。实际接口有 `https://models.opencode.ai/api.json` 目录、默认 `https://opencode.ai/inference/v1` 推理、设置页 `/api/opencode-bridge-{logs,proxies,context}/...` RPC；用户可配置其它 baseUrl 和 HTTP(S)/SOCKS 出口。代理密码随本地 JSON 设置明文保存，README 已提示 [README.md](README.md#L158-L164)。没有发现项目自有数据库或自有账号认证系统；RPC 的外层访问控制由宿主提供，本轮没有在真实宿主上验证它。

```text
DSH 模型选择器 ← 目录发现/更新 ← index.apply → FreeModelCatalog → models.opencode.ai/api.json
DSH agent loop → LlmAdapter (adapter) → 协议/Code Mode/思考/图片投影
               → fetchWithPool (直连或 HTTP/SOCKS) → wreq-js 可选传输或 fetch
               → OpenCode inference/v1 → SSE 文本/思考/工具批次 → DSH 执行工具
设置页 client.js ↔ DSH connection RPC ↔ 代理池/日志/上下文偏好
状态：DSH 会话投影与设置服务；插件内存目录、会话映射、出口冷却；本地代理 JSON 与轮转日志
```

| 核心模块（入口 → 输出） | 依赖与调用者 / 易变边界 | 现有测试定位 |
|---|---|---|
| [src/index.ts](src/index.ts#L111-L156)、[src/index.ts](src/index.ts#L156-L375)：`apply(ctx, config)` 注册适配器、模型发现、RPC、计时器并管理退出 | 宿主 Cordis/DSH 注入与配置；宿主调用；配置 schema 和宿主注册 API 易变；聚合多项服务但主要为组合根，不因长度单独判坏 | [tests/catalog-lifecycle.test.mjs](tests/catalog-lifecycle.test.mjs)、[tests/rpc-contract.test.mjs](tests/rpc-contract.test.mjs) |
| [src/catalog.ts](src/catalog.ts#L92-L249)：目录响应 → 免费模型快照、缓存和通知 | 由入口和适配器调用，依赖目录 JSON/代理池；上游目录 schema、时间策略易变 | [tests/catalog-refresh.test.mjs](tests/catalog-refresh.test.mjs)、[tests/catalog-lifecycle.test.mjs](tests/catalog-lifecycle.test.mjs) |
| [src/adapter.ts](src/adapter.ts#L222-L592)：DSH 消息/工具/附件 → HTTP POST → DSH 流块 | 依赖协议、目录、图片、思考、代理、传输、错误与日志；DSH 调用；协议、SSE、取消三层叠加，是主要跨层变更风险，见 F-001/F-002 | [tests/bridge-integration.test.mjs](tests/bridge-integration.test.mjs)、[tests/bridge-stream.test.mjs](tests/bridge-stream.test.mjs)、[tests/bridge-cancellation.test.mjs](tests/bridge-cancellation.test.mjs) |
| [src/opencode-protocol.ts](src/opencode-protocol.ts#L155-L180)、[src/opencode-protocol.ts](src/opencode-protocol.ts#L269-L300)、[src/opencode-protocol.ts](src/opencode-protocol.ts#L453-L561)、[src/protocol-defaults.ts](src/protocol-defaults.ts#L6)：身份头、工具别名、消息/环境块 → 线上协议 | 适配器调用；上游检测形态有日期性，工具名需双向恢复 | [tests/current-protocol.test.mjs](tests/current-protocol.test.mjs)、[tests/official-fidelity.test.mjs](tests/official-fidelity.test.mjs)、[tests/tool-name-shape.test.mjs](tests/tool-name-shape.test.mjs) |
| [src/code-mode.ts](src/code-mode.ts#L78-L169)：宿主准入工具 → `execute`/SDK 目录 | 入口创建、适配器按请求引用；依赖 PTC 运行时和工具准入，不代替 DSH 权限 | [tests/code-mode.test.mjs](tests/code-mode.test.mjs) |
| [src/image-input.ts](src/image-input.ts#L86-L146)、[src/reasoning-policy.ts](src/reasoning-policy.ts#L44-L125)：附件/会话事件 → 图片投影/安全精简证据 | 适配器使用，依赖 DSH 附件与投影接口；多模态格式和会话事件语义易变 | [tests/image-input.test.mjs](tests/image-input.test.mjs)、[tests/image-adapter.test.mjs](tests/image-adapter.test.mjs)、[tests/reasoning-policy.test.mjs](tests/reasoning-policy.test.mjs) |
| [src/proxy-pool.ts](src/proxy-pool.ts#L142-L302)、[src/proxy-pool.ts](src/proxy-pool.ts#L393-L469)、[src/proxy-service.ts](src/proxy-service.ts#L62-L185)、[src/socks-dispatcher.ts](src/socks-dispatcher.ts#L35)：出口配置 → 选路/冷却/连接和 RPC | 适配器与目录调用；HTTP 依赖 undici，SOCKS 依赖 socks，设置页访问；代理编辑与请求并发、存储失败是边界 | [tests/proxy-pool.test.mjs](tests/proxy-pool.test.mjs)、[tests/retry-integration.test.mjs](tests/retry-integration.test.mjs)、[tests/socks-network.test.mjs](tests/socks-network.test.mjs) |
| [src/bun-transport.ts](src/bun-transport.ts#L201-L243)、[src/project-identity.ts](src/project-identity.ts#L37-L74)：指纹传输和工作目录身份 | 入口创建、适配器消费；`wreq-js` 可选原生绑定、Git 元数据/进程能力易变 | [tests/bun-transport.test.mjs](tests/bun-transport.test.mjs)、[tests/project-identity.test.mjs](tests/project-identity.test.mjs) |
| [src/http-errors.ts](src/http-errors.ts#L63-L99)、[src/retry-after.ts](src/retry-after.ts#L51-L65)、[src/request-waits.ts](src/request-waits.ts#L66)：状态/等待头 → 分类；旧版冷却清理 | 适配器/入口与代理共用；上游错误形态和宿主重试策略易变 | [tests/http-errors.test.mjs](tests/http-errors.test.mjs)、[tests/request-waits.test.mjs](tests/request-waits.test.mjs) |
| [src/logger.ts](src/logger.ts#L109-L175)、[src/log-service.ts](src/log-service.ts#L35-L60)、[src/request-diagnostics.ts](src/request-diagnostics.ts#L44-L73)：摘要 → 脱敏轮转日志/RPC | 入口/适配器/页面消费；磁盘、脱敏策略与配置路径易变 | [tests/logger.test.mjs](tests/logger.test.mjs)、[tests/request-diagnostics.test.mjs](tests/request-diagnostics.test.mjs) |
| [src/context-service.ts](src/context-service.ts#L12-L70)、[client.js](client.js#L693-L853)：偏好/代理/日志 UI ↔ RPC | 宿主设置、connection、页面注入；页面不直接管理推理请求 | [tests/context-service.test.mjs](tests/context-service.test.mjs)、[tests/client-boot.test.mjs](tests/client-boot.test.mjs) |

## 3. 功能矩阵：实现、证据和限制

| 使用入口和行为 | 本轮证据级别 | 已知边界 / 文档声称 |
|---|---|---|
| DSH 中安装插件、选 OpenCode Bridge 模型；默认 `Bearer public`，无 OpenCode 账号/API Key | 代码与包元数据确认： [src/index.ts](src/index.ts#L111-L148)、[src/index.ts](src/index.ts#L330-L368)、[src/opencode-protocol.ts](src/opencode-protocol.ts#L155-L180)；安装和 GUI 未实测 | 宿主版本须兼容 peer API；`package.json` peer 范围较宽、可选声明多，不能据此推断所有版本实测可用 |
| 启动预取模型、默认 5 分钟刷新；失败保留旧目录，内容变化通知选择器 | 源码与本轮目录/生命周期离线测试通过：[src/catalog.ts](src/catalog.ts#L115-L199)、[src/index.ts](src/index.ts#L229-L245) | 使用目录 v1；宿主无 `replace` 时记录警告、选择器可能需要刷新；目录当前线上结果未查 |
| 免费路由在本步准入 `execute` 且宿主有 PTC 时启用 Code Mode；其余走直接工具声明 | [src/index.ts](src/index.ts#L266-L329)、[src/code-mode.ts](src/code-mode.ts#L78-L169)；本轮 Code Mode/工具离线测试通过 | 权限和调用仍由 DSH 执行；上游富工具门禁是 2026-11-17 观测，不是现行保证 |
| 文本/思考流、工具完整批次；工具名恢复，错误与重试分类 | [src/adapter.ts](src/adapter.ts#L439-L553)、[src/http-errors.ts](src/http-errors.ts#L63-L99)；本轮流/重试模拟测试通过 | 截断文本流误报成功见 F-001；取消延迟见 F-002；真实上游与宿主自动重试未验证 |
| 图片能力投影、额度约束；默认不精简思考，开启后只投影已完成轮次 | [src/image-input.ts](src/image-input.ts#L78-L146)、[src/reasoning-policy.ts](src/reasoning-policy.ts#L44-L125)；本轮相关离线测试通过 | 图片模型能力来自目录；真实图片上游与主机附件存储未测；本地历史不删除 |
| 设置页代理增删/全部测试/清冷却、日志查看、上下文偏好 | [client.js](client.js#L19-L25)、[src/proxy-service.ts](src/proxy-service.ts#L74-L185)、[src/index.ts](src/index.ts#L173-L203)；RPC/代理/日志模拟测试通过 | “全部测试”会访问 `/models`，并非纯本地检查；配置落盘可能失败见 F-004；真实宿主的认证/访问边界未测 |
| 指纹传输与回退、诊断日志 | [src/bun-transport.ts](src/bun-transport.ts#L201-L243)、[src/index.ts](src/index.ts#L300-L318)、[src/logger.ts](src/logger.ts#L109-L175)；摘要/日志离线测试通过 | 不能把 `wreq-js` 本地存在或历史抓包视为今日 TLS/网关一致性；开启 `dumpRequestsTo` 可原样写出敏感请求，默认未启用 [src/adapter.ts](src/adapter.ts#L684-L700) |

[README.md](README.md#L58-L87)、[TECHNICAL.md](TECHNICAL.md#L7-L12) 的门禁、TLS 与额度描述均来自带日期的旧观测；本轮没有重新发真实请求，**不声明 2026-11-29 网关可用、免费额度仍然有效或指纹仍匹配**。普通文件如何由宿主变为文本句柄、DSH 权限提示和实际 GUI 兼容性也未在宿主集成验证。

## 4. 验证记录与工程成熟度

环境：Windows / PowerShell，Node.js `v24.18.0`；调用 `pnpm --version` 报 `CommandNotFoundException`；本地 `node_modules/`、`lib/` 预先存在且被忽略，无法代表全新安装。没有安装、联网更新依赖或触碰生产资源。测试脚本 [package.json](package.json#L29-L35)；发布流程 [.github/workflows/release.yml](.github/workflows/release.yml#L34-L71)。

| 命令/范围 | 结果 | 副作用判断及解释 |
|---|---|---|
| `git status --short --untracked-files=all`、`git diff --check` | 只读状态检查；后者退出 0 | 记录了上述预存改动；不对改动内容做正确性判断 |
| `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` | 退出 0 | 不发出 JS/声明文件，仅基于**已有依赖**检查类型 |
| `node scripts/release-check.mjs --tag v1.2.3`（显式清空本进程 `GITHUB_OUTPUT`） | 退出 0：`Release validated: v1.2.3` | 仅校验版本/README pin/锁文件设置；没有读取或写入归档，不等于产物检验 |
| `node --test tests/*.test.mjs` | 退出 1；52/52 **测试文件无法启动**，均由 Node test runner 子进程 `spawn EPERM` 引起；0 项实际断言执行 | 本会话文件沙箱限制带捕获 stdio 的子进程；是环境阻断，不是 52 个业务测试失败，也不是回归证据。未通过改沙箱/关闭校验绕过 |
| `node tests/<file>.test.mjs` 逐文件直接执行 | 16 个套件共 224 项通过，退出均为 0：bridge-integration(14)、bridge-stream(4)、bridge-cancellation(3)、code-mode(11)、catalog-refresh(22)、reasoning-policy(19)、image-input(28)、proxy-pool(11)、logger(13)、request-diagnostics(11)、official-fidelity(6)、catalog-lifecycle(9)、rpc-contract(4)、context-service(11)、retry-integration(28)、image-adapter(30) | 逐文件直接运行避开测试**运行器**的子进程捕获；属于选定离线子集，不能称全量通过；不代表真实上游或真实宿主。其余测试未用其它方法继续重试沙箱边界 |
| `pnpm install --frozen-lockfile`、`pnpm build`/`pack`、活体 `tests/*-live.mjs --run`、正式发布/安装 | 未运行 | pnpm 命令不可用，安装涉及网络/生命周期；build 先执行 [scripts/clean.mjs](scripts/clean.mjs#L15-L35) 清理现有被忽略 `lib/` 中孤儿产物，违背现场保护；pack 的 prepack 也构建；活体探针消耗真实限额/外部网络，需要另行授权。未在无污染隔离工作区构建 |

项目的 `pnpm-lock.yaml` 为 v9 且依赖版本固定在锁文件，[.npmrc](.npmrc#L1) 与 [pnpm-workspace.yaml](pnpm-workspace.yaml#L1-L4) 将 `autoInstallPeers` 固定为 false；但 [package.json](package.json#L1-L11) 未指定 `packageManager` 版本，CI 自己固定 pnpm `11.28.5`、Node 24，[.github/workflows/release.yml](.github/workflows/release.yml#L28-L50)。tag 才触发 release 检查；没有发现普通 PR/push 的持续测试门禁。CI 对 tag 做 frozen 安装、构建、离线测试、单包校验和与逐文件校验，但未在本机独立复现；仅创建 GitHub Release，未发布 npm，[.github/workflows/release.yml](.github/workflows/release.yml#L74-L133)。仓库没有根级贡献/安全政策说明；已有 README 安装、排查和脱敏提醒，以及技术文档/实验记录。分发规范的源码校验逻辑见 [scripts/release-check.mjs](scripts/release-check.mjs#L42-L80)，实际 npm 包及当前忽略的本地 `.tgz` **未经本轮验证**。

## 5. 发现（唯一 ID、分级和处置边界）

**F-001｜已确认缺陷｜高，P1｜纯文本 SSE 意外 EOF 可被当作成功。** [src/adapter.ts](src/adapter.ts#L439-L553) 仅当缓冲了工具且 `finishReason !== 'tool_calls'` 才失败；无工具、无 `finish_reason`、无 `[DONE]` 的流自然结束后落到 `kind:'stop'`。[src/adapter.ts](src/adapter.ts#L657-L681) 在 reader `done` 时直接退出。离线 mock fetch 输入单条 `data: {"choices":[{"delta":{"content":"partial"}}]}` 后 EOF，不带终止事件，观察结果为文本 `partial`、终态 `{"kind":"stop"}`；既有 [tests/bridge-stream.test.mjs](tests/bridge-stream.test.mjs#L20-L46) 的 helper 始终附 `[DONE]`，无终止原因测试只覆盖工具调用。条件是上游/代理提前正常关闭 SSE 或产生截断响应；实际影响为不完整答案可能被 DSH 当成功完成并进入历史。根因是未验证终止标记而用默认 stop 兜底；建议先建立文本/思考 EOF、DONE、finish_reason 的组合验收，再在协议明确允许的终止条件之外返回流错误，不自动重放已输出内容。估计小到中（1–2 天，含测试及兼容性确认）；验证为加入离线截断、完整流、空流、工具批次回归，真实上游终止形态另行确认。未改代码。

**F-002｜已确认本地取消路径缺口；真实网络影响为风险假设｜中，P1｜在途请求/读流不会及时响应取消。** [src/bun-transport.ts](src/bun-transport.ts#L219-L237) 明确不向 `wreq.fetch` 传 `AbortSignal`；[src/proxy-pool.ts](src/proxy-pool.ts#L393-L440) 等待传输结果后才检查；[src/adapter.ts](src/adapter.ts#L657-L681) 的 `reader.read()` 没有 abort race/cancel。无网络的 mock transport 在 20ms 取消、180ms 后返回时，约 206ms 才给 `aborted`；body 已返回但阻塞读取时约 193ms 才响应。[tests/bridge-cancellation.test.mjs](tests/bridge-cancellation.test.mjs#L20-L51) 测试的是已缓冲/预先取消，不覆盖阻塞 I/O。实际影响可能是用户停止后仍占连接/等待到超时（默认配置 600000ms），真实 wreq 的可取消能力和宿主观测未测。根因是传输接口不支持/未桥接取消与 SSE reader 无竞态取消；建议围绕 transport 生命周期定义终止策略，给 body reader 增加取消/超时并验证无悬空连接，不能假定单纯传 signal 就被 wreq 支持。估计中（2–4 天，含流和代理连接资源回收测试）；验证为离线在途 fetch/read/unload 取消时延测试及授权后的真实环境观察。

**F-003｜工程门禁缺口｜中，P2｜仅发布 tag 执行质量门禁。** [.github/workflows/release.yml](.github/workflows/release.yml#L3-L8) 仅 `push.tags.v*` 触发；另一个 [.github/workflows/downloads.yml](.github/workflows/downloads.yml#L3-L7) 是统计定时/手动任务，不跑测试。结果是 PR 或普通 push 的行为退化可在打 tag 前未被自动发现；已有发布 tag 门禁降低了实际发布风险，不应误写成“没有 CI”。建议在决定贡献流程后增加无发布权限的普通变更 typecheck/构建/离线测试门禁，并保留 tag 产物验证。估计小（半天到 1 天）；验证为 PR/push CI 的实际成功/失败演练。是否要求 PR 必须绿由维护者确认。

**F-004｜已确认条件风险｜低，P3｜代理编辑即时生效不等于成功持久化。** [src/proxy-service.ts](src/proxy-service.ts#L92-L128) 先改内存池再写本地 JSON，失败返回 `saved:false`；[README.md](README.md#L148-L152) 的“增删条目会立即保存”没有说明失败路径，而 [client.js](client.js#L143-L146) 已有失败提示。磁盘只读/满盘时下次重启可能恢复旧列表；这是已实现的受控失败分支，**非已证实静默数据丢失**。建议限定 README 文案，并讨论失败时保持内存变化还是回滚；估计小（半天），用模拟不可写存储、观察 UI/重启状态验证。

**F-005｜文档事实不符｜低，P3｜“不新增 exec/spawn”口径太绝对。** [TECHNICAL.md](TECHNICAL.md#L189-L193) 声称“不新增 `exec`/`spawn`”，但 [src/project-identity.ts](src/project-identity.ts#L51-L60) 在推导 Git remote 时使用 `execFileSync('git', ['-C', directory, 'config', ...])`，入口 [src/index.ts](src/index.ts#L205-L215) 可触发。这里参数不是用户命令，且捕获异常回退，不据此判定命令注入；问题是安全/运行时说明误导。建议文档准确说明固定 Git 子进程、最长 5 秒和沙箱不可用时的回退；估计很小；以静态对照加无 Git 环境测试验证。

**F-006｜文档精度｜低，P3｜工具锚点与 `/models` 的适用范围不明确。** [TECHNICAL.md](TECHNICAL.md#L20-L36)、[TECHNICAL.md](TECHNICAL.md#L105-L108)、[README.md](README.md#L19-L23) 容易读成“仅零工具补占位”，而 [src/opencode-protocol.ts](src/opencode-protocol.ts#L290-L300) 对非空但全不被识别的名称也补 `read` 锚点；[TECHNICAL.md](TECHNICAL.md#L132-L141) 的“不再探测 `/models`”只指自动模型发现，手动 [src/proxy-service.ts](src/proxy-service.ts#L131-L169) `test()` 仍请求 `/models`。影响维护者排查而非已证实业务失败；建议只修正范围措辞，估计很小；由协议/代理测试和文档复核验证。

**F-007｜已确认条件敏感信息泄露｜中，P2｜自定义 baseUrl 的 URL userinfo 会进入日志。** [src/index.ts](src/index.ts#L156-L171) 启动时把整个 `config.baseUrl` 放入 `logger.info`；[src/logger.ts](src/logger.ts#L128-L129)、[src/logger.ts](src/logger.ts#L158-L175) 仅替换显式 `apiKey`、Bearer 与 token 形状，不剥 URL 中任意用户名/密码，日志还镜像至控制台。离线调用 `PluginLogger.prototype.redact`，使用纯虚构 `https://demo:safe-placeholder@example.invalid/inference/v1`，结果布尔值 `DUMMY_URL_USERINFO_RETAINED=true`；没有读取真实凭据。条件是用户把带 `user:pass@` 的自定义基址配进插件，**并把日志级别开到 `info` 或 `debug`**（默认 `warn` 不记录此条）；默认基址无凭据，且上游是否接受此 URL 不影响日志脱敏缺口结论。实际影响为本地诊断日志/控制台可包含该字符串，分享日志时可能外泄。根因是把原始 URL 当元数据、脱敏器只识别特定 token 形状；建议在日志调用点输出去 userinfo 的 origin/安全摘要，并对带 userinfo 的 URL 增补泄漏回归测试。估计小（半天到 1 天）；验证默认和自定义基址的文件/console mirror 均无虚构密码，也不写入真正凭据。

**条件与暂不定性项：**`dumpRequestsTo` 可原样写全部请求和正文，[src/adapter.ts](src/adapter.ts#L684-L700)，默认关闭且代码注释明确警告；这是高敏诊断的配置风险，不作为默认泄密缺陷。代理口令在本地明文为明确披露的设计边界，[README.md](README.md#L158-L164)；是否需密钥库存储属于单独需求。工具名跨轮次一致性也待网关确认：声明时 [src/opencode-protocol.ts](src/opencode-protocol.ts#L282-L288) 将 `web_search` 化成 `websearch`，历史消息 [src/opencode-protocol.ts](src/opencode-protocol.ts#L453-L561) 可能仍回放旧名；离线模拟观察声明 `websearch`、历史 `web_search`，但上游是否拒绝未知，暂不列已确认故障。宿主 RPC 鉴权、`wreq-js` 真正 abort/连接回收、代理 TLS 指纹和当前上游接受率均待授权环境验证；不推断已经存在漏洞。没有把 TODO 或旧实验的一次失败直接当作当前缺陷。

## 6. 未知与分阶段建议

1. **优先决策：**是否授权后续任务修 F-001 和 F-002（建议 P1），以及条件成立时优先处理 F-007 的日志凭据风险；首先冻结上游合法的 SSE 终止形态，增补离线在途取消与异常 EOF 的行为基线，再小改、单独审查。本轮都不修；拒绝截断同时要避免把合法的无 `[DONE]` 网关流误判，须先验证兼容条件。
2. **再建工程门禁：**确认团队的分支/PR 规则及 Node/pnpm 支持范围，给 PR/push 加无发布权限的检查；在干净、授权的隔离工作区执行 frozen install、build、完整离线测试和 pack/归档核验。不要在此含已有工作与忽略产物的工作区运行清理脚本。F-003 不应扩大成自动 npm 发布需求。
3. **维护信息：**若确认变更任务，分别澄清 F-004 至 F-006 的中英文文档，并更新现有 CHANGELOG 约定；本审计不直接修改业务文档。核对实际 GitHub Release 与 npm 分发的人工步骤。外部协议常量需重新采样，不能只把 2026-11-17 证据外推到今天。
4. **暂不推进：**不建议基于文件长度或“无数据库”凭空重构 `adapter`/入口，不因离线 runner 的 `EPERM` 修改项目测试，也不在未经授权时跑 live probes、操作真实账号/代理、迁移任务目录或发布版本。旧证据能说明历史行为，不能代替当前活体验收。

**结论：**已有明确的插件分层和离线回归覆盖；本轮验证了类型、元数据与 224 项选定离线断言，确认一个文本流截断误报成功的逻辑缺陷及一个取消响应缺口。完整干净安装/构建/全量离线 runner、真实 DSH 安装与上游服务都尚未验证。按上述优先级决定后续工作，本报告本身不授权任何修改或发布。
