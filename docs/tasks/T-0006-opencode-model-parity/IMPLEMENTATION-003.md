# T-0006 · IMPLEMENTATION-003 取消释放与工具身份

日期：2026-12-02（Asia/Shanghai）。C4 是 `main@ac18b3451aae48db4fe8dee250a5b501aac6da65` 的未提交候选，延续 [C3](IMPLEMENTATION-002.md)、[SPEC-001](SPEC-001.md) 和 [D-001](DECISIONS.md)。[REVIEW-002](REVIEW-002.md) 绑定 C3：其 R-001～003 已复验，新增问题按 [FIXES](FIXES.md) 跟踪，本轮不继承 C3 的通过范围。

## 修改

- [原生推理传输](../../../src/bun-transport.ts)将 `AbortSignal` 交给锁定版本的 `wreq-js`，用调用方原始原因区分取消和截止时间，不新增计时器或修改现有请求时限。
- [SSE reader](../../../src/adapter.ts)在调用取消、卸载或提前结束时取消未读完的 body，移除监听并释放锁。取消唤醒正在等待的读取，不等待底层清理才向宿主结束。自然 EOF 不重复取消。
- 官方工具批次缺 ID 或名称时整批拒绝；非字符串结束原因以及来源不明的 `STREAM_CLOSED` 不自动重试。未知结束原因若与文本同帧且未带工具，保留该片段后仍以已识别断流结算。恢复继续由 DSH 管理，不重放已执行工具。

## 验证

Windows，Node `24.18.0`，TypeScript `5.9.3`，实际原生传输 `wreq-js@3.2.0`。基于 Git 归档隔离构建并复用已装依赖，只使用内存夹具和本机回环 HTTP。无真实推理、运行 profile 变更、安装或对外发布。

| 检查 | 结果 |
|---|---|
| C3 上执行 `node --test tests/bridge-stream.test.mjs tests/retry-integration.test.mjs tests/bridge-cancellation.test.mjs tests/bun-transport.test.mjs` | 77 通过、9 失败，退出 1。失败覆盖取消未释放读取/响应、原生等待头部耗至自身超时、R-005～007。 |
| C4 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` 和隔离清理、编译 | 均退出 0。 |
| C4 重跑同一专项 | 86 通过，退出 0。原生回环以服务端已收到请求作同步点；取消后观察连接关闭及原始 `TimeoutError`，本机未跳过。 |
| C4 `node --test 'tests/*.test.mjs'` | 561 通过、0 失败、1 项可选打包夹具跳过，退出 0。 |
| `git diff --check` 与候选指纹 | 退出 0，下列十二个文件和隔离副本一致。 |

原生 429/其他错误响应体、代理/重定向组合和运行中的 GUI 未验收；不能从回环测试推出真实网关行为。继续以 [连接对照](AUDIT-001.md) 为准核对模型用量、参数与其它接口；不改公开默认值或工具权限。C4 待独立复核。

## 候选指纹

| 路径 | SHA-256 |
|---|---|
| [adapter.ts](../../../src/adapter.ts) | `bdb9b78d315ca9e044ea7f6d671d9a27139b387df17340c8acbef3ede3e01615` |
| [bun-transport.ts](../../../src/bun-transport.ts) | `266c39fa3af1bc019a921f034314f5f72a58b357072ba57bd34f664c13504502` |
| [bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `2af210ec34f5dc3b97977e84d68b1999a079972951b55995c476a90d7de05f09` |
| [retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) | `2987eb09c07261daee81c78482a2182fa30c411655d4aa53f82f0a840fd972e3` |
| [bridge-cancellation.test.mjs](../../../tests/bridge-cancellation.test.mjs) | `e6fdf3d42a61ba4d74f55207a4117ad2ddfcb956602290fd8d8e16ca715d570b` |
| [bun-transport.test.mjs](../../../tests/bun-transport.test.mjs) | `3fb84ed77b1adfe0c309cbc3d8786114f346cb3e04e0ad4fc50d1c76f21c52d7` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `67ef7654032e6ce48993de2e922095592ad4a9f4b5c35121de61bd56a884644f` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `28a3ec4be276bafaa7b2111a12e5a522d2d444c4872cfee9663c41e076f2ada8` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `97ef0062e7bcb5a8ea98c9a6236bb6fbb1aec1a893fddfcfc37159e9bb6eaba7` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `e41d13d033fc2ab4f95a93c2bb6e6eede0793ae6f847ccc75cc9cb07bc025f31` |
| [README.md](../../../README.md) | `8e1923d2ee8031152f9a760d2832de0a01fb82ec8d114bc4b3e2a3d1254a85e7` |
| [README.us.md](../../../README.us.md) | `724db7241fb7f27c0399eeb57dac499eb23266a7d63328ff4750d33974ffc4b4` |
