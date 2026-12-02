# T-0006 · IMPLEMENTATION-007 升级 wreq-js 到 3.3.0

日期：2026-12-03（Asia/Shanghai）。C8 为 `main@ac18b3451aae48db4fe8dee250a5b501aac6da65` 上的未提交候选，延续 [C7](IMPLEMENTATION-006.md)。依据 [TEST-001](TEST-001.md) 的隔离对照与用户 2026-12-03 的明确确认（[D-002](DECISIONS.md)），把可选依赖 `wreq-js` 从 `^3.2.0` 升到 `^3.3.0`，解决 [R-008](FIXES.md) 中「取消后对端连接不关闭」。

## 修改

- [package.json](../../../package.json) 的 `optionalDependencies.wreq-js` 改为 `^3.3.0`；[pnpm-lock.yaml](../../../pnpm-lock.yaml) 只更新 `wreq-js` 与九个平台绑定条目的版本和完整性哈希，其余条目未动。
- 双语 [TECHNICAL](../../../TECHNICAL.md) 与 [CHANGELOG](../../../CHANGELOG.md) 把取消一节中 3.2.0 的已知限制改写为 3.3.0 的回环验证结果。除依赖与文档外，C8 不改任何代码；C7 的重定向与工具槽修复原样纳入。

## 验证

Windows / Node `24.18.0` / TypeScript `5.9.3`。

- `corepack pnpm install`（缓存 pnpm `12.23.0`，经注册表下载 2 个新包）安装 `wreq-js@3.3.0`，并因「Unexpected store location」重创了 node_modules；安装器另报 peer 依赖提示（未逐项核对是否为环境噪音）。全量离线测试在重创后的依赖上通过。
- 在工作区安装的 3.3.0 上复跑 [取消夹具](fixtures/native-cancel-loopback.mjs)：四种原生配置全部在观察窗内关闭对端连接；同一夹具在 3.2.0 上全部不关闭（[TEST-001](TEST-001.md)）。
- 隔离副本（共享升级后的 node_modules）重新构建并回归：`node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` 退出 0；清理加全新编译退出 0；五个专项 **112 通过**（原生头部取消、显式重定向、429/500 错误体取消全部执行、未跳过）；全量 `node --test 'tests/*.test.mjs'` **576 项：575 通过、0 失败、1 项可选打包夹具跳过**，退出 0。
- `git diff --check` 退出 0；下列 16 个候选文件与隔离副本逐文件 SHA-256 一致。

未在真实网关、HTTPS 或代理下验证 3.3.0 的连接释放；未做干净全新安装。C8 待独立复核。

## 指纹

任务记录与索引不计入候选；未提交差异仅在原工作区。

| 路径 | SHA-256 |
|---|---|
| [package.json](../../../package.json) | `08d2b42c163f93f7204f1fcf74f85b7e38674e1e020576a2d724c2aaed842177` |
| [pnpm-lock.yaml](../../../pnpm-lock.yaml) | `e6fb3798407a3c648478c21272b6e4adf0e8854966a667b8a385cdb3817bda52` |
| [adapter.ts](../../../src/adapter.ts) | `450c2a7cf96b46d17a2914ff15c6250569c50293f7958a5676f65913462af8df` |
| [bun-transport.ts](../../../src/bun-transport.ts) | `17f83524bfeedeba5d5d3ec07e563ce42ba0a115fb772b294dece35ba64ef907` |
| [http-errors.ts](../../../src/http-errors.ts) | `44f8cdc6b0f053e3167a4bcc224d21bae1743a67214981f54bbca127f537b52b` |
| [response-body.ts](../../../src/response-body.ts) | `c314e2569918d9802350f3433d8f94e1f082e871e04fd70fa72c4e90a55e54ea` |
| [bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `c2ccf45a14b670da4580b4b40bc558f5073c31d807cf3a466751fea9b8d727f9` |
| [retry-integration.test.mjs](../../../tests/retry-integration.test.mjs) | `2987eb09c07261daee81c78482a2182fa30c411655d4aa53f82f0a840fd972e3` |
| [bridge-cancellation.test.mjs](../../../tests/bridge-cancellation.test.mjs) | `a828910521ec4024beb6c61e41d756f41890aef4f5406adcaa1ef5563e5c6093` |
| [bun-transport.test.mjs](../../../tests/bun-transport.test.mjs) | `6d2c1527e15ea0092ed21b38b65a0e19f211da799d02dacbfc0f543434b757ea` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `90a8ad7b7a7f9573d7199ee246753badf4110590ea68091d33e02a544fcb0bc0` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `1bacac2a5500ebd8bb93c4eb12b2a7fc3ccb9fdf7e8f9a948f4482e74e426d34` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `df4cd6a87e0fcd401c176e84e2cd8b4c274b2641848d637cfd2cee54d7ff1584` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `42655a3d3eab1e6e024373ef0bc477b44dceb4c945b6cd00dafbe6bc27edb36a` |
| [README.md](../../../README.md) | `8e1923d2ee8031152f9a760d2832de0a01fb82ec8d114bc4b3e2a3d1254a85e7` |
| [README.us.md](../../../README.us.md) | `724db7241fb7f27c0399eeb57dac499eb23266a7d63328ff4750d33974ffc4b4` |
