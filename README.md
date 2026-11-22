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
index.html            首页（最新几篇文章、项目、联系方式）
archive.html          全部文章归档
posts.json            文章清单：标题、日期、标签，首页列表由它生成
posts/                文章，一篇一个 html
assets/css/style.css  全站样式，配色变量集中在文件开头的 :root
assets/js/main.js     原子轨道动画、星尘背景、文章列表渲染、滚动进场、复制按钮
```

## 为什么要手写

想有个地方放自己写的东西，又不想背一套框架。改起来直接，部署也直接。
