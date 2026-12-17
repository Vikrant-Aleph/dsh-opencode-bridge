# T-0009 · REPORT-001 正式验收记录

日期：2026-12-17（Asia/Singapore）。候选 C1，需求 [SPEC-001](SPEC-001.md)、方案 [PLAN-001](PLAN-001.md)、实施 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)、独立审查 [REVIEW-001](REVIEW-001.md)、安装与现场核对 [CHECKPOINT-001](CHECKPOINT-001.md)。发布版本 `1.4.1`。

用户于本机安装并核对后，明确指令“归档，提交，push，发新版，npm我自己发”。该指令是 T-0009 的正式验收、归档、提交、推送与 GitHub 新版本发布授权；`npm publish` 不在授权内，由用户自行发布。

## 逐项验收

| 验收项 | 结果 | 证据 |
|---|---|---|
| AC-001 调级真实生效 | 通过 | [REVIEW-001](REVIEW-001.md#L48) 核实 `changeLevel` 调用既有 `/level`；`tests/log-level-settings.test.mjs` 第 1 条使用真实 `PluginLogger`、`LogService` 与 POST 路由确认 `debug` 生效、选择器和落盘同步。 |
| AC-002 初始级别与五级选项 | 通过 | 同文件第 2、5 条覆盖初始 `info` / `off`、选择器显示实际级别和选项包含 `off`；独立审查复核通过。 |
| AC-003 失败保留原状态并报错 | 通过 | 同文件第 3 条覆盖 `ok:false`、异常和未知级别回包；独立审查复核通过。 |
| AC-004 Refresh 采纳外部改级 | 通过 | 同文件第 4 条；独立审查复核通过。 |
| AC-005 `off` 停写 | 通过 | 同文件第 5 条；独立审查复核通过。 |
| AC-006 文案、同步、类型与回归 | 通过 | 中英文 `levelHint` / `levelFailed`、README/TECHNICAL/CHANGELOG 已同步；独立复验全量 598 tests / 597 pass / 1 skipped / 0 fail，`tsc --noEmit` exit 0。版本 `1.4.1` 的双语 CHANGELOG 与 README 版本针通过 `release-check.mjs --tag v1.4.1`。 |

## 安装与现场核对

已按用户“安装到当前DSH客户端”的追加授权，将 `client.js` 和六份同步文档安装到当前 `desktop` profile 的已安装副本，重组合返回 `application: applied`。真实 DSH 窗口中看到设置页的新增日志级别说明和显示 `warn` 的选择器。现场核对只确认页面加载新客户端，没有在真实界面逐级切换或提交新级别。该检查不是独立审查的替代证据。

## 未验证与剩余风险

- `R-001`（P3，并发调级与禁用状态的自动化断言）仍为 `OPEN`，不阻断；本次不改业务候选，不把它标为 `VERIFIED`。
- 真实 DSH GUI 已核对新界面加载，但没有逐级切换、提交失败或 `off` 停写的现场手测；这些行为由离线行为测试覆盖。未做窄屏或主题视觉检查，也未调用真实上游或凭据。
- 独立审查与本地测试不构成对 GitHub Actions 或发布结果的事实陈述；以 tag 工作流的实际运行结果为准。

## 回退

候选只改 `client.js`、新增一份测试、同步六份公开文档和任务记录，无数据迁移、无 schema 或 RPC 契约变更。需要回退时可恢复这三个源码/文案区域；已安装副本的原 86 文件备份可用于回退本机 `desktop` profile。若发布后需要回退，按仓库流程新增修复版本；本次不使用强制推送或改写已发布 tag。

## 集成 / 发布

`1.4.1` 以 `main` 上提交和 `v1.4.1` tag 触发 `.github/workflows/release.yml` 的 tag 工作流：构建、测试、打包、校验后创建 GitHub Release 并上传 `.tgz` 与 `SHA256SUMS`。不发布 npm。归档为索引把 T-0009 移入历史区，路径原地不动。

## 发布结果（2026-12-17）

- 发布提交 `2bef4faf2f13d12145d9d957a51674584932deb5` 已推送 `main`；轻量 tag `v1.4.1` 指向同一提交并已推送。GitHub Release [v1.4.1](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.1) 已发布，非 draft、非 pre-release。
- `Change checks`（run 50035293636）成功；`Tagged plugin release`（run 50035353040）的 `build` 与 `publish` 两个 job 均成功，发布资产为 `dsh-opencode-bridge-1.4.1.tgz`（253231 字节，SHA-256 `30b7d6e3ca212112f5931f7f51c250e276720620127085ad410a6c35536afbf9`）和 `SHA256SUMS`。下载资产后用 `release-checksum.mjs --verify` 验证通过；同一归档在 LF 提交树加现有 `lib/` 上通过 `release-check.mjs --tag v1.4.1 --archive-dir`，确认 86 个文件。
- 未执行 npm publish；npm 发布由用户本人完成。实际运行、下载与边界细节见 [PROGRESS](PROGRESS.md)。
