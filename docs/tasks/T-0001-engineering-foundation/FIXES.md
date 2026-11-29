# T-0001 · 审查问题台账

适用候选 C1；基准、有效版本和授权见 [TASK.md](TASK.md)。这里只记录过程文件修正，未改变 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 绑定的候选，未重新交付实施。

| 问题 | 首次发现 | 修正与证据 | 当前状态 | 独立复审依据 |
|---|---|---|---|---|
| R-001 / P2 | [REVIEW-001](REVIEW-001.md#L36-L38) | `TASK.md` 中候选与有效版本分为独立行；首轮审查者已重新读取并通过结构检查。 | `VERIFIED` | 首轮独立审查关闭。 |
| R-002 / P2 | [REVIEW-001](REVIEW-001.md#L39) | [PROGRESS.md](PROGRESS.md#L3-L13) 的阶段与 `IN_REVIEW` 一致，W-005 定义为独立审查与交接，不登记正式验收。 | `VERIFIED` | [REVIEW-002](REVIEW-002.md#L7-L12) 独立核对入口、索引与进度。 |
| R-003 / P2 | [REVIEW-001](REVIEW-001.md#L40) | 新增 [TEST-002](TEST-002.md) 作为当前验证入口，直接绑定 C1、实施报告及 TEST-001 的原始 SHA-256；保留首轮审查所引用的历史文件不变。 | `VERIFIED` | [REVIEW-002](REVIEW-002.md#L10-L15) 独立重算候选和历史证据，核对回链。 |
