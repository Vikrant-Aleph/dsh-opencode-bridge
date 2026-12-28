# IMPLEMENTATION-001 标题门控按会话主请求 provider 收窄

- 任务：T-0016。候选：C1。基准：`main@a6ee4ca5321c03c35e046db4873bb1ad54f1831c`。
- 对应规格/方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。记录时间：2026-12-28 22:05（Asia/Singapore）。
- 范围：`src/title-gate.ts`、`src/index.ts`、`tests/title-gate.test.mjs`、双语 README/TECHNICAL/CHANGELOG；任务记录是过程文档，不计入候选指纹。未提交，未推送，未安装 profile。

## 实际改动

1. [title-gate.ts](../../../src/title-gate.ts)：新增 `RequestHeaderLike`、`SessionEventLike`、`TurnState.primaryProvider` 和 `providerOf()`。`createTitleTurnGate(ctx, logger, primaryProviders)` 建立配置 provider 集合；监听 `request/header` 更新最新主路由；`wait()` 先尝试 `session.requestHeader()`，不可用或未给出 provider 时回退到实时事件，再回退到 mid-turn 日志快照（同时恢复 turn 边界与 provider）。只有确认主请求 provider 属于本插件才等待轮次完成；其他或未知路由立即返回 `true`。原有注册先于等待、失败/取消/阻塞/max-tokens 返回 false、无运行轮次放行、dispose 等语义未改。
2. [index.ts](../../../src/index.ts)：在创建 `titleGate` 前计算 `providers`（空配置回落 `opencode-bridge`），将其传给 `createTitleTurnGate`，移除后续重复声明。
3. [title-gate.test.mjs](../../../tests/title-gate.test.mjs)：会话夹具提供主请求头；保留桥接会话的等待、失败跳过、取消、无运行轮次、mid-turn 恢复、释放等测试；新增非桥接主模型、当前 header 覆盖旧事件、配置 provider 列表、`request/header` 事件回退、未知主路由 4 个作用域测试。
4. 双语 README、TECHNICAL 与 CHANGELOG 的未发布小节说明新的作用域与回退行为。

## 兼容性与边界

- 本仓库类型、DSH 0.2.2 `dsh-session` 类型与本机 DSH 0.4.0-rc.1 `dsh-session`/`dsh-session-title` 源码都提供 `requestHeader()` 与 `request/header` 事件；未依赖 0.4 独有 API。
- 无主请求路由信息时选择放行（不延后），避免无法判定时重新影响其他会话；这会让旧宿主缺少路由 API 且无法观察事件时失去标题延后，而不是造成跨会话延迟。
- 不改 DSH 的共享辅助模型选择、标题服务、其他 adapter、RPC、服务端或配置。
- `lib/` 是忽略的本地构建产物，未覆盖工作区 `lib/`；隔离构建已清理。

## 候选文件指纹（SHA-256）

| 文件 | SHA-256 |
|---|---|
| `src/title-gate.ts` | `f5d0d32481c9f0d3d4f6dbd5b8225e03ac9e5176ff0c3b8d0b9edffa645aba82` |
| `src/index.ts` | `3963e39904990e8af0426e7162c8b5c12c9a21c32b4a59db0f87971a32393174` |
| `tests/title-gate.test.mjs` | `9ce499237355d47c2c0dc3a0df640c1bfbefae40cf76054c987bfca304cbc1d9` |
| `README.md` | `cad63a678827d8a8823ddf0f054448b93f31f71f4b6b317b6ca9813451456ba6` |
| `README.us.md` | `48a0087ccef42fb2ad7f8d5ce677ee19001e484e11927adf7f8c4b1e2f97ae76` |
| `TECHNICAL.md` | `8f8b76cc54fb358eb97d32aa03f368295548c9a9c22ea99b1be50f479b5dcda8` |
| `TECHNICAL.us.md` | `535453f2535158f9eeed18a8f6e4e4435d260edc207e95bd6e18d460655abf` |
| `CHANGELOG.md` | `441d142eb26064b727d9ba98da9fa00f46c45fe8656014c960f117891f09028f` |
| `CHANGELOG.us.md` | `b26a0f4d90b7604703b71536ecb44299690f37a1022c888040082ade14db793f` |

## 验收结果

| 验收项 | 结果 | 证据 |
|---|---|---|
| REQ-001 / AC-001：仅配置 provider 受门控，其他主模型/未知路由立即放行 | 通过 | 旧 `lib` 红灯 4 fail；新实现定向全绿；见 [PROGRESS](PROGRESS.md)。 |
| REQ-002 / AC-001、AC-004：桥接会话既有等待与释放行为保持 | 通过 | 既有标题门控相关断言与 adapter title-deferral 测试全通过。 |
| REQ-003 / AC-002、AC-003：header/事件/快照回退与 header 优先 | 通过 | 新增用例覆盖 requestHeader 优先、事件回退、日志恢复。 |
| REQ-004 / AC-004：测试、类型检查、构建与说明 | 通过 | 隔离构建 clean/tsc exit 0；定向 16 pass；全量 626 tests，625 pass / 0 fail / 1 skipped；`git diff --check` 见 PROGRESS 最终复核。 |

## 审查重点

- `requestHeader()` 读取失败、缺方法或无 provider 时的 fail-open 语义是否符合“只影响桥接主模型会话”。
- `request/header` 事件与快照扫描是否可能用旧 provider 覆盖当前 header；代码优先当前 header，事件/快照只在缺省时生效。
- 配置 `providers` 多路由时是否全部纳入；测试覆盖自定义 provider 列表。
- 工作区只保留本任务候选与记录；locale 修复已提交推送且不在本次修改范围。
