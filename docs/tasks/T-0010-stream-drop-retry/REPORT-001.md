# T-0010 · REPORT-001 正式验收记录

日期：2026-12-23（Asia/Singapore）。候选 C2，需求 [SPEC-002](SPEC-002.md)、方案 [PLAN-002](PLAN-002.md)、实施 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)、审查 [REVIEW-001](REVIEW-001.md) / [REVIEW-002](REVIEW-002.md)、问题台账 [FIXES](FIXES.md)。发布版本 `1.4.2`。

用户在本轮独立复审通过后明确指令“结束审查，归档任务，发布新版”。该指令是 T-0010 的正式验收、任务归档、提交、推送和 GitHub 新版本发布授权。复审已经记录真实 DSH 宿主体验等未验证边界；本轮按用户的直接指令办理验收与发布，不把这些边界写成已现场验证，也不执行 npm publish。

## 逐项验收

| 验收项 | 结果 | 证据 |
|---|---|---|
| AC-001 normal 策略与预算 | 通过 | [REVIEW-002](REVIEW-002.md) 复核策略码、`normal`、两次上限和原退避参数；[新增策略测试](../../../tests/stream-drop-retry.test.mjs#L76-L88)与既有精确断言通过。 |
| AC-002 输出前后重试与抖动 | 通过（离线） | 同文件第 2–6、17、18 条覆盖输出前、文本后、思考后重试、三次耗尽与抖动端点；独立复审复跑通过，并以本机回环断连确认可重试部分流。 |
| AC-003 不扩大重试面 | 通过 | 新增第 7–16 条覆盖协议、过滤、工具、取消与三类本地异常；独立复审用重复工具名探针确认 `UNKNOWN`、不可重试、零 `fetch`，真正传输拒绝仍可重试。R-001、R-002 已由独立审查标为 `VERIFIED`。 |
| AC-004 历史与失败片段边界 | 通过（适配器与合成契约） | 新增测试第 2–4 条核对重试请求 `messages` 不变、第二请求不含失败 marker、首次保留失败片段；既有已确认工具历史用例通过。 |
| AC-005 文档、构建和回归 | 通过 | 双语 README / TECHNICAL / CHANGELOG 同步，版本针为 `1.4.2`；独立复审隔离类型检查、构建 exit 0，定向 160 项全部通过，全量 616 项中 615 通过、0 失败、1 项既有可选夹具跳过。 |

## 未验证与剩余风险

- 独立审查共两轮，无 P0/P1；R-001、R-002 两项 P2 已关闭为 `VERIFIED`，审查循环结束。真实 DSH 桌面轮次、真实上游传输断流、profile 安装和 GUI 未运行，发布依据是本地适配器、已核对的宿主源码、离线回归及本机回环探针。用户在上述边界已记录后要求发布；正式验收不将上述项目标为已现场验证。
- 公开入口导出的 `fetchWithPool` 现在以 `TransportFailure` 包装真实传输错误，直接编程调用者可能观察到错误类型变化；仓库内调用路径已适配，兼容边界保留到后续公开 API 整理。
- 独立审查不等于 GitHub Actions 结果。发布提交、工作流、资产和校验结果以 [PROGRESS](PROGRESS.md) 的发布记录与实际线上结果为准。

## 回退

候选只改适配器、代理传输分类、三个测试文件、双语文档和任务记录，无数据迁移、配置 schema、权限或持久化状态变化。源码回退可恢复 C1 对应片段；本次发布不重写已发布 tag 或覆盖已存在 Release，若发布后需要纠正，按仓库流程提交修复版本。`lib/` 由发布工作流从已提交源码构建，工作区旧产物不进入提交。

## 集成 / 发布

按仓库的 tag 发布流程提交 `main` 并推送轻量标签 `v1.4.2`：标签触发 `.github/workflows/release.yml`，从锁定依赖重新安装，执行类型检查、构建、离线测试、打包和发布校验，然后创建 GitHub Release 并上传 `.tgz` 与 `SHA256SUMS`。仓库当前发布流程不发布 npm。归档保持任务目录原位，只把索引条目移入历史区。

## 发布结果（2026-12-23）

- 发布提交 `88e663529494b43114347d10c0e40824cd75b6de` 已推送 `main`；轻量标签 `v1.4.2` 指向同一提交并已推送。GitHub Release [v1.4.2](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.2)（id `494482473`）已发布，非 draft、非 pre-release，发布时间 `2026-12-23T11:34:50Z`。
- `Change checks`（run [51321979634](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51321979634)）成功；`Tagged plugin release`（run [51322024857](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51322024857)）的 `build` 与 `publish` 两个 job 均成功。发布资产为 `dsh-opencode-bridge-1.4.2.tgz`（255603 字节，SHA-256 `223ead10cf83462d744440c9f34545e56a650c7b7067a8ff60e3d49e5a59a17c`）和 `SHA256SUMS`（96 字节，SHA-256 `c21041abcc93b756b66bb5b77820fed944b548e06b545fea5f1e994ecc925a8a`）。
- 下载两件资产后，SHA-256 与 GitHub Release digest、`SHA256SUMS` 一致，`node scripts/release-checksum.mjs <下载目录> --verify` 退出 0。以提交 `88e6635` 的 LF 树和归档内 `lib/` 运行 `node scripts/release-check.mjs --tag v1.4.2 --root <树> --archive-dir <下载目录>`，得到 `Release validated: v1.4.2 (86 files)`，退出 0。Windows 工作区换行副本的初次比较仅因 `client.js` CRLF 对 LF 不一致；改用提交的 LF 树后通过，没有替换或修改发布资产。
- 未执行 npm publish；没有安装到当前 DSH profile。真实 DSH 宿主轮次等未验证边界仍按上文保留。
