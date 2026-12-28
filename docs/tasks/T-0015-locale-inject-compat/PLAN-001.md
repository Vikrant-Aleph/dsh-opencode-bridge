# PLAN-001 可选读取 locale 并补真实调度回归

- 任务：T-0015。版本：001。对应 [SPEC-001](SPEC-001.md)。状态：`APPROVED`（用户直接指令）。
- 基准：`main@bd047096a414c1522bc192491248024ef386b067`。

## 影响与边界

- 修改 [client.js](../../../client.js)：在 locale 步骤中用 `ctx.get('locale')` 取得可选服务。
- 修改 [client-boot.test.mjs](../../../tests/client-boot.test.mjs)：引入仓库锁定的 Cordis `4.1.0`，挂载真实的 provider 插件和客户端插件，覆盖有/无 locale 两种路径；旧假 `ctx` 夹具改用 `get`。
- 更新 [CHANGELOG.md](../../../CHANGELOG.md) 与 [CHANGELOG.us.md](../../../CHANGELOG.us.md) 的未发布小节。
- 不改 `lib/`、服务端及宿主代码，不改依赖和配置。

## 工作项

- W-001：先新增真实 Cordis 调度测试，在旧代码上确认红灯。对应 REQ-002、REQ-003。
- W-002：用 `ctx.get('locale')` 替换两处直接读取，保持注册先于绑定。对应 REQ-001、REQ-002。
- W-003：把旧假 `ctx` 夹具改为通过 `get('locale')` 暴露服务，保留注册/绑定失败、缺失和 `ctx.get` 抛错的异常覆盖。对应 REQ-003、REQ-004。
- W-004：同步中英文 CHANGELOG，保存进度与实施记录；起草 issue 回复，不发布。对应 REQ-004。

## 验证与回退

- 红灯：`node --test tests/client-boot.test.mjs`，新增的 locale 路径失败。
- 绿灯：定向测试、`pnpm test`、`pnpm typecheck`、隔离构建、`git diff --check`。
- 回退：只回退 `client.js`、测试、双语文档与任务记录即可恢复旧行为；无数据或配置变更。
