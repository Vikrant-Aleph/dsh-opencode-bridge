# IMPLEMENTATION-001 可选 PTC 执行器容错加载

- 任务：T-0007。候选：C1。对应规格 / 方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。
- 基准：`main`，HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a`。候选未提交、未暂存，工作区 `D:\project\opencode-free-model-dsh`。
- 撰写日期：2026-12-13（Asia/Shanghai）。状态：实施与自检完成，未独立审查。

## 问题与证据

Issue #6 报告 DSH 0.2.3-alpha.4 + `dsh-opencode-bridge@1.3.1` 下插件未激活（`fiberPhase: null`），模型列表为空，日志反复出现 `ERR_MODULE_NOT_FOUND: Cannot find package '@deepseek-ai/dsh-tool-executor-ptc' imported from ...\lib\code-mode.js`。

本机可独立核实的证据：

| 证据 | 内容 |
|---|---|
| 已安装宿主 | DSH Desktop `0.2.2-rc.5`（从 `app.asar` 根 `package.json` 读出），捆绑 `@deepseek-ai/dsh-tool-executor-ptc@0.2.2-rc.5` 与 `dsh-ptc-runtime@0.2.2-rc.5`，没有 `dsh-tool-registry-ptc`。 |
| 本机插件 | 桌面 profile 安装的是 `dsh-opencode-bridge@1.3.0`；桥接诊断日志持续写入，说明该包存在时插件正常加载。 |
| 上游版本切换 | npm `@deepseek-ai/dsh-base@0.2.2-rc.5`、`0.2.3-alpha.1`、`0.2.3-alpha.2` 依赖 `dsh-tool-executor-ptc`；`0.2.3-alpha.3`、`0.2.3-alpha.4`、`0.3.0-rc.1` 改为依赖 `dsh-tool-registry-ptc`。 |
| 包生命周期 | `dsh-tool-executor-ptc` 的已发布版本止于 `0.2.3-alpha.2`；`dsh-tool-registry-ptc` 从 `0.2.3-alpha.3` 开始发布。 |
| 复现 | 阻断该包解析后导入修复前构建的 `lib/index.js`，失败信息与 Issue 日志同类，来源同为 `lib/code-mode.js`。 |

结论：直接错误是顶层静态导入在模块求值时抛错；根本原因是插件把一个随宿主版本消失的可选 peer 当成加载期硬依赖。安装期因为它是 optional peer 不报错，问题被推迟到运行时。

未确认项：本机没有 DSH 0.2.3-alpha.4，未在该宿主上实测；`dsh-tool-registry-ptc` 的迁移可行性只读到其 README 与类型声明，未做实现验证。

## 实际改动

| 文件 | 改动 | 原因 |
|---|---|---|
| `src/code-mode.ts` | `@deepseek-ai/dsh-tool-executor-ptc` 由静态值导入改为类型导入加模块级 `await import()`；导入失败只保存错误。新增 `describePtcLoadError`。`createCodeMode` 在运行时检查后增加执行器可用性检查，缺失时 `warn` 并返回 `undefined`。`renderCatalog` 改用已加载模块命名空间。 | 修复加载路径；保留有包时的原有行为。 |
| `tests/code-mode-optional-ptc.test.mjs` | 新增两条回归测试：阻断包时插件可导入并降级；依赖完整时仍注册 `execute` 且 provider 过滤正确。 | 固定可观察行为，防止静态导入回归。 |
| `tests/helpers/block-ptc-hooks.mjs` | 新增 Node 解析钩子，只让该包不可解析。 | 无需第二套 DSH 安装即可模拟 0.2.3-alpha.3+。 |
| `tests/helpers/import-without-ptc.mjs` | 新增子进程驱动，输出单行 JSON。 | 让测试断言行为，而不是控制台格式。 |
| `TECHNICAL.md` / `TECHNICAL.us.md` | 回退条件补上“执行器包缺失”，记录 0.2.3-alpha.3 起的包替换与 Code Mode 关闭。 | 文档与真实行为一致。 |
| `README.md` / `README.us.md` | 重要说明增加 Code Mode 与 DSH 版本的已知限制。 | 用户需要知道哪些版本上免费模型会退回直接声明。 |
| `CHANGELOG.md` / `CHANGELOG.us.md` | 未发布小节记录修复与剩余限制。 | 项目约定。 |
| `docs/tasks/INDEX.md`、本任务目录 | 登记 T-0007 与实施证据。 | 任务持久化。 |

`package.json`、`src/index.ts`、适配器、配置 schema、权限与沙箱代码均未改动。`AGENTS.md` 的未提交修改是用户原有改动，未触碰。

## 行为差异

- 宿主提供执行器包：与 1.3.1 相同。模块加载时多一次动态导入，工具注册、SDK 渲染和嵌套派发不变。
- 宿主不提供执行器包：修复前整个插件导入失败；修复后插件加载，`createCodeMode` 返回 `undefined`，适配器退回直接声明，日志一条 `warn`。
- 宿主没有 PTC 运行时：仍走原有 `info` 分支，不新增 `warn`。

## 兼容性与回退

- 公共契约不变：可选 peer 列表、版本范围、配置项、线上 `execute` 形状、结果渲染都保持原样。
- 不新增依赖；不改锁文件。
- 顶层 `await import()` 依赖宿主以 ESM 加载插件。DSH 当前用 ESM 动态导入；Issue 的解析错误也来自 ESM。未在 0.2.3-alpha.4 宿主上实测，是主要剩余风险。
- 回退：还原 `src/code-mode.ts`、删除新增测试与钩子、撤销文档条目。回退后 Issue #6 的加载失败重现。

## 验收结果

| AC | 结果 | 证据 |
|---|---|---|
| AC-001 包缺失时插件可导入并降级 | 通过 | 新增测试第 1 条；子进程输出 `IMPORT_OK exports: 46`、`HANDLE: undefined`、`WARN: ERR_MODULE_NOT_FOUND` |
| AC-002 依赖完整时行为不变 | 通过 | 新增测试第 2 条；`execute` 注册一次，`when` 对 `opencode-bridge` 为真、对其他为假 |
| AC-003 修复前失败、修复后通过 | 通过 | 同一测试在修复前构建上失败于 `ERR_MODULE_NOT_FOUND`（来自 `lib/code-mode.js`），修复后 2/2 通过 |
| AC-004 类型检查、构建、测试不回归 | 通过 | 见下节命令与结果 |
| AC-005 文档如实同步 | 通过 | 中英文 README、TECHNICAL、CHANGELOG 均已更新；文档守卫测试在全量测试中通过 |

## 命令与结果

环境：Windows 11 x64；Node `v24.21.0`；pnpm `11.28.5`；依赖按 `pnpm-lock.yaml` 安装。

| 命令 | 结果 |
|---|---|
| `pnpm install --frozen-lockfile` | 通过，锁定依赖安装完成 |
| `pnpm typecheck`（修复前基线） | 通过 |
| `pnpm build`（修复前基线） | 通过 |
| `pnpm test`（修复前基线） | 576 项：575 pass，1 skip，0 fail |
| `pnpm typecheck`（修复后） | 通过，exit 0 |
| `pnpm build`（修复后） | 通过，exit 0；`clean: no orphaned build artifacts` |
| `pnpm test`（修复后，文档更新后复跑） | 578 项：577 pass，1 skip，0 fail；exit 0 |
| `node --test tests/code-mode-optional-ptc.test.mjs` | 2/2 通过 |
| `pnpm pack --pack-destination <隔离目录>` | 通过，exit 0；包内含 `package/lib/code-mode.js`，不含 `tests/` 与任务记录 |

修复前后对照使用本地 `lib/` 备份替换构建产物，未切换分支、未改锁文件。新增测试在修复前构建上失败 1/2，失败断言为 `ERR_MODULE_NOT_FOUND ... lib/code-mode.js`；换回修复后构建后 2/2 通过。

## 未验证与剩余风险

- 未在真实 DSH 0.2.3-alpha.4 上加载本候选；只通过解析钩子模拟包缺失。顶层 await 的宿主加载兼容性未实测。
- Code Mode 在 0.2.3-alpha.3+ 仍不可用，免费模型退回直接声明后可能被上游以工具数量或 schema 拒绝；完整迁移未实施。
- 未做独立审查、未提交、未推送、未发布，也未安装到桌面 profile。
- 未重新运行真实上游请求；本次改动不涉及传输与上游协议。

## 审查重点

1. 可选导入失败是否真的只影响 Code Mode，而不改变插件注册顺序或生命周期。
2. 顶层 await 是否有更稳妥的替代，是否需要调整 Node 版本声明。
3. 降级条件是否应该区分“包不存在”和其他导入错误。
4. 文档中关于 0.2.3-alpha.3+ 的表述是否与后续迁移计划一致。

## 候选指纹

SHA-256（修复与文档更新后）：

```text
eff11301e5eaa93cf1c686acbd39cef2edd90acd505c7266f66e9e986b8b8276  src/code-mode.ts
833e766d84eaa956ec2d37ac02c75bfb47225dc684419f8c9ec97c8f80a67a6f  tests/code-mode-optional-ptc.test.mjs
d7b30dd9fefef0182b12f727840b72e5e4294fc5ad48e867d48ff5d1858fe16d  tests/helpers/block-ptc-hooks.mjs
a7cfee7c3f142f904d965b867fdcf0af40561e20a91801cdeb12347f09f006c0  tests/helpers/import-without-ptc.mjs
f416d872a05618003191122d7e715916ce56989cbbe5fdb3c385dc5c104e86a1  README.md
5bae8d83a9b48792f0bd244cb6c83095f7a367d5a4fe52674b66aa01ba9e37ed  README.us.md
ac2d6ee61f00d0a10af1cde3f51c683b1dcf9105ef662daa368ac6ef2e3b37fb  TECHNICAL.md
6fdc3dbf27d2f76a3489d7e95fb9714f3af7c7edb983c00d276077b121a3ff42  TECHNICAL.us.md
a19408793c9b481933ce515dfe8f5b45e643690a8692b11ebfde76d5a81781de  CHANGELOG.md
8e34120515a66d4dc813f7f066a401b8789d9a3763a08488d5573ba2b076bc9e  CHANGELOG.us.md
973f9cd29cdaf2ab1818893f9cf3fc3f7a00f2016c4167843b821b85a58eb306  docs/tasks/INDEX.md
```

任务记录文件（`TASK.md`、`SPEC-001.md`、`PLAN-001.md`、`PROGRESS.md`、`DECISIONS.md`、本报告）随记录更新，不列入指纹；`AGENTS.md` 是用户原有未提交改动，不属于本候选。
