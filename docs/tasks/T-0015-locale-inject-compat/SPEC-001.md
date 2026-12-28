# SPEC-001 保留可选 locale 并修复 Cordis 未声明访问

- 任务：T-0015。版本：001。状态：`APPROVED`（用户 2026-12-28 直接指令）。
- 基准：`main@bd047096a414c1522bc192491248024ef386b067`。

## 问题与目标

DSH 0.4.0-rc.1 安装 v1.4.5 时，`client.js` 只声明 `inject: ['slots']`，却在 `apply()` 中直接读取 `ctx.locale`。Cordis 4.3.0 抛出 `cannot get property "locale" without inject`，该错误在 locale 步骤内被捕获并记录为 `locale setup failed`。

1. 保持 `inject: ['slots']`，通过 Cordis 的 `ctx.get('locale')` 可选读取服务，不再直接读取 `ctx.locale`。
2. locale 可用时先注册 `settings.opencodeFree` 的 `en`、`zh`、`ru` 词典，再绑定翻译器；设置页标签使用绑定后的翻译器。
3. locale 缺失或读取失败时继续激活插件、注册设置页，并继续使用浏览器语言的回退翻译器。
4. 增加经过真实 Cordis `Context`、`plugin` 调度和注入检查的测试，不只在普通对象上调用 `apply()`。
5. 旧测试夹具改用 `get('locale')` 提供 locale；中英文 CHANGELOG 的未发布小节同步记录修复。

## 非目标

- 不把 `locale` 加入静态 `inject`，不改变 `package.json` 的模块级依赖，不改 locale 注册和绑定 API。
- 不改设置页布局、文案、RPC、服务端、依赖、锁文件或版本号。
- 不提交、推送、安装或发布；不把回复草稿直接发到 GitHub。

## 需求与验收

- REQ-001：`client.js` 不再直接读取 `ctx.locale`，且 `inject` 仍为 `['slots']`。对应 AC-001。
- REQ-002：真实 Cordis 调度中，同级插件提供的 `locale` 不因未声明注入而报错；插件注册并绑定三语词典，设置页注册，标签由绑定的翻译器提供。对应 AC-002。
- REQ-003：真实 Cordis 调度中，没有 `locale` 服务时插件仍激活并注册设置页，使用回退翻译器且不记录错误。对应 AC-003。
- REQ-004：相关测试、全量测试、类型检查通过；类型检查无诊断，工作区差异只包含本任务文件。对应 AC-004。

- AC-001：检查 `client.js` 的 `inject` 与 locale 获取代码；相关测试通过。
- AC-002：新增 Cordis 测试在修复前因 locale 未注册而红灯，修复后通过。
- AC-003：新增 Cordis 无 locale 路径通过，设置页注册数为 1，错误为 0。
- AC-004：记录实际命令、退出码和计数；`git diff --check` 通过。
