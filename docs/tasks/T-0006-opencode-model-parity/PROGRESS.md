# T-0006 · 进度与交接

2026-12-02（Asia/Shanghai）。主开发 Agent 独占任务记录和候选写权；只读调查分别由 `host-retry` 与 `upstream-matrix` 承担，不修改文件或访问真实推理。工作区、规格和授权见 [TASK](TASK.md)。

| 工作项 | 状态 | 当前事实 |
|---|---|---|
| W-001 | `DONE` | 核对官方 `723e0a9`，分别完成上游和宿主只读对照；见 [AUDIT-001](AUDIT-001.md)。 |
| W-002 | `DONE` | C3 修正了 [C2 独立发现](REVIEW-001.md)中的终态覆盖、组帧与旧工具误重试，见 [FIXES](FIXES.md)。 |
| W-003 | `DONE` | 按已批准的 [D-001](DECISIONS.md) 实现宿主原位重试；在适配器和策略模拟层，已有输出、已确认工具历史、两次预算和取消的回归通过，未验收真实宿主。 |
| W-004 | `DONE` | C8 升级 `wreq-js@^3.3.0`（用户确认，[D-002](DECISIONS.md)）：取消后对端连接在回环关闭；R-008 已 `VERIFIED`（[REVIEW-005](REVIEW-005.md)）。R-004 的原生 `Host` 差异与用量「最新用量生效」边界维持记录。 |
| W-005 | `DONE` | C8 主开发自检（[TEST-002](TEST-002.md)）与独立复核（[REVIEW-005](REVIEW-005.md)，结论通过，R-001～R-009 全部关闭或维持已记录边界）均完成。 |

2026-12-02：从官方内置目录解析出 40 个双零价 Chat Completions 条目，其中 9 个非弃用。它们未声明 `max_tokens_field`，回放字段只有 `reasoning_content` 或缺省；暂无证据支持为当前免费路由新增另一套请求字段。后续优先补有差异的用量映射，不改现用预算下限。

2026-12-03：前任复核代理所用模型额度耗尽且 GLM-5.3 不在子代理可用路由；经用户选择，改由 `sailresearch/deepseek-ai/DeepSeek-V4.1-Flash-1017` 路由的新代理 `review-c8` 承接 C8 独立复核（REVIEW-005）。历史 REVIEW-001～004 为前任产出，保留不覆盖。

2026-12-03（稍后）：`review-c8` 路由同样没有可用额度，用户明确要求停止全部复核子代理、由主开发自行完成。已向 `review-c8` 与 `review-c2` 发送停止指令（均无强制终止手段，见状态记录）。主开发随即在隔离副本完成 C8 自检并落盘 [TEST-002](TEST-002.md)；按协议该自检不构成独立复核。

2026-12-03（00:48 前后）：用户以外部审查者在主工作区落盘 [REVIEW-005.md](REVIEW-005.md) 的方式交付 C8 独立复核（隔离副本 `%TEMP%\dsh-WBEEAY\dsh-review-c8-eb601f479da5`、独立指纹核对 16/16、专项 112 通过、取消夹具五种模式全部关闭对端连接）。结论**通过**：R-004、R-008、R-009 更新为 `VERIFIED`，R-004 的原生 `Host` 差异维持「仅记录」。台账与 [TASK](TASK.md) 已同步。任务仍未验收（真实网关、HTTPS/代理、干净全新安装、宿主 GUI 原位重试展示等边界见 REVIEW-005）。

2026-12-03（00:57）：用户授权「归档、提交并发版」。完成：T-0005/T-0006 双双出具 [REPORT-001](REPORT-001.md)（逐项 AC 通过），索引移入历史区、路径原地归档；版本同步为 `1.3.1`（CHANGELOG 未发布小节移入 `[1.3.1] - 2026-12-03`，README/包清单同步）。发布前隔离副本最终回归：类型检查、干净构建、全量 576 项（575 通过、1 项可选打包夹具跳过）、文档测试 19 项全部通过。提交 `9e25f58` 推送 `main` 并打 `v1.3.1` tag；[Tagged plugin release](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/actions/runs/46929920163) 工作流成功，[GitHub Release v1.3.1](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases/tag/v1.3.1) 已发布（`.tgz` + `SHA256SUMS`）。npm 发布为用户手动操作，未执行。

既有 T-0005 报告仅适用 C1 指纹。随后修改同名候选文件时须重新验证，不改写历史报告。新增记录与未提交改动只在原工作区，其他分支或 worktree 不会自动取得。
