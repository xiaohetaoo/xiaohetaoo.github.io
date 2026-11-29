# qa —— 质检工具（不发布）

`_tools/` 以 `_` 开头，GitHub Pages 不会发布本目录，脚本仅本地使用。

所有脚本都**只读站点**：变异测试先复制一份到 `%TEMP%\xht-gate-mut`，在副本上改坏文件验证门禁能否拦下，跑完自动还原；工作区不会被改动。

站点根一律由 `__dirname` 上溯两级推导（本目录是 `<web>/_tools/qa/`），**不写死绝对路径**——
换机器或换目录 clone 后可直接跑（2026-11-25 改）。

## 与 CI 的关系

`.github/workflows/gate.yml` 在每次 push 到 `main`、每个 PR、以及手动 dispatch 时
用 Node 20 跑一遍 `../check-site.js`。也就是说：**门禁不再只靠人记得跑**。
本地仍然应该在提交前跑一次（CI 拦下时改动已经进了远端历史，虽然可以修但更麻烦）。

变异测试（`mutate*.js`）**不进 CI**：它们会故意改坏副本、跑完整门禁几十次，耗时远超
5 分钟的 CI 预算，且价值在「证明门禁有牙」而非「每次提交都验」——按需在本地跑。

| 脚本 | 作用 | 用法 |
| --- | --- | --- |
| `../check-site.js` | 站点门禁 36 道（版本三件套、数链、SEO、sitemap/feed、结构、死链、ARIA idref、head 重复键、fragment 锚点等） | `node _tools/check-site.js` |
| `mutate.js` | 门禁变异测试批一（10 例：版本、feed 顺序、Article 日期、lastmod、loc、id、li 配对、死链、日期真实性） | `node _tools/qa/mutate.js` |
| `mutate2.js` | 批二（11 例：lastmod、文章/项目数链、post-nav、relatedPost、SEO 矩阵、?v=、ItemList、404 绝对路径、占位符、项目数链）——复用批一建好的副本 | 先跑 `mutate.js`，再 `node _tools/qa/mutate2.js` |
| `mutate3.js` | 批三（12 例：JSON-LD、feed 根结构、lastmod 格式、模板陷阱、feed category/title、双 h1、sitemap 缺条目、noscript 序、未登记页、文章页缺失）——同上复用副本 | `node _tools/qa/mutate3.js` |
| `mutate4.js` | 批四（4 例：24 ARIA idref 断链、25 head 键重复、26 fragment 断锚、27 可见日期漂移）——同上复用副本；没有副本时会自建 | `node _tools/qa/mutate4.js` |
| `scan22.js` | 打印块审计：`@media print` 里的声明是否被样式表更后面的同选择器规则按源序覆盖、块内是否重复声明 | `node _tools/qa/scan22.js` |

约定：

- 变异脚本里**不能出现**占位符字面量（两个 at 号连写的模板占位、FIX 加 ME 的调试标记、双下划线包住的 SLUG 等），门禁第 10 道会全仓扫描，脚本会自己踩雷 → 一律运行时拼字符串。
- 变异例不要写死当前版本号（`?v=20261123a` 这种），升号后会静默「变异未生效」→ 用 `?v=[0-9a-z]+` 这类版本无关写法。
- 跑完 `mutate.js` 后记得删 `%TEMP%\xht-gate-mut`（`mutate.js` 每次开跑会先重建，结束不自动删）。

