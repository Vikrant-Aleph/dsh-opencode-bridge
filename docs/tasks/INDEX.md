# 任务索引

- 策略：稳定路径、原地归档；任务收尾只移到本索引的历史区，不自动搬目录或加载历史任务。
- 默认活动任务：无。按用户指示、分支/worktree 与本索引确认目标；有冲突则暂停受影响部分。
- 下一建议编号：`T-0018`。编号须经索引维护者协调预留；各 worktree 不可独立取最大号加一，集成前复核冲突。编号不复用。
- 索引维护：主开发 Agent 在本任务工作区负责首次初始化，后续并行变更由指定维护者串行更新。汇总状态从 `TASK.md` 同步；最近同步 2026-12-28 22:22（Asia/Singapore）。

## 活动任务

| ID | 任务 | 类型 | 生命周期 | 集成 / 发布 | 负责角色 |
|---|---|---|---|---|---|
| T-0008 | [DSH 0.3.0-rc.1 兼容](T-0008-dsh-030-compat/TASK.md) | compatibility | `IN_REVIEW` | `MERGED` / `RELEASED`（`v1.4.0`） | 主开发 Agent |
| T-0007 | [可选 PTC 执行器缺失导致插件加载失败](T-0007-optional-ptc-load/TASK.md) | bugfix | `IN_REVIEW` | `MERGED` / `RELEASED`（`v1.4.0`） | 主开发 Agent |
| T-0003 | [文档风格优化](T-0003-doc-style-optimization/TASK.md) | docs | `IN_PROGRESS` | `NOT_MERGED` / `NOT_RELEASED` | 主开发 Agent |
| T-0004 | [README 横幅圆角化](T-0004-readme-banner-rounded-corners/TASK.md) | docs | `ACCEPTED` | `MERGED` / `RELEASED`（GitHub 源码树） | 主开发 Agent |
| T-0001 | [工程基础与上下文交接](T-0001-engineering-foundation/TASK.md) | governance | `IN_REVIEW` | `MERGED` / `RELEASED`（GitHub 源码树） | 主开发 Agent |

## 历史任务

| ID | 任务 | 类型 | 生命周期 | 集成 / 发布 | 负责角色 |
|---|---|---|---|---|---|
| T-0017 | [发布 v1.4.6](T-0017-release-v146/TASK.md) | release | `DONE` | `MERGED` / `RELEASED`（`v1.4.6`） | 主开发 Agent |
| T-0016 | [标题延后门控限定到桥接主模型会话](T-0016-title-routing-scope/TASK.md) | bugfix | `DONE` | `MERGED` / `RELEASED`（`v1.4.6`） | 主开发 Agent |
| T-0015 | [修复 DSH 0.4 的 locale 注入报错](T-0015-locale-inject-compat/TASK.md) | bugfix | `DONE` | `MERGED` / `RELEASED`（`v1.4.6`） | 主开发 Agent |
| T-0014 | [发布 Code Mode 执行宿主修复](T-0014-code-mode-execution-host-release/TASK.md) | release | `DONE` | `MERGED` / `RELEASED`（`v1.4.5`） | 主开发 Agent |
| T-0013 | [发布俄语界面本地化](T-0013-russian-ui-release/TASK.md) | release | `DONE` | `MERGED` / `RELEASED`（`v1.4.4`） | 主开发 Agent |
| T-0012 | [更新对外简介与 README 章节顺序](T-0012-copy-and-readme-order/TASK.md) | docs | `DONE` | `MERGED` / `RELEASED`（`v1.4.4`） | 主开发 Agent |
| T-0011 | [普通重试预算调整为四次](T-0011-retry-budget-four/TASK.md) | tuning | `DONE` | `MERGED` / `RELEASED`（`v1.4.3`） | 主开发 Agent |
| T-0010 | [传输断流在输出前后按原预算重试](T-0010-stream-drop-retry/TASK.md) | bugfix | `DONE` | `MERGED` / `RELEASED`（`v1.4.2`） | 主开发 Agent |
| T-0009 | [设置页日志级别不生效](T-0009-log-level-setting/TASK.md) | bugfix | `DONE` | `MERGED` / `RELEASED`（`v1.4.1`） | 主开发 Agent |
| T-0005 | [SSE 提前结束被误判为成功](T-0005-sse-premature-eof/TASK.md) | bugfix | `DONE` | `MERGED` / `RELEASED`（`v1.3.1`） | 主开发 Agent |
| T-0006 | [模型连接与官方 OpenCode 对齐](T-0006-opencode-model-parity/TASK.md) | compatibility | `DONE` | `MERGED` / `RELEASED`（`v1.3.1`） | 主开发 Agent |
| T-0002 | [Tidepool Alpha Free 模型不可用与模型刷新排查](T-0002-tidepool-model-refresh/TASK.md) | investigation | `DONE` | `MERGED` / `RELEASED`（GitHub `v1.3.0`） | 主开发 Agent |

既有独立审计保留原处，不自动转为已验收任务。
