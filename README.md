<p align="center"> <img src="https://raw.githubusercontent.com/Vikrant-Aleph/dsh-opencode-bridge/main/icon.webp" width="128" height="128" alt="OpenCode Bridge 图标"> </p>

<h1 align="center">OpenCode Bridge</h1>

<p align="center"> <a href="https://www.npmjs.com/package/dsh-opencode-bridge"><img src="https://img.shields.io/npm/v/dsh-opencode-bridge?logo=npm" alt="npm version"></a> <a href="https://dshfind.com/zh/plugins/Vikrant-Aleph/dsh-opencode-bridge?ref=badge"><img src="https://dshfind.com/api/badge/Vikrant-Aleph/dsh-opencode-bridge?lang=zh" alt="dshfind"></a> <a href="https://www.npmjs.com/package/dsh-opencode-bridge"><img src="https://img.shields.io/npm/dt/dsh-opencode-bridge?logo=npm&label=Downloads" alt="Total npm downloads"></a> <a href="https://github.com/Vikrant-Aleph/dsh-opencode-bridge/stargazers"><img src="https://img.shields.io/github/stars/Vikrant-Aleph/dsh-opencode-bridge?logo=github" alt="GitHub stars"></a> <a href="https://github.com/Vikrant-Aleph/dsh-opencode-bridge/commits/main"><img src="https://img.shields.io/github/last-commit/Vikrant-Aleph/dsh-opencode-bridge" alt="Last commit"></a> <a href="https://github.com/Vikrant-Aleph/dsh-opencode-bridge/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Vikrant-Aleph/dsh-opencode-bridge" alt="License"></a> <a href="https://www.npmjs.com/package/dsh-opencode-bridge"><img src="https://img.shields.io/node/v/dsh-opencode-bridge?logo=node.js" alt="Node.js requirement"></a> </p>

中文 | [English](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/blob/main/README.us.md)

在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）里使用[OpenCode](https://opencode.ai) 的免费模型，无需 OpenCode 账号或 API Key。另含可选的上下文精简与出口轮换。

![OpenCode Bridge 在 DSH 中的位置：DSH agent loop 经 LlmAdapter 调用本插件，插件复刻官方客户端协议后请求 opencode.ai 网关](https://raw.githubusercontent.com/Vikrant-Aleph/dsh-opencode-bridge/main/assets/dsh-opencode-bridge-updated-zh.webp)

## 主要功能

**伪装成官方 OpenCode 客户端，让 DSH 能使用 OpenCode 的免费模型。**

它复刻官方 OpenCode 客户端的请求头、网关要求的请求形态，以及 TLS 与 HTTP 指纹。它是一个 `LlmAdapter`，接入 DSH 既有循环：agent loop、权限与工具执行仍由 DSH 负责，每次工具调用由 DSH 自行解析。网关检查什么、不检查什么，见[下文](#opencode-如何判定客户端)。

同时还支持：

- **模型自动刷新**：启动时先读缓存，无可用缓存时使用随包快照。默认每 5 分钟刷新 OpenCode V2 目录，失败时保留上一份列表。发现模型时不探测推理网关，目录中列出的模型不保证此刻可用。
- **可选上下文精简**：只清除已确认成功完成轮次中的思考，默认关闭。
- **可选出口轮换**：按顺序配置多个 HTTP(S) 或 SOCKS 代理，连接失败时自动尝试下一个可用出口。
- **自动标题延后**：仅当会话主请求使用本插件注册的 provider 时，自动标题才等本轮回复结束后生成，避免主回复仍在生成时通过桥接并发请求上游标题模型，降低因并发过高被拒绝的风险。轮次失败或取消时保留默认标题；回复超过标题生成超时时可能没有自动标题。即使共享辅助模型或 Session titles 选择 OpenCode Bridge，主模型使用其他 provider 的会话仍按宿主原有节奏发送标题请求。

> [!IMPORTANT]
> **OpenCode 免费模型有出口 IP 限额。** 同一个公网 IP 使用过多时，后续请求可能被拒绝。共用一个公网 IP 的用户也可能相互影响。

## 安装

npm 尚未提供此版本时，可从 [GitHub Releases](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases) 下载 `.tgz`，并用下文的本地安装命令安装。

### 在 DSH 桌面端安装

1. 侧边栏打开 **插件**，点右上角 **添加插件**。
2. 输入：

   ```text
   dsh-opencode-bridge@1.4.6
   ```

3. **安装源**优先选官方 npm registry；镜像可能滞后。
4. 点 **安装** 并等待完成。

### 命令行安装

```sh
   dsh plugin --profile desktop add dsh-opencode-bridge@1.4.6
```

把 `desktop` 换成你的 profile。若终端里没有 `dsh`：

```sh
   npx @deepseek-ai/dsh plugin --profile desktop add dsh-opencode-bridge@1.4.6
```

然后在模型选择器里选 **OpenCode Bridge** 下的模型。若没有出现，重启该 DSH profile。

日常使用无需 API Key，也无需手改配置文件。模型列表变化会通知选择器重新读取，无需重启插件。刷新间隔等完整配置见[配置参考](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/blob/main/TECHNICAL.md#7-%E9%85%8D%E7%BD%AE)。

## 累计下载量

![npm 累计下载量：从首次发布到最新统计日](https://raw.githubusercontent.com/Vikrant-Aleph/dsh-opencode-bridge/generated-data/npm-downloads/downloads.svg)

根据 [npm 官方逐日下载量统计](https://github.com/npm/registry/blob/main/docs/download-counts.md)，展示首次发布以来的累计下载量。统计截止日期见图。

## OpenCode 如何判定客户端

以下结论全部来自实测：单变量、同一运行时、对真实网关验证。

### 网关会检查什么

| 要求 | 实测结果 |
|---|---|
| `User-Agent` | 使用官方客户端标识；插件默认复刻已抓取的 `opencode/latest/2.2.0/cli`。 |
| **至少声明一个工具** | `tools` 为空数组会被拒。 |
| **系统提示含 `<env>` 块** | 仅含该块的 177 字节提示即可通过；同样的提示去掉该块就会被拒。 |
| **工具名形状** | 未识别的名称含下划线、连字符、点号或大写会被拒；网关认识的名称可带分隔符。插件会自动转换名称。 |
| **工具声明内容** | 一次声明大量富工具（真实描述 + 复杂 schema）会被拒；同尺寸的中性工具块可通过。 |
| **`skill` 描述** | 被识别的 `skill` 描述受指纹比对：DSH 自己的措辞被拒、官方原文通过；插件对直连的 `skill` 恒发官方描述。 |

这些检查由官方客户端的形态满足，因此能当作客户端检查。用户可以改写系统提示、裁剪工具清单，但客户端仍会追加 `<env>` 块、声明工具。工具声明内容这条，官方客户端靠 Code Mode 满足：线上只留少量工具，完整目录进系统提示词；插件对免费模型也改用 Code Mode 规避。

工具名这条容易被误读：网关对不合规的名称返回 `FreeUsageLimitError`，与配额耗尽的报错一样。插件在发送前转换名称，收到模型返回的调用后再还原，所以工具调用不受影响。

### 网关不检查什么

不检查的东西分两种，插件对它们的态度不一样。

**一种是官方恒发、但网关目前并不比对的细节。** 插件仍然把它们复刻出来当保险：万一将来网关开始逐项比对，这些流量依然和官方无法区分。传输层是 TLS/HTTP 指纹（见下章）；请求体与系统提示层面另有一批伪装细节（见「请求体与系统提示的预防性伪装」一章）。它们在 2026-11-17 的实测里都不是过闸条件，去掉也能通过。

**另一种是本来就交给用户自由决定的内容。** 网关不看，插件也就不模仿：系统提示正文、工具清单内容、Code Mode 目录的具体工具。

### 口径与证据

「目前」= **2026-11-17**（最后一次活体探针；本文更新于 2026-11-18）。以上为 2026-11-13 至 2026-11-17 的观测，不是规范。完整证据链与被排除的假设见[伪装原则](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/blob/main/CAMOUFLAGE.md)。

## TLS 与 HTTP 指纹伪装（目前不检测，仅预防）

**状态：已对齐，但截至 2026-11-17 未被证明是必需的。**

它目前只是用来应对将来可能加入的指纹检查，让这些流量在对应层面**无法区分**于官方客户端。

### TLS 指纹伪装

Node 无法表达官方握手。OpenSSL 自行排列扩展顺序，也不提供后量子 key share，产生的 hello 与官方客户端不同（约 270 字节，官方是 1482）。插件因此把握手交给[`wreq-js`](https://github.com/sqdshguy/wreq-js)。这是基于 BoringSSL 的 Rust 引擎，与官方客户端用同一套底层 TLS 库。

| 元素 | 值 |
|---|---|
| 加密套件 | 抓包中的 17 个，顺序一致，以 `TLS_AES_128_GCM_SHA256`、`TLS_AES_256_GCM_SHA384`、`TLS_CHACHA20_POLY1305_SHA256` 开头 |
| 支持的曲线组 | `X25519MLKEM768`、`X25519`、`P-256`、`P-384`。默认配置还会额外提供一个 `MLKEM768` 组；官方客户端没有这个组，因此要去掉 |
| 签名算法 | 抓包中的 11 个，顺序一致。其中两个容易搞错：`0x0807` 是 **ed25519**，不是 `rsa_pss_pss_sha256`（后者是 `0x0809`）；`0x0603` 是 `ecdsa_secp521r1_sha512`，BoringSSL 中写作 `ECDSA+SHA512` |
| 扩展 | 抓包中的 12 个，顺序一致，并关闭 GREASE、ECH 与 ALPS |
| ALPN | 仅 `http/1.1`。官方客户端从不提供 `h2`，所以 HTTP/2 设置不属于它的指纹 |
| 结果 | `ClientHello` 为 1482 字节；归一化随机数、会话 ID 与 key_share 载荷后，与抓包逐字节相同 |

### HTTP 指纹伪装

| 元素 | 细节 |
|---|---|
| 头名称与大小写 | `Authorization`、`Content-Type`、`User-Agent`、`Connection`、`Accept`、`Host`、`Accept-Encoding`、`Content-Length` 按抓包大写；自定义的 `b3`、`traceparent`、`x-opencode-*` 保持小写 |
| 头顺序 | 按抓包顺序，包括把 `Host`、`Accept-Encoding`、`Content-Length` 放在第 14 至 16 位；它们被显式提供，否则传输层会把它们追加到末尾 |
| `Accept-Encoding` | `gzip, deflate, br, zstd`，即 Bun 的默认值；Node 的默认值缺少 `br` 与 `zstd` |
| `Connection` | `keep-alive`，并使用跨轮次复用的持久连接池 |
| 刻意不发送 | 不发送 `sec-ch-ua*`、`sec-fetch-*`、`priority`、`accept-language`。浏览器模拟会默认加上这些，而官方客户端从不发送，因此显式抑制 |

最终伪装的请求**头**（动态值归一化后）与官方抓包一致，唯一例外是 `x-opencode-project`，它由工作目录推导。这是头形态比对，不是整请求逐字节一致：正文因提示不同而尺寸不同（抓包 23,073 字节、插件示例 951 字节）。

`wreq-js` 是**可选**依赖。缺少原生绑定时，插件回退到普通 `fetch`，失去 TLS 对齐但仍能工作。某些代理环境下普通 `fetch` 根本连不上，所以这层传输的价值不止于指纹。

## 请求体与系统提示的预防性伪装（目前不检测，仅预防）

**状态：已按官方源码对齐，但截至 2026-11-17 均非过闸条件。**

传输层之外，官方客户端还在请求体与系统提示里恒发一批细节。网关目前不比对它们；插件照抄只为将来若逐项比对时不被识别。逐项如下（源码位置见技术文档 §2.2）：

| 元素 | 官方做法 | 说明 |
|---|---|---|
| 日期行 | 系统提示恒含 `Today's date: <日期>` | 会话启动时冻结，不随每次请求重算 |
| `<env>` 引导句与第 5 行 | 块前有引导句、块内有 tmp 偏好行 | 官方默认措辞，照抄当保险 |
| env 字段推导 | `Workspace root folder`=worktree 根；git 标志向上查找 | cwd 在子目录里也报仓库根 |
| 多轮变化 | 日期/环境变化走 `<system-update>` user 消息 | 系统基线不重拼 |
| 输出上限 | primary 请求恒发 `max_completion_tokens` | 目录默认 32000 |
| reasoning 回放 | 目录声明 reasoning 字段时每条 assistant 消息回放空串 | 如 big-pickle |
| body 键序 | `model, messages, tools, stream, stream_options, …` | `tools` 在 `stream` 前 |

## 可选上下文精简

打开 **设置 → OpenCode Bridge → 上下文精简**，启用 **精简已完成轮次的思考**。默认关闭（完整回放）。

只清除已确认成功完成轮次的思考。当前工具链、不确定或被中断的历史保持不变，必需的 `reasoning_content` 字段照常发送。该设置只影响新请求，不删除本地历史，也不打断进行中的请求。节省幅度取决于上游，DSH 的本地估算可能仍按完整历史计算；影响连续性就关掉。

## 可选出口轮换

不做配置时，插件直接连接。

1. 打开 **设置 → OpenCode Bridge → 出口轮换（可选）**。
2. 逐个添加代理，例如 `http://127.0.0.1:7890` 或 `socks5h://127.0.0.1:1080`。`direct`（本机）可以保留在列表里。
3. 用 **全部测试** 检查连通性。冷却中的条目会被跳过，避免提前发请求。增删条目会立即保存并生效。

条目按列表顺序尝试，连接失败会让该条目短暂冷却。点击 **清除冷却** 会立即清空当前出口池的等待和旧版冷却记录，无需重启。

`FreeUsageLimitError` 会结束本轮，不自动重试、不自动换出口，也不保存按模型冷却；再次发送会重新请求上游。普通临时限流和传输层断流（无论是否已输出文本或思考）由 DSH 最多自动重试四次，服务端指定的重试等待最多接受 15 分钟。已开始输出时，聊天会在原位置显示新尝试；失败片段保留在会话日志里。内容过滤、协议错误、未确认的工具批次和取消不会触发这项重试。

支持 **HTTP(S)、SOCKS4/4a、SOCKS5/5h**。

## 重要说明

- **非官方项目。** 与 OpenCode、DeepSeek 均无隶属关系。上游协议、模型与免费额度都可能变化，不保证持续可用。
- **Code Mode 与 DSH 版本。** DSH 0.2.x 通过可选的 PTC 执行器包运行 Code Mode；DSH 0.3.0 起改用宿主的 PTC 工具注册表，桥接按 Agent 注册 `execute`，只影响使用 OpenCode Bridge 模型的代理，不需要切换 PTC 预设。缺少 PTC 支持时退回直接声明。已在 0.3.0-rc.1 上加载并注册；免费请求仍可能被上游拒绝。
- **第三方处理。** 模型请求会发送到 OpenCode 的服务；配置代理后会经过你的代理。请勿发送你不愿交给这些第三方的内容。
- **附件。** 图片输入取决于每个模型声明支持的能力。DSH 负责准备请求版本并执行图片预算与卸载决策；普通文件以文本句柄表示。图片字节与 data URL 不会写入诊断日志。
- **凭据与日志。** 代理密码以明文保存在本地。SOCKS 自身不加密用户名/密码认证。请使用可信代理与网络，不要公开配置文件，分享日志与截图前先检查敏感信息。

## 排查

诊断日志默认保留最近 7 天，最多 5 份、每份 512 KiB。当前文件写满就轮转；份数也达到上限时，删除最旧的一份。可在[插件配置](TECHNICAL.md#7-配置)里调整保留时间、文件大小和份数。在**设置 → OpenCode Bridge → 诊断日志**里选择**日志级别**会立即作用于当前插件实例；成功请求摘要只在 `debug` 级别记录，选择 `off` 会停止记录。这个选择不会写回配置，插件重启后恢复为配置的 `logLevel`。

| 现象 | 处理 |
|---|---|
| 安装后没有模型 | 确认目标 profile、确认插件已启用、重启 DSH、检查网络。 |
| HTTP 429 / `FreeUsageLimitError` | OpenCode 拒绝了免费请求；报错本身不能区分配额耗尽和其他免费通道限制。若日志有 `serverRetryAfterMs`，可参考上游建议的等待时间（毫秒）后再试，或改用你已获授权的模型提供方。清除本地冷却不能解除上游拒绝。 |
| 其他 HTTP 429 | 稍后重试；若持续出现，先确认插件为最新版本。已配置代理时在设置里查看状态。 |
| HTTP 403 或 503 | 检查插件更新与上游状态后重试；这类错误不会触发代理轮换。持续出现请反馈。 |
| 工具调用失败 | 查看 **诊断日志** 标签；DSH 从未声明的调用无法被派发。 |

发现 bug 或想提需求，请[选择 Issue 表单](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/new/choose)，并附上版本、复现步骤与预期/实际行为。提交前请先脱敏。不要包含 API Key、代理密码或私人对话。

## 开发与文档

<details> <summary>从源码构建并安装</summary>

需要 **Node.js ≥ 20.18.1** 与 pnpm；建议 Node.js 22 或 24 LTS。

```sh
git clone https://github.com/Vikrant-Aleph/dsh-opencode-bridge.git
cd dsh-opencode-bridge
pnpm install
pnpm build
pnpm test
```

构建产物不提交到 Git。安装本地构建：

```sh
pnpm pack
   dsh plugin --profile desktop add ./dsh-opencode-bridge-1.4.6.tgz
```

</details>

[技术文档](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/blob/main/TECHNICAL.md)（[English](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/blob/main/TECHNICAL.us.md)）涵盖线上协议、模块结构、完整配置、测试与维护规则。

## 参考与致谢

协议行为全部通过对官方客户端的实测确定，抓包与据此得出的原则汇总在[伪装原则](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/blob/main/CAMOUFLAGE.md)。设计阶段还对照过以下社区项目，用来判断哪些做法值得沿用、哪些不值得。没有复制它们的代码。

- [FishBottle7/opencode2dsh](https://github.com/FishBottle7/opencode2dsh)
- [x5427876/dsh-opencode-free](https://github.com/x5427876/dsh-opencode-free)
- [DragonHorizon-xtihc/dsh-connect-opencode-free](https://github.com/DragonHorizon-xtihc/dsh-connect-opencode-free)
- [1624318455/dsh-plugin-adapter](https://github.com/1624318455/dsh-plugin-adapter)
- [randomix777/dsh-opencode-zen](https://github.com/randomix777/dsh-opencode-zen)
- [seonzzy/dsh-zen-adapter](https://github.com/seonzzy/dsh-zen-adapter)
- [jasonxu114514/opencode2api](https://github.com/jasonxu114514/opencode2api)。只参考了其 issue 中关于免费额度随出口 IP 累积衰减的记录，未使用其代码（该项目为 GPL-3.0）

感谢 [@Serg2000Mr](https://github.com/Serg2000Mr) 贡献俄语界面本地化（[PR #9](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/pull/9)）。

感谢 [@MPFROC](https://github.com/MPFROC) 修复 DSH 执行宿主包装工具定义时 Code Mode 无法启用的问题（[Issue #10](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/10)、[PR #11](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/pull/11)）。

## 许可

基于 [MIT](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/blob/main/LICENSE) 许可。
