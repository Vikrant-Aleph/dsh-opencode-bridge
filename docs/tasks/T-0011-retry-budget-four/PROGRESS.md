# PROGRESS T-0011

- 更新时间：2026-12-23（Asia/Singapore；验收、`v1.4.3` 发布并归档）。主开发 Agent 负责调查、实现、测试、记录、验收与发布；无并行写者。工作区 `D:\project\opencode-free-model-dsh`，分支 `main`，发布前 HEAD `cd17ebea60a2855d10f0e9b66162364d9da4d875`（`v1.4.2` 发布记录提交），发布提交 `d597de274afc8d5f497e985eca15a1b68e30ece1`。当前生命周期 `DONE`（原地归档），集成 / 发布 `MERGED` / `RELEASED`（`v1.4.3`）。
- 当前候选 C1：处理用户“把次数改成4吧”的直接指令，只把 `providerRetryPolicy` 的 `maxRetries` 从 2 改为 4。文件与指纹见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)；任务记录与索引不计入业务候选。
- 工作区范围：开始时工作区干净；前序 `T-0010` 已经 `DONE` 并随 `v1.4.2` 发布，本任务不改写其历史记录。差异仅在此工作区可访问，跨分支/worktree/远程不可见；`lib/` 未重建，验证在隔离副本中完成。
- 外部操作：用户 2026-12-23 直接指令“发新版”，据此提交、推送 `main` 与 `v1.4.3` tag，并由 GitHub tag 工作流发布 `v1.4.3`；未执行 npm publish、未调用真实上游/凭据、未安装 profile。

## 工作项

| 工作项 | 状态 | 证据 / 完成内容 |
|---|---|---|
| W-001 策略预算 | DONE | [adapter.ts](../../../src/adapter.ts) 的 `maxRetries` 改为 4；`normal`、`retryableCodes`、`initialDelayMs:2000`、`maxDelayMs:900000`、`jitterRatio:0.2` 保持。 |
| W-002 回归与契约模拟 | DONE | `retry-integration.test.mjs` 更新策略、5 次请求、四次延迟、15 分钟提示；`stream-drop-retry.test.mjs` 更新策略、断流耗尽和抖动端点；两个 `normalContract` 均按 DSH 抖动公式计算。 |
| W-003 双语文档 | DONE | README/TECHNICAL 中英从“最多两次”改为“最多四次”；CHANGELOG 中英在 `[未发布]` 记录预算变更，保留 v1.4.2 历史条目。 |
| W-004 验证与记录 | DONE | 隔离基线红灯、隔离构建、类型检查、定向 160 项、全量 616 项与候选指纹已记录在 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。 |
| 独立审查 / 验收 | DONE | 未送独立审查；用户直接指令“发新版”，[REPORT-001](REPORT-001.md) 记录正式验收，按 `v1.4.3` 发布流程办理。 |

## 基线与结果摘要

- 基线（`%TEMP%\t0011-retry-budget-baseline`，由 `v1.4.2` HEAD 构建，仅叠加更新后的两个测试）：58 tests、49 pass、9 fail、0 skip，exit 1。失败覆盖旧策略 `maxRetries=2`、旧 3 次请求/2 个延迟、旧 15 分钟提示 3 次请求等。
- 修复后（`%TEMP%\t0011-retry-budget-staging`，`v1.4.2` HEAD 叠加候选源码、测试与文档）：`tsc --noEmit` 与 `tsc` 构建 exit 0；定向 11 个测试文件 160 pass、0 fail；全量 `node --test tests/*.test.mjs` 616 tests、615 pass、1 既有可选 pnpm 夹具 skip、0 fail，exit 0，duration_ms 14598.0936。
- 行为口径：最多 4 次重试、共最多 5 次模型请求；默认种子下本地等待为 2000/4000/8000/16000 ms，`random()=0` 为 1600/3200/6400/12800 ms，`random()=1` 约 2400/4800/9600/19200 ms；15 分钟 `providerRetryAfterMs` 上限与不可重试分类未变。

## 阻塞与下一步

- 阻塞：无。
- 边界：未运行真实 DSH 桌面轮次、真实上游、profile 安装或 GUI；`lib/` 未重建，运行中插件未获得候选；已发布的 `v1.4.2` 仍是 2 次策略。用户已直接授权发布 `v1.4.3`，未授权 npm publish 或安装 profile。
- 下一步：本任务已归档；未发布 npm。真实 DSH 宿主轮次等剩余风险保留；后续变更另开任务。

## 正式验收与 v1.4.3 发布准备（2026-12-23）

- 用户直接指令“发新版”；[REPORT-001](REPORT-001.md) 记录正式验收与发布授权，任务转 `ACCEPTED`。未送独立审查；按单参数低风险变更直接发布，未执行 npm publish。
- 版本变更：`package.json` 从 `1.4.2` 升为 `1.4.3`；双语 README 各 4 处版本针同步；双语 CHANGELOG 将预算条目移入 `[1.4.3] - 2026-12-23`，保留空的 `[未发布]` / `[Unreleased]` 小节，历史 `1.4.2` 条目不改。
- 元数据：`node scripts/release-check.mjs --tag v1.4.3` → `Release validated: v1.4.3`；`node scripts/release-notes.mjs 1.4.3` 生成 17 行中英正文，exit 0；`git diff --check` exit 0（仅行尾提示）。
- 隔离验证（`%TEMP%\t0011-release-1.4.3`，由当前工作区源码/文档/任务记录叠加 `main@cd17ebe` 归档，`node_modules` 以 junction 复用）：`node scripts/clean.mjs`、`tsc --noEmit`、`tsc` 构建均 exit 0；全量 `node --test tests/*.test.mjs` → 616 tests、615 pass、1 既有可选 `pnpm pack` 夹具 skip、0 fail、exit 0，duration_ms 15697.0901。
- 本地发布资产（`%TEMP%\t0011-release-assets`）：`npm pack --pack-destination <assets> --json` exit 0，生成 `dsh-opencode-bridge-1.4.3.tgz`（255564 字节，SHA-256 `0e61ecb11aeae8bd5c0db025e627674bf751cbb6aa1df87faa9f41347a27e04e`）与 `SHA256SUMS`（96 字节，SHA-256 `b507e587ee9cce46901c415c8409fbcfb70784e1c2a60508f96d6d1b1dc71a6d`）；`release-check.mjs --tag v1.4.3 --root <staging> --archive-dir <assets>` → `Release validated: v1.4.3 (86 files)`，exit 0；`release-checksum.mjs <assets> --verify` exit 0。

## v1.4.3 发布结果（2026-12-23）

- 发布提交 `d597de274afc8d5f497e985eca15a1b68e30ece1`（`release: v1.4.3 with four retries for transient failures`）已推送 `main`；轻量 tag `v1.4.3` 指向同一提交并已推送。`git ls-remote` 核对 `refs/heads/main` 与 `refs/tags/v1.4.3` 均为该提交。
- GitHub `Change checks` run [51332754062](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51332754062) 成功（`check` job success）；`Tagged plugin release` run [51332754063](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/51332754063) 成功（`build` 与 `publish` job 均 success）。
- GitHub Release [v1.4.3](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.3)（id `494553938`）已发布，`draft=false`、`prerelease=false`，发布时间 `2026-12-23T12:31:53Z`，tag 指向 `d597de2`。
- 实际 Release 资产：`dsh-opencode-bridge-1.4.3.tgz`（255897 字节，SHA-256 `d276ce6277758b6c4e32edce0f784aa5579936b709de7be91aecfb34eb358ff4`）与 `SHA256SUMS`（96 字节，SHA-256 `40f821f73b3fbbb30c56ca480187ba18350b8b341f067195299056b4980c6538`）。下载到 `%TEMP%\t0011-release-download` 后 `release-checksum.mjs <dir> --verify` exit 0，与 GitHub API digest 和 `SHA256SUMS` 一致。
- 归档复核：用 `git -c core.autocrlf=false archive d597de2` 的 LF 树加上归档内 `lib/` 运行 `release-check.mjs --tag v1.4.3 --root <tree> --archive-dir <download>` → `Release validated: v1.4.3 (86 files)`，exit 0。此前以 Windows 默认 CRLF 树比较时 `LICENSE` 字节不一致，属于换行差异，改用 LF 树后通过，没有改动下载资产。
- 任务已原地归档，索引移入历史区，TASK 标 `DONE`、`MERGED` / `RELEASED`。未执行 npm publish，未安装当前 DSH profile；真实 DSH 宿主轮次等未验证边界保留。本段在 tag/Release 之后提交，不改写 tag 或 Release。
