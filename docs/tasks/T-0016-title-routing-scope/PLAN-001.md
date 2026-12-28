# PLAN-001 按会话主请求 provider 限定标题门控

- 任务：T-0016。版本：001。对应 [SPEC-001](SPEC-001.md)。状态：`APPROVED`。
- 基准：`main@a6ee4ca5321c03c35e046db4873bb1ad54f1831c`。

## 影响与边界

- 修改 [title-gate.ts](../../../src/title-gate.ts)：增加主请求 provider 读取、配置 provider 集合与 guarded wait；观察 `request/header` 并扫描日志快照。
- 修改 [index.ts](../../../src/index.ts)：在创建门控前确定插件 provider 列表并传入。
- 重写 [title-gate.test.mjs](../../../tests/title-gate.test.mjs)：桥接会话夹具提供主请求头，覆盖新作用域与既有行为。
- 更新 README、TECHNICAL、CHANGELOG 中英文版本与 T-0016 记录。不修改已提交的 locale 修复。
- 不修改 `lib/` 工作区产物；构建只在临时隔离目录进行。

## 工作项

- W-001：先更新标题门控测试，用真实旧 `lib/title-gate.js` 证明 4 条新增路径红灯。对应 AC-001。
- W-002：在 `title-gate.ts` 中加入主路由检查与事件/快照回退，保持原有轮次语义。对应 REQ-001 至 REQ-003。
- W-003：在 `index.ts` 把 `providers` 传入门控。对应 REQ-001。
- W-004：在隔离目录构建并运行定向、全量测试与类型检查，同步双语文档和记录。对应 REQ-004。

## 验证与回退

- 红灯：工作区旧 `lib` 上运行 `node --test tests/title-gate.test.mjs tests/title-deferral.test.mjs`，预期 4 fail。
- 绿灯：临时隔离目录 `clean` → `tsc` → 定向测试 → 全量 `tests/*.test.mjs`；`git diff --check`。
- 回退：只回退 `src/title-gate.ts`、`src/index.ts`、测试与文档即可恢复旧作用域；无数据迁移。
