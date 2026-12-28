# T-0016 标题摘要延后门控的作用范围调查

- 日期：2026-12-28（Asia/Singapore）。类型：只读 investigation。生命周期：`IN_REVIEW`。集成 / 发布：`N/A` / `N/A`。
- 来源：用户在本轮追加要求调查“标题摘要延后生成是否会影响所有会话，而不只是使用本插件提供模型的会话”。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `bd047096a414c1522bc192491248024ef386b067`；本机 DSH `0.4.0-rc.1`。
- 范围与边界：只读检查本插件源码与本机安装的 DSH 源码；不改代码、配置、profile 或会话；不调用真实上游、不读取或输出凭据与私密对话。结论见 [INVESTIGATION-001](INVESTIGATION-001.md)。
- 状态：调查已完成，是否调整行为等待用户决定；未写入实现变更或审查记录。
