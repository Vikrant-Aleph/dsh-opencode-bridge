# T-0002 IMPLEMENTATION-002：V2 单源目录

- 时间：2026-12-01，Asia/Shanghai。按用户最新指令实施 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)。本候选替代 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 及其探测修复候选；[REVIEW-001](REVIEW-001.md) 的独立审查只适用旧候选，原报告未改。
- 候选：`main` @ `5e9081e7923899aa05d8b57ad54a2b3d51117291` 上的未提交差异，工作区 `D:\project\opencode-free-model-dsh`，包版本 `1.2.4`。下面的指纹绑定本轮自检；其他 worktree 或只读提交副本不含这些未提交文件。

## 实现与验收

| 验收 | 实现 / 证据 |
|---|---|
| AC-201 | [目录请求](../../../src/catalog.ts) 仅指向官方 `experimental/v2.0/api.json?type=chat,decision,image,video`。删除探测请求、解析、探测头和未发布的开关。[生命周期测试](../../../tests/catalog-lifecycle.test.mjs#L291) 用合成推理密钥和不同基址，断言初始、轮询、更新只发目录请求，不发送推理密钥或项目头。旧 R-004/R-005 的探测路径已不存在。 |
| AC-202 | [V2 映射测试](../../../tests/catalog-v2.test.mjs#L31) 校验 `opencode`、聊天协议、文本与图像 MIME、路由、推理强度、回放字段和长度；[刷新测试](../../../tests/catalog-refresh.test.mjs) 覆盖双零价、付费阶梯、非 token 计价、弃用开关与显式添加。官方本地源码 `723e0a9` 的 [ModelsDev](../../../research/opencode-src/packages/core/src/models-dev.ts#L505-L508) 用作契约依据，不复制进包。 |
| AC-203 | [刷新测试](../../../tests/catalog-refresh.test.mjs#L393) 断言条件 GET、304 无解析和通知、显式刷新无条件、无 ETag 的 200 清除验证器；畸形响应不能污染缓存。保留超时、并发、取消、卸载及变更才通知。桥接仍只在内存缓存，不引入官方客户端的磁盘缓存或内置快照。 |
| AC-204 | [离线推理测试](../../../tests/catalog-v2.test.mjs) 断言仅在明确调用时将原模型 ID 发往 V2 Chat Completions 路由；模拟上游 400 时透传错误，模型仍在目录，错误不进入自动重试。适配器、重试和代理池源码未修改。 |

## 验证结果

Windows / Node `24.18.0` / TypeScript `5.9.3`。在 `%TEMP%\opencode-t0002-v2-38c36f1a336e42adb0d0012b03369b01` 按工作区字节复制 Git 跟踪文件及新增 V2 测试，复用已安装依赖，未重写原工作区构建产物。

| 检查 | 命令 / 结果 |
|---|---|
| 类型与构建 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`、`node scripts/clean.mjs`、`node node_modules/typescript/bin/tsc -p tsconfig.json`，均 exit 0。 |
| 定向离线 | `node --test tests/catalog-v2.test.mjs tests/catalog-refresh.test.mjs tests/catalog-lifecycle.test.mjs`：36/36，exit 0。 |
| 回归对照 | 在隔离控制副本换回 [FIXES.md](FIXES.md) 旧指纹的目录和入口并编译，`node --test --test-name-pattern='normalizes V2 metadata|discovery refresh contacts only V2' tests/catalog-v2.test.mjs tests/catalog-lifecycle.test.mjs`：两项失败（旧目录请求不能得到 V2 结果，预期 exit 1）；新候选两项均通过。 |
| 官方本地快照 | 以 [官方内置 V2 快照](../../../research/opencode-src/packages/core/src/models-dev/snapshot.txt) 作为离线 `fetch` 响应，调用真实编译的 `FreeModelCatalog.list()`：132 个 `opencode` 记录，9 个符合插件约束的聊天模型，其中 4 个支持图像；均取 Chat Completions 路由。没有外网请求，也不代表线上模型可用。 |
| 全量离线 | `node --test --test-reporter=dot --test-reporter=spec --test-reporter-destination=stdout --test-reporter-destination=offline-suite.log 'tests/*.test.mjs'`：492 总计，491 通过、0 失败、1 跳过（既有 `RELEASE_TEST_PNPM` 门控），exit 0。 |
| 本地包 | `npm.cmd pack --offline --ignore-scripts --json --pack-destination package-check`（使用前述构建产物），`node scripts/release-check.mjs --tag v1.2.4 --archive-dir package-check`：exit 0，76 文件；包 SHA-256 `0830529d0f667dfea2e2d2287004d90f0948b3ca4df9ff118680a95efd3cf3f7`。校验和命令首次误用 `--dir`，返回用法错误；按位置参数重跑 `node scripts/release-checksum.mjs package-check` 和 `node scripts/release-checksum.mjs package-check --verify`，均 exit 0。仅本地包，不是发布。 |
| 差异 | `git diff --check`：exit 0（换行警告）；改动均在本轮边界内，未处理无关预存差异。 |

未执行干净依赖安装、真实目录/推理联调、运行中 DSH 的选择器验证；未安装、提交、推送、发布。

## 候选指纹（SHA-256）

| 工作区文件 | SHA-256 |
|---|---|
| [catalog.ts](../../../src/catalog.ts) | `22bd610cc0483c41b663aa79d9e41343eb34e38e7824ac52d4d3115f375572f5` |
| [index.ts](../../../src/index.ts) | `fa2c6e43fb21cd212c11c1c052b9bec6d6816d3ebcae2a3bf8ac5574e5919694` |
| [catalog-v2.test.mjs](../../../tests/catalog-v2.test.mjs)（未跟踪） | `203186567fe495c786760f7c944329cf427757d56bbd2bb8e485399274bc4b08` |
| [catalog-refresh.test.mjs](../../../tests/catalog-refresh.test.mjs) | `ec15fb40681a0edb9836b0450e50b24f5893910d0c4abee843f0974ea82b66a8` |
| [catalog-lifecycle.test.mjs](../../../tests/catalog-lifecycle.test.mjs) | `95e6da6215f72b4d975ee2f7b919cb37565023f665768475afe6f31494f5be79` |
| [README.md](../../../README.md) | `bfb2d13842664c4d37ecac110e77e5386cca647b755fe5c405193419d0292d5b` |
| [README.us.md](../../../README.us.md) | `814d5056c7b013e24a7a424c17e2ecc56d3768e9fe4dc7780a21830946c9f084` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `138ca998b6e65a5d9750c51cdb92e26215b7800b72a16bb857a41dd01caa26ab` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `fd29ead1ba5f50bc8d8d5548a2377cb001493232ef4e37b324cdaa610765fffb` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `7833f94cfc69d3b917db916f6823ea1709ee9011ab88a9ab9713c0a129094f80` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `34f5d421316379e32ebf3e27d5c9a2f08ed6f041a32db4ef0b19261d169acab9` |

旧候选未跟踪的 `tests/catalog-availability.test.mjs` 已被 V2 测试替代，旧指纹保留在台账。过程台账和任务记录不纳入产品指纹；无暂存改动。预存的下载图表状态、T-0001、其他任务记录及 `artifacts/` 均未纳入或触碰。
