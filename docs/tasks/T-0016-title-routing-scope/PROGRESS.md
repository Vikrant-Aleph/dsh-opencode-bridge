# PROGRESS T-0016

- 更新时间：2026-12-28 22:20（Asia/Singapore）。
- 所有权：主开发 Agent 负责调查、实现、测试与记录。
- 工作区：`D:\project\opencode-free-model-dsh`，分支 `main`；实现阶段基线为 `a6ee4ca5321c03c35e046db4873bb1ad54f1831c`，发布提交 `124379b5a15a5dcc4491056b95f9ede49ef50ad7`（`release: v1.4.6 with locale and title-gate fixes`）已推送并打轻量标签 `v1.4.6`。用户原有 4 个 `.tmp-dsh-*` 未跟踪文件不在范围内。
- 环境：Node `v24.18.0`，仓库 devDependency Cordis `4.1.0`；本机 DSH `0.4.0-rc.1`。构建只在临时隔离目录执行，工作区 `lib/` 未覆盖。

## 工作项

| 工作项 | 状态 | 说明 |
|---|---|---|
| 只读调查 | DONE | [INVESTIGATION-001](INVESTIGATION-001.md) 保留；结论为标题门控仅在标题请求路由到本插件 adapter 时触发，但共享辅助模型设为 OpenCode Bridge 时会影响非桥接主模型会话的标题。 |
| W-001 红灯测试 | DONE | 旧 `lib/title-gate.js` 上：16 tests，12 pass / 4 fail / 0 skip，exit 1；新增非桥接主模型、配置 provider、事件回退、未知路由路径失败。 |
| W-002 门控作用域 | DONE | `title-gate.ts` 仅对主请求 provider 属于本插件 `providers` 的会话等待；优先 `requestHeader()`，回退 `request/header` 事件/日志快照；无法确认时不延后。 |
| W-003 provider 接线 | DONE | `index.ts` 先计算 `providers`，再传给 `createTitleTurnGate`；移除后面的重复声明。 |
| W-004 测试与文档 | DONE | `tests/title-gate.test.mjs` 重写覆盖 11 条门控场景；双语 README、TECHNICAL、CHANGELOG 与任务记录同步。 |
| 独立验证与验收 | DONE | 独立验证 `PASS`；用户明确指令“推送并发布新版1.4.6”，标题修复随 `124379b` 提交、推送并进入 `v1.4.6` GitHub Release；未安装 profile，未执行 npm publish。 |

## 根因与结果

- 原门控只检查“标题请求是否进入本插件 adapter”和会话是否在运行轮次，没有核对会话主请求使用的 provider。因此主模型为其他 provider、但标题经共享辅助模型路由到 OpenCode Bridge 的会话也会被等待或跳过。
- 新实现优先读取会话当前 `requestHeader().config.provider`，旧事件不会覆盖当前 header；无该方法时回退到实时/快照 `request/header` 事件。未确认主路由或主路由不属于本插件配置时立即返回 `true`，桥接主模型会话的完成/失败/取消/释放语义保持不变。

## 验证结果（标题修复）

| 阶段 | 命令 / 方法 | 结果 |
|---|---|---|
| 红灯（旧工作区 `lib/title-gate.js`） | `node --test tests/title-gate.test.mjs tests/title-deferral.test.mjs` | exit 1；16 tests，12 pass / 4 fail。 |
| 隔离构建（含最终文档覆盖） | 临时目录 `git archive HEAD` 叠加候选文件，临时 junction `node_modules`；`node scripts/clean.mjs`、`node node_modules/typescript/bin/tsc -p tsconfig.json` | clean exit 0，build exit 0；临时目录已清理。 |
| 修复后定向 | 隔离目录 `node --test tests/title-gate.test.mjs tests/title-deferral.test.mjs` | exit 0；16 tests，16 pass / 0 fail。 |
| 修复后全量 | 隔离目录 `node --test tests/*.test.mjs` | exit 0；626 tests，625 pass / 0 fail / 1 skipped（既有跳过项），duration 14185.6305 ms。 |
| 最终复核（本记录写入后） | 隔离目录重建并运行 `tsc --noEmit`、定向与全量测试；`git diff --check` | 通过；定向 16 pass；全量 626 tests，625 pass / 0 fail / 1 skipped；详见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。 |

## 边界、阻塞与下一步

- 阻塞：无。
- 未覆盖：未在本机桌面进程重载候选、未操作真实设置页、未安装 profile；行为由真实 DSH 0.2.2/0.4 源码类型与隔离测试验证。
- 发布结果：`main` 已推送到 `124379b`，`v1.4.6` tag 指向同一提交；`Change checks` run 52313710298 与 `Tagged plugin release` run 52313720121 均 success，GitHub Release [v1.4.6](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.6) 已发布，详见 [T-0017 REPORT-001](../T-0017-release-v146/REPORT-001.md)。
- 下一步：无自动待办；任务完成并归档。
