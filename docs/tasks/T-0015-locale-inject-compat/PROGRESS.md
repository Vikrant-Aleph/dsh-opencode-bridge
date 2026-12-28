# PROGRESS T-0015

- 更新时间：2026-12-28 21:14（Asia/Singapore）。
- 所有权：主开发 Agent 负责调查、实现、测试与记录。
- 工作区：`D:\project\opencode-free-model-dsh`，分支 `main`，基线 HEAD `bd047096a414c1522bc192491248024ef386b067`；用户原有 4 个 `.tmp-dsh-*` 未跟踪文件不在范围内。
- 环境：Node `v24.18.0`，仓库 devDependency Cordis `4.1.0`；本机运行的 DSH 为 `0.4.0-rc.1`，其客户端 Cordis 为 `4.3.0`。

## 工作项

| 工作项 | 状态 | 说明 |
|---|---|---|
| W-001 真实 Cordis 红灯测试 | DONE | 新增真实 `Context`/`plugin` 调度测试；修正跨 VM realm 断言后，有效红灯为 13 pass / 1 fail，错误与 issue 一致。 |
| W-002 修复 locale 读取 | DONE | `client.js` 改用 `ctx.get('locale')`；`inject` 保持 `['slots']`；注册先于绑定。 |
| W-003 夹具与异常路径 | DONE | `client-boot` 与 `presentation-copy` 假 `ctx` 改为通过 `get('locale')` 提供；保留注册、绑定与 `ctx.get` 异常测试。 |
| W-004 文档与 issue 回复 | DONE | 中英文 CHANGELOG 未发布条目已同步；issue 回复草稿只保留在本轮对话，用户明确要求不写入项目、不纳入提交或推送。 |
| 独立验证与验收 | IN_REVIEW | 已准备候选指纹与实施报告；等待独立验证与用户验收，未提交/发布。 |

## 根因与结论

- `client.js` 声明 `inject: ['slots']`，却在 `apply()` 直接读取 `ctx.locale`。
- Cordis 4.1.0 的探针显示：根直接提供的服务可能被放行，由同级插件提供的服务则会抛出同样的未注入错误；Cordis `ctx.get('locale')` 在两种情况下都可用。现有测试用普通对象假 `ctx`，绕过了注入检查。
- 修复后定向测试 14/14；全量 622 tests：621 pass、0 fail、1 既有 skip；类型检查 exit 0；隔离构建 exit 0，50 个 `lib/` 文件与工作区逐文件相同；`git diff --check` exit 0。
- 详见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。未在真实 DSH 窗口或已安装 profile 中验证；未改依赖、锁文件、服务端与 `lib/`。
- issue 回复不落盘，避免把面向单个 Issue 的答复带进仓库或推送历史；用户 2026-12-28 明确要求删除项目内的回复草稿文件。

## 下一步

独立验证/用户审查候选与 issue 回复；获得进一步授权前不提交、不推送、不发布、不安装 profile。任务记录与进度按审查结果更新。
