# T-0006 · IMPLEMENTATION-001 结束判定与输出前恢复

日期：2026-12-02（Asia/Shanghai）。候选 C2 是 `main@ac18b3451aae48db4fe8dee250a5b501aac6da65` 上的未暂存差异，承接 T-0005 C1，符合 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 的首阶段。C1 报告仍只适用于当时指纹；不沿用其全量测试作为 C2 结果。

## 实施范围

- [适配器](../../../src/adapter.ts) 根据实际请求的 HTTPS origin 区分官方和自定义路由。官方流必须有 `finish_reason`；`[DONE]` 只结束读取。`stop`、`end`、`length` 和已确认的工具延续既有映射；`error`、`network_error`、`content_filter` 和未知原因不再落入 `stop`。宿主没有细分的原样终态，桥接使用已有 `error`；未实现旧式 `function_call` 增量，不把它误标为成功。工具批次校验优先，不派发未确认的整批。
- 官方路由缺少或返回未知结束原因时，已经输出的响应仍为 `PARTIAL_STREAM_ERROR`。尚无输出、也没有未完成工具批次时使用已有宿主代码 `STREAM_CLOSED`，交给 DSH 的正常重试策略；保持两次预算和既有退避，不将所有流错误列入重试。自定义中继仍兼容单独 `[DONE]`，无任何标记仍失败。
- [流测试](../../../tests/bridge-stream.test.mjs) 和[策略模拟](../../../tests/retry-integration.test.mjs)覆盖实际选定路由、Max/Default、截断、已知失败、未确认工具和已有输出不重试。同步更新双语技术说明和未发布变更日志。未改变宿主接口、模型目录、传输参数或工具权限。

## 本地验证

Windows，Node `24.18.0`，TypeScript `5.9.3`；在 Git 归档创建的隔离目录复用已有依赖。新测试针对 C1 构建执行 `node --test tests/bridge-stream.test.mjs`：12 通过、8 失败，新增异常均误报 `stop`，退出 1。候选重新构建后：

| 命令 | 结果 |
|---|---|
| `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` | 退出 0。 |
| `node scripts/clean.mjs`；`node node_modules/typescript/bin/tsc -p tsconfig.json` | 均退出 0，只写隔离产物。 |
| `node --test tests/bridge-stream.test.mjs tests/retry-integration.test.mjs tests/bridge-cancellation.test.mjs` | 54 通过，退出 0。 |
| `node --test 'tests/*.test.mjs'` | 534 通过、0 失败、1 项可选打包夹具跳过，退出 0。 |
| `git diff --check` | 退出 0；C2 七文件与隔离副本 SHA-256 一致。 |

未做干净依赖安装、真实推理、当前 profile 安装或宿主 GUI 集成测试。现阶段 AC-002 已在适配器层验证；AC-003 只验证输出前的宿主策略模拟，不能推断真实 profile 的重试监听已启用。AC-001 的对照与剩余差异见 [AUDIT-001](AUDIT-001.md)。显式 `network_error` 的重试、输出后恢复、官方 `length` 的自动续答、完整 SSE 组帧和用量/传输差异不计入本阶段完成。独立复核重点是路由边界和重试白名单。

## 候选指纹

以下为 C2 文件 SHA-256；任务台账和索引不纳入。未提交差异保存在原工作区，其他工作区不会自动取得。

| 路径 | SHA-256 |
|---|---|
| [adapter.ts](../../../src/adapter.ts) | `943619202f3e45911734202078d95aea7712661e84b2cb0deec8e0606275430b` |
| [bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `457794bb83af23306f1d2a3b75c92a19f155f8290e0cb5ec020f6d855a329cd5` |
| [retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) | `0c30884eb080bf7eb19ec578483806bbd64f284da65be520d09eee92f1e11a92` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `8eff238874a7229f46cd0d56531802431225969a8189bd54867229ffdcdb2a08` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `26ac1c2666e92d2768d40474fbb1eaeb552cde9cec2c103f7ddf524458d1145e` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `84d0b7c1928d0ac885eae9bd8f04cec0ed1ddca09ef7209642b28b38b2b6b54b` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `5d78a16a839b46c1560d3ed0e27a478a85af2779d1da5f997c411c970c067799` |
