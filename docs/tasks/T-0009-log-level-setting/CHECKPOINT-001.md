# CHECKPOINT-001 已安装到当前 DSH 客户端并完成实时界面核对

- 任务：T-0009。时间：2026-12-17 18:15–18:34（Asia/Singapore）。本记录保存用户追加授权后的安装、重载、现场界面核对与回退入口；不是正式验收、合并或发布。
- 生命周期仍为 `IN_REVIEW`：[REVIEW-001](REVIEW-001.md) 对候选 C1 的独立审查结论为通过，REQ-001 至 REQ-004、AC-001 至 AC-006 已核实，无 P0/P1/P2；R-001（P3）仍为 `OPEN`。尚未取得用户的正式验收确认，未标 `ACCEPTED`。集成 / 发布仍为 `NOT_MERGED` / `NOT_RELEASED`。
- 基准与候选：工作区 `D:\project\opencode-free-model-dsh`，分支 `main`，HEAD `2b70c81e9e07ec80b355d81d0a2c22d7214d545a`；候选 C1 未提交、未暂存。本次安装前重新计算并核对了 `client.js` 与六份同步文档的指纹，均与 [REVIEW-001](REVIEW-001.md) 和 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 一致。审查之后的维护只改任务记录和 [INDEX](../INDEX.md)，未改业务、测试或面向用户的六份候选文档。
- 追加授权：用户先问“修改后的插件安装到DSH客户端上了吗”，得到“仅源码改动、尚未安装”的答复后明确指令“安装到当前DSH客户端”。本记录中的构建核对、备份、部署和 DSH 重载按该指令执行；不含提交、推送、合并、发布、真实上游或凭据操作，也未读取或改写 profile 配置。
- DSH 环境：运行中的 DeepSeek Harness Desktop `0.3.0-rc.3`；`desktop` profile 的已安装插件目录 `C:\Users\Vikrant\.dsh\profiles\desktop\node_modules\dsh-opencode-bridge`（普通目录，非链接）；安装的包版本仍为 `1.4.0`。

## 隔离构建核对

- 在系统临时目录 `C:\Users\Vikrant\AppData\Local\Temp\t0009-install-build-20261217-1820` 复制 `src`、`tsconfig.json`、`scripts/clean.mjs` 和 `package.json`，并以 junction 只读引用仓库现有的 `node_modules`，没有在仓库内运行会清理或生成产物的命令。
- 首次在 staging 运行 `clean` 后，`tsc` exit 2；原因是 staging 当时缺少带有 `"type": "module"` 的原包清单，报 TS1479/TS1541/TS1542。补齐从仓库复制的 `package.json` 后重新清理并构建，18:15:37–18:15:39，`clean` exit 0，`tsc` exit 0（1863 ms）。该失败只发生在隔离副本，不是候选缺陷，也未改动仓库产物。
- 构建出的 50 个 `lib/` 文件与仓库原有及已安装副本的 50 个文件逐个 SHA-256 一致，`lib/index.js` 为 `58c99aea68dfec0e1542b0dd2d38f3d1e83c93a99bb2540a4bf49ec541bad72e`；staging 包清单为 `dsh-opencode-bridge@1.4.0`、`type: module`。因此无需替换服务端构建产物。
- staging 已在确认仓库 `node_modules` 完好后清除：先删除 staging 的 `node_modules` junction，再删除 staging 目录。仓库的 `node_modules` 仍是普通目录且可读；staging 已不存在。

## 安装与文件核对

- 安装前备份：`C:\Users\Vikrant\AppData\Local\Temp\t0009-install-backup-20261217-1818\dsh-opencode-bridge`。备份包含已安装目录的 86 个文件，逐文件 SHA-256 与安装前快照一致。备份保留作回退入口。
- 安装只替换 7 个文件：`client.js` 及中英文 `README`、`TECHNICAL`、`CHANGELOG`。写入前重新核对候选哈希；逐文件在同一目录创建临时副本、核对暂存哈希、以 `Move-Item -Force` 替换，再核对落盘哈希。18:17:15–18:17:16 全部完成。
- 替换文件的 SHA-256（安装前 → 安装后）：

| 文件 | 安装前 | 安装后 |
|---|---|---|
| `client.js` | `1348eb872ccf014dd1e53204dc7e25b4c5756799e8075595c8baa524031aae14` | `2141eab64f72ac927a5699b02b9d60bd31828d4c91a9de5521cd6826c0643d37` |
| `README.md` | `45e4e777f442958b0fca33b281061941e8c96ee513bbf8fe5ea6fd03a631eb04` | `8c61d538cf10e508628a1651c68543afbecd6ce9f55ba66c4145e4afd2d1e415` |
| `README.us.md` | `5a6b02993983316083fc63fd00250985c330a333a830b0028b3e335374998c2a` | `c9b2401550b5c77343035829cc0db4573c03996a1d2e032df97c22e4842d21bd` |
| `TECHNICAL.md` | `4625503d9836c39fc86d0f532ff20c899fb79b694da82b7a3408f2045142ff20` | `d4651f2ececfb6230347b709bbee628628213f70e48e80a11a26c4043f1ccc1c` |
| `TECHNICAL.us.md` | `801089655263c6fb3a1f19e9f2999bf57622c9fcfed573fd805b4ca720d5dbbc` | `a34e8064d13e2be5cef7729026e3c30c9d06a8b42eb25c2c598aa543208a912d` |
| `CHANGELOG.md` | `6be716fef0e013c4db6b5520e21a4766cf07e75964028857a1c2c0a4e95a87e6` | `2e89407248c7e191f7f8ea6a2885f9dc901246230afadd60e06595fc92bd805c` |
| `CHANGELOG.us.md` | `f2bf7ba9eb8cb182f1af3bc02608f8eea54ba73eb958a077f5f31cde13ae7f3d` | `d9a35a46ef438abaaa7c2bdf1d3c545fb6bcf943f84becdcd0c060125c508d52` |

- 安装后目录仍有 86 个文件，与安装前备份相比恰好这 7 个哈希变化；`lib/` 50 个、`locale/` 2 个逐文件与备份一致，`package.json`、`cordis.patch.yml`、图标和地区文件等均未改。没有残留安装临时文件；`client.js` 的落盘哈希与工作区候选一致。
- 过程异常与恢复：首次 `[System.IO.File]::Replace` 调用因参数错误未执行，检查确认已安装 `client.js` 仍是原哈希 `1348eb…`，只在目标目录留下一个已核验的临时副本；改用同目录 `Move-Item -Force` 后完成。复验后无临时文件残留。

## DSH 客户端重载与现场核对

- 安装后调用 DSH `plugin_manager` 的 `set_plugin`，目标 `include:dsh-opencode-bridge`、`enabled: true`，返回 `stage: enable`、`changed: true`、`application: applied`、`warnings: []`。随后分页读取全部 251 个插件条目，该行仍为 `enabled: true`、`fiberPhase: active`。这是对已启用行的重组合，让已改动的 `client.js` 进入已打开页面。
- 实时 Client `Slots.listSubTree` 对 `settings.section` 的投影中，`opencode-bridge` 是 `order: 30`、`active: true` 的占位。该检查确认注册仍在；它本身不证明页面已换用新代码。
- 约 18:20–18:28 用 CUA 截图检查当前标题为“日志等级bug — DeepSeek Harness”的窗口：通过设置快捷键打开“设置 → OpenCode Bridge → 诊断日志”。页面显示新增的说明“控制从现在起记录和显示的最低级别。修改立即生效；插件重启后，重新采用配置的 logLevel。”，下拉框显示 `warn`。新说明只存在于 C1 的 `client.js`，旧备份中的同名文件不含它，因此确认当前页面加载了修改后的客户端，不只是磁盘替换成功。没有在真实界面中选择或提交新的日志级别；界面只做了显示观察。
- 验证过程中菜单点击曾暂时切到已有会话“深色模式”，随即点回原会话“日志等级bug”；未发送消息或改动会话内容。之后已关闭设置对话框，窗口回到原会话并显示输入框。

## 记录同步后的复核

- 18:34 在同步任务记录和索引后复跑 `npm test`（exit 0，598 tests / 597 pass / 0 fail / 1 skipped，duration_ms 10461.4603）、`tsc --noEmit`（exit 0）和 `git diff --check`（exit 0，仅有行尾转换提示）。8 个业务、测试和面向用户的文档候选文件哈希仍与审查快照一致，已安装的 7 个文件与仓库候选逐一相同；索引已同步，当前哈希与 [PROGRESS](PROGRESS.md) 的复核行一致。

## 回退、边界与下一步

- 回退入口是上述 86 文件备份：可只还原表中 7 个文件到安装前版本，再对同一插件行执行一次已启用重组合。服务端 `lib/` 未变化，无需回退或重建服务端产物；未改配置或持久化数据。
- 独立审查的 R-001（P3：并发调级与禁用状态缺少自动化断言）仍为 `OPEN`，不阻断；本次未补测、未改候选。
- 现场核对只确认新界面加载并显示 `warn` 和新增说明；没有在真实界面逐级切换、提交失败或验证 `off` 停写。行为路径由独立审查复验的自动化测试覆盖，真实 GUI 的完整交互仍未手测。
- 包版本仍为 `1.4.0`，本次是当前 `desktop` profile 的本地已安装副本原地更新，并未发布或提升版本。后续正常重装或升级插件可能覆盖这些文件；正式交付前仍需把修复纳入发布流程。
- 未做：提交、推送、合并、发布、正式验收、归档、真实上游或凭据调用。当前没有阻塞；等待用户验收决定是否进入 `ACCEPTED`，以及后续由有权限的用户处理发布。
