# IMPLEMENTATION-001 设置页日志级别联动运行时

- 任务：T-0009。实施序号：001。候选：C1。日期：2026-12-17（Asia/Singapore）。
- 适用规格与方案：[SPEC-001](SPEC-001.md)（`APPROVED`）、[PLAN-001](PLAN-001.md)（`APPROVED`），均为版本 001。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `2b70c81e9e07ec80b355d81d0a2c22d7214d545a`。
- 候选状态：未提交、未暂存。实施与自检由主开发完成，未送独立审查。
- 验证环境：Windows，Node v24.18.0；离线测试使用系统临时目录和合成日志，不调用真实网络或凭据。

## 根因与修复前证据

服务端本来就能运行时调级：`PluginLogger.setLevel` 改变记录级别，`emit` 按级别丢弃记录，`read` 按传入级别过滤并在 `stat`/回包中报告实际 `level`；`LogService.setLevel` 调用它并返回 `{ level }`，`registerLogAccess` 已注册 `POST /api/opencode-bridge-logs/level`。

缺陷只在浏览器端 `client.js`：`LEVELS` 缺 `off`；`LogPanel` 的 `onChange` 只调用本地 `setLevel`，全文件没有 `/level` 调用；`load` 把本地 `level` 当作读取过滤参数，却不读取回包里的实际 `level`；初始值硬编码为 `warn`。因此界面显示变了，运行中的 logger 没变，记录行为和真实级别都对不上。

修复前先运行新增行为测试，5 条全部失败（exit 1）：

- 选择 `debug` 后 `logger.getLevel()` 仍为 `warn`。
- 初始级别为 `info` 时选择器显示 `warn`；初始为 `debug` 时也显示 `warn`。
- `/level` 被拒绝或抛错后，旧实现把选择器乐观改成 `debug`，而真实 logger 仍为 `warn`。
- 外部把同一服务调到 `debug` 后点击 Refresh，选择器仍显示 `warn`。

## 实际改动与原因

- `client.js`：`LEVELS` 补入 `off` 并增加 `isLevel` 判断（[20–21](../../../client.js#L20-L21)）。`LogPanel` 增加 `levelRef` 与稳定的 `applyLevel`，让选择器 state 和服务实际级别同步（[340–345](../../../client.js#L340-L345)）。
- `load` 改为读取当前级别并在回包报告的实际级别不同时采纳它、按它重读一次，再更新列表和 meta；不再以 `level` 作为回调依赖，避免调级触发重复加载（[347–385](../../../client.js#L347-L385)）。
- 新增 `changeLevel`：忙碌或同一级别时直接返回；调用已有 `${RPC_NAMESPACE}/level`；只有 `ok` 且 `value.level` 属于五个已知级别才更新选择器并静默重读；失败、拒绝、异常或无效回包保留原选择器和原记录等级，优先显示服务错误，否则显示本地化失败文案（[391–422](../../../client.js#L391-L422)）。
- 下拉框 `onChange` 改为调用 `changeLevel`，忙碌或无 RPC 时禁用，并用 `aria-describedby` 关联提示（[474–482](../../../client.js#L474-L482)、[494](../../../client.js#L494)）。en/zh 更新 `level` 并新增 `levelHint`、`levelFailed`，说明修改立即生效且重启回到配置值（[48–50](../../../client.js#L48-L50)、[114–116](../../../client.js#L114-L116)）。
- 新增 `tests/log-level-settings.test.mjs`：用真实 `lib/logger.js` 和 `lib/log-service.js`，经 `registerLogAccess` 注册的 POST 路由调用并驱动 `client.js`；覆盖调级后 debug 行可见且落盘、初始级别与选项、三种失败、外部调级后的 Refresh、`off` 停写。测试只读断言行为，不匹配源码字符串。
- 同步文档：README 中英各补一段设置入口和重启边界；TECHNICAL 中英各补日志级别段落；CHANGELOG 中英在未发布下记录修复。没有改服务端、RPC 契约、配置 schema、日志格式、脱敏、轮转或保留策略。

## 候选文件与指纹

以下为候选 C1 的实际内容，SHA-256 按文件最终字节计算。任务记录文件（`docs/tasks/T-0009-log-level-setting/` 下的 `TASK`、`SPEC`、`PLAN`、`PROGRESS`、本报告）是过程记录，不计入候选指纹。

```text
2141eab64f72ac927a5699b02b9d60bd31828d4c91a9de5521cd6826c0643d37  client.js
c3a258f44a629af8b36e4dce5710b90b6da82684187ff8cab1ace42bb5f19d3c  tests/log-level-settings.test.mjs
8c61d538cf10e508628a1651c68543afbecd6ce9f55ba66c4145e4afd2d1e415  README.md
c9b2401550b5c77343035829cc0db4573c03996a1d2e032df97c22e4842d21bd  README.us.md
d4651f2ececfb6230347b709bbee628628213f70e48e80a11a26c4043f1ccc1c  TECHNICAL.md
a34e8064d13e2be5cef7729026e3c30c9d06a8b42eb25c2c598aa543208a912d  TECHNICAL.us.md
2e89407248c7e191f7f8ea6a2885f9dc901246230afadd60e06595fc92bd805c  CHANGELOG.md
d9a35a46ef438abaaa7c2bdf1d3c545fb6bcf943f84becdcd0c060125c508d52  CHANGELOG.us.md
5d02abbab12e71a636535e16d1d33aefe8a291d99544ca9073b29a259c02bd6d  docs/tasks/INDEX.md
```

`AGENTS.md` 的 +1 行是用户原有未提交改动，不属于本候选，未被本任务修改或覆盖。除此之外，工作区中属于本候选的已跟踪修改是上表除新增测试外的 8 个路径，未跟踪文件是新增测试与任务记录；无删除、无暂存内容。

## 行为与兼容性

- 调级走已有 RPC 和已有权限，不改变服务端契约；服务端仍只在当前实例内存中保存运行时等级，不写回配置文件。
- 读取界面用生效级别过滤；切换级别不清空或改写磁盘文件，切回更高详细级别后新记录恢复。`off` 由服务端已有实现停止写入。
- 调级失败不更新选择器、不重读列表；成功后重读在忙碌状态解除前完成。读接口返回无效或缺失级别时回退到请求级别，不让未知值进入下拉框。
- 新增说明明确写出重启恢复配置 `logLevel`，避免把运行时选择误解为持久化设置。

## AC 自检结果

| AC | 结果 | 证据 |
|---|---|---|
| AC-001 | 通过 | `tests/log-level-settings.test.mjs` 第 1 条：选 `debug` 后 logger 为 `debug`，恰一次 `/level`，选择器为 `debug`；随后 debug 行刷新可见且写入日志文件。 |
| AC-002 | 通过 | 同文件第 2、5 条：初始 `info` 和 `off` 的选择器等于实际级别，选项含 `off`，`info` 首屏可见 info 行。 |
| AC-003 | 通过 | 同文件第 3 条：`ok:false`、异常、未知级别回包均保持 `warn` 和旧选择器并显示错误；恢复后切 `error` 成功。 |
| AC-004 | 通过 | 同文件第 4 条：外部 `service.setLevel('debug')` 后点 Refresh，选择器和 debug 行同步，服务端级别仍为 `debug`。 |
| AC-005 | 通过 | 同文件第 5 条：从 `debug` 选 `off` 后 logger 为 `off`，后续 error/debug 调用不增加可读记录。 |
| AC-006 | 通过（自检） | 修复前 5 fail；修复后新测试 5 pass、相关套件 32 pass、全量 597 pass / 1 skipped / 0 fail、`tsc --noEmit` exit 0；中英文 README、TECHNICAL、CHANGELOG 已同步。跳过项为既有的真实 pnpm pack fixture 测试，不是本次新增测试。 |

## 实际命令与结果

基线（2026-12-17，修复前）：

- `git status --short`：仅 ` M AGENTS.md`；HEAD `2b70c81e9e07ec80b355d81d0a2c22d7214d545a`。
- `node_modules\.bin\tsc.CMD -p tsconfig.json --noEmit`：exit 0。
- `node --test tests/logger.test.mjs tests/rpc-contract.test.mjs tests/client-boot.test.mjs`：exit 0，27 pass。

红—绿（2026-12-17）：

- 修复前 `node --test tests/log-level-settings.test.mjs`：exit 1；tests 5，pass 0，fail 5（预期红灯，失败点见上）。
- 修复后同命令：exit 0；tests 5，pass 5，fail 0，skipped 0，todo 0，duration_ms 158.7878。
- `node --test tests/logger.test.mjs tests/rpc-contract.test.mjs tests/client-boot.test.mjs tests/log-level-settings.test.mjs`：exit 0；tests 32，pass 32，fail 0。

最终候选（2026-12-17 17:57:42–17:58:00 +08:00）：

- `npm test`：开始 17:57:42.1276430，结束 17:57:53.0755433，exit 0；tests 598，suites 0，pass 597，fail 0，cancelled 0，skipped 1，todo 0；Node duration_ms 10437.2985。跳过项为 `real pnpm pack fixture is compatible with archive validator`（# SKIP）。
- `node_modules\.bin\tsc.CMD -p tsconfig.json --noEmit`：开始 17:57:53.5244424，结束 17:57:55.3372560，exit 0，无诊断输出。
- `node --test tests/log-level-settings.test.mjs tests/logger.test.mjs tests/rpc-contract.test.mjs tests/client-boot.test.mjs`：开始 17:58:00.3978759，结束 17:58:00.6805463，exit 0；tests 32，pass 32，fail 0，skipped 0，todo 0，duration_ms 229.2142。
- `git diff --check`：exit 0；仅有 LF/CRLF 转换提示，无空白错误。

## 未完成、风险与审查重点

- 未运行 `pnpm build`、`pnpm pack`、安装、提交、推送、合并或发布。`pnpm` 不在 PATH，`pnpm build` 会清理重建被忽略的 `lib/`；本轮没有在隔离目录另行构建或重装 profile，因此 `lib/` 和已安装插件仍是原样，运行中的桌面插件未获得本修复。
- 未做真实 DSH 桌面 GUI 手测或浏览器视觉检查。新增测试的 hooks harness 最小化模拟 React 状态与 effect，不等同于真实 React DOM；新增提示在窄屏或主题下的样式也未人工核对。真实浏览器回归属于待验证范围。
- 全量测试里有 1 条 `pnpm pack` fixture 被跳过；本轮未安装 pnpm 或运行打包验证。`tests/logger.test.mjs` 的既有 `setLevel` 与 `LogService` 往返用例仍通过。
- 未送独立审查、未正式验收。审查重点是：state 与 ref 是否一致；成功回包确认前不改选择器；失败和异常是否保留旧级别；外部改级后 Refresh 是否只同步不覆盖；`off` 是否既停写又保持选择器；中英文字和文档是否与运行时边界一致。

## 后续状态（2026-12-17 18:32 追记）

以上保留为送审前的实施快照。后续 [REVIEW-001](REVIEW-001.md) 对候选 C1 的独立审查通过（REQ-001 至 REQ-004、AC-001 至 AC-006 已核实，无 P0/P1/P2；R-001 P3 `OPEN`）；用户明确指令“安装到当前DSH客户端”后，已按 [CHECKPOINT-001](CHECKPOINT-001.md) 隔离核对构建产物、安装并重组合当前 DSH Desktop，在窗口中核对了 C1 的新增说明。任务仍为 `IN_REVIEW`，尚无正式验收、未合并、未发布；实时进度见 [PROGRESS](PROGRESS.md)。

审查后主开发只同步了任务记录和 [INDEX](../INDEX.md)：上表与 [REVIEW-001](REVIEW-001.md) 中 `docs/tasks/INDEX.md` 的指纹是审查时的基线，当前索引已经过记录同步；其余业务、测试和面向用户的文档文件未改，指纹仍适用。这里不重写历史报告或审查结论。
