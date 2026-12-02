# T-0006 · IMPLEMENTATION-005 HTTP 错误体取消与工具类型验证

日期：2026-12-02（Asia/Shanghai）。C6 为 `main@ac18b3451aae48db4fe8dee250a5b501aac6da65` 上的未提交候选，延续 [C5](IMPLEMENTATION-004.md)。范围为 [SPEC-001](SPEC-001.md) 的连接、取消与工具保护，处理 C4 [独立复核](REVIEW-003.md) 的 R-008（缓解）和 R-009（待复验）。

- [共用响应体 reader](../../../src/response-body.ts)为 SSE 和 HTTP 错误体提供取消、终止与 reader 锁释放；[HTTP 错误解析](../../../src/http-errors.ts)在中断时向宿主抛回取消原因。429（使用池）和 500（直接请求）不再等整个 JSON 错误体才响应取消。没有改变失败码、限流等待、配置、依赖或默认超时。
- [适配器](../../../src/adapter.ts)在官方工具批次交给宿主前核对索引、ID、名称和参数的类型；非法槽旁的合法槽也不得派发。保持自定义中继兼容和原有 DSH 工具执行职责。
- 测试区分适配器结算与底层连接关闭。没有更换原生传输，也没有为了单个请求关闭共享连接池；R-008 的原生 socket 释放仍未解决。双语文档移除过宽的释放保证。

## 验证

Windows / Node `24.18.0` / TypeScript `5.9.3` / `wreq-js@3.2.0`。用 Git 归档隔离构建、复用已有依赖。输入为内存夹具与 `127.0.0.1` 回环 HTTP。

| 检查 | 结果 |
|---|---|
| C5 运行新增反例：`node --test tests/bridge-stream.test.mjs tests/bridge-cancellation.test.mjs` | 43 通过、6 失败，退出 1。两种 HTTP 错误体在取消时没有唤醒读，四种非字符串身份/参数或非数值索引误交付批次。 |
| C6 类型检查和隔离清理、编译 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`、`node scripts/clean.mjs`、`node node_modules/typescript/bin/tsc -p tsconfig.json` 均退出 0。 |
| C6 五项测试文件专项 | `node --test tests/bridge-stream.test.mjs tests/retry-integration.test.mjs tests/bridge-cancellation.test.mjs tests/bun-transport.test.mjs tests/http-errors.test.mjs`，109 通过，退出 0。两个原生错误体回环都先确认读已开始，再取消，观察 `ABORTED`；不据此认定 socket 已关闭。 |
| C6 全量 `node --test 'tests/*.test.mjs'` | 572 通过、0 失败、1 项可选打包夹具跳过，退出 0。 |
| `git diff --check` 和工作区/隔离副本指纹 | 退出 0，14 个文件一致。 |

未重新安装依赖、调用真实推理或操作 profile；尚未独立复验 C6。下一阶段先针对 R-008 的原生资源生命周期和 R-004 的重定向证据，再按 [连接对照](AUDIT-001.md) 处理其余差异。

## 指纹

下列十项替代 [C5](IMPLEMENTATION-004.md#指纹) / [C4](IMPLEMENTATION-003.md#候选指纹) 对应项；`src/bun-transport.ts`、`tests/retry-integration.test.mjs` 和双语 README 与 C4 指纹相同。未提交差异仅在原工作区；任务记录与索引不计入候选。

| 路径 | SHA-256 |
|---|---|
| [adapter.ts](../../../src/adapter.ts) | `088defe9654b7a518098b50a7791f7744bc95d5fb54d01ab25855135187aed98` |
| [http-errors.ts](../../../src/http-errors.ts) | `44f8cdc6b0f053e3167a4bcc224d21bae1743a67214981f54bbca127f537b52b` |
| [response-body.ts](../../../src/response-body.ts) | `c314e2569918d9802350f3433d8f94e1f082e871e04fd70fa72c4e90a55e54ea` |
| [bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `1f612c79eed4e2c6c3052d7a72fc998657fb9b9680db76ba94506b431bd4d002` |
| [bridge-cancellation.test.mjs](../../../tests/bridge-cancellation.test.mjs) | `a828910521ec4024beb6c61e41d756f41890aef4f5406adcaa1ef5563e5c6093` |
| [bun-transport.test.mjs](../../../tests/bun-transport.test.mjs) | `ea2df4ca0637ae04bb5c5b55e79fbf6d59bdccbb76fe4b3392a78d2bc84ca807` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `bc715cf65da2f858605e2864546224bf5ca1c98f62c4c9737e1ff5a9a8a2fe8b` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `3ea8ef018d82993f5fb806b27582aacb0b870391218f53121aa4bb2ada95c38b` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `c685f0159f9d497031e407ea7a45b585e1f620331f8736589c496f8af7129c18` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `7c731aed3355b6bfefc13dfdd063b6c63fb1166bf83b0d773b1000fe857ee83a` |
