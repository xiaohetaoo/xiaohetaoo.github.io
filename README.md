---
# 2026-11-22：让 GitHub Pages 的 Jekyll 跳过本文件——不加 front matter 时，
# 根目录的 README.md 会被渲染成公开页面 /README.html（内容重复、且与仓库说明脱节）。
# published: false 只影响 Jekyll 的出站，仓库首页的 README 展示不受影响。
# 刻意不用 .nojekyll：那会让 _tools/ 与 posts/_template.html 一起被公开。
published: false
---

# xiaohetaoo.github.io

我的个人博客。纯 HTML/CSS/JS 手写，没有框架没有构建。本地预览起个静态服务器就行，比如 `py -3 -m http.server 8123`，或者直接看线上。

线上地址：<https://xiaohetaoo.github.io>

## 结构

```text
index.html            首页（最新几篇文章、项目、联系方式、节日祝福弹窗）
archive.html          全部文章归档
projects.html         全部项目
updates.html          更新历史（每版一条）
about.html            自我介绍
404.html              未找到页（站内引用一律用绝对根路径）
posts.json            文章清单：标题、日期、标签，首页/归档列表由它生成
projects.json         项目清单：标题、日期、标签、外链
posts/                文章，一篇一个 html（_template.html 是模板，不发布）
feed.xml / sitemap.xml / robots.txt   订阅与搜索引擎
assets/css/style.css  全站样式，配色变量集中在文件开头的 :root（三主题各一块）
assets/js/main.js     主题切换、跨页过渡、轨道动画、星尘背景、列表渲染、导航搜索、侧栏目录、评论…
assets/js/festival.js 节日祝福弹窗（只在首页加载）
_tools/check-site.js  发布前门禁：node _tools/check-site.js，32 道全绿再提交
```

改了 css / js / json 之后要把版本号三件套一起升（各页 `?v=`、main.js 的 `DATA_VER`、
模板），门禁第 1 道会查。

## 为什么要手写

想有个地方放自己写的东西，又不想背一套框架。改起来直接，部署也直接。
