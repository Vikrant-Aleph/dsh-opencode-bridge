# T-0001 · IMPLEMENTATION-001 本地实施交付

实施者：主开发 Agent；日期：2026-11-29（Asia/Shanghai）。首轮实施；依据 [SPEC-001](SPEC-001.md) 与 [PLAN-001](PLAN-001.md)。本报告交付本地候选及自检，不代替独立审查或正式验收。

## 本轮实际实现

| 验收项 | 已实施与证据 |
|---|---|
| AC-001 | 新建 [任务索引](../INDEX.md)、[任务入口](TASK.md)、批准规格/方案和 [实时进度](PROGRESS.md)；保留原审计与原有修改。根入口、索引、版本指针和链接已核对。 |
| AC-002 | 新增 [根规则](../../../AGENTS.md)、[任务协议](../PROTOCOL.md) 和 [开发指南](../../development.md)。规范权威分工、编号、状态、候选有效性和交接；命令、配置优先级、发版边界以原脚本与实际代码为依据；不复制现有架构文档。 |
| AC-003 | 新增 [普通变更 CI](../../../.github/workflows/checks.yml) 和 [静态契约](../../../tests/github-config.test.mjs#L104-L132)。仅普通 PR / `main` push，沿用发布流程的 Node/pnpm 和固定 Action，在 Ubuntu 上用 frozen install、typecheck、build、离线 tests；20 分钟、只读 `contents`、不保留检出凭据，不执行发布或远端探针。新增测试先红后绿，原工作流不改。未运行 GitHub。 |
| AC-004 | 在隔离临时仓库建立两个实际 worktree，以无历史 Agent 核对恢复与停工情形；另验证原地归档不改路径。完整验证和情景结果见 [TEST-001](TEST-001.md)。本报告绑定下列未提交候选；正式独立审查另行记录。 |

无插件业务行为、公共接口、配置 schema、依赖、版本、分发清单或数据格式变更。没有大范围改写或格式化；无生产操作、网络安装、提交、合并或发布。保留 tag/统计流程及现有中英文维护约定；不把仓库治理记录或条目写入 npm 包或用户版本记录。

## 受审候选 C1

- 基准 `8f5a32fdf5f8438023bc3865c0a3e85d74ad34e2`，当前 `main` / `D:\project\opencode-free-model-dsh`，未提交，未暂存。M 一项、A 六项（A 表示工作区新增未跟踪，不表示 staged）。路径是工作区根相对路径；字节 SHA-256 可用 `Get-FileHash -Algorithm SHA256 -LiteralPath <path>` 重算，且与临时构建快照逐项相同。

| 差异 | 候选路径 | SHA-256 |
|---|---|---|
| A | [.github/workflows/checks.yml](../../../.github/workflows/checks.yml) | `7976244a6a1f85f47baf20d0d2c1a80b7e5bf195bd868c4fbca49305e5e325a1` |
| A | [AGENTS.md](../../../AGENTS.md) | `c16361b98686d7a070ac5d92dd24e21a5a6e9c9e91a054b1ac7777ba7e4bbde5` |
| A | [docs/development.md](../../development.md) | `71e601cae58fc979afa74784f0edea1d79db220e0e6e8ab80336cf6fb19b0866` |
| A | [docs/tasks/PROTOCOL.md](../PROTOCOL.md) | `78e3cf70ac994bb6466daf0f2cbefbc23202c6375547d670c685b0bad0646b90` |
| A | [SPEC-001.md](SPEC-001.md) | `ecbc9a36b7e3fa385ba39c08e5c82d08bde7611b064baeff0f3ad2803a2ac133` |
| A | [PLAN-001.md](PLAN-001.md) | `a64023f87168448f4c17fc5db1c928eed95ba9bbf9d35bf5d197a0ddfd3780cb` |
| M | [tests/github-config.test.mjs](../../../tests/github-config.test.mjs) | `7a5ff32bc55b065d007868ce6e249c84a290955881af2ce4751a4c84ed5f83c9` |

索引、TASK、PROGRESS、TEST、实施/审查等是持续更新的过程证据，单独做指针和链接复核，不参与 C1 内容指纹，避免更新交付状态使候选自我失效。既有 `assets/`、`artifacts/`、独立审计以及忽略的产物不在范围内，详见 [PROGRESS.md](PROGRESS.md)。审查者须访问原工作区及这些未提交文件；不同 worktree 或远程 checkout 不会共享它们。

## 自检、偏差与待核实

- 本地 Windows / Node 24 候选快照：类型检查、构建和测试脚本退出 0（486 通过、0 失败、1 可选 pnpm 归档测试跳过）；离线 npm 候选归档、76 项文件校验和 SHA-256 复验退出 0。详见 [TEST-001](TEST-001.md)。旧沙箱失败在本轮环境未复现。
- 在既定本地授权内，Corepack 无所需 pnpm 缓存，故以已有依赖和 npm 执行相同项目脚本、使用 npm 做离线候选包，**没有改项目工具链**。这不证明干净 frozen install、CI 上 pnpm 打包、真实 GitHub 运行或真实 DSH 安装。后续若需这些证据，在另获授权的环境补测，不降低门禁。
- 独立审查重点：批准指针与停工规则能否自洽；候选指纹与证据是否适用；普通 CI 是否确实不触发 tag 发布、不扩大权限；回退是否可独立；过程记录与 `NOT_MERGED` / `NOT_RELEASED` 是否一致。发布、集成、最终验收均未发生。
