# T-0003 文档风格优化 PLAN-002

- 任务 ID：`T-0003`
- 计划版本：`PLAN-002`
- 状态：`APPROVED`
- 日期：2026-12-01（Asia/Shanghai）
- 关联规格：[`SPEC-002`](SPEC-002.md) `APPROVED`
- 上一版本：[`PLAN-001`](PLAN-001.md) 保留；本版完整自包含
- 实施基准：`5e9081e7923899aa05d8b57ad54a2b3d51117291` + 当前既有未提交改动
- 授权条件：用户于 2026-12-01 明确批准本版和文件边界；本文件不单独构成提交或发布授权
- 实施限制：英文改写必须使用已安装并成功加载的 `humanizer`；不能用 humanizer-zh 冒充；安装 skill 不扩大业务源码、TASK 或历史记录修改范围

## 1. 目标与方案

最小可行方案：**对应 skill + 范围清单 + 逐文件最小改写 + 双语同步 + CHANGELOG + 完整验证 + 隔离验证**。不改业务源码，不新增依赖/工具/skill/CI，不新增自动化检测。

核心规则写入 [`AGENTS.md`](../../../AGENTS.md) 和 [`docs/development.md`](../../development.md)：中文 `humanizer-zh`；英文 `humanizer`；来源 [https://github.com/blader/humanizer](https://github.com/blader/humanizer)；先加载 skill；保留事实/确定程度/作者声音/受保护内容；已满足不改；双语和 CHANGELOG；不改历史/TASK；不覆盖未提交。不重复维护第二套事实。

## 2. 范围

### 纳入

- 项目自有 Git 跟踪 Markdown；本任务非 TASK 记录；重新生成清单。
- 中文用 humanizer-zh；英文用 humanizer；混合语言分别处理；已满足不改。
- 双语同步；双语 Unreleased CHANGELOG；AGENTS + docs/development 双写规则。
- 已有未提交文档：保留差异继续编辑；不覆盖；重新读取；最小改；不 stash/reset/clean；不并行同文件。

### 排除

- 所有 `TASK`；历史任务/审查记录；AUDIT/REVIEW/FIXES/IMPLEMENTATION/TEST/REPORT/CHECKPOINT 等历史。
- 不改历史 CHANGELOG；只在当前 Unreleased 加条目。
- node_modules、research、.review-tmp、artifacts、lib、生成产物、第三方、证据数据、LICENSE、代码、配置、业务源码。
- 已满足 humanizer 或不需要改。
- 不处理受保护 token。

## 3. 影响

- 改：AGENTS、docs/development、项目自有文档、双语 CHANGELOG、T-0003 任务记录、docs/tasks/INDEX。
- 不改：src、client.js、scripts、tests、CI、package、lock、config、version、storage、public contracts。
- 保持 DSH 分层；不反向写 skill；不新增依赖方向。
- 现有已有未提交改动保留；实施前重新 git status；写入前后 diff。

## 4. 备选

推荐最小方案。不采用：只加规则；全仓格式化；自动翻译/检测；新增 lint/skill/CI；改写 TASK/历史；覆盖未提交；并行编辑；为了“去痕迹”改事实。

## 5. 工作项

PLAN 不维护子任务完成状态；见 PROGRESS。

| W | 内容 | 依赖 | REQ/AC | 验证 |
|---|---|---|---|---|
| W-001 | 确认本版、授权、编号、文件边界；基线 HEAD/status/清单/SHA-256；确认 `humanizer-zh`，英文确认 `humanizer` 可用。 | 本版；`humanizer` 英文前置 | REQ-010/014/018/021/022; AC-002/010/014/018/021/022 | git status；rev-parse；ls-files；规则读取；skill 加载结果。 |
| W-002 | 在 AGENTS + docs/development 增加持久规则。 | W-001 | REQ-001; AC-001 | 双写检查；链接测试。 |
| W-003 | 生成逐文件分类清单；排除 TASK/历史/生成/第三方；标已有未提交。 | W-001 | REQ-002/010/011/019/020/021; AC-002/010/011/019/020/021 | 数量对照；无静默遗漏。 |
| W-004 | 最小端到端试点：一个小型非 TASK 文档，对应 skill，未变或最小改，保护 token/链接/语义。 | W-002/W-003 | REQ-003/004/005/006; AC-003/004/005/006 | diff check；专项测试；对照。 |
| W-005 | 处理其余纳入中文文档。 | W-004 | REQ-002/003/005/006/007; AC-003/005/006/007 | humanizer-zh；全文通读；保护/语义对照。 |
| W-006 | 处理英文文档。 | W-004；`humanizer` 成功加载 | REQ-002/003/005/006/007/018; AC-003/005/006/007/018 | humanizer；全文；保护/语义；受阻单列。 |
| W-007 | 双语同步。 | W-005/W-006 | REQ-008/015; AC-008/015 | 对照；README version；doc-links；evidence-links。 |
| W-008 | 双语 Unreleased CHANGELOG。 | W-005/W-006/W-007 | REQ-009; AC-009 | 检查条目；不改版本；不重复。 |
| W-009 | 边界/异常/取消/并发/恢复；保留已有差异。 | W-003 | REQ-011/012/013/014/021; AC-011/012/013/014/021 | 场景评审；状态检查；无破坏性清理。 |
| W-010 | 完整验证：doc tests、diff、语义/保护、frozen install→typecheck→build→test、隔离环境。 | W-004/W-005/W-006/W-007/W-008/W-009 | REQ-017/022; AC-016/017/022 | 真实命令/环境/退出码；不伪造。 |
| W-011 | 交付任务记录和独立审查入口；不预建空报告。 | W-010 | REQ-017; AC-017 | 后续 IMPLEMENTATION；自检≠审查。 |

## 6. 生命周期、取消、超时、并发、重复、恢复

- `PENDING_APPROVAL → IN_PROGRESS → IN_REVIEW → ACCEPTED → DONE`；BLOCKED 留原因/解除；CANCELLED 需授权；实质变化新版本。本轮停 PENDING_APPROVAL。
- 取消不再继续；已改列出；仅回退本任务差异；不覆盖用户；不 reset/clean/stash。
- 工具/测试超时或 EPERM = 受阻/未验证，不伪造通过；重试前检查当前文件；不自动后台化。
- 同一文件串行；只读可并行；编号经 INDEX；多 Agent 交接给 worktree/候选/访问边界。
- 重复运行已满足文件保持不变；不重复 CHANGELOG；失败后检查状态再重试。
- 日志/隐私：不写真实凭据/私密/生产数据；不调用真实服务。

## 7. 验证

### 文档专项

- git status；git diff --check；git diff；git ls-files '*.md'
- 保护 token；信息级语义；双语；标题/锚点/表格/列表；历史/TASK 未改。
- node tests/doc-links.test.mjs
- node tests/readme-version.test.mjs
- node tests/evidence-links.test.mjs
- node tests/references.test.mjs

### 完整链 + 隔离

在隔离目录/干净候选，不在含他人未提交的当前工作区跑清理/构建：

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
```

隔离环境验证包括干净安装、构建、测试、文档链接、双语、保护 token；无需真实服务/账号。当前 `spawn EPERM`、pnpm/Node 环境、已有工作区等限制单列；不改测试换通过；不声称全量通过。

## 8. 回退

- 无业务源码/schema/数据/依赖/版本/生成产物变化；无运行时回滚或迁移。
- 恢复原文、撤销新增规则、撤销本任务 CHANGELOG、保留/追加任务记录；不覆盖他人；不破坏性 Git。
- 不能验证保护/链接/双语/事实则未变或回退该文件；说明未验证。
- 实质需求/方案变化保留原版，新建完整下一版本，经确认更新指针，重评证据。

## 9. 文件边界

允许（待批准）：项目自有非 TASK Markdown、AGENTS、docs/development、双语 CHANGELOG、INDEX、T-0003 记录；保留既有未提交。禁止：TASK、历史任务/审查、业务源码、测试、配置、依赖、lock、生成/第三方、历史覆盖、破坏性 Git、commit/push/publish/real services。

## 10. 待确认与阻塞

- 用户已回答原 7 个待确认；`humanizer` 已安装并成功加载。安装 skill 不等于完成文档改写；仍需执行并验证。若用户要求全仓格式化/改历史/TASK/改事实/覆盖未提交，需与项目规则冲突处理，不能静默执行。
