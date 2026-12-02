# T-0006 · IMPLEMENTATION-002 终态锁定与原位重试

日期：2026-12-02（Asia/Shanghai）。C3 基于 `main@ac18b3451aae48db4fe8dee250a5b501aac6da65` 的未提交工作区，承接并替代 [C2](IMPLEMENTATION-001.md) 作为当前候选。对应 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md) 与用户批准的 [D-001](DECISIONS.md)。C2 的[独立复核](REVIEW-001.md)与证据保留，不将其当作 C3 通过证明。

## 实际修改

- [官方路由](../../../src/adapter.ts#L444-L533)在应用内容前检查终态。后续冲突帧不能把失败改成 `stop` 或放出工具；终态之后的工具增量拒绝派发。明确识别旧式 `function_call`，但不模拟宿主执行。R-001、R-003 的证据见 [FIXES](FIXES.md)。
- [SSE reader](../../../src/adapter.ts#L722-L766)对初始目标为 `https://opencode.ai` 的响应按事件交付，接受多行 `data:` 和 LF/CRLF/CR，忽略 `null` 及保活，不交付缺少结束空行的事件。坏 JSON 明确失败。自定义中继仍保留原逐行及 `[DONE]` 兼容；最终响应重定向归 R-004。
- [失败映射](../../../src/adapter.ts#L591-L625)仅对识别到的官方缺少/未知终态和显式 `network_error` 保留 `STREAM_CLOSED`，即便已经输出，也让 DSH 在原预算内重试。不提高次数、不新增计时器。冲突终态、不完整或旧式工具、过滤、用户取消与其他泛流错误不进入这条恢复路径。
- [流测试](../../../tests/bridge-stream.test.mjs)验证终态覆盖、工具禁派发和真实事件边界；[策略模拟](../../../tests/retry-integration.test.mjs)验证两次预算、取消优先、失败前缀不加入重试请求、已知工具结果按原 ID 复用。夹具没有启动宿主或执行工具。补齐双语 README、技术说明和未发布变更日志。

DSH 安装源码证明失败先写入 `assistant/attempt`，另起同一步的 attempt。按用户确认，Chat 原位展示新尝试，不额外保存一条失败的可见消息。没有复用旧 SSE、修改宿主、承诺磁盘已同步，或给模型新发的等价工具调用做语义去重。

## 验证及剩余范围

Windows / Node `24.18.0` / TypeScript `5.9.3`。隔离目录由 Git 归档创建，复用已有依赖；原工作区构建产物未改。测试回复全为内存夹具。

| 命令 | 结果 |
|---|---|
| C2 基线上运行 C3 首批流与重试用例 `node --test tests/bridge-stream.test.mjs tests/retry-integration.test.mjs` | 47 通过、15 失败，退出 1。失败项包括终态覆盖、错误派发、输出后不重试。组帧和旧工具的独立旧版反例另见 [REVIEW-001](REVIEW-001.md)。 |
| C3 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` | 退出 0。 |
| C3 `node scripts/clean.mjs`、`node node_modules/typescript/bin/tsc -p tsconfig.json` | 均退出 0。 |
| C3 `node --test tests/bridge-stream.test.mjs tests/retry-integration.test.mjs tests/bridge-cancellation.test.mjs` | 72 通过，退出 0。 |
| C3 `node --test 'tests/*.test.mjs'` | 552 通过、0 失败、1 项可选打包夹具跳过，退出 0。 |
| `git diff --check` 和隔离副本指纹比对 | 退出 0，九个候选文件一致。 |

AC-002 与 AC-003 的上述行为已在适配器和策略模拟层验证；未测试实际 profile、GUI、干净依赖安装、原生传输重定向或真实推理。尚未验证原生传输取消/释放、完整用量和其余请求参数差异，见 [AUDIT-001](AUDIT-001.md)。C3 的独立复核不能沿用 C2。

## 候选指纹

| 路径 | SHA-256 |
|---|---|
| [adapter.ts](../../../src/adapter.ts) | `fbb5c5332883000c6b778cba26161723a25887159a4e54e36c91a29d2ff07c20` |
| [bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `9db5c65a2ffe61b701a6492c35628633f8deb3aa859cd05479b2912f1b6dcd19` |
| [retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) | `4fd299a2347a279705c801fd730b855b796e1382942f64bf9a0a0b4456491674` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `d7353bb2eb9856b67f348c76810f476857ee4e4658a1c1269a76d74d15c6155a` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `490fb427a3adcb1a4513bd359a1d6838247b6d677dc997f95d109e65e9c3fcb7` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `eaef4c480a23d8509ff6de6be8babb409c26d85dd9810651d499d1fa8039404a` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `222e6004c00b668a96600058d8bd106538f0cba22e9b8199b906af56838f2d3a` |
| [README.md](../../../README.md) | `8e1923d2ee8031152f9a760d2832de0a01fb82ec8d114bc4b3e2a3d1254a85e7` |
| [README.us.md](../../../README.us.md) | `724db7241fb7f27c0399eeb57dac499eb23266a7d63328ff4750d33974ffc4b4` |
