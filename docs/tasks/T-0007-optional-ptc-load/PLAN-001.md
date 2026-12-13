# PLAN-001 容错加载可选 PTC 执行器

- 任务：T-0007。版本：001。对应生效规格：[SPEC-001](SPEC-001.md)。状态：`APPROVED`（随用户 2026-12-13 直接指令生效）。
- 基准：HEAD `1adc9819dbc1cd3692eb81502c8fb8eba717381a`，候选 C1。

## 影响与边界

改动集中在 `src/code-mode.ts` 的模块加载与 `createCodeMode` 的前置判断；`src/index.ts` 的调用点与生命周期不变。测试新增模块钩子模拟“宿主不带该包”，不改既有测试。文档更新中英文 README、技术设计与变更日志。

不触碰：`package.json`（可选 peer 与版本不变）、适配器声明形状、配置 schema、代理与传输层。

## 方案

- W-001：把执行器包的静态值导入改为类型导入加模块级 `await import()`。导入失败只记录错误对象，不让异常离开模块。对应 REQ-001、REQ-004。
- W-002：`createCodeMode` 在 PTC 运行时检查之后增加执行器可用性检查；不可用时按 `warn` 记录 `ERR_MODULE_NOT_FOUND` 一类原因并返回 `undefined`，保持调用方原有回退。对应 REQ-002。
- W-003：新增 `tests/code-mode-optional-ptc.test.mjs`，用 Node `register()` 解析钩子阻断该包；子进程导入构建产物并调用 `createCodeMode`。第二条测试覆盖依赖完整时的注册行为。对应 AC-001、AC-002、AC-003。
- W-004：更新 `TECHNICAL.md` / `TECHNICAL.us.md` 的回退条件与执行侧说明，`README.md` / `README.us.md` 的重要说明，`CHANGELOG.md` / `CHANGELOG.us.md` 的未发布小节。对应 AC-005。

## 工作项与验收映射

| 工作项 | 需求 / 验收 |
|---|---|
| W-001 | REQ-001、AC-001 |
| W-002 | REQ-002、AC-001 |
| W-003 | AC-001、AC-002、AC-003 |
| W-004 | AC-005 |

## 顺序与依赖

W-001 与 W-002 同一文件一次完成；先构建，再跑 W-003 的测试；最后更新文档与记录，并跑全量测试确认文档守卫通过。

## 验证

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
```

另做一次修复前后对照：把构建产物暂时换回修复前版本，运行新测试应失败；换回修复后版本应通过。对照使用本地 `lib/` 备份，不切换分支、不改锁文件。

## 回退

回退 `src/code-mode.ts` 的可选导入与降级分支，删除新增测试与解析钩子，撤销文档条目即可恢复 1.3.1 行为。回退后 Issue #6 的加载失败会重现。

## 授权条件

本轮用户指令覆盖上述本地改动与验证。提交、推送、发布、安装到 profile、迁移到新注册表都不在范围内，需要另行确认。
