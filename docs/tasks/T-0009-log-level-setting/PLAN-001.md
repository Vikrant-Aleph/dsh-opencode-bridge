# PLAN-001 让日志级别选择调用运行时调级并同步实际状态

- 任务：T-0009。版本：001。对应生效规格：[SPEC-001](SPEC-001.md)。状态：`APPROVED`（随用户 2026-12-17 直接指令生效）。
- 基准：HEAD `2b70c81e9e07ec80b355d81d0a2c22d7214d545a`，候选 C1。

## 影响与边界

改动集中在 `client.js` 的日志面板状态、读取与调级流程、下拉框绑定和 en/zh 文案；新增行为测试 `tests/log-level-settings.test.mjs`。README、TECHNICAL 的中英版本与 CHANGELOG 同步说明。服务端 `src/logger.ts`、`src/log-service.ts` 和 RPC 契约不改；`lib/`、已安装 profile 和用户原有 `AGENTS.md` 改动不改。

## 方案

- W-001：把 `LEVELS` 补齐为五级并加已知级别判断；日志面板用 state 驱动选择器，用 ref 保存最新值供异步回调读取。对应 REQ-001、REQ-002。
- W-002：`load` 不依赖 `level` state，读取当前值；收到回包后采纳 `value.level`，若与本次请求过滤不同，按报告级别重读一次；挂载、Refresh 和调级后的重读走同一路径。对应 REQ-002。
- W-003：新增 `changeLevel`：忙碌时忽略；调用已有 `${RPC_NAMESPACE}/level`；只有 `ok` 且返回已知 `value.level` 时才更新选择器并静默重读；失败或异常保留原级别并显示本地化错误。下拉框绑定该处理，并加忙碌或不可用时的禁用状态及提示关联。对应 REQ-001、REQ-003。
- W-004：更新 en/zh 文案（`level`、`levelHint`、`levelFailed`），说明运行时生效、重启恢复配置。README 和 TECHNICAL 两语补充相同语义，CHANGELOG 写入未发布修复。对应 REQ-004。
- W-005：新增 `tests/log-level-settings.test.mjs`，用真实 `PluginLogger`、`LogService`、`registerLogAccess` 与 POST 路由驱动 `client.js` 的 `LogPanel`，覆盖调级记录、初始级别与 `off`、失败回退、外部改级后的 Refresh、`off` 停写。对应 AC-001 至 AC-005。

## 依赖与顺序

先确认服务端已有运行时调级与回包字段，再写失败的行为测试（先红），然后改客户端与文案，跑定向与全量回归，最后同步文档与记录。测试不依赖真实网络、凭据或桌面 profile。

## 验证

- 修复前：`node --test tests/log-level-settings.test.mjs`，5 fail。
- 修复后：同命令 5 pass；`tests/logger.test.mjs`、`tests/rpc-contract.test.mjs`、`tests/client-boot.test.mjs` 加新测试 32 pass；`npm test` 与 `node_modules\.bin\tsc.CMD -p tsconfig.json --noEmit` 通过。
- 文档改完后再跑全量 `npm test` 与差异检查。实际退出码、时间与摘要见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与 [PROGRESS](PROGRESS.md)。

## 回退

只回退 `client.js` 的本次差异和新增测试、文案即可恢复旧行为；不改服务端、schema、配置或持久化数据，无数据迁移。文档和任务记录保留或按授权回退，不需要清理其他差异。

## 授权条件

用户本轮已授权在本地完成复现、根因验证、针对性修复、回归测试和持久化记录。不包含提交、推送、合并、发布、重装依赖或修改已安装插件；若需要改变服务端 RPC 契约、配置持久化语义或扩大范围，先请求确认。
