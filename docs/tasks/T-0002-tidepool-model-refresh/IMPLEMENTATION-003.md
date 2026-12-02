# T-0002 IMPLEMENTATION-003：V2 目录缓存与重试

- 日期：2026-12-01，Asia/Shanghai。依据用户对 R-007 的明确授权，实施 [SPEC-003](SPEC-003.md) / [PLAN-003](PLAN-003.md)，补充 [SPEC-002](SPEC-002.md) 的 V2 目录行为。
- 基准：`main` @ `5e9081e7923899aa05d8b57ad54a2b3d51117291`，[IMPLEMENTATION-002](IMPLEMENTATION-002.md) 加上 [REVIEW-002](REVIEW-002.md) 后的 ETag 测试增量。以下是 `D:\project\opencode-free-model-dsh` 中未提交的新候选；其他 worktree 不会自动取得这些差异。[TASK.md](TASK.md) 和原历史报告未改，当前入口见 [PROGRESS.md](PROGRESS.md) 和 [FIXES.md](FIXES.md)。

## 实现与验收证据

| 验收 | 实际实现与证据 |
|---|---|
| AC-301 冷启动 | [目录](../../../src/catalog.ts) 先读持久缓存；没有可用文件时读[随包官方快照子集](../../../src/catalog-bootstrap.ts)。过期时立即提供已有列表，同时刷新。宿主模拟测试覆盖首次启动先收到内置名单、随后收到远程目录。 |
| AC-302 缓存与通知 | [缓存模块](../../../src/catalog-cache.ts) 限制文件大小，以临时文件原子替换，保存公开 V2 记录、ETag 和成功时间。载入后按当前模型设置重新筛选；已有 304 与通知测试仍通过。新增用例覆盖重启、过期验证、写失败及缓存含异源路由时回退。缓存拒绝带 URL 凭据、查询、片段或非官方推理目的地的记录。 |
| AC-303 同轮重试 | [目录取源路径](../../../src/catalog.ts) 在选定出口内重试传输错误、408 和 5xx，每轮最多额外两次，共用 10 秒截止。使用 200/400 ms 基数及抖动；丢弃的响应体取消读取。429、服务器明确等待及已有出口切换仍由旧策略处理。测试覆盖连接失败、503 后成功、限次、到期和共享请求。 |
| AC-304 目录 UA 与边界 | V2 GET 固定显式发送 `opencode/latest/2.3.0/cli`，基于官方 [App.useragent](../../../research/opencode-src/packages/core/src/app.ts#L22-L24)；更新没有触碰推理 UA、项目/会话头、推理协议或 `/models` 探测。宿主模拟使用不同的推理 UA 和合成密钥，断言目录请求不携带这些推理配置。 |

对照 OpenCode 源码提交 `723e0a9105c2ab103a5138429d8c3f508416a5c3` 的 [ModelsDev](../../../research/opencode-src/packages/core/src/models-dev.ts#L548-L595) 和[启动缓存](../../../research/opencode-src/packages/core/src/models-dev.ts#L649-L656)。桥接仍保留单一提供者筛选、现有代理池及失败后的 60 秒退避；没有复制官方 KV 或其他 provider。随包数据只包含相关免费 Chat Completions 记录，不包含全量目录。原快照 SHA-256 `5d5740c70071aa628d1efe317f6885faf1f20b32a9fcb502553f57cce15cf9f1`；生成结果 40 条，默认可列 9 条，保留上游 MIT 许可。

## 验证

Windows · Node `24.18.0` · TypeScript `5.9.3`。隔离副本 `%TEMP%\opencode-r007-8b48d9704d5e40caac4d0c2f58b8685c` 复用现有依赖，未覆盖原工作区构建产物。

| 检查 | 命令与实测结果 |
|---|---|
| 快照可复现 | `node scripts/update-catalog-bootstrap.mjs research/opencode-src 723e0a9105c2ab103a5138429d8c3f508416a5c3 --check`，exit 0；上游快照和许可与检查出的提交无内容差异。另用 `node --input-type=module` 将本地全量快照作为隔离构建的 GET 响应，断言保存 132 条 `opencode` 记录、映射出 9 个模型（4 个图像输入），重启直接读磁盘且没有第二次请求；检查包中保留 MIT 版权声明。exit 0，无外部网络。 |
| 类型检查与构建 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`、`node scripts/clean.mjs`、`node node_modules/typescript/bin/tsc -p tsconfig.json`，均 exit 0。 |
| 定向离线 | `node --test tests/catalog-refresh.test.mjs tests/catalog-v2.test.mjs tests/catalog-lifecycle.test.mjs`：46/46，exit 0。 |
| 旧候选对照 | 将两份当前测试复制到使用原审查基准编译产物的控制副本；`node --test --test-name-pattern='cold plugin startup offers\|V2 persists\|V2 transient retries' tests/catalog-refresh.test.mjs tests/catalog-lifecycle.test.mjs`：3 项预期失败，exit 1。只替换当前编译产物的目录 UA 后单跑 `cold plugin startup offers` 也触发明确的 UA 断言失败。控制副本和正式候选分开。 |
| 全量离线 | `node --test --test-reporter=dot --test-reporter=spec --test-reporter-destination=stdout --test-reporter-destination=offline-suite.log 'tests/*.test.mjs'`：502 总计，501 通过，0 失败，1 跳过（既有 `RELEASE_TEST_PNPM` 门控），exit 0。 |
| 本地包 | `npm.cmd pack --offline --ignore-scripts --silent --cache <隔离缓存> --pack-destination package-check`、`node scripts/release-check.mjs --tag v1.2.4 --archive-dir package-check`、`node scripts/release-checksum.mjs package-check` 和同命令加 `--verify`，均 exit 0；80 文件，含编译的缓存与快照。包 SHA-256 `e1af79f37552bb2ca1ddea1999ac77578780a1a859312285c3ff959875034c42`，仅作本地验证。 |
| 差异 | `git diff --check` exit 0（换行警告）；生产源码无旧探测路径，14 个候选文件与隔离验证副本逐字节一致。 |

未做干净依赖安装、真实服务联调、实际 profile 冷启动或部署。版本号和依赖锁文件未改；未暂存、未提交、未发布。其他任务的并行差异未纳入。

## 当前候选指纹（SHA-256）

| 文件 | SHA-256 |
|---|---|
| [catalog.ts](../../../src/catalog.ts) | `b93c01e2dde8eaa8810c3367d9630dcceafc6ca446ff57f9870a7a0668e6faec` |
| [catalog-cache.ts](../../../src/catalog-cache.ts)（新增） | `a289898df04a29121372e22082734cfb17472dacfa27710bec0f15274283b1cd` |
| [catalog-bootstrap.ts](../../../src/catalog-bootstrap.ts)（新增） | `5b9843d27c6c5f1cf12de2396d0eae2e35e312e498b452cf0afb21a3dbee5899` |
| [index.ts](../../../src/index.ts) | `974cc697b41a483f6fd5c5669ad5191ae0f425f3b36a563711daf3e8d4597fe8` |
| [update-catalog-bootstrap.mjs](../../../scripts/update-catalog-bootstrap.mjs)（新增） | `8a3d0d5f144c82181cf35262ec091b2d32cf78a028d6601c6fd4ec2d6c77dc0d` |
| [catalog-v2.test.mjs](../../../tests/catalog-v2.test.mjs)（未跟踪） | `203186567fe495c786760f7c944329cf427757d56bbd2bb8e485399274bc4b08` |
| [catalog-refresh.test.mjs](../../../tests/catalog-refresh.test.mjs) | `2559564145ba5e058d1b004f98e5f7a03f661b51470e65f518ee0ffe68e64cf5` |
| [catalog-lifecycle.test.mjs](../../../tests/catalog-lifecycle.test.mjs) | `df33502a2fb35f561e85b8db95fd2f58b04921359b2e37e1df2551fec2bfe92b` |
| [README.md](../../../README.md) | `bdf9a97bad61d571310498e90c8a8c3be064e87b21021b7e368cdc5596ab9b48` |
| [README.us.md](../../../README.us.md) | `61732341576c06cc432b0bb0b6dd36f148129c259397eea959b17e3fdba3778b` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `1dfd480ddc95334fc51adfc390231af89a3958e5721968b4f315f9d1d016f7c2` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `7e862d7610be1da5be211885d7b5faf763ac319758e1bfa786d5e2147967fefe` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `3c5834d55de6b47043bcba2a962997a7708287c3b60fa647893be191039a02db` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `5ee576fdfa0d4a1d7d6111afe7453e31d4e2ade53174c88eb739423b8ddbecff` |

只在当前工作区交接。过程记录不纳入产品指纹；没有删文件。R-007 待独立复审，原 V2 的独立审查不覆盖新增的文件写入和同轮请求行为。

## REVIEW-003 修复后的候选绑定（2026-12-02）

上节表格和包哈希绑定 REVIEW-003 之前的候选，保留为历史；本节绑定修复 R-009–R-013 后的现行候选。基线与当前 HEAD 均为 `3b374889d02b0459527ec5c100460fb28bc93d1c`；工作区未提交。与上节相比，产品变化为：`catalog.ts` 把服务器 `Retry-After` 传入自动刷新调度；生成脚本校验 checkout 的 HEAD 和快照/许可的提交状态；目录测试新增 300 秒等待反证和九类缓存边界断言；规格 AC-303、技术说明与变更日志补充等待语义。`README*`、`catalog-cache.ts`、`catalog-bootstrap.ts`、`index.ts`、`catalog-v2.test.mjs`、`catalog-lifecycle.test.mjs` 未变。

`CHANGELOG.md` / `CHANGELOG.us.md` 中“文档风格优化”和“README 横幅改为圆角”两条已分别由 `d656589`、`c50270f` 提交，属于 T-0003/T-0004；本候选的 `git diff` 只增加 T-0002 的 V2 一条，不夹带其他任务条目。候选文件哈希覆盖完整文件，因此包含这些已提交的共享内容。

| 文件 | 修复后 SHA-256 |
|---|---|
| [catalog.ts](../../../src/catalog.ts) | `fcc17e4cd51f626a146363fa5ac766c61f3ece75bed744ced92308d25a2c9f09` |
| [catalog-cache.ts](../../../src/catalog-cache.ts)（新增） | `a289898df04a29121372e22082734cfb17472dacfa27710bec0f15274283b1cd` |
| [catalog-bootstrap.ts](../../../src/catalog-bootstrap.ts)（新增） | `5b9843d27c6c5f1cf12de2396d0eae2e35e312e498b452cf0afb21a3dbee5899` |
| [index.ts](../../../src/index.ts) | `974cc697b41a483f6fd5c5669ad5191ae0f425f3b36a563711daf3e8d4597fe8` |
| [update-catalog-bootstrap.mjs](../../../scripts/update-catalog-bootstrap.mjs)（新增） | `405674e272cc2f4dfd86ef0044150bf80d2945312e4d20c2114b07313a3ce83b` |
| [catalog-v2.test.mjs](../../../tests/catalog-v2.test.mjs)（未跟踪） | `203186567fe495c786760f7c944329cf427757d56bbd2bb8e485399274bc4b08` |
| [catalog-refresh.test.mjs](../../../tests/catalog-refresh.test.mjs) | `3eb791cf17ec112a933c86434a4aa89a665386269f230764f8a4b1e6529bd45a` |
| [catalog-lifecycle.test.mjs](../../../tests/catalog-lifecycle.test.mjs) | `df33502a2fb35f561e85b8db95fd2f58b04921359b2e37e1df2551fec2bfe92b` |
| [README.md](../../../README.md) | `bdf9a97bad61d571310498e90c8a8c3be064e87b21021b7e368cdc5596ab9b48` |
| [README.us.md](../../../README.us.md) | `61732341576c06cc432b0bb0b6dd36f148129c259397eea959b17e3fdba3778b` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `11e3e23cd8d24ac06c5637cabe0f427f6fcf8c271b910f56b818b807853b2204` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `9c33da49699d3db9b845935fd04387e9fd3bd3c04fa715da628e888c39ac5246` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `b29f6d9d804125275d4965564707cca32d413310192ecd87d1082ca0fe8797a6` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `2b234e1883264057301a03b3a45714665b51be68d14f0728bacb823140fdc62d` |

### 本轮验证（Windows，Node `24.18.0`，TypeScript `5.9.3`）

隔离副本 `%TEMP%\opencode-r011-29085318d5ff419a90b4ac59c19ecbd1` 复用现有依赖；上面的 14 个文件与副本逐字节一致。

| 检查 | 命令与实测 |
|---|---|
| 类型 / 构建 | 工作区 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`；副本 `node scripts/clean.mjs`、`node node_modules/typescript/bin/tsc -p tsconfig.json`，均 exit 0。 |
| 快照来源 | `node scripts/update-catalog-bootstrap.mjs research/opencode-src 723e0a9105c2ab103a5138429d8c3f508416a5c3 --check` exit 0（40 / 9）；同一 checkout 传 `000…0` exit 1。旧脚本在独立控制副本接受该错误 revision 并 exit 0。 |
| 定向离线 | `node --test --test-isolation=none tests/catalog-refresh.test.mjs tests/catalog-v2.test.mjs tests/catalog-lifecycle.test.mjs`：**56/56**，exit 0。 |
| 旧行为反证 | 用 REVIEW-003 同源旧编译产物运行新测试 `automatic refresh waits out a server Retry-After…`：在 60 秒检查处失败，exit 1；新候选通过。 |
| 全量离线 | `node --test --test-reporter=dot --test-reporter=spec --test-reporter-destination=stdout --test-reporter-destination=offline-suite.log 'tests/*.test.mjs'`：**512 总计 / 511 通过 / 0 失败 / 1 跳过**，exit 0；跳过既有 `RELEASE_TEST_PNPM` 门控。 |
| 本地包 | `npm.cmd pack --offline --ignore-scripts --silent --cache <隔离缓存> --pack-destination package-check`、`node scripts/release-check.mjs --tag v1.2.4 --archive-dir package-check`、`release-checksum` 及 `--verify`：80 文件，SHA-256 `1646dd25d302218e99c407e06f3c1e6c8e7aaeeae3efd4f87b9dfa5d9234196f`，仅本地验证。 |
| 记录完整性 | `git diff --check` exit 0（仅换行警告）；`REVIEW-002`、`REVIEW-003`、`IMPLEMENTATION-001`、`IMPLEMENTATION-002` 字节未变；未暂存、未提交、未发布。 |

本轮未运行干净依赖安装、真实 V2/推理请求、运行中 profile 冷启动或跨平台验证。R-009–R-013 仍为 `FIXED_PENDING_REVIEW`，复审应核对 [FIXES.md](FIXES.md) 的对应证据和本节哈希。
