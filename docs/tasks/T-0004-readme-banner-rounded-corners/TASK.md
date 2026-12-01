# T-0004 README 横幅圆角化

- 日期：2026-12-01（Asia/Shanghai）。
- 类型：docs / 静态资源。
- 生命周期：`ACCEPTED`；用户于 2026-12-01 验收通过并要求提交、推送。集成 / 发布：`MERGED` / `RELEASED`（GitHub 源码树）。实施、自检、提交和推送均已完成。
- 工作区：`D:\project\opencode-free-model-dsh`，`main`，开工时 HEAD `d6565894312b3b12c9808f2d2035b672470adf59`。工作区另有 T-0002、T-0003 等任务的未提交改动，本轮没有读取或修改它们的结论。
- 授权：用户要求把 `dsh-opencode-bridge-updated-zh.webp` 和 `dsh-opencode-bridge-updated-en.webp` 改成圆角；会话策略为 workspace-write。用户验收通过后，授权提交并推送本轮改动；提交和推送在会话切换为完整访问（danger-full-access）后完成。

## 目标

这两张 WebP 是 [README.md](../../../README.md) 和 [README.us.md](../../../README.us.md) 顶部的架构横幅，四角原本是直角。改成圆角后，在 GitHub 和 npm 页面按圆角卡片显示。只改图片本身，不动引用方式、尺寸和画面内容。

## 实际修改与影响

- 修改文件：
  - `assets/dsh-opencode-bridge-updated-zh.webp`：356,930 → 357,420 字节；SHA-256 `6ae57b41…` → `34f03d37b39b536d16406e921fdc150919eb8562832c5040f6dd2b2dc89f3c6d`。
  - `assets/dsh-opencode-bridge-updated-en.webp`：350,712 → 350,606 字节；SHA-256 `d25740e2…` → `94d90585fc3ae6e4af29c7ef21d9b584869675c9779567d2bc9fd8b50133845b`。
- 做法：在原图 1536×508 上叠加半径 40 像素的圆角 alpha 蒙版，4 倍超采样后按 LANCZOS 缩小，圆角边缘有抗锯齿过渡。四角 alpha 为 0，其余区域为 255。成品以 VP8L 无损 WebP 重新编码，`exact` 保留透明区下的 RGB 值，避免圆角边缘出现黑边。
- 影响范围：只影响两张图在 README 与 npm 页面的圆角显示。文件名、引用 URL、1536×508 尺寸和画面 RGB 像素都不变；没有代码、配置、打包清单或运行时行为变化。
- 同批记录：`CHANGELOG.md` / `CHANGELOG.us.md` 未发布条目各加一行，`docs/tasks/INDEX.md` 增加本任务索引行。
- 既有未提交改动保持不变：`assets/npm-downloads.*`、`README*`、`TECHNICAL*`、`src/`、`tests/`，以及 T-0002 / T-0003 的任务记录都与本轮无关，没有修改。

## 提交与发布

- 提交 `c50270fdf9111de287003c0439b2898b1ebe92b7`（`docs: round the README banner corners`）：6 个文件，47 行新增、1 行删除，分别是两张横幅、`CHANGELOG.md` / `CHANGELOG.us.md` 各一行、`docs/tasks/INDEX.md` 一行和本任务记录。
- 已推送 `origin/main`：`5e9081e..c50270f`。远端现在与本地 `main` 一致。
- 推送 `main` 时一并发布了此前本地未推送的 `d656589`（T-0003 的文档提交）；该提交不属于本任务，本轮没有修改它的内容。

## 验证

- 用 Pillow 12.3.0（仓库运行时自带）检查两张成品：尺寸 1536×508、模式 RGBA、块类型 VP8L；RGB 通道与 HEAD 中的原始 blob 逐像素一致；四角 alpha=0，中心与四边中点 alpha=255；圆角弧上有中间 alpha（例如 y=0 处 x=35 为 202）。
- 把成品缩到 872 像素宽（接近 GitHub README 内容宽度），分别合成到白底和 `#0d1117` 深色底预览，目视确认圆角平滑，没有黑边、锯齿或内容错位。
- `git diff --check`：退出码 0。
- 文档相关测试逐个直接运行（沙箱不允许 `node --test` 派生子进程）：
  - `tests/doc-links.test.mjs`：3/3 通过。
  - `tests/readme-version.test.mjs`：5/5 通过。
  - `tests/references.test.mjs`：3/3 通过。
  - `tests/evidence-links.test.mjs`：5/5 通过。
  - `tests/changelog.test.mjs`：4/5 通过；`the release-notes extractor produces a bilingual body` 因 `spawnSync` 返回 EPERM 失败，属沙箱禁止子进程管道，与本次改动无关。直接运行 `node scripts/release-notes.mjs 1.2.4` 退出码 0，输出中英双语正文。
- 未运行类型检查和构建：本次只改静态图片，没有 TypeScript 或打包输入变化。
- 沙箱 ACL 不允许子进程写入既有的 `assets/` 目录，覆盖是在一次性完整访问授权下完成的；其余文件通过文件工具写入。

## 未决问题与风险

- 横幅顶部两角本身的颜色接近白色，在 GitHub 浅色主题下圆角不如深色主题或底部两角明显；这是原图配色，不是透明通道失效。圆角半径按源图 40 像素处理，如果视觉上想更大或更小，需要再调。
- GitHub、npm 和 CDN 可能缓存旧图，刷新页面后若仍是直角，需要等缓存更新。
- 工作区仍有其他任务的未提交改动（CHANGELOG、INDEX、`src/` 等）；本轮提交只包含自己的文件和行，其他改动留在工作区。其他分支或 worktree 不会自动获得本轮提交。
- 本任务编号按当前工作区的索引顺序预留为 T-0004，集成前要再核对是否有并行任务占用同号。
- 低风险静态资源改动未送独立审查；是否需要复核由负责人决定。
