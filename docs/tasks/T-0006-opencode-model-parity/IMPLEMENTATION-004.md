# T-0006 · IMPLEMENTATION-004 官方流用量

日期：2026-12-02（Asia/Shanghai）。C5 在 `main@ac18b3451aae48db4fe8dee250a5b501aac6da65` 上延续 [C4](IMPLEMENTATION-003.md)。对应 [SPEC-001](SPEC-001.md) 的 REQ-001 与 [PLAN-001](PLAN-001.md) W-004。C4 独立复核和新问题另记；本阶段不重新定义结束、重试或取消。

[适配器](../../../src/adapter.ts)现在对官方响应接受顶层和首选项 `usage`，支持嵌套计数与官方识别的缓存读/写、思考别名。DSH 计数不允许缓存与未缓存输入重叠：从官方的输入总量扣除有效缓存分项；提供方总量与完整分项不一致时不发布总量。只有上游总量证明思考另计时，才并入输出。空用量帧不覆盖已有计数。自定义中继保持旧映射。

## 自检

Windows / Node `24.18.0` / TypeScript `5.9.3`，隔离构建并复用已有依赖。C4 构建运行更新后的 `node --test tests/bridge-stream.test.mjs`：33 通过、4 失败（`stop` / `length` 两个对照缺总量，另两例分别缺缓存写和 choice 用量），退出 1。C5 类型检查和隔离构建退出 0；专项 `node --test tests/bridge-stream.test.mjs tests/retry-integration.test.mjs tests/bridge-cancellation.test.mjs tests/bun-transport.test.mjs` **89 通过**；`node --test 'tests/*.test.mjs'` **564 通过、0 失败、1 项可选打包夹具跳过**。`git diff --check` 通过；12 个文件与隔离副本一致。

未执行真实推理或 GUI 验证，不将合成用量视为当前网关实测，[官方映射依据](../../../research/opencode-src/packages/ai/src/protocols/openai-chat.ts#L960-L1003)与 [DSH 计数口径](../../../node_modules/@deepseek-ai/dsh-llm/lib/types/types.d.ts#L159-L181)均为本地版本。C5 独立复核待做。

## 指纹

下列六项替代 [C4 指纹表](IMPLEMENTATION-003.md#候选指纹)对应项；C4 表中其余六项未变。候选不含任务过程记录和索引，未提交差异只在原工作区与测试副本。

| 路径 | SHA-256 |
|---|---|
| [adapter.ts](../../../src/adapter.ts) | `fafc403ca7a3ee06cea95b445b2dd7bea5a85eb6e23e5234e0c2384d8b221a18` |
| [bridge-stream.test.mjs](../../../tests/bridge-stream.test.mjs) | `7395865f9b76d9ddc8a1e1a8ccdb8eed66e58eafa3119a920c93cf4183c4ed14` |
| [TECHNICAL.md](../../../TECHNICAL.md) | `cc9c6ff99c6c73068f4aabf32e680972b8aec2342c7ae8ca67c3308fd0a81bf9` |
| [TECHNICAL.us.md](../../../TECHNICAL.us.md) | `2af824bfd29735e3f654caf1a81049428c9981ace4b0590f8dd7f42434e92929` |
| [CHANGELOG.md](../../../CHANGELOG.md) | `105c5446d4fbca0b4dee3df55528e7e087449baa69c592e9991df686f6c15295` |
| [CHANGELOG.us.md](../../../CHANGELOG.us.md) | `ae9b85965c0958b86953901522c766d2ff94b5ec34f4be13d5ca1699cfecf330` |
