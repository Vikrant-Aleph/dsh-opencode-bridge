# PROGRESS T-0015

- 更新时间：2026-12-28 22:20（Asia/Singapore）。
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
| 独立验证与验收 | DONE | 写记录期间两次验证仅要求补 issue 回复落盘/最新测试证据；按用户要求回复不落盘并在最终测试后取得 `PASS`。用户随后明确要求推送并发布 `v1.4.6`，任务完成。 |

## 根因与结论

- `client.js` 声明 `inject: ['slots']`，却在 `apply()` 直接读取 `ctx.locale`。
- Cordis 4.1.0 的探针显示：根直接提供的服务可能被放行，由同级插件提供的服务则会抛出同样的未注入错误；Cordis `ctx.get('locale')` 在两种情况下都可用。现有测试用普通对象假 `ctx`，绕过了注入检查。
- 修复后定向测试 14/14；全量 622 tests：621 pass、0 fail、1 既有 skip；类型检查 exit 0；隔离构建 exit 0，50 个 `lib/` 文件与工作区逐文件相同；`git diff --check` exit 0。
- 详见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。未在真实 DSH 窗口或已安装 profile 中验证；未改依赖、锁文件、服务端与 `lib/`。
- issue 回复不落盘，避免把面向单个 Issue 的答复带进仓库或推送历史；用户 2026-12-28 明确要求删除项目内的回复草稿文件。
- 推送与发布：2026-12-28 按用户先前指令将 `a6ee4ca` 推送到 `origin/main`。随后用户要求“推送并发布新版1.4.6”，该修复随发布提交 `124379b5a15a5dcc4491056b95f9ede49ef50ad7` 进入 `v1.4.6`；`Change checks`、`Tagged plugin release` 与 GitHub Release 均成功。完整证据见 [T-0017 REPORT-001](../T-0017-release-v146/REPORT-001.md)。

## 下一步

无自动待办；任务完成并归档。未执行 npm publish 或安装到 DSH profile，issue 回复未发布到 GitHub。
