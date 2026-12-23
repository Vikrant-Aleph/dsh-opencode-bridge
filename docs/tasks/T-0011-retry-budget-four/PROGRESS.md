# PROGRESS T-0011

- 更新时间：2026-12-23（Asia/Singapore；验收与 `v1.4.3` 发布准备）。主开发 Agent 负责调查、实现、测试、记录与发布；无并行写者。工作区 `D:\project\opencode-free-model-dsh`，分支 `main`，HEAD `cd17ebea60a2855d10f0e9b66162364d9da4d875`（`v1.4.2` 发布记录提交）。当前生命周期 `ACCEPTED`，集成 / 发布 `NOT_MERGED` / `NOT_RELEASED`（`v1.4.3` 发布准备中）。
- 当前候选 C1：处理用户“把次数改成4吧”的直接指令，只把 `providerRetryPolicy` 的 `maxRetries` 从 2 改为 4。文件与指纹见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)；任务记录与索引不计入业务候选。
- 工作区范围：开始时工作区干净；前序 `T-0010` 已经 `DONE` 并随 `v1.4.2` 发布，本任务不改写其历史记录。差异仅在此工作区可访问，跨分支/worktree/远程不可见；`lib/` 未重建，验证在隔离副本中完成。
- 外部操作：无。只运行本地 TypeScript、Node 测试和隔离构建；未调用真实上游、凭据或 profile，未提交、推送、发布或安装。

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
- 下一步：完成版本针、隔离构建、发布元数据/资产校验，提交 `main` 并推送 `v1.4.3` tag；随后按实际 GitHub Actions 与 Release 结果更新验收记录与索引。

## 正式验收与 v1.4.3 发布准备（2026-12-23）

- 用户直接指令“发新版”；[REPORT-001](REPORT-001.md) 记录正式验收与发布授权，任务转 `ACCEPTED`。未送独立审查；按单参数低风险变更直接发布，未执行 npm publish。
- 版本变更：`package.json` 从 `1.4.2` 升为 `1.4.3`；双语 README 各 4 处版本针同步；双语 CHANGELOG 将预算条目移入 `[1.4.3] - 2026-12-23`，保留空的 `[未发布]` / `[Unreleased]` 小节，历史 `1.4.2` 条目不改。
- 元数据：`node scripts/release-check.mjs --tag v1.4.3` → `Release validated: v1.4.3`；`node scripts/release-notes.mjs 1.4.3` 生成 17 行中英正文，exit 0；`git diff --check` exit 0（仅行尾提示）。
- 隔离验证（`%TEMP%\t0011-release-1.4.3`，由当前工作区源码/文档/任务记录叠加 `main@cd17ebe` 归档，`node_modules` 以 junction 复用）：`node scripts/clean.mjs`、`tsc --noEmit`、`tsc` 构建均 exit 0；全量 `node --test tests/*.test.mjs` → 616 tests、615 pass、1 既有可选 `pnpm pack` 夹具 skip、0 fail、exit 0，duration_ms 15697.0901。
- 本地发布资产（`%TEMP%\t0011-release-assets`）：`npm pack --pack-destination <assets> --json` exit 0，生成 `dsh-opencode-bridge-1.4.3.tgz`（255564 字节，SHA-256 `0e61ecb11aeae8bd5c0db025e627674bf751cbb6aa1df87faa9f41347a27e04e`）与 `SHA256SUMS`（96 字节，SHA-256 `b507e587ee9cce46901c415c8409fbcfb70784e1c2a60508f96d6d1b1dc71a6d`）；`release-check.mjs --tag v1.4.3 --root <staging> --archive-dir <assets>` → `Release validated: v1.4.3 (86 files)`，exit 0；`release-checksum.mjs <assets> --verify` exit 0。
