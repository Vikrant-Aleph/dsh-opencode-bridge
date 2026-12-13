# T-0008 进度

- 工作区：`D:\project\opencode-free-model-dsh`，`main`，HEAD `857c972`（`v1.4.0`）。
- 候选：C4 / `1.4.0` 已提交并推送；已按用户批准安装到 `desktop`（覆盖 C3）。标题延后实现与测试见 [IMPLEMENTATION-003](IMPLEMENTATION-003.md)，C3 试装历史见 [TEST-001](TEST-001.md)。用户 2026-12-14 授权发布 `1.4.0`。
- 宿主：已于 2026-12-13 更新到 `0.3.0-rc.1`。`app.asar` 不再包含 `dsh-tool-executor-ptc`，改为捆绑 `dsh-tool-registry-ptc`、`dsh-ptc-runtime`。
- 测试安装：当前 `desktop` 的来源是 `file:D:/project/opencode-free-model-dsh/artifacts/desktop-c4-c634de1a/dsh-opencode-bridge-1.3.1.tgz`（C4，标题延后），插件行已激活；安装前备份见 `C:\Users\Vikrant\.dsh\backups\T-0008-C4-20261213-2306`。C3 试装历史见 [TEST-001](TEST-001.md)。

## 子任务

| 工作项 | 状态 | 说明 |
|---|---|---|
| W-001 0.3.0 API 差异核对 | DONE | 在隔离目录用 `0.3.0-rc.1` 包做 `tsc --noEmit`，得到 5 个真实错误 |
| W-002 图片目标字段兼容 | DONE | C1 已包含，C2 保留 |
| W-003 Code Mode 能力门 | DONE | C1 在新版禁用旧路径，C2 保留该限制并接入新版路径 |
| W-004 回归测试 | DONE | 旧版冻结依赖全量回归，新版专项测试见实施报告 |
| W-005 新宿主实测 | DONE | 仅 C1：加载、模型目录缓存已核实；用户选择模型后首次对话失败 |
| W-006 确认作用域与迁移 | DONE | 用户批准按 Agent 自动开关；不挂载新根、不更改预设 |
| W-007 实现与 W-008 自检 | DONE | C2 在真实 0.3.0-rc.1 注册表的离线夹具通过；[实施报告](IMPLEMENTATION-001.md) |
| C2 独立审查 | DONE | 无原型阻断项，[REVIEW-001](REVIEW-001.md) 只适用 C2。 |
| C3 审查后修正、自检 | DONE | 新版专项通过，旧版 579 pass、1 skip、0 fail。[实施报告](IMPLEMENTATION-002.md) 与 [修复台账](FIXES.md)。 |
| C4 自动标题延后、自检与安装 | DONE | 全量 593 项，592 pass、1 skip；已装 `desktop` 并激活。[实施报告](IMPLEMENTATION-003.md)；REVIEW-002 有条件通过，REVIEW-003 复审完成（有条件），实机时序仍未验证。 |

## 新宿主实测（先前 C1）

- 插件行 `include:dsh-opencode-bridge`：`enabled: true`，`fiberPhase: active`（安装前同一行为 `fiberPhase: null`）。
- 模型目录缓存已写入 `C:\Users\Vikrant\.dsh\data\dsh-opencode-bridge\catalog-cache\v2.json`（210 KB，171 个模型，更新时间 10:15:26），说明目录刷新与模型发现路径已运行。
- 默认日志级别为 `warn`，启动 `info` 不落盘；未出现 `warn`/`error` 日志文件，说明适配器与模型发现注册没有走到错误分支。
- 当前会话工具清单中没有 `execute`，与能力门预期一致：0.3.0 宿主上不注册全局 transport。
- 后续用户提供界面截图：选模型发送消息后，收到 `FREE_USAGE_LIMIT`。

## 免费通道对照实验（2026-12-13）

在同一台机器、同一模型 `deepseek-v4.1-flash-free` 上，用安装包里的 adapter 和 Bun 形态传输发最小请求：

| 请求形态 | 结果 |
|---|---|
| 无工具 | `stop`，回复 `OK` |
| 6 个富工具直接声明 | `FREE_USAGE_LIMIT` / 429 |
| 锚点 + `execute`（Code Mode 形状，fake handle） | `stop` |

对照说明工具声明形态影响当时合成请求的结果。它不能排除截图里那次 429 还有额度或其他原因；C1 已加载这一事实不受影响。

## 已核实

在 `C:\Users\Vikrant\AppData\Local\Temp\dsh-issue6-work\compat030` 用 `0.3.0-rc.1` 依赖跑类型检查，错误只剩：

- `src/code-mode.ts`：`exec.toolSet` 不存在；`register` 只接受一个参数；`renderToolsSdkPy` 不存在。
- `src/image-input.ts`：`ImageRequestTarget.maxBytes` 不存在。

其余模块的类型表面与 `0.3.0-rc.1` 兼容。运行期行为仍需真实宿主验证。

## 风险

- 当前 0.3.0-rc.1 的同模型对照：成功和失败均使用桥接模型、相同工具定义和 Code Mode。离线复跑两条选模路径的 URL、请求体和稳定头字段，结果相同。上游 429 尚未定位到可修的本地差异；没有改运行时代码或 profile。见 [TEST-003](TEST-003.md)。
- C3 用户实机报告「打开后切换成功，初始已选中失败」。两次失败的脱敏摘要符合 Code Mode 的小工具清单，仍返回 429；成功一侧缺少同条件摘要，未确认根因。见 [TEST-002](TEST-002.md)。
- C3 已验证 Desktop 加载；真实 PTC worker 和持久状态提醒仍未验证，用户的上游试测尚未做完同条件对照。不能承诺真实对话恢复。
- C4 已替换日常 profile 的 C3；本次只验证安装、激活及构建指纹，未代发推理请求。C3 归档保留作回滚。

## 下一步

REVIEW-003 已结束本轮代码审查循环：R-001、R-003、R-005、R-006、R-008、R-013、R-014、R-015 复核通过；R-010、R-011 按用户接受保留为残余风险；R-012 公开文档已更新为 `1.4.0`，待独立复审；R-002、R-009 仍是最终验收/真实 Desktop 条件。发布已完成：提交 `857c972`、tag `v1.4.0`、GitHub Release 与资产已核对；不发布 npm。不得据此标记 `ACCEPTED` 或最终验收。

## 发布结果（2026-12-14）

- 发布提交 `857c972`，tag `v1.4.0`，GitHub Release：[v1.4.0](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.4.0)。
- `Tagged plugin release` 工作流（run 49138341369）成功；`Change checks`（run 49138337077）成功。
- Release 资产：`dsh-opencode-bridge-1.4.0.tgz`（251,440 字节，SHA-256 `f38ec722c66d083d3037062f52f5185194ca5055f64e0e2eb17fcff824b9750e`）和 `SHA256SUMS`；下载后校验和匹配。
- 未发布 npm。
