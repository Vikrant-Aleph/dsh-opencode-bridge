# T-0013 REPORT-001 发布验收与 v1.4.4 结果

- 日期：2026-12-24（Asia/Singapore）。
- 候选：`b80011d91b1fcef6d600cac8085b2cfc6a5b7d5c`（`release: v1.4.4 with Russian UI localization`）；基线 `ef86e88769221dfb84fa0dbb38319ed56347f925`（PR #9 合并提交）。
- 依据：用户在本轮直接指令“发新版吧”，随后限定“继续1.4就行了，小版本更新”，作为本次验收和发布授权；功能来源 [PR #9](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/pull/9)，前序审查 [REVIEW-001](../../reviews/PR-009/REVIEW-001.md) 与 [REVIEW-002](../../reviews/PR-009/REVIEW-002.md) 见独立记录。本次未授权 npm publish 或 profile 安装。

## 验收

| 项目 | 结果 | 证据 |
|---|---|---|
| 版本与发布元数据 | 通过 | `node scripts/release-check.mjs --tag v1.4.4` 在发布候选返回 `Release validated: v1.4.4`，退出 0；package 与双语 README 版本针、锁设置一致 |
| 发布说明 | 通过 | `node scripts/release-notes.mjs 1.4.4` 退出 0，包含中英文“新增/文档”正文及 PR 贡献者鸣谢 |
| 类型检查与构建 | 通过 | 隔离候选 `tsc -p tsconfig.json --noEmit` 退出 0；clean 后 `tsc -p tsconfig.json` 退出 0 |
| 离线测试 | 已验证（CI 通过；本机 3 项受环境阻断） | 逐文件执行 58 个测试文件：616 项，611 通过、2 跳过、3 因本会话子进程 `EPERM`/`child failed` 失败；3 项能在主基线同样复现，均非本次发布改动导致。远端 Linux CI 的 `check` 与 release 工作流的 `build` 作业成功 |
| 候选打包 | 通过 | 隔离候选 `npm pack`（独立 npm cache）生成 `dsh-opencode-bridge-1.4.4.tgz`，259577 字节，SHA-256 `e924930a11806c323cef9c0838da2a21e5a0ee477c72c61c1c6c7d0a98734189`；`release-check --tag v1.4.4 --root <候选> --archive-dir <本地资产>` 通过，`release-checksum --verify` 退出 0 |
| 远端发布 | 通过 | 发布提交和标签已推送；`Change checks` run [51602401346](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51602401346) 与 `Tagged plugin release` run [51602401354](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51602401354) 均成功，后者 build/publish 作业 success |
| GitHub Release | 通过 | [v1.4.4](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.4)（id `496204381`）为 published、非 draft、非 pre-release，标签指向 `b80011d`。实际资产 `dsh-opencode-bridge-1.4.4.tgz` 260153 字节、SHA-256 `2fddaa9417ddc5bd6e3c7211be21bd5db8403e4df5228e4b3e56b2e5518d0c88`，以及 96 字节的 `SHA256SUMS`（SHA-256 `f3168889afa7ddac9847f961af6d60784557e970d2c9526405f3c3fee0104f3f`） |

实际 Release 资产已下载到隔离目录，`node scripts/release-checksum.mjs <下载目录> --verify` 退出 0；用 `git -c core.autocrlf=false archive b80011d` 的 LF 源码树加本地构建的 `lib/` 执行 `node scripts/release-check.mjs --tag v1.4.4 --root <LF树> --archive-dir <下载目录>` 返回 `Release validated: v1.4.4 (87 files)`，退出 0。本地 npm pack 字节与 CI pnpm pack 的已发布资产不同，验收以实际 GitHub Release 下载件为准。未修改或替换已发布资产。

## 未验证与剩余边界

- 未执行 npm publish；发布后 npm latest 仍为 `1.4.3`，npm 网站简介仍旧。插件商店 PR [#25916](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/25916) 仍为 open；dsh-market 的条目和缓存未验证更新。
- 未安装到任何 DSH profile，真实设置页的俄语渲染、Cyrillic 布局与俄语自然度未做 GUI/母语者审查；此前两轮审查保留的 R-003（本 PR 的独立仓库任务/实施记录）并未因发布自动消失。
- 本次 3 项本地测试因子进程沙箱失败；远端 tag 工作流成功执行了 `pnpm build`、`pnpm test` 和打包，但未在本机读取完整作业日志计数。

## 回退

不改写已发布的 `v1.4.4` 标签或 Release。若发现需纠正，按仓库流程发布新版本，或让用户改用已验证的 `v1.4.3` Release；本次没有数据迁移、配置 schema、权限或依赖变更。
