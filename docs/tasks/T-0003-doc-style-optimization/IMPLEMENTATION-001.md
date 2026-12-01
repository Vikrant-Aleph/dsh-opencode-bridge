# T-0003 文档风格优化 IMPLEMENTATION-001

- 任务 ID：`T-0003`
- 实施报告：`IMPLEMENTATION-001`
- 日期：2026-12-01（Asia/Shanghai）
- 对应规格：[`SPEC-002`](SPEC-002.md) `APPROVED`
- 对应计划：[`PLAN-002`](PLAN-002.md) `APPROVED`
- 实施基准 HEAD：`5e9081e7923899aa05d8b57ad54a2b3d51117291`
- 候选状态：工作区未提交；未提交、未推送、未发布
- 业务源码：未修改

## 1. 实施范围

纳入的项目自有文档：

`AGENTS.md`, `CAMOUFLAGE.md`, `CAMOUFLAGE.us.md`, `CHANGELOG.md`, `CHANGELOG.us.md`, `README.md`, `README.us.md`, `TECHNICAL.md`, `TECHNICAL.us.md`, `docs/development.md`, `docs/evidence/README.md`, `docs/tasks/INDEX.md`, `docs/tasks/PROTOCOL.md`

排除：所有 `TASK`、历史任务/审查记录、历史 `AUDIT`、生成产物、第三方目录、证据数据和 `LICENSE`。`CHANGELOG` 只改 Unreleased，历史版本条目未改。

## 2. 逐文件改动

| 文件 | 改动 | 语义保持 |
|---|---|---|
| `AGENTS.md` | 增加文档 humanizer 持久规则；收紧“已满足或无需改动”的措辞 | 规则含义不变；未改依赖方向、验证、授权边界 |
| `CAMOUFLAGE.md` | 把三条工具声明门禁从破折号插入语改为 §2.2 前置说明 | 三条门禁、§2.2 指向不变 |
| `CAMOUFLAGE.us.md` | 同上，并修正 `—are` 间距 | 同上 |
| `CHANGELOG.md` | Unreleased 增加文档风格条目；保留既有模型发现条目 | 历史版本未改；未改版本号 |
| `CHANGELOG.us.md` | Unreleased 增加对应英文条目 | 历史版本未改；未改版本号 |
| `README.md` | 清理破折号插入语、统一范围写法、补空格 | 命令、链接、版本号、模型数量、日期、限额、安全说明不变 |
| `README.us.md` | 清理英文破折号，拆分长句；保留受保护标题原文 | 同上；标题文字和层级未变 |
| `TECHNICAL.md` | 清理破折号插入语，统一范围写法；保留标题原文 | 协议常量、证据路径、表格、配置键、§编号不变 |
| `TECHNICAL.us.md` | 同上；保留标题原文 | 同上 |
| `docs/development.md` | 增加文档风格规则；收紧“无需改动”措辞 | 命令、验证链、授权边界不变 |
| `docs/evidence/README.md` | 清理英文破折号 | 证据文件、状态码、结论不变 |
| `docs/tasks/INDEX.md` | T-0003 生命周期改为 `IN_PROGRESS` | 任务路径、类型、集成/发布状态不变 |
| `docs/tasks/PROTOCOL.md` | 复核后不改 | 已有规则已满足；没有为凑改动而重写 |

## 3. 语义对照

逐文件对照使用 `git diff --unified=0`，重点检查：

- 事实、数字、日期、版本、状态、限额、模型数量、证据文件名、命令和配置键。
- 否定、条件、范围、归因、确定程度和作者声音。
- 代码块、行内代码、链接目标、显式 ID、YAML、表格数据、列表顺序。
- 标题文字/层级/数量。发现标题被改后已恢复原文，避免把受保护标题当普通句子改写。
- 未覆盖既有未提交差异；`TECHNICAL`、`README` 等文件中的既有 V2 模型发现改动保留。

没有发现因标点、断句或语序调整造成的语义变化。`CHANGELOG` 历史条目和 `docs/tasks/PROTOCOL.md` 没有为了风格而改写。

## 4. 验证

已执行：

```sh
node tests/doc-links.test.mjs
node tests/readme-version.test.mjs
node tests/evidence-links.test.mjs
node tests/references.test.mjs
```

结果：16 项通过，0 失败。

`git diff --check`：退出 0；只有既有的 LF/CRLF 提示。

隔离环境验证：在独立目录 `C:\Users\Vikrant\AppData\Local\Temp\opencode\t3-final-b7746be53f174fcc955a35b0e678b6a6` 使用 bundled Node 和 pnpm 复跑。`pnpm install --frozen-lockfile` 通过；`pnpm typecheck` 失败，报 `src/catalog.ts(221,5): error TS2741: Property 'registry' is missing...`，因此 `pnpm build` / `pnpm test` 未进入。该文件属于既有未提交的模型发现改动，不在本任务文档范围；没有为通过验证修改业务源码。

## 5. 未完成与风险

- 未做独立审查、正式验收、集成或发布。
- 未提交、未推送；工作区仍有其他任务的既有未提交改动。
- 最终隔离完整链未通过：`src/catalog.ts` 的既有未提交改动缺少 `CatalogSnapshot.registry`，`pnpm typecheck` 退出 2，导致后续构建和测试未执行。该失败不能归因于本次文档改写，也不能用文档专项测试替代全量链。
- 文档风格规则依赖对应 skill 实际可用；不可用时必须记录受阻，不能假称已使用。
- 本轮没有业务源码、测试、依赖、锁文件、schema 或版本号改动；没有为绕过验证修 `src/catalog.ts`。
