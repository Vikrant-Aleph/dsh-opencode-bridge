# TEST-001 C3 桌面试装

- 2026-12-13（Asia/Singapore），DSH `0.3.0-rc.1` / `desktop`。用户明确授权用 C3 直接替换 C1，实机对话由用户测试。适用候选：[IMPLEMENTATION-002](IMPLEMENTATION-002.md)。
- 构建前复核 12 个源码及测试指纹。在独立目录运行 `pnpm install --offline --frozen-lockfile`、`pnpm typecheck`、`pnpm pack`，均成功。归档检查通过（84 个文件）；目录生命周期与 Code Mode 专项测试 26/26 通过。
- 安装来源：[C3 安装包](../../../artifacts/desktop-c3-b41f82dc/dsh-opencode-bridge-1.3.1.tgz)，SHA-256 `92858b9f32ff017aae854a429340638c75d909d0e9f7679d2447d27d76da7ffa`。本机 profile 引用该归档，勿移动或删除。其他工作区不会自动获得此包。
- 插件管理器安装返回 `application: applied`；复核 bundle 已安装并启用，`include:dsh-opencode-bridge` 为 `active`。已安装的 `scoped-code-mode.js`、入口、适配器和旧版兼容模块与构建产物一致。C1 与 C3 均显示版本 `1.3.1`，以来源及文件指纹区分。包管理器报告 peer 依赖警告，未阻止本次激活。
- 未代发推理请求。激活不等于 Code Mode 的实机执行或上游对话通过；429、真实 worker 行为及状态恢复待测。

## 手工验证与回滚

在测试工作区新建普通会话，保持原预设，选择 OpenCode Bridge 模型，先问候，再请它读取一个无敏感内容的测试文件。第二步检查界面是否出现代码执行工具调用且返回正确内容。若失败，只记录模型名、错误码和有无工具调用；不要共享私密请求或凭据。

C1 回滚包仍在原处：`C:\Users\Vikrant\.dsh\backups\T-0008-20261213-1018\dsh-opencode-bridge-1.3.1.tgz`，SHA-256 `2c6d285549afc30f861c91d39b7c110a62b89970b151f9c3cfa365861b6cd88e`。如需回滚，使用插件管理器重新安装该包，不手改 profile 或复原其他插件配置。
