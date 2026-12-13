# IMPLEMENTATION-002 离线原型的审查后修正

- T-0008 / C3，2026-12-13（Asia/Singapore），`main` / `1adc9819dbc1cd3692eb81502c8fb8eba717381a` 上的未提交候选。按 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 实施。
- 本版是当前报告，补充并在变动文件上替代 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。独立审查覆盖 C2（[REVIEW-001](REVIEW-001.md)）；C3 自检结果如下，未独立复审。

## 修正与证据

- [index.ts](../../../src/index.ts)：新版 Code Mode 等待 Agent 和工作目录服务，旧版不加这些前置条件。新增旧版测试覆盖新版注入时序与卸载回收边界。
- [scoped-code-mode.ts](../../../src/scoped-code-mode.ts)：销毁后不再处理已入队的 Agent 生命周期回调。
- [adapter.ts](../../../src/adapter.ts)：新版只有收到宿主 SDK 指令时才走 Code Mode。完整提示词覆盖删除 SDK 时，保留直连工具，省略插件的 `execute`，丢弃上游未被授予的该调用。没有把同名的其他工具当作桥接工具删除。
- [scoped-code-mode-host.mjs](../../../tests/scoped-code-mode-host.mjs)：用真实 SystemPrompt 的完整覆盖复现上述路径；覆盖错误 Agent、嵌套调用和精确参数形状。新版集成测试仍在隔离目录运行。

## 复验

- Node `24.21.0`、pnpm `11.28.5`、Windows x64。沿用第一版报告的旧版冻结安装和新版夹具，不修改依赖或锁文件。
- 锁定旧依赖的 `pnpm typecheck`、`pnpm build`、`pnpm test`：退出码均为 0；580 项，579 通过、1 跳过、0 失败。
- 新版夹具 `node node_modules/typescript/bin/tsc -p tsconfig.json` 和 `node --test tests/scoped-code-mode-host.mjs`：退出码均为 0，集成测试 1/1。用 C2 隔离包运行同一测试，因完整提示词覆盖后仍声明 `execute` 失败，退出码 1（预期）。
- 本轮未改日常 profile、未请求真实上游；未提交、推送或发布。未实测 Desktop 加载器和真实 Node PTC worker；保留环境的状态丢失提醒、远程宿主和 0.2.3-alpha 仍是上线前的复验边界。没有证据证明之前的 429 已消失。

## C3 候选指纹

除下列文件外，[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 的代码指纹仍适用。未暂存；任务记录不列入代码指纹；用户原有的 `AGENTS.md` 差异不属于候选。

```text
ddd62cc1247bd6f03e1d9c95748e85491e5712bdfb630b769ff86bc557c9e9ee  src/adapter.ts
7e3c5688aebfabd2bd39bd4f8411d4bce6c6cd8997a2c63e87e9bf72765fe392  src/index.ts
ae7f161cc473418c33579456b16d9c6f77c35e5224353e1aca449e7d897bd78b  src/scoped-code-mode.ts
4720d63883282ec490c792bde701cf0ee2b7b6db496e1929db43cd20c20a674c  tests/catalog-lifecycle.test.mjs
97e627fd4003185b889caf794edd0c15d7a4e95dd9fc865925a3e7bd98a3664a  tests/code-mode.test.mjs
1869cc0aedb27a91d7293b29955b5b0440a856da8af55a0d6cd483d56bb89025  tests/scoped-code-mode-host.mjs
```

2026-12-14 记录更正（不覆盖上文历史指纹）：`tests/scoped-code-mode-host.mjs` 在 [TEST-003](TEST-003.md) 的预选/切换对照中扩充，当前 SHA-256 为 `00b919a1be4758f9bcec6e27c6291ad8ebd756ce1aaa5887fd3398b30042d361`；上文的 `1869cc0a…` 仅适用于 C3 送审时的文件。C4 又修改了 `src/adapter.ts` 与 `src/index.ts`，其当前指纹以 [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 为准。
