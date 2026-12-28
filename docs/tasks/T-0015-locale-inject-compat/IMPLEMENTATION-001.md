# IMPLEMENTATION-001 以 ctx.get 读取可选 locale

- 任务：T-0015。候选：C1。基准：`main@bd047096a414c1522bc192491248024ef386b067`。
- 对应规格/方案：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。记录时间：2026-12-28 21:10（Asia/Singapore）。
- 范围：`client.js`、`tests/client-boot.test.mjs`、`tests/presentation-copy.test.mjs`、中英文 CHANGELOG；任务记录是过程文档，不计入候选文件指纹。未提交，未安装 profile。

## 实际改动

1. [client.js](../../../client.js)：保留 `inject: ['slots']`。locale 步骤先用 `typeof ctx.get === 'function' ? ctx.get('locale') : undefined` 取得可选服务，再用它注册 `settings.opencodeFree` 的 `en`/`zh`/`ru` 词典并绑定翻译器；不再直接访问 `ctx.locale`。注册与绑定失败、服务缺失仍按原有异常路径继续注册设置页。
2. [client-boot.test.mjs](../../../tests/client-boot.test.mjs)：导入仓库锁定的 Cordis `Context`，新增 `mountClientWithCordis()`，用真实 `root.plugin()` 挂载提供 `slots` 的同级插件、可选的提供 `locale` 的同级插件和客户端模块。新增一条测试验证两种路径：有 locale 时注册先于绑定、设置页注册且标签来自绑定翻译器、错误为空；无 locale 时插件仍激活、设置页注册、只发生设置槽注册、错误为空。原有假 `ctx` 中依赖 locale 调用或异常的夹具改为通过 `get('locale')` 暴露服务。
3. [presentation-copy.test.mjs](../../../tests/presentation-copy.test.mjs)：词典提取夹具改为通过 `get('locale')` 提供 locale。
4. [CHANGELOG.md](../../../CHANGELOG.md) / [CHANGELOG.us.md](../../../CHANGELOG.us.md)：未发布小节增加本次修复说明并链接 Issue #12。

## 兼容性与边界

- 仓库锁定的 Cordis 4.1.0 真实调度已能复现同类错误：服务由根 context 直接提供时旧代码被放行，由同级插件提供时抛出 `cannot get property "locale" without inject`；修复后的 `ctx.get('locale')` 两种路径都可读取。这样测试不依赖只存在于新版本的 API。
- 本机 DSH `0.4.0-rc.1` 客户端实际提供 locale 服务，运行 Cordis `4.3.0`，其属性代理源码明确对未声明访问抛同一错误；本次没有在桌面进程中重新加载或安装插件。
- 未改 `package.json`、依赖、锁文件、`lib/`、服务端、RPC、配置或已安装 profile。

## 候选文件指纹（SHA-256）

| 文件 | SHA-256 |
|---|---|
| `client.js` | `4ae26d129659a279abbbabcca3e7dfcdd34e522ae7520bb8a74d53f31774ea9d` |
| `tests/client-boot.test.mjs` | `a3e6ebbc1dc2e4f5c06d7e3cc58e98b2ad2be1343c39512356b3abb0e9b9c9a5` |
| `tests/presentation-copy.test.mjs` | `d15a318e8d07ff22c678cd380d6f42a737d527ef043c0a18bc7d856da9840514` |
| `CHANGELOG.md` | `54a5910c2a556fadc52c4170901aecf5c6227143aa553026d6e5bfda92fb38f3` |
| `CHANGELOG.us.md` | `2f68221825af67bd24d0c0ef06b71c14391655e9742228329b1b13a4fe699cdc` |

## 验收结果

| 验收项 | 结果 | 证据 |
|---|---|---|
| REQ-001 / AC-001：无直接 `ctx.locale` 读取，`inject` 保持 `['slots']` | 通过 | 代码与指纹；新增真实 Cordis 测试还断言 `mod.inject` 仅含 `slots`。 |
| REQ-002 / AC-002：同级 locale 可用时注册、绑定、设置页标签正常 | 通过 | 新测试在修复前红灯，修复后通过；真实 Cordis 调度。 |
| REQ-003 / AC-003：无 locale 时仍激活并注册，使用回退且无错误 | 通过 | 同一新测试的 `withoutLocale` 路径。 |
| REQ-004 / AC-004：测试、类型检查、构建与差异检查 | 通过 | 见下。 |

## 验证记录

| 阶段 | 命令 / 方法 | 结果 |
|---|---|---|
| 修复前探针 | 临时 Node 脚本加载仓库 Cordis 4.1.0，用同级插件提供 locale；仅写临时脚本，不进入仓库 | 旧代码记录 `ERROR:cannot get property "locale" without inject`，注册和绑定未发生；`ctx.get('locale')` 路径正常；无 locale 时仍注册设置槽。 |
| 测试红灯（首次） | `node --test tests/client-boot.test.mjs` | exit 1；新增测试先因跨 VM realm 的数组断言失败（测试夹具问题），把断言改为逐项比较后重跑。 |
| 测试红灯（有效） | 同上 | exit 1；13 pass / 1 fail，唯一失败为 `locale setup failed: Error: cannot get property "locale" without inject`。 |
| 修复后定向 | 同上 | exit 0；14 tests，14 pass，0 fail。 |
| 修复后首次全量 | `node --test tests/*.test.mjs` | exit 1；622 tests，620 pass / 1 fail / 1 skipped；失败为旧 `presentation-copy` 夹具仍用直接 `locale` 属性导致词典未提取。更新夹具后重跑。 |
| 修复后全量 | 同上 | exit 0；622 tests，621 pass，0 fail，1 skipped（既有跳过项），duration 13809.4421 ms。 |
| 类型检查 | `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` | exit 0，无诊断。 |
| 隔离构建 | 临时目录复制 `src`、`scripts`、`package.json`、`tsconfig.json`，临时 junction 指向仓库 `node_modules`；运行 `node scripts/clean.mjs` 与 `node node_modules/typescript/bin/tsc -p tsconfig.json` | clean exit 0，build exit 0；临时目录已清理。 |
| `lib/` 核对 | 对隔离 `lib/` 与工作区 `lib/` 逐文件 SHA-256 比较 | 两边各 50 个文件，differing=0；没有修改工作区 `lib/`。 |
| 文档与定向复跑 | `node --test tests/changelog.test.mjs tests/client-boot.test.mjs tests/presentation-copy.test.mjs` | exit 0；23 pass / 0 fail。 |
| 空白检查 | `git diff --check` | exit 0，无空白错误输出。 |
| 状态 | `git status --short` | 只有本任务 5 个候选文件、T-0015/T-0016 任务记录与索引；用户原有 4 个未跟踪 `.tmp-dsh-*` 未改。 |

## 未覆盖与审查重点

- 未在真实 DSH Desktop 窗口重载或操作设置页，也未安装候选到 profile；现有 Cordis 4.1.0 调度测试和本机 0.4.0-rc.1/Cordis 4.3.0 源码核对覆盖根因与修复逻辑。
- 审查重点：真实 Cordis 测试是否确实让 `locale` 作为同级 provider 服务出现、是否只声明 `slots`、以及有/无 locale 两条路径的断言是否完整；旧假 `ctx` 夹具是否仍覆盖注册/绑定/`ctx.get` 异常。
