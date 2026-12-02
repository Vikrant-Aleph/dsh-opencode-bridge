# T-0006 · IMPLEMENTATION-006 重定向选项与数组工具槽

日期：2026-12-03（Asia/Shanghai）。C7 为 `main@ac18b3451aae48db4fe8dee250a5b501aac6da65` 上的未提交候选，延续 [C6](IMPLEMENTATION-005.md)。处理 [REVIEW-004](REVIEW-004.md) 的 R-009 补充反例和 R-004 的重定向证据；范围仍受 [SPEC-001](SPEC-001.md) 与 [PLAN-001](PLAN-001.md) 约束。

## 修改

- [原生传输](../../../src/bun-transport.ts)把调用方显式给出的 `redirect`（`manual` / `error`）转发给 `wreq.fetch`；此前该选项被静默丢弃。未指定时保持默认 `follow`，不改变现有请求行为。
- [适配器](../../../src/adapter.ts)的官方工具槽校验补上 `Array.isArray(call)`：数组形状的槽（如 `tool_calls: [[]]`）不再借默认槽 0 混入已缓存的合法身份，整批拒绝、零派发。
- 测试新增三类：适配器层面用伪造 `response.url` 验证解析分类跟随选定路由、不因重定向改变；原生传输用本机回环验证 `manual`（307 透传不跟随）、`error`（拒绝）与默认 `follow`（到达目标）；数组形状槽连同此前非法类型用例统一拒绝。双语技术说明与未发布日志同步。
- 原生依赖版本未动：`wreq-js@3.2.0` 的取消后连接关闭问题（R-008）与 `3.3.0` 的隔离对照证据见 [TEST-001](TEST-001.md)，升级待用户按 [D-001](DECISIONS.md)/[D-002](DECISIONS.md) 确认。

## 验证

Windows / Node `24.18.0` / TypeScript `5.9.3`；Git 归档隔离构建并复用已有依赖；输入为内存夹具与 `127.0.0.1` 回环。未调用真实推理、未改 profile、未动依赖。

| 检查 | 结果 |
|---|---|
| C6 上运行新增重定向用例 | 51 项中 50 通过、1 失败：原生传输忽略显式 `redirect` 选项，退出 1。数组形状槽反例的修复前行为已在 [REVIEW-004](REVIEW-004.md#L15-L19) 独立复现（C6，两合法槽 + `[[]]` 仍输出两块）。 |
| C7 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`、`node scripts/clean.mjs`、全新编译 | 均退出 0。 |
| C7 五个专项（bridge-stream、retry-integration、bridge-cancellation、bun-transport、http-errors） | 112 通过，退出 0。 |
| C7 全量 `node --test 'tests/*.test.mjs'` | 576 项：575 通过、0 失败、1 项可选打包夹具跳过，退出 0。 |
| `git diff --check`；工作区与隔离副本逐文件比对 | 退出 0；下列 8 个变更文件与 6 个沿用文件全部一致。 |

未验证：真实网关重定向、HTTPS/代理下的原生行为、`wreq-js@3.3.0` 与本插件的完整兼容（隔离验证见 TEST-001，未纳入候选）。C7 待独立复核。

## 指纹

C7 共 14 个候选文件；下表 8 项为本轮变更，其余 6 项（`http-errors.ts`、`response-body.ts`、`bridge-cancellation.test.mjs`、`retry-integration.test.mjs`、双语 README）沿用 [C6](IMPLEMENTATION-005.md#指纹) 指纹。任务记录与索引不纳入候选。

| 路径 | SHA-256 |
|---|---|
| [adapter.ts](../../../src/adapter.ts) | `450c2a7cf96b46d17a2914ff15c6250569c50293f7958a5676f65913462af8df` |
| [bun-transport.ts](../../../src/bun-transport.ts) | `17f83524bfeedeba5d5d3ec07e563ce42ba0a115fb772b294dece35ba64ef907` |
| [bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `c2ccf45a14b670da4580b4b40bc558f5073c31d807cf3a466751fea9b8d727f9` |
| [bun-transport.test.mjs](../../../tests/bun-transport.test.mjs) | `6d2c1527e15ea0092ed21b38b65a0e19f211da799d02dacbfc0f543434b757ea` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `4b3d6cbca075742e28e2c5298f6f4fa33c527dd0eeade802cad08ae59cb99f5d` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `a9acdcf45200027feb1be86305b7610af20daf922f4964cb687e8034035301c3` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `48e2630ca2e3c5576f7cef5e1173fd2e70d23b2c1f623d85ab03e9c9aa406591` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `f4d06b8aa8fdfb2eda533b0b067362a0eb7e8bf87ab323890a8cd87c72887983` |
