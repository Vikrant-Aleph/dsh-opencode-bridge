# T-0006 · TEST-001 原生传输候选版本的隔离证据

日期：2026-12-03（Asia/Shanghai）。依据用户批准的 [D-002](DECISIONS.md)：只访问公开包注册表、在隔离目录获取候选并做本机回环验证；不改项目依赖、锁文件或当前安装，不调用真实推理。

## 注册表与隔离安装

- 查询 `https://registry.npmjs.org/wreq-js`：最新版本 `3.3.0`；近期序列 `3.0.0, 3.1.0, 3.2.0, 3.3.0`。`3.3.0` 的 `engines` 为 `node >=20.0.0`，与本包 `>=20.18.1` 相容；原生绑定按平台作为 `optionalDependencies`（本机对应 `@wreq-js/binding-win32-x64-msvc@3.3.0`），清单本身无安装期脚本（`scripts` 仅构建/测试类）。
- 隔离目录 `%TEMP%\opencode-native-versions-67904dfde34e40bcb4bfc2eadfcf6299` 内 `npm install wreq-js@3.3.0 --ignore-scripts --no-package-lock`，共装入 2 个包；未运行任何包脚本，未写项目 `package.json` 或 `pnpm-lock.yaml`。

## 取消后连接关闭对照（夹具）

夹具 [native-cancel-loopback.mjs](fixtures/native-cancel-loopback.mjs)：本机 `127.0.0.1` HTTP 服务保持 SSE 响应不结束；客户端读到一个片段后发起第二次读取，随后取消；观察 JS 结算与 1.5 秒窗口内服务端 `close`。仅回环，未用真实网关。

| 模式 | 3.2.0 socket 关闭 | 3.3.0 socket 关闭 |
|---|---|---|
| Node 内置 fetch（对照） | 是 | 是 |
| 原生独立请求 | 否 | 是 |
| 原生持久 Transport | 否 | 是 |
| 原生 Transport + `readTimeout` | 否 | 是 |
| 原生 Transport + 关闭专属池 | 否 | 是 |

两个版本在所有模式下 JS 层都能结算（`jsSettled: true`）。与 [R-008](FIXES.md) 一致：3.2.0 的原生请求在收到响应头后，取消不能让对端连接在观察窗内关闭；`wreq-js@3.3.0` 在四种原生配置下都能关闭。该结论限于本机 HTTP 回环，不证明 HTTPS、代理或线上网关下的行为。

## 跨源重定向对照（R-004 证据）

同一回环：源服务 307 跳到另一端口的目标服务，POST 携带合成 `Authorization` 头。

- Node 内置 fetch 与本插件原生传输（默认 `follow`）都跟随重定向、保留 POST 方法、跨源后不转发 `Authorization`。
- 差异：目标服务观察到的 `Host` 头——Node 与目标一致；原生传输与目标不一致（疑似沿用初始主机）。本轮未修复，仅记录为原生依赖的行为差异；适配器对响应的解析分类跟随选定路由、不随最终 URL 改变（见[流测试](../../../tests/bridge-stream.test.mjs)的 redirect 用例）。

用户已确认升级到 3.3.0（2026-12-03）；实施与全套回归见 [IMPLEMENTATION-007](IMPLEMENTATION-007.md)。
