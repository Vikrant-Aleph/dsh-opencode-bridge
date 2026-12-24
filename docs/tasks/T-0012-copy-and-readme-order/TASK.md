# T-0012 更新对外简介与 README 章节顺序

- 日期：2026-12-23（Asia/Singapore；2026-12-24 归档）。类型：文档 / 元数据。生命周期：`DONE`（2026-12-24 用户确认完成并指示归档；修改、验证与推送完成，未发布新版本）。
- 来源：用户要求把 npm 简介改为 GitHub 仓库简介的双语版本，插件商店中文/英文简介改用对应语言句子，并把 README 的“累计下载量”章节移到“OpenCode 如何判定客户端”之前。
- 基准：`main` / `D:\project\opencode-free-model-dsh`，HEAD `332fbd66a57b101c9d14c5f836c033d76d217028`（`v1.4.3` 发布记录提交）；未改版本号和已发布 tag/Release。
- 提交与推送：提交 `38248874c9998c6988bffa55db06688e285c143d`（`docs: refresh public descriptions and README order`）已推送 `origin/main`；按用户“推送，但是不要发新版”的指示，未创建新 tag、未发布 GitHub Release、未执行 npm publish，版本号仍为 `1.4.3`。
- 实际修改：
  - [package.json](../../../package.json) 的 `description` 改为中英双语一句话：`通过伪装官方客户端协议，无需 API Key 在 DeepSeek Harness 中使用 OpenCode 免费模型。 | Use free OpenCode models in DeepSeek Harness without an API key by emulating the official client protocol.`
  - [locale/zh.json](../../../locale/zh.json) 与 [locale/en.json](../../../locale/en.json) 的 `meta.description` 分别改为上述中文、英文句子。
  - [tests/presentation-copy.test.mjs](../../../tests/presentation-copy.test.mjs) 更新为新文案的精确断言，并继续禁止已移除的 tool bridge / offline audit 及 image/vision 宣称回流；[tests/downloads-chart.test.mjs](../../../tests/downloads-chart.test.mjs) 新增中英文 README 的章节顺序断言。
  - [README.md](../../../README.md) 与 [README.us.md](../../../README.us.md) 把“累计下载量”/“Cumulative downloads”整节从文末移到“OpenCode 如何判定客户端”/“How OpenCode identifies a client”之前；章节内容不变。
  - [CHANGELOG.md](../../../CHANGELOG.md) 与 [CHANGELOG.us.md](../../../CHANGELOG.us.md) 在 `[未发布]` / `[Unreleased]` 记录本次文档与简介更新。
- 外部更新：
  - GitHub 仓库 About 描述已通过 GitHub API 同步为与 `package.json` 相同的双语句子（修正原描述的 `API Key在` 空格）。
  - 插件商店（dsh-market）的条目来自第三方精选目录 `awesome-dsh-plugin/awesome-dsh-plugin` 的 `data/plugins/Vikrant-Aleph__dsh-opencode-bridge.yml`；已提交 PR [awesome-dsh-plugin#25916](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/25916) 只修改 `description.en`/`description.zh`。合并后还需等该目录重新构建并被 dsh-market 拉取；本地未修改 profile 或商店缓存。旧条目仍带 `tarball` v0.5.1，本次未改动。
  - npm registry 当前 latest 为 `1.4.3`（用户已发布）；npm 网站描述来自已发布版本的 `package.json`，仓库修改不会改写已发布元数据，需要下一次 npm 版本发布（并先决定是否提升版本）后才生效。本次未执行 npm publish 或新 Release。
- 验证：`node --test tests/presentation-copy.test.mjs tests/anchor-links.test.mjs tests/doc-links.test.mjs tests/downloads-chart.test.mjs tests/readme-version.test.mjs tests/references.test.mjs tests/evidence-links.test.mjs tests/changelog.test.mjs` → 43 pass、0 fail（章节顺序断言追加后 `downloads-chart` + `presentation-copy` 共 22 pass）；全量 `node --test tests/*.test.mjs`（追加断言后）→ 617 tests、616 pass、0 fail、1 既有可选 pnpm pack 夹具 skip；`tsc --noEmit` exit 0；`git diff --check` exit 0。
- 未决与边界：改动已提交并推送 `main`；npm 侧仍待发布新版本；商店侧待 PR 审核合并及目录刷新。旧 `package.json`/locale 所指的上下文精简等详细能力仍在 README/TECHNICAL 中说明，短简介按用户要求改为与 GitHub 相同的句子。
- 归档记录：2026-12-24 按用户“这个已经做好了，可以归档了”的确认，将此轻量文档任务从活动区移入历史区；集成 / 发布保持 `MERGED` / `NOT_RELEASED`。归档时核实 npm registry 的 latest 仍为 `1.4.3`（网站简介仍是旧文案），商店 PR #25916 仍为 open；这些外部更新未记为完成。
- 后续发布（2026-12-24）：本任务的文案与 README 改动随 `v1.4.4` 进入 GitHub Release（发布提交 `b80011d`）；集成 / 发布状态更新为 `MERGED` / `RELEASED`（`v1.4.4`）。npm latest 仍为 `1.4.3`，商店 PR #25916 仍为 open。
