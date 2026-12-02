# T-0006 · 审查问题台账

原始发现见 [REVIEW-001](REVIEW-001.md)（C2）、[REVIEW-002](REVIEW-002.md)（C3）、[REVIEW-003](REVIEW-003.md)（C4）和 [REVIEW-004](REVIEW-004.md)（C6）。当前候选 [C7](IMPLEMENTATION-006.md)。已独立复验的原反例仍须随受影响代码重跑；主开发自检不等于独立关闭。

| 问题 | 首次记录 | 当前状态 | 处理与证据 |
|---|---|---|---|
| R-001 / P1 | [REVIEW-001](REVIEW-001.md) | `VERIFIED`（C3） | 官方错误、冲突终态和终态后的工具增量即时处理；[REVIEW-002](REVIEW-002.md) 独立复验，C4–C7 专项持续回归。 |
| R-002 / P2 | [REVIEW-001](REVIEW-001.md) | `VERIFIED`（C3） | 官方事件组帧、多行 `data:`、空保活与缺结束空行；[REVIEW-002](REVIEW-002.md) 独立复验。 |
| R-003 / P2 | [REVIEW-001](REVIEW-001.md) | `VERIFIED`（C3） | 旧式 `delta.function_call` 不派发、不当作空流重试；[REVIEW-002](REVIEW-002.md) 独立复验。 |
| R-004 / P2 | [REVIEW-001](REVIEW-001.md) | `VERIFIED`（C8，[REVIEW-005](REVIEW-005.md)） | 解析分类跟随选定路由、不因重定向改变；显式 `redirect` 选项转发原生传输；默认 `follow` 保留 POST、跨源去凭据经回环验证。原生 `Host` 头差异维持「仅记录」，不因本轮通过转为已对齐。 |
| R-005 / P1 | [REVIEW-002](REVIEW-002.md) | `VERIFIED`（C4） | 缺 `id`/`name` 的槽整批拒绝，合法槽不派发；[REVIEW-003](REVIEW-003.md) 复验。非字符串类型见 R-009。 |
| R-006 / P2 | [REVIEW-002](REVIEW-002.md) | `VERIFIED`（C4） | 非字符串结束原因按畸形事件处理；外来 `STREAM_CLOSED` 不进入重试；[REVIEW-003](REVIEW-003.md) 复验。 |
| R-007 / P2 | [REVIEW-002](REVIEW-002.md) | `VERIFIED`（C4） | 未知终态同帧正文/思考保留片段后失败；[REVIEW-003](REVIEW-003.md) 复验。 |
| R-008 / P1 | [REVIEW-003](REVIEW-003.md) | `VERIFIED`（C8，[REVIEW-005](REVIEW-005.md)） | 429/500 错误体读取消即时结算、SSE 释放 JS reader（C6）。`wreq-js@^3.3.0` 升级（用户确认，[D-002](DECISIONS.md)）后，独立复核在隔离副本重跑夹具：四种原生配置取消后对端连接均关闭；3.2.0 反例见 [TEST-001](TEST-001.md)，升级实施见 [IMPLEMENTATION-007](IMPLEMENTATION-007.md)。 |
| R-009 / P1 | [REVIEW-003](REVIEW-003.md) | `VERIFIED`（C8，[REVIEW-005](REVIEW-005.md)） | 数字 ID/名称、非法索引/参数在 C6 拒绝；数组形状槽 `tool_calls:[[]]`（[REVIEW-004](REVIEW-004.md) 反例）在 C8 独立复核确认整批拒绝、零派发。 |
