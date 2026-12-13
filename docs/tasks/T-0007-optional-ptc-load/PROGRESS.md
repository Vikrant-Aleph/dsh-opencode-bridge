# T-0007 进度

- 工作区：`D:\project\opencode-free-model-dsh`，分支 `main`，HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a`。
- 候选：C1，未提交、未暂存。清单与指纹见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。
- 外部副作用：无。未安装、未重启桌面 DSH，未调用真实上游服务，未提交或推送。

## 子任务

| 工作项 | 状态 | 说明 |
|---|---|---|
| W-001 容错导入 | DONE | `src/code-mode.ts` 改为类型导入加模块级 `await import()` |
| W-002 降级分支 | DONE | 执行器缺失时记 `warn` 并返回 `undefined` |
| W-003 回归测试 | DONE | 新增解析钩子与两条测试，修复前后对照已完成 |
| W-004 文档与记录 | DONE | 中英文 README、技术设计、变更日志；本任务记录 |
| 独立审查 | TODO | 未送审；`IN_REVIEW` 仅表示自检完成 |

## 最近验证

环境：Windows 11 x64；Node `v24.21.0`；pnpm `11.28.5`；依赖按 `pnpm-lock.yaml` 安装。

| 时间（Asia/Shanghai，2026-12-13） | 命令 | 结果 |
|---|---|---|
| 约 03:43 | 阻断包解析后导入修复前 `lib/index.js` | 失败：`ERR_MODULE_NOT_FOUND`，来自 `lib/code-mode.js`（与 Issue 日志一致） |
| 约 03:45 | `pnpm install --frozen-lockfile` | 通过 |
| 约 03:45 | `pnpm typecheck` / `pnpm build`（修复前基线） | 通过 |
| 03:46:14 | `pnpm test`（修复前基线） | 通过：576 项，575 pass，1 skip |
| 约 03:47 | 修复后构建；重复阻断导入 | 通过：导入成功，`createCodeMode` 返回 `undefined`，一条 `warn` |
| 约 03:49 | `node --test tests/code-mode-optional-ptc.test.mjs` | 通过 2/2 |
| 约 03:50 | 同一测试对修复前构建 | 失败 1/2，错误为 `ERR_MODULE_NOT_FOUND`（预期） |
| 03:52:29 | `pnpm typecheck` / `pnpm build` / `pnpm test`（修复后，文档更新后复跑） | 通过：578 项，577 pass，1 skip |
| 03:53:51 | `pnpm test`（任务记录加入后最终复跑） | 通过：578 项，577 pass，1 skip，0 fail |
| 03:55 | `pnpm pack --pack-destination <隔离目录>` | 通过；包内含 `lib/code-mode.js`，不含测试与任务记录 |
| 03:56 | `pnpm test`（打包触发重建后复跑） | 通过：578 项，577 pass，1 skip，0 fail |

## 真实新宿主验证（2026-12-13）

- 用户把本机 DSH 更新到 `0.3.0-rc.1`；宿主不再包含 `@deepseek-ai/dsh-tool-executor-ptc`，改为 `@deepseek-ai/dsh-tool-registry-ptc`。
- 安装本候选（1.3.1 本地 tarball）后，`include:dsh-opencode-bridge` 的 `fiberPhase` 从 `null` 变为 `active`。这是 Issue #6 所报加载失败在真实新宿主上的直接反证。
- 候选随后叠加了 T-0008 的 0.3.0 兼容改动（能力门、图片字段、类型兼容），因此 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 的候选指纹只对应当时版本；本任务的加载修复结论仍成立，新候选的验证与风险归 T-0008。

## 未决与风险

- 未在真实 DSH 0.2.3-alpha.4 宿主上加载本候选；只模拟了“执行器包不可解析”。顶层 await 的宿主兼容性列为主要剩余风险。
- Code Mode 在 0.2.3-alpha.3+ 仍不可用，免费模型可能被上游拒绝。完整迁移需用户确认后另立任务。
- 未做独立审查，也未与 `v1.3.1` 已发布产物做二进制对比。

## 下一步

用户确认是否立项迁移到 `@deepseek-ai/dsh-tool-registry-ptc`；确认前不修改公共契约、不发布。

## 跨工作区可访问性

记录与候选都在当前工作区 `D:\project\opencode-free-model-dsh`。未提交内容不会自动出现在其他 worktree 或远程；交接需复制任务目录、源码、测试与本文档，并复核 HEAD 与指纹。
