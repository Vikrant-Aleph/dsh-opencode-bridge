# 开发、验证与交付

面向仓库维护者。用户安装看 [README](../README.md)，架构、协议与配置键看 [TECHNICAL](../TECHNICAL.md) / [English](../TECHNICAL.us.md)，任务接手看 [AGENTS](../AGENTS.md)。本页不重复维护协议常量。

## 环境和命令

[包清单](../package.json#L5-L11) 声明 Node `>=20.18.1`；README 建议 22 或 24。[tag 发布基准](../.github/workflows/release.yml#L28-L54) 使用 Ubuntu、Node 24、pnpm `11.28.5`。声明下限、CI 配置和实际跑过的宿主/平台是三种证据，不据此保证所有组合。运行 `node --version`、`pnpm --version`，用匹配 CI 的版本验证；避免临时更换依赖或关闭锁文件。DSH peer、TypeScript 与可选原生传输的约束由[依赖清单](../package.json#L78-L166)和[锁文件](../pnpm-lock.yaml)维护。

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
```

| 操作 | 副作用与边界 |
|---|---|
| frozen install | 不改锁文件；会写本地依赖/缓存，缺包时可能访问 registry，可能涉及依赖安装脚本。先确认授权，用干净隔离目录；无网络授权时只能用已批准的本地工具和缓存。 |
| typecheck | 不写 JS/声明；先有依赖。只有已安装依赖的只读验证可用 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`，不是 clean install 证明。 |
| build | [构建脚本](../package.json#L29-L35) 先[清理孤儿文件](../scripts/clean.mjs#L15-L35)，再写 `lib/`。不要覆盖原工作区中来源不明或仍在用的产物。 |
| test | 必须先构建；[测试](../tests/build-artifacts.test.mjs#L20-L36) 会检查 `lib/`。`*.test.mjs` 可使用 fixture、回环网络和临时 Git 仓库，不用真实账号/配额。若环境阻止启动子进程，记录失败和替代验证范围，不当作全量通过。 |
| pack | `pnpm pack --pack-destination <isolated-dir>` 写归档并通过 `prepack` 再构建；不是发布。用下节的校验器检查包和校验和。 |

当前无独立 lint 命令；沿用 TS 的类型检查、现有风格和聚焦差异，不引入全仓格式化。改公共行为先有回归/契约测试；优先离线单元和宿主模拟，按风险补回环集成和故障路径。真实外部探针不属于普通门禁，需明确授权、隔离 profile、合成输入、非生产额度，并在记录中标明环境和时间。无需为局部变化机械重跑不相关检查；交付候选时记录未覆盖范围。

## 配置与诊断

[配置 schema](../src/index.ts#L111-L145) 是默认值和字段验证的实际入口；不要把 schema 未约束的字符串/数字描述成已严格校验。实际优先级：宿主提供插件配置，否则使用 schema 默认；可读的代理设置 JSON 覆盖 `proxies` 初始值，保存失败可能只生效到重启（见[代理服务](../src/proxy-service.ts#L92-L128)）；思考精简走宿主的 volatile 配置并读取当前值（见[设置服务](../src/context-service.ts#L11-L44)）。`logDir`、`proxyStorePath` 为空时插件选择 profile 默认位置；`project` 为 `global` 时尝试从 `projectDirectory` 或进程工作目录派生标识；非 `global` 的显式值直接使用（见[入口](../src/index.ts#L156-L215)）。宿主更外层的配置合并顺序不由本项目定义。

脱敏示例（**插件字段片段**，不是完整 profile 或认证演示）：

```yaml
logLevel: warn
modelRefreshIntervalMs: 0
proxies:
  - direct
```

示例关闭轮询但不关闭启动预取；不要把它当作断网配置，也不要为验证示例启动真实 profile。默认 `apiKey` 是公开哨兵。自定义基址不要附加凭据、签名查询或敏感路径；`info` 或 `debug` 级别的启动日志可能记录原始基址。代理口令目前本地明文保存；使用可信配置，勿传文件、日志或截图。不要启用 `dumpRequestsTo` 作为常规诊断，它可写下原始提示及附件。新改动应检查输入校验、敏感字段、超时/取消、错误分级和连接释放；不要在本地校验中使用真实凭据。

## 文档风格

编写或改写任何项目文档前，先加载对应 humanizer skill：中文 `humanizer-zh`，英文 `humanizer`（[来源](https://github.com/blader/humanizer)）。只改确实存在的表达问题；不新增事实、不丢失独立信息、不改变否定/条件/范围/时间/状态/归因/不确定性；保留作者声音和文体。代码块、行内代码、命令、路径、URL、链接目标、显式 ID、YAML front matter、数据、标题文字/层级/数量、表格数据、列表项独立含义和顺序保持原样。已满足要求或无需改动的文件或片段，不改。不改写 `TASK`、历史任务/审查记录；已有未提交文档在保留差异前提下继续编辑，不覆盖他人改动。维持既有中英文同步和版本记录；按项目约定更新双语 CHANGELOG。对应 skill 不可用时不得假称已使用，相关文档改写受阻。

## 协作与发布

- 小变更按[任务协议](tasks/PROTOCOL.md)留最小记录；并行按任务隔离、明确文件所有权与候选可访问性。未获授权不提交、推送、合并、打发布 tag 或动分支保护设置。
- [普通变更门禁](../.github/workflows/checks.yml)与 tag 发布分开；普通 PR 和 `main` push 的定义只检查代码，不上传发布资产或读取发布凭据。tag 工作流另外校验版本、资源和校验和，发布 job 只创建 GitHub Release，不发布 npm。仓库外的 npm 权限、操作人及实际回滚流程未确认，不据本页自动授权。
- 候选包在独立目录用 [发布检查器](../scripts/release-check.mjs) 和 [校验和工具](../scripts/release-checksum.mjs) 验证：`node scripts/release-check.mjs --tag v<package.version> --archive-dir <isolated-dir>`，再在该目录生成并用 `--verify` 复验 `SHA256SUMS`。校验器是元数据/归档检查，不证明 GitHub 运行或真实安装。
- 在获准的隔离 DSH profile 先验证本地候选；使用版本固定的安装入口。升级前记已工作的版本/包与必要配置，脱敏备份；回退优先使用已验证的旧版本，并按适用宿主说明操作，再验证模型发现、设置兼容性和既有配置。本仓库没有自动回滚或已证明适用于所有 profile 的降级保证。
- 每个发布候选检查锁文件变更、公开接口、兼容性、说明和包内文件；发布后或宿主/依赖大版本变化时复查架构边界、上游历史观测、依赖/原生绑定兼容性和老问题。供应链或漏洞查询需要网络时单列授权；无可靠结果不写“已安全”。重大变更独立审查；未完成工作沿任务或 Issue 跟踪。
