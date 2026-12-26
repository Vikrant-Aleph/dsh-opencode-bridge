# T-0014 REPORT-001 发布验收与 v1.4.5 结果

- 日期：2026-12-26（Asia/Singapore）。
- 候选：`1df58e911213978e46df3977bc1f4eea8acb53cc`（`release: v1.4.5 with Code Mode execution-host fix`）；基线 `e814123554b85c0237b590c700cd6e91875bda60`（贡献者鸣谢提交）。轻量标签 `v1.4.5` 指向候选。
- 依据：用户在本轮直接要求“发一个新版吧，1.4.5”，授权本次版本更新、提交、推送、标签和 GitHub Release；功能修改来自 [PR #11](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/pull/11)。未授权 npm publish 或 DSH profile 安装。

## 验收

| 项目 | 结果 | 证据 |
|---|---|---|
| 版本与发布元数据 | 通过 | `node scripts/release-check.mjs --tag v1.4.5` 返回 `Release validated: v1.4.5`，退出 0；package 与双语 README 的安装命令、本地包版本针一致 |
| 发布说明 | 通过 | `node scripts/release-notes.mjs 1.4.5` 退出 0，包含中英文“修复”正文和对 `@MPFROC` 的鸣谢 |
| 类型检查与构建 | 通过 | 隔离候选 `tsc -p tsconfig.json --noEmit` 退出 0；clean 后 `tsc -p tsconfig.json` 退出 0 |
| 离线测试 | 通过 | 隔离候选执行 `node --test 'tests/*.test.mjs'`：621 项，620 通过、1 跳过、0 失败，退出 0 |
| 远端 CI | 通过 | `Change checks` run [51930337181](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51930337181) 与 `Tagged plugin release` run [51930341544](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51930341544) 均 completed / success；后者 build、publish 作业 success |
| GitHub Release | 通过 | [v1.4.5](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.5)（id `498259748`）为 published、非 draft、非 pre-release，published_at `2026-12-26T09:48:32Z`，标签指向 `1df58e9`。资产 `dsh-opencode-bridge-1.4.5.tgz` 261154 字节、SHA-256 `70a0450977090d4d1f82ba7e822dcc3cd985252cad9709d6802ddbc957c1a3d7`，以及 96 字节的 `SHA256SUMS`（SHA-256 `f6b5cd01498938e994d390bc67debe87b89bd909d4e0fbdbca84c119852d288d`） |

实际 Release 资产已下载到隔离目录，`node scripts/release-checksum.mjs <下载目录> --verify` 退出 0；用 `git -c core.autocrlf=false archive v1.4.5` 的 LF 源码树重新构建后，`node scripts/release-check.mjs --tag v1.4.5 --root <源码树> --archive-dir <下载目录>` 返回 `Release validated: v1.4.5 (87 files)`，退出 0。未修改已发布资产。

## 未验证与剩余边界

- 未执行 npm publish；仓库的 tag 工作流只创建 GitHub Release，npm latest 是否更新不在本次仓库流程内确认。
- 未安装到 DSH profile，也未在真实 DSH Go 环境重新执行 Issue #10 的复现步骤；本次发布以已合并 PR #11 的 live 验证记录、上游源码核对和隔离构建为准。
- 本地工作区被忽略的 `lib/` 在拉取后可能仍是旧构建；本次隔离验证使用独立构建产物，没有覆盖工作区中的 `lib/`。

## 回退

不改写已发布的 `v1.4.5` 标签或 Release。若发现需要纠正，按仓库流程发布新版本；本次没有依赖或配置 schema 变更。
