# T-0011 · REPORT-001 正式验收记录

日期：2026-12-23（Asia/Singapore）。候选 C1，需求 [SPEC-001](SPEC-001.md)、方案 [PLAN-001](PLAN-001.md)、实施 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。发布版本 `1.4.3`。

用户在本轮直接指令“发新版”，作为本任务的正式验收、提交、推送和 GitHub 新版本发布授权。本任务只调整普通重试预算（2 → 4），未送独立审查；按已记录的风险边界办理，不宣称真实 DSH 宿主端到端、真实上游、profile 安装或 GUI 已验证。未授权 npm publish。

## 逐项验收

| 验收项 | 结果 | 证据 |
|---|---|---|
| REQ-001 / AC-001 策略与预算 | 通过 | `providerRetryPolicy` 精确断言为 `normal`、`maxRetries:4`、原白名单、`initialDelayMs:2000`、`maxDelayMs:900000`、`jitterRatio:0.2`；见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。 |
| REQ-002 / AC-002 重试与等待 | 通过（离线） | 连续 `RATE_LIMIT` 与官方 `STREAM_CLOSED` 均最多 5 次请求；默认种子下四次延迟为 2000/4000/8000/16000 ms；`random()=0/1` 端点断言通过；15 分钟提示仍接受。 |
| REQ-002 / AC-003 不扩大重试面 | 通过 | 原有不可重试码、工具块开始后不可重试、取消与本地异常负对照在两个测试文件与全量套件中通过。 |
| REQ-003 / AC-004 文档与发布元数据 | 通过 | README/TECHNICAL 中英“最多四次”已同步；CHANGELOG 中英已把 `[未发布]` 的预算条目移入 `[1.4.3] - 2026-12-23`；版本针 `1.4.3` 与发布检查、发布说明、隔离构建和测试结果见 [PROGRESS](PROGRESS.md)。 |

## 未验证与剩余风险

- 未运行真实 DSH 桌面轮次、真实上游断流、profile 安装或 GUI；未送独立审查。发布依据是适配器策略、离线测试、隔离构建与已提供的验证证据；用户已知边界后直接授权发布。
- 本次只调整次数，不把预算改为官方客户端的 10 次，也不把本地退避上限改为 10 秒。最坏情况的自动重试等待从约 6 秒（3 次请求）提升到约 30 秒（5 次请求，抖动约 24–36 秒）；15 分钟 `Retry-After` 上限与不可重试分类不变。
- 已发布的 `v1.4.2` 仍是 2 次预算；`v1.4.3` 才包含 4 次预算。未发布 npm，未安装本地 profile。

## 回退

把 `src/adapter.ts` 的 `maxRetries` 改回 2 并回退版本针/文档/测试即可恢复 `v1.4.2` 行为；无数据迁移、配置 schema、权限或依赖变更。若发布后发现需要纠正，按仓库流程发布新版本，不重写已发布 tag 或 Release。

## 集成 / 发布

按仓库的 tag 发布流程提交 `main` 并推送轻量标签 `v1.4.3`：标签触发 `.github/workflows/release.yml`，从锁定依赖重新安装，执行类型检查、构建、离线测试、打包和发布校验，然后创建 GitHub Release 并上传 `.tgz` 与 `SHA256SUMS`。仓库当前发布流程不发布 npm。归档保持任务目录原位，只把索引条目移入历史区。

## 发布结果（2026-12-23）

- 发布提交 `d597de274afc8d5f497e985eca15a1b68e30ece1` 已推送 `main`；轻量标签 `v1.4.3` 指向同一提交并已推送。GitHub Release [v1.4.3](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.3)（id `494553938`）已发布，非 draft、非 pre-release，发布时间 `2026-12-23T12:31:53Z`。
- `Change checks`（run [51332754062](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51332754062)）成功；`Tagged plugin release`（run [51332754063](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51332754063)）的 `build` 与 `publish` 两个 job 均成功。实际发布资产为 `dsh-opencode-bridge-1.4.3.tgz`（255897 字节，SHA-256 `d276ce6277758b6c4e32edce0f784aa5579936b709de7be91aecfb34eb358ff4`）和 `SHA256SUMS`（96 字节，SHA-256 `40f821f73b3fbbb30c56ca480187ba18350b8b341f067195299056b4980c6538`）。
- 下载两件资产后，SHA-256 与 GitHub API digest、`SHA256SUMS` 一致，`node scripts/release-checksum.mjs <下载目录> --verify` 退出 0。以提交 `d597de2` 的 LF 树和归档内 `lib/` 运行 `node scripts/release-check.mjs --tag v1.4.3 --root <树> --archive-dir <下载目录>`，得到 `Release validated: v1.4.3 (86 files)`，退出 0。Windows 默认 CRLF 树初次比较仅因 `LICENSE` 换行字节不一致而失败，改用 LF 树后通过，没有替换或修改发布资产。
- 本地 `npm pack` 验证件与 CI 使用 `pnpm pack` 的发布件字节不同，验收以实际 GitHub Release 下载资产为准。未执行 npm publish；没有安装到当前 DSH profile。真实 DSH 宿主轮次等未验证边界仍按上文保留。
