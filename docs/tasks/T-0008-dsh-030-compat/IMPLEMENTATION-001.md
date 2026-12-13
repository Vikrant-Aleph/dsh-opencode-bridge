# IMPLEMENTATION-001 按 Agent 启用 Code Mode 的离线原型

- T-0008，候选 C2；日期 2026-12-13（Asia/Singapore）；[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。
- 基准 `main` / HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a`，叠加 T-0007 与先前 C1。候选未提交、未暂存、未安装或发布。原有 `AGENTS.md` 差异不属于候选。

## 问题与改动

0.3.0-rc.1 已移除旧的按步骤 `register(tool, { when })` 和执行上下文中的 `toolSet`。C1 为避免全局暴露 `execute`，在这类宿主上关闭 Code Mode；用户能选模型，但一次请求收到 `FREE_USAGE_LIMIT`。历史离线之外的对照表明工具声明形态可以影响结果，不能据此判定截图里那次 429 的唯一原因。

- [scoped-code-mode.ts](../../../src/scoped-code-mode.ts)：依宿主的 `tool-registry-roots` 升级指南，组合 `AgentToolRegistry` 和具名 `PtcToolRegistry`，不挂载新的根。跟踪已提交的模型选择；工具只加入桥接 provider 对应的普通 Agent。用宿主 `ToolStep` 生成 SDK、固定可调用绑定；嵌套分发前再次校验实时定义。已有 PTC 根保持原样；根的查询失败只关闭对应 Agent 的 Code Mode，不否决宿主切换。
- [code-mode.ts](../../../src/code-mode.ts)、[adapter.ts](../../../src/adapter.ts)：以能力区分新旧宿主，保留旧名称、描述和两字段输入；新版适配器不重复拼接 SDK。修正旧分支透传 `register` 时丢失方法接收者的问题。缺少可选模块依旧回退到直接声明。
- [scoped-code-mode-host.mjs](../../../tests/scoped-code-mode-host.mjs)：启动隔离的 Cordis 4.2.0、SystemPrompt、ToolsService 与 PTC 注册表。模型、程序 runtime、Agent 选择事件及磁盘输入由夹具提供；不会执行用户脚本，也不联系 OpenCode。
- C2 保留 C1 的图片目标双字段兼容、T-0007 容错与各自的回归，不改包清单、锁文件或预设。项目对外版本和本机已装 C1 均未变。

## 自检

Windows x64，Node `24.21.0`、pnpm `11.28.5`。构建与测试产物均在隔离目录；无真实上游请求。

| 项目 | 结果 |
|---|---|
| AC-001 / AC-002：初始 Agent、后加入的 Agent、其他 provider 的子 Agent、切入/切出、根切换、销毁、卸载 | 通过。普通 Agent 首步可见；子 Agent 不继承开关；现有 PTC 根不变，独立调用无有效步骤被拒。 |
| AC-003：真实宿主作用域限制与嵌套 guard、撤回或替换工具、拒绝额外参数、程序内切换 provider | 通过。被拒工具没有执行；已捕获步骤不纳入后注册的工具；切出后未启动的嵌套调用被拒。 |
| AC-004：控制同步点下两个 Agent 同时执行，及合成 SSE 请求 | 通过。绑定不串线；工具声明包含原有两字段 `execute`，且 SDK 只出现一次；同名非桥接工具未触发 Code Mode。 |
| AC-005：旧版 `pnpm install --offline --frozen-lockfile`、`pnpm typecheck`、`pnpm build`、`pnpm test` | 通过：579 项，578 pass、1 skip、0 fail。未改既有测试断言以换取通过。 |
| AC-005：新版 `node node_modules/typescript/bin/tsc -p tsconfig.json`、`node --test tests/scoped-code-mode-host.mjs` | C2 编译成功，集成测试 1/1（多个断言）；用此前已装 C1 的只读构建副本跑同一测试，因没有 scoped handle 失败（预期）。 |
| 新版入口导入 | 在相同隔离目录拦截旧执行器解析后动态导入 `lib/index.js`，通过；未执行插件的 `apply`、未启动目录刷新。 |
| 旧版注册与本地打包 | 旧版注册依赖的 `this` 及 provider 条件通过合成调用核对；隔离目录运行 `pnpm pack` 成功，包含 `lib/scoped-code-mode.js`，未打入测试或任务记录。未安装 tarball。 |

新版夹具复跑：从仓库复制 `src/`、`tsconfig.json`、专项测试及 `tests/helpers/block-ptc-hooks.mjs` 至独立 ESM 目录。依赖使用项目清单的运行时依赖和 TS 工具链；`@deepseek-ai/dsh-*` 的开发依赖改用 `0.3.0-rc.1`（旧执行器仅为编译保留 `0.2.3-alpha.2`），另加 `@deepseek-ai/dsh-tool-registry-ptc@0.3.0-rc.1`、Cordis `4.2.0`、Schemastery `3.20.0`。本机复跑用已缓存包和本地 tarball 安装；测试用解析钩子阻断旧执行器，不从它取得运行时实现。

## 未验证与审查重点

- Desktop 加载器、实际 Node PTC 沙箱工作者和真实上游响应未在 C2 上实测。已核对安装包的 PTC worker 用 `AsyncLocalStorage.bind` 把每个程序的本地作用域带入进程回调，仍需运行测试确认。现有 429 是否消失待后续确认。
- 0.3.0-rc.1 PTC 状态丢失提醒的可见性判断比较原始程序定义；C2 出于输入约束包装了该定义，提醒可能不出现。隔离 runtime 不保留状态，未验证。连同真实取消、审批弹窗和远程执行宿主边界，在考虑安装或发布前复验。默认沿用本机执行，不替其他预设扩大权限。
- 审查重点：宿主捕获声明的时序、模型切换期间已接受与未接受调用的区分、工具撤回、无 Agent 调用与非桥接 Agent 隔离，以及作用域回收。验证结果不等于验收或发布授权。

## 候选指纹

C2 新改或新增，以及继承的运行时代码和专项验证文件（SHA-256；工作区换行形式）。文档记录不计入代码指纹。

```text
87fb00d6744f897fbc96d2e4b430a06db6d2e7095748bb35f88407d4a39086e1  src/adapter.ts
8f7bc30fa8c0b8e83c1f0ba96e152f93a8445c44f023f3d6ad90d457a3bffb09  src/code-mode.ts
0a6dd8eb302d61f55ae4ccbe4216b334c9a38a5c51dce7e7882c24827b010368  src/scoped-code-mode.ts
6b10d6a660f3b33c94450d692b23aff19e0349a321b5de7feecf07548c49a98c  tests/scoped-code-mode-host.mjs
2f5d4eac915213f1498de50c24695c1bdbf9f1f918fdb1b2aef0db17b3d3e888  src/image-input.ts
f1d25a99e07b450df290e5ac3d98096821d8fa0cde04013ef238d99bf235bf68  tests/image-input.test.mjs
cf5f0cdc3881e460702e32000012d0de1dbb2d153f9e799120ab79adddf3f27c  tests/code-mode.test.mjs
833e766d84eaa956ec2d37ac02c75bfb47225dc684419f8c9ec97c8f80a67a6f  tests/code-mode-optional-ptc.test.mjs
d7b30dd9fefef0182b12f727840b72e5e4294fc5ad48e867d48ff5d1858fe16d  tests/helpers/block-ptc-hooks.mjs
a7cfee7c3f142f904d965b867fdcf0af40561e20a91801cdeb12347f09f006c0  tests/helpers/import-without-ptc.mjs
```
