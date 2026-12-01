# T-0003 文档风格优化 PLAN-001

- 任务 ID：`T-0003`
- 计划版本：`PLAN-001`
- 状态：`PENDING_APPROVAL`
- 日期：2026-12-01（Asia/Shanghai）
- 关联规格：[`SPEC-001`](SPEC-001.md)（`PENDING_APPROVAL`，待批准后生效）
- 实施基准：`5e9081e7923899aa05d8b57ad54a2b3d51117291` + 当前既有未提交改动；不覆盖他人工作
- 授权条件：用户明确确认 SPEC-001、本计划、文件边界和本地修改范围后才实施；本文件不构成授权

## 1. 设计目标

最小可行方案是“规则 + 清单 + 分文件最小改写 + 双语同步 + 变更日志 + 验证”，不新增产品代码、不新增 skill、不新增测试基础设施。复用现有 [`AGENTS.md`](../../../AGENTS.md)、`humanizer-zh`、[`docs/tasks/PROTOCOL.md`](../PROTOCOL.md)、现有双语文档、[`CHANGELOG.md`](../../../CHANGELOG.md) / [`CHANGELOG.us.md`](../../../CHANGELOG.us.md) 和现有测试。核心事实保持单一来源；本任务不重复维护第二套风格规则。

## 2. 影响范围

### 2.1 受影响入口、模块、配置、存储、公共契约

- 文档规则入口：[`AGENTS.md`](../../../AGENTS.md)。
- 项目文档：基线 `git ls-files -- '*.md'`；项目自有 Markdown；本任务目录。
- 双语同步：README、TECHNICAL、CAMOUFLAGE、CHANGELOG 及 docs 中成对文件。
- 版本记录：双语 CHANGELOG Unreleased；不改 `package.json` 版本。
- 任务持久化：[`docs/tasks/INDEX.md`](../INDEX.md)、T-0003 任务目录。
- 现有测试：[`tests/doc-links.test.mjs`](../../../tests/doc-links.test.mjs)、`tests/readme-version.test.mjs`、`tests/evidence-links.test.mjs`、`tests/references.test.mjs`、全量离线测试。
- 不受影响：业务源码、`src/`、`client.js`、`scripts/`、CI、配置 schema、依赖、锁文件、存储、公共接口、运行时行为。
- 不修改既有未提交文件，除非用户另行明确授权；不处理 `node_modules/`、`research/`、`.review-tmp/`、`artifacts/`、生成产物、证据数据。

### 2.2 依赖方向

保持 DSH 插件分层：文档工作不改变宿主、网络、存储、UI、适配器、协议、投影、传输依赖方向。规则只指向 `humanizer-zh`，不反向把项目规则写入 skill，不新增模块依赖。

## 3. 方案与备选

### 3.1 推荐最小方案

1. 先加载 `humanizer-zh`。
2. 生成基线清单和当前 Git 状态，记录 SHA-256、既有改动、排除项。
3. 对每个纳入文件通读全文，先判断文体和保护内容，再判断是否已满足；已满足不改。
4. 只改散文中的空泛铺垫、重复、妨碍理解的句式、无信息收尾、模板化排版等；不为展示工作量改写。
5. 对受保护内容做对照；对双语成对文件同步必要信息；对事实问题只报告不顺手修改。
6. 更新项目规则和双语 CHANGELOG；任务记录如实写明实际改动、未变、排除、失败和未验证。
7. 运行文档专项测试、`git diff --check`、语义 diff；按项目规则运行 typecheck/build/full test；不把自检等同独立审查。

### 3.2 备选及不采用理由

- **只加规则不改写旧文档**：不满足用户明确要求。
- **全仓 Markdown 格式化/重排**：会破坏锚点、受保护内容、历史记录和最小改动，不采用。
- **自动机器翻译或自动 AI 检测**：会增加不可靠事实和依赖，不采用；humanizer-zh 只做语义保持改写，不保证检测器结果。
- **新增自定义 lint/skill/CI**：KISS/YAGNI，用户没有要求自动化强制；只增加工作流规则和现有测试。
- **改写历史任务/审计/变更日志历史**：与“历史不可覆盖”“保留前后差异”“证据真实”冲突；默认不采用，待确认-03/06。
- **并行编辑多个文件或同一文件**：有冲突风险，不采用；可并行只读检查，写入串行。

## 4. 工作项

PLAN 不维护子任务完成状态；实时状态见 [`PROGRESS.md`](PROGRESS.md)。

| 工作项 | 内容 | 依赖 | 关联 REQ/AC | 验证 |
|---|---|---|---|---|
| W-001 | 确认有效 SPEC/PLAN、授权范围、任务编号和文件边界；保存基线 HEAD、Git 状态、文档清单和 SHA-256。 | 用户确认 | REQ-010, REQ-014, REQ-015; AC-002, AC-010, AC-014 | 对照 [`docs/tasks/INDEX.md`](../INDEX.md) 和 `git status`；不覆盖既有改动。 |
| W-002 | 在 [`AGENTS.md`](../../../AGENTS.md) 增加持久规则：未来所有项目文档先加载 `humanizer-zh`，并遵守事实保留、受保护内容、双语同步、CHANGELOG；不重复维护第二套规则。 | W-001；待确认-05 | REQ-001, REQ-008, REQ-009, REQ-016; AC-001, AC-009 | 检查规则文本；运行文档链接测试。 |
| W-003 | 生成逐文件分类清单：待处理、已检查、未变、已改、排除、失败、待确认；记录原因。 | W-001 | REQ-002, REQ-004, REQ-010, REQ-011; AC-002, AC-004, AC-011 | 清单数量与 `git ls-files` 对照；无静默遗漏。 |
| W-004 | 最小端到端试点：选择一个小型项目自有文档，加载 skill，最小改写或确认未变，验证保护内容和链接；不修改业务源码。 | W-002, W-003 | REQ-003, REQ-004, REQ-005, REQ-006; AC-003, AC-004, AC-005, AC-006 | 文档测试 + `git diff --check` + 逐项对照。 |
| W-005 | 处理其余纳入文档，分批最小改写；通读全文；只改确实存在的问题；不改受保护内容；不顺手修事实。 | W-004 | REQ-002, REQ-003, REQ-005, REQ-006, REQ-007; AC-003, AC-005, AC-006, AC-007 | 每文件对照原文；保护 token 对照；全文通读。 |
| W-006 | 维持双语同步；处理中文优先和英文对应；不破坏锚点、版本、证据。 | W-005 | REQ-008, REQ-015; AC-008, AC-015 | 双语对照；README version；doc-links；evidence-links。 |
| W-007 | 按项目约定更新双语 CHANGELOG Unreleased；记录文档风格，不把任务文档当作唯一交付。 | W-005, W-006 | REQ-009, REQ-017; AC-009, AC-017 | 检查 Unreleased；不改版本号。 |
| W-008 | 处理无效输入、边界、异常、取消、并发、保留原文件和恢复；更新任务记录。 | W-003 | REQ-011, REQ-012, REQ-013, REQ-014; AC-011, AC-012, AC-013, AC-014 | 场景评审；不静默跳过；不破坏性清理。 |
| W-009 | 运行真实验证：文档测试、diff check、语义/保护内容对照、typecheck/build/full test 或如实记录阻断；更新 PROGRESS。 | W-004, W-005, W-006, W-007, W-008 | REQ-017; AC-016, AC-017 | 真实命令、时间、退出码、关键结果；不伪造通过。 |
| W-010 | 生成实施证据和独立审查入口；不在本轮预建空 REVIEW/FIXES/IMPLEMENTATION。 | W-009 | REQ-017; AC-017 | 后续实施阶段生成独立编号 IMPLEMENTATION；自检不等于独立审查。 |

## 5. 生命周期、取消、超时、并发、重复操作和恢复

- **状态**：`PENDING_APPROVAL → IN_PROGRESS → IN_REVIEW → ACCEPTED → DONE`；失败返回实施；阻塞保留原阶段和解除条件；取消需授权。本轮停在 `PENDING_APPROVAL`。
- **取消**：批准前取消不开始；实施中叫停立即停止；列出已改/未改；不自动回滚用户工作、不 reset/clean；可仅撤销本任务自己的差异。
- **超时**：本计划不引入运行时超时；工具或测试超时记录为受阻/未验证，不当作通过；已改文件不假装完成。
- **并发**：任务编号经索引协调；同一文件串行编辑；写入前重新检查 Git 状态；不覆盖既有未提交；不自动 stash/reset；多 Agent 交接要给出 worktree 路径、候选和访问边界。
- **重复操作**：重新运行应保持已满足文件不变；对已改文件再次检查不新增事实；重复 CHANGELOG 不重复加条目；失败重试前检查当前文件状态。
- **失败恢复**：保留原文件；记录 SHA-256、错误、已完成范围、未验证；修复后重跑相关检查；不静默跳过；事实问题单独报告；不把环境 `spawn EPERM` 当业务失败或通过。
- **日志/隐私**：不写入真实凭据、私密对话、生产数据、完整请求或日志原文；不读取无关敏感目录；不调用真实服务。

## 6. 验证与回退

### 6.1 真实验证计划

- `git status --porcelain=v1 --branch`；`git diff --check`；`git diff -- <changed docs>`；`git ls-files -- '*.md'`。
- 保护内容对照：代码块、行内代码、命令、路径、URL、链接目标、ID、front matter、数据、标题、层级、表格、列表顺序。
- 语义对照：事实、否定、比较、范围、条件、时间、状态、完成度、归因、不确定性、作者声音。
- `node tests/doc-links.test.mjs`
- `node tests/readme-version.test.mjs`
- `node tests/evidence-links.test.mjs`
- `node tests/references.test.mjs`
- 项目标准顺序：`pnpm install --frozen-lockfile` → `pnpm typecheck` → `pnpm build` → `pnpm test`；docs/development 指出 build 会清理 `lib/`，只在隔离目录运行；当前已有未提交和沙箱限制需单列。本任务不为文档改动新增测试，但要运行受影响回归和全量门禁（若环境允许）。
- 文档专项测试可直接运行避开本沙箱 Node test runner `spawn EPERM`；不修改测试来掩盖环境问题。

### 6.2 回退

- 本任务不改业务源码、schema、数据、依赖、版本、生成产物；无运行时回滚或数据迁移。
- 回退仅针对本任务自己的文档差异：恢复原文、撤销新增规则、撤销本任务 CHANGELOG 条目、保留任务记录或追加说明；不覆盖既有用户改动；不使用破坏性 Git 操作。
- 若保护内容、链接、双语或事实无法验证，保持文件未变或回退该文件，说明未验证范围。
- 若实施中发生实质需求或方案变化，保留原 SPEC/PLAN，新建完整自包含下一版本，经确认更新有效指针，重新评估已有实施和测试结论。

## 7. 文件边界

- 允许（待批准）：项目自有 Markdown 文档、[`AGENTS.md`](../../../AGENTS.md)、双语 CHANGELOG、[`docs/tasks/INDEX.md`](../INDEX.md)、T-0003 任务目录。
- 禁止：业务源码、测试、配置、依赖、锁文件、生成产物、第三方目录、`.review-tmp/`、`artifacts/`、历史不可覆盖记录的覆盖、既有未提交改动的覆盖、提交/push/发布/真实服务。
- 本轮计划阶段只写 T-0003 任务记录和索引同步；不修改任何原始文档或业务源码。

## 8. 待确认

见 [`SPEC-001`](SPEC-001.md) §9。批准时需明确：有效版本、文件边界、历史/未提交/英文/CHANGELOG/验证选择、是否允许本地修改。未确认项不得假设。
