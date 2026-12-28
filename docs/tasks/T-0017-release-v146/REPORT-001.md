# T-0017 REPORT-001 发布验收与 v1.4.6 结果

- 日期：2026-12-28（Asia/Singapore）。
- 候选：`124379b5a15a5dcc4491056b95f9ede49ef50ad7`（`release: v1.4.6 with locale and title-gate fixes`）；基线 `a6ee4ca5321c03c35e046db4873bb1ad54f1831c`（已推送的 locale 修复）。轻量标签 `v1.4.6` 指向候选。
- 依据：用户本轮直接要求“推送并发布新版1.4.6”，授权本次版本更新、提交、推送、标签和 GitHub Release；未授权 npm publish 或 DSH profile 安装。

## 验收

| 项目 | 结果 | 证据 |
|---|---|---|
| 版本与发布元数据 | 通过 | `node scripts/release-check.mjs --tag v1.4.6` 返回 `Release validated: v1.4.6`，退出 0；package 与双语 README 版本针一致 |
| 发布说明 | 通过 | `node scripts/release-notes.mjs 1.4.6` 退出 0，生成 19 行中英文说明，包含 locale 注入修复与标题门控收窄两条正文 |
| 类型检查与构建 | 通过 | 隔离候选 `release-check --tag v1.4.6`、clean 后 `tsc -p tsconfig.json`、`tsc -p tsconfig.json --noEmit` 均退出 0 |
| 离线测试 | 通过 | 隔离候选执行 `node --test tests/*.test.mjs`：626 项，625 通过、1 既有跳过、0 失败，退出 0；相关定向 39 项全通过 |
| 远端 CI | 通过 | `Change checks` run [52313710298](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/52313710298) 与 `Tagged plugin release` run [52313720121](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/52313720121) 均 completed / success；后者 build、publish 作业 success |
| GitHub Release | 通过 | [v1.4.6](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.6)（id `500981447`）为 published、非 draft、非 pre-release，published_at `2026-12-28T14:20:10Z`，标签指向 `124379b`。资产 `dsh-opencode-bridge-1.4.6.tgz` 263473 字节、SHA-256 `843e21e6a9c5a01fe4fe26100bd111b95750fc9d96ad350d760377eede857a2e`，以及 96 字节的 `SHA256SUMS`（SHA-256 `5c2d98a2a0af45a7e9a29dd336a71a3fe0d1716b94cc8c1b9b889ab6b3865957`） |

实际 Release 资产已下载到隔离临时目录，`node scripts/release-checksum.mjs <下载目录> --verify` 退出 0；下载资产 SHA-256 与 GitHub API digest 一致。验证后临时资产目录已清理，未修改已发布资产。

## 未验证与剩余边界

- 未执行 npm publish；仓库的 tag 工作流只创建 GitHub Release，npm latest 是否更新不在本次仓库流程内确认。
- 未安装到 DSH profile，也未在真实 DSH 桌面环境重载或复测 locale 与标题门控；本次发布以隔离构建、离线测试、真实 Cordis 调度测试、Cordis 4.1/DSH 0.4 源码核对及已运行的 GitHub Actions 结果为准。
- 本地工作区被忽略的 `lib/` 未被覆盖；本次隔离验证使用独立构建产物。

## 回退

不改写已发布的 `v1.4.6` 标签或 Release。若发现需要纠正，按仓库流程发布新版本；本次包含标题门控作用域修复、locale 可选读取修复和版本文档更新，无依赖或配置 schema 变更。
