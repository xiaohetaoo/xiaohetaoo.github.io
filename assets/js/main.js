/* ============================================================
   小核桃的个人博客 · 交互脚本（全站每页必载的外部 JS，零依赖、ES5 风格；
   festival.js 仅首页另载）
   覆盖：主题切换 / Hero 原子轨道 / 滚动进场与倾斜 / 列表渲染与搜索 /
   导航全局搜索 / 口令弹窗 / 智能预取 / 星尘背景与迸发 / 开场动画 / 跨页过渡等。
   功能不再逐条编号罗列（列表易过期）：定位用各节「---------- N. ×× ----------」
   注释的节名搜索；节号不连续属历史沿革，以节名为准。
   ============================================================ */

(function () {
  "use strict";

  // 系统减动效偏好：MQL 只建这一份。reducedMotion 是顶层快照（页面生命期内的动画门）；
  // edu/口令弹窗这类「进入时再判」的路径读 live 值 REDUCED_MQ.matches——原来 3 处
  // 各自 matchMedia 一份，口径分叉（快照 vs live 语义本就不同，但至少该读同一个查询）
  var REDUCED_MQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reducedMotion = REDUCED_MQ.matches;
  // ?static：跳过所有动画，直接渲染最终状态（用于截图/打印等确定性场景）。
  // 必须按完整参数名精确匹配——子串匹配会被 archive.html?q=static 这类搜索词误触发
  var staticMode = /[?&]static(?:=1)?(?=&|$)/.test(window.location.search);

  // 渐进增强：只有 JS 正常运行时才启用进场动画的初始隐藏
  if (!reducedMotion && !staticMode) {
    document.documentElement.classList.add("js");
  }

  // 全站共用的小口径（每次现求值、不缓存——跨屏拖窗/插拔显示器时结果会变）：
  // fineHover：高精度指针判定（倾斜跟随、意图预热只在鼠标环境下启用）
  // cappedDpr：画布位图 DPR 上限 2（再高只是费显存，肉眼无差）
  function fineHover() {
    return window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  // 归一化（游戏名单页内搜索与口令比对共用一份）：忽略大小写、全部空白与全部标点符号。
  // /[\s\p{P}\p{S}]/u 按 Unicode 属性匹配「空白 + 标点 + 符号」，中英文标点
  //（，。！？～「」《》……）和 + - _ = 之类一并去掉；数字/字母属于 \p{N}/\p{L}
  // 不在其中，所以口令 7436474582453 照常参与比对。
  function normText(s) {
    return String(s == null ? "" : s).replace(/[\s\p{P}\p{S}]/gu, "").toLowerCase();
  }
  function cappedDpr() {
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  /* ---------- 0. 深浅主题切换 ---------- */
  // json 数据的缓存版本号，跟页面资源的 ?v= 一起升，避免部署后浏览器还拿旧 json
  var DATA_VER = "20261217b";

  var themeBtn = document.getElementById("theme-toggle");
  var SUN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
  var MOON_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  var CN_ICON = '<svg viewBox="0 0 24 24" fill="none"><polygon points="12,2 14.47,8.6 21.51,8.91 15.99,13.3 17.88,20.09 12,16.2 6.12,20.09 8.01,13.3 2.49,8.91 9.53,8.6" fill="#de2910"/></svg>';
  var syncTheme = function () {
    // 没有主题按钮就没有可同步的对象：整函数早退，别只在第一行做半截守卫
    //（下面几行原本裸取 themeBtn.innerHTML，口径不一致；2026-11-23 统一）
    if (!themeBtn) return;
    var cur = document.documentElement.getAttribute("data-theme");
    // 中国红原先只能靠「长按 1 秒」进入，纯键盘用户无法抵达（2026-11-22 补键盘路径）。
    // 这里把快捷键声明给屏读器（Shift/Alt + Enter 或空格 = 长按的等价操作），
    // 并在常态标签里带上提示——只写「切换深浅主题」时，键盘用户无从得知还有第三态。
    themeBtn.setAttribute("aria-keyshortcuts", "Shift+Enter Alt+Enter");
    if (cur === "cn-red") {
      themeBtn.innerHTML = CN_ICON;
      themeBtn.setAttribute("aria-label", "中国红主题（点击或 Shift+Enter 切回明暗主题）");
    } else {
      var light = cur === "light";
      themeBtn.innerHTML = light ? MOON_ICON : SUN_ICON;
      themeBtn.setAttribute("aria-label", light
        ? "切换到深色主题（Shift+Enter 进入中国红主题）"
        : "切换到亮色主题（Shift+Enter 进入中国红主题）");
    }
  };

  // 主题过渡代次：快速连点两次时，被跳过的那次过渡的 finished 回调不能把新过渡
  // 还在用的 theme-anim 类摘掉（摘早了默认交叉淡化会叠到圆形扩散上）
  var themeVtGen = 0;
  // 目标主题（2026-12-17 审查修）：View Transitions 生效时 commit 是异步执行的，
  // 快速连点两次时 DOM 上的 data-theme 还没写进去，第二次若读 DOM 会算出同一个目标主题
  // （dark 下连点两下本应回到 dark，却会停在 light）。所以「当前算哪一档」以这个意图值为准。
  var themeTarget = document.documentElement.getAttribute("data-theme") || "dark";
  function currentTheme() {
    return themeTarget || document.documentElement.getAttribute("data-theme") || "dark";
  }

  // 切换主题；浏览器支持 View Transitions 时从点击位置做圆形扩散动画
  function applyTheme(next, origin) {
    themeTarget = next;
    var gen = ++themeVtGen;
    var commit = function () {
      // 已被更新的过渡接管的旧过渡，若迟到才跑更新回调就直接放弃，别用旧主题覆盖新主题
      if (gen !== themeVtGen) return;
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", next === "light" ? "#f5f6f8" : next === "cn-red" ? "#faf4f0" : "#000000");
      syncTheme();
      document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: next } }));
    };
    // 圆形扩散的坐标空间是【视口】：::view-transition 在 UA 样式里是 position: fixed; inset: 0，
    // 所以直接用点击时的 client 坐标，不能叠加 scroll 偏移（叠了圆心会随滚动量下移）。
    // 键盘激活（Tab + Enter/Space）产生的 click 事件 clientX/clientY 恒为 0,0，
    // 会让圆圈从左上角冒出来 —— 这种情况回落到主题按钮自身的中心。
    if (!origin || (!origin.x && !origin.y)) {
      var btnRect = themeBtn ? themeBtn.getBoundingClientRect() : null;
      origin = btnRect
        ? { x: btnRect.left + btnRect.width / 2, y: btnRect.top + btnRect.height / 2 }
        : { x: window.innerWidth - 24, y: 24 };
    }
    if (!document.startViewTransition || reducedMotion) {
      commit();
      return;
    }
    // 主题动画期间挂作用域标记：圆形扩散用自己那份伪元素规则，和跨页面过渡互不干扰
    document.documentElement.classList.add("theme-anim");
    var vt;
    try {
      vt = document.startViewTransition(commit);
    } catch (e) {
      // 过渡起不来也不能让主题卡住不生效，更不能留下 theme-anim
      document.documentElement.classList.remove("theme-anim");
      commit();
      return;
    }
    vt.ready.then(function () {
      var x = origin.x, y = origin.y;
      // 覆盖层的坐标锚定方式随浏览器实现而不同：
      //   新版 ::view-transition 是视口锚定（覆盖层高度 == 视口高）→ 直接用 client 坐标；
      //   早期实现锚在文档原点（覆盖层高度 == 文档高）→ clip-path 坐标要补上滚动量。
      // 不校准的话，早期实现下页面一滚动圆心就整体偏移（用户实测：进恩师页返回后、页面停在
      // 下方时切主题最明显）。这里用覆盖层自身高度做运行时自校准，两种实现都正确。
      try {
        var overlayH = parseFloat(getComputedStyle(document.documentElement, "::view-transition").height);
        if (overlayH > window.innerHeight + 1) {
          x += window.scrollX || 0;
          y += window.scrollY || 0;
        }
      } catch (e) {}
      var radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      document.documentElement.animate(
        {
          clipPath: [
            "circle(0px at " + x + "px " + y + "px)",
            "circle(" + radius + "px at " + x + "px " + y + "px)"
          ]
        },
        { duration: 550, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(function () {});
    vt.finished.then(
      function () { if (gen === themeVtGen) document.documentElement.classList.remove("theme-anim"); },
      function () { if (gen === themeVtGen) document.documentElement.classList.remove("theme-anim"); }
    );
  }

  /* ---------- 0.5 跨页面过渡：卡片/侧栏项/推荐卡/上下篇放大成文章头 ---------- */
  // 点击文章卡片或侧栏目录项时，给被点的元素挂 view-transition-name="post-hero"，
  // 新页面的 header.article-head 在 CSS 里挂着同名标记，
  // 浏览器就会做"点击项放大成文章头"的共享元素过渡（不支持的浏览器回退普通跳转）。
  // 侧栏项、推荐卡、上/下篇都在文章页内，起飞时当前文章头要让出标记（html.side-morph），
  // 否则同页重名会直接跳过过渡。
  var morphedEl = null;
  /* 摘掉被点元素的 view-transition-name 标记与 side-morph 作用域：点击别处、导航触发、页面恢复时都会调 */
  function clearNavMorph() {
    if (morphedEl) {
      morphedEl.style.viewTransitionName = "";
      morphedEl = null;
    }
    document.documentElement.classList.remove("side-morph");
  }

  document.addEventListener("click", function (e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
    // post-nav 排除 ghost 占位：它回首页，新页没有 post-hero 目标，挂名只会留下悬空快照
    var el = e.target && e.target.closest ? e.target.closest(".post-card[href], .side-item[href], .related-card[href], .post-nav a[href]:not(.ghost)") : null;
    if (!el) {
      // 点了别处（比如主题按钮）：顺手清掉残留标记，避免主题圆形扩散在这块区域漏一块
      clearNavMorph();
      return;
    }
    clearNavMorph();
    morphedEl = el;
    el.style.viewTransitionName = "post-hero";
    if (el.closest(".side-item, .related-card, .post-nav") || el.closest(".nav-search, .nav-search-results")) {
      document.documentElement.classList.add("side-morph");
    }
  });

  // 返回/恢复页面（bfcache）时元素可能还挂着标记：
  // 若正好有页面过渡就等它放完再摘，否则立刻摘掉，保持状态干净
  window.addEventListener("pagereveal", function (e) {
    if (!morphedEl) return;
    if (e.viewTransition) {
      e.viewTransition.finished.then(clearNavMorph, clearNavMorph);
    } else {
      clearNavMorph();
    }
  });

  /* ---------- 0.6 方向性滑动：查看全部文章/项目 = 下钻，返回 = 上钻 ---------- */
  // 跨文档过渡的动画规则由【新页面】的样式决定（旧页只贡献快照），
  // 所以点击时只写 sessionStorage 方向标记，新页面在 pagereveal 时读标记挂 nav-deep / nav-back 类。
  function markNavDir(dir) {
    try { sessionStorage.setItem("xht-nav-dir", dir); } catch (e) {}
  }

  document.addEventListener("click", function (e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
    // el 直接是 e.target（不是 closest('.something')）—— 这里只需要 Element 引用，
    // 下面 el.closest() 在元素上调用天然有效；guard 是为 null / 非 Element 兜底
    var el = e.target && e.target.closest ? e.target : null;
    // 「查看全部文章/项目」= 下钻；自我介绍页（hero 的蓝色主按钮指向 about.html）同样按"进入子页"处理，
    // 这样它的进入动画和全部文章/全部项目一致（旧页左滑走、新页自右滑入）
    var deep = el ? el.closest(".all-posts-link[href], .all-projects-link[href], a[href$='about.html']") : null;
    // post-nav 的 ghost 占位（无上/下篇时显示）指向首页，与返回首页按钮同语义，同走反向滑动
    var backLink = el ? el.closest(".back-link[href], .post-nav .ghost[href]") : null;
    // 进文章（侧栏/首页与归档卡片/推荐/上下篇/文内链接）一律不整页上浮：
    // side 标记 → 新页挂 nav-side 抑制 vt-page-in，morph 保留。按解析后的
    // pathname 判定，相对（posts/x、../posts/x、裸文件名 post-nav）与绝对根
    // （404 页）写法通吃；排除 # 开头的页内锚点和指向当前页自身的链接
    var a = el ? el.closest("a[href]") : null;
    var toPost = false;
    if (a && a.getAttribute("href").charAt(0) !== "#") {
      // 外链的 pathname 是对方站点的路径——限定同源才参与方向判定，防止外链恰好
      // 含 /posts/ 时把 side 标记写进 sessionStorage、污染下一次站内导航的方向
      toPost = a.origin === location.origin &&
               a.pathname.indexOf("/posts/") !== -1 && a.pathname !== window.location.pathname;
    }
    if (deep) markNavDir("deep");
    else if (backLink) markNavDir("back");
    else if (toPost) markNavDir("side");
    else {
      // 点了别的入口：清掉残留标记，避免方向滑动污染下一次普通导航
      try { sessionStorage.removeItem("xht-nav-dir"); } catch (err) {}
    }
  });

  // 浏览器返回键：从列表页/文章页离开且是后退遍历时，也走反向滑动
  //（点返回链接走上面的 click 路径）。首页不参与：它是站点根，后退进文章的
  // 场景方向语义不成立，回首页的反向滑动由文章页这条覆盖。
  // 旧 pagehide 监听是"即将离开"触发，但因历史 API 限制（fwd/back 都给同
  // 一信号）会误标前进；pageswap 在新页 pagereveal 前触发、activation.
  // navigationType='traverse' 才是真正的历史遍历；'push'/'replace' 是新导航
  // 入口。配合 fromList/fromPost 双向拦截：只有 history.back 离开这两个页面
  // 才落 back，其它 push（首页/文章卡片前进）一律不标——可避免误把前进标成 back
  window.addEventListener("pageswap", function (e) {
    try {
      var path = window.location.pathname;
      var fromList = path.indexOf("archive.html") !== -1 || path.indexOf("projects.html") !== -1;
      var fromPost = path.indexOf("/posts/") !== -1;
      if (!fromList && !fromPost) return;
      var act = e.activation;
      if (!act) return;
      if (act.navigationType !== "traverse") return; // 过滤 push/replace
      if (typeof act.entry.index === "number" && typeof act.oldEntry.index === "number"
          && act.entry.index >= act.oldEntry.index) return; // 前进遍历（兜底）
      markNavDir("back");
    } catch (err) {}
  });

  // 方向类（nav-deep / nav-back / nav-side）由各页 <head> 里的内联脚本挂上——必须那么早：
  // pagereveal 有时早于 body 末尾脚本执行，那时才挂类，过渡已经从默认淡入开始了，中途换规则
  // 会突变成横滑（表现为"淡入之后一段瞬移"）。这里只负责过渡结束后把类摘掉。
  (function () {
    var dirCls = null;
    ["nav-deep", "nav-back", "nav-side"].forEach(function (c) {
      if (document.documentElement.classList.contains(c)) dirCls = c;
    });
    if (!dirCls) return;
    // 过渡约 0.3s；类只需撑过过渡，之后必须摘掉，否则会污染下一次导航的方向
    setTimeout(function () { document.documentElement.classList.remove(dirCls); }, 800);
  })();

  if (themeBtn) {
    syncTheme();
    var suppressClick = false; // 长按触发后吞掉随之而来的那次 click
    var exitCnRed = function (x, y) {
      var back = "dark";
      try { back = localStorage.getItem("themePrev") || "dark"; } catch (e) {}
      try { localStorage.removeItem("themePrev"); } catch (e) {}
      applyTheme(back === "cn-red" ? "dark" : back, { x: x, y: y });
    };
    themeBtn.addEventListener("click", function (e) {
      if (suppressClick) { suppressClick = false; return; }
      // 读「目标主题」而不是 DOM 属性：过渡动画进行中 DOM 还没写入，连点才不会算错下一档
      var cur = currentTheme();
      /* 键盘直达中国红（2026-11-22）：Shift/Alt + Enter（或空格）与「长按 1 秒」等价。
         键盘激活按钮产生的 click 会带上按键时的修饰键，所以这一条同时覆盖
         Enter 与空格两种激活方式；已在中国红时则切回原主题（与长按同语义）。 */
      if (e.shiftKey || e.altKey) {
        if (cur === "cn-red") {
          exitCnRed(e.clientX, e.clientY);
        } else {
          try { localStorage.setItem("themePrev", cur || "dark"); } catch (err) {}
          applyTheme("cn-red", { x: e.clientX, y: e.clientY });
        }
        return;
      }
      if (cur === "cn-red") { exitCnRed(e.clientX, e.clientY); return; }
      applyTheme(cur === "light" ? "dark" : "light", { x: e.clientX, y: e.clientY });
    });

    // 隐藏彩蛋：长按主题按钮 1s 进入「中国红」主题；在中国红里普通点击（或长按）切回原明暗主题。
    // 进入时把原主题存进 localStorage.themePrev，退出时还原。
    var armTimer = null;
    themeBtn.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      // 上一轮长按的吞击标记若没等到 click（长按后手指滑出按钮），在新的
      // 一次按下时作废，免得下一次正常点击被白吞
      suppressClick = false;
      var px = e.clientX, py = e.clientY;
      themeBtn.classList.add("arming");
      armTimer = setTimeout(function () {
        armTimer = null;
        themeBtn.classList.remove("arming");
        suppressClick = true;
        try { if (navigator.vibrate) navigator.vibrate(30); } catch (err) {}
        var cur = currentTheme();
        if (cur === "cn-red") {
          exitCnRed(px, py);
        } else {
          try { localStorage.setItem("themePrev", cur || "dark"); } catch (err) {}
          applyTheme("cn-red", { x: px, y: py });
        }
      }, 1000);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
      themeBtn.addEventListener(ev, function () {
        if (armTimer) { clearTimeout(armTimer); armTimer = null; }
        themeBtn.classList.remove("arming");
      });
    });
    // 长按期间拦住移动端的右键/选择菜单
    themeBtn.addEventListener("contextmenu", function (e) {
      if (armTimer) e.preventDefault();
    });
  }

  /* ---------- 1. 原子轨道动画 ---------- */
  var canvas = document.getElementById("orbit-canvas");
  if (canvas) {
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, DPR = 1;

    function resize() {
      DPR = cappedDpr();
      var rect = canvas.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      canvas.width = W * DPR;
      canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }

    // 三条椭圆轨道（角度、半径、转速各不相同），中心一个缓慢旋转的立方体线框。
    // rot 是常量：cos/sin 预缓存；rx/ry 预乘 0.92 椭圆缩放——电子/轨道热路径每帧
    // 免掉重复三角调用与乘法（每帧 ~6 次三角 → 0）
    var orbits = [
      { rx: 0.47, ry: 0.155, rot: -Math.PI / 7, speed: 0.42, phase: 0.4, color: "#679efe" },
      { rx: 0.47, ry: 0.155, rot:  Math.PI / 7, speed: 0.30, phase: 2.6, color: "#4a8ac4" },
      { rx: 0.16, ry: 0.455, rot:  0.06,        speed: 0.22, phase: 4.6, color: "#8ab4ff" }
    ].map(function (o) {
      o.cosRot = Math.cos(o.rot);
      o.sinRot = Math.sin(o.rot);
      o.rxE = o.rx * 0.92;
      o.ryE = o.ry * 0.92;
      return o;
    });

    // 深浅主题各自的画布配色（轨道 / 电子 / 立方体），切换主题后下一帧自动生效
    var CANVAS_PALETTES = {
      dark: {
        orbitStroke: "rgba(103, 158, 254, 0.30)",
        glowMid: "rgba(103, 158, 254, 0.45)",
        glowEnd: "rgba(103, 158, 254, 0)",
        electronCore: "#cfe2ff",
        cubeStroke: "rgba(140, 190, 255, 0.65)",
        cubeDot: "rgba(190, 218, 255, 0.85)",
        orbitColors: ["#679efe", "#4a8ac4", "#8ab4ff"]
      },
      light: {
        orbitStroke: "rgba(47, 108, 235, 0.38)",
        glowMid: "rgba(47, 108, 235, 0.38)",
        glowEnd: "rgba(47, 108, 235, 0)",
        electronCore: "#1d4ed8",
        cubeStroke: "rgba(37, 99, 235, 0.55)",
        cubeDot: "rgba(30, 79, 174, 0.8)",
        orbitColors: ["#2f6ceb", "#1e4fae", "#5b8def"]
      },
      "cn-red": {
        orbitStroke: "rgba(222, 41, 16, 0.35)",
        glowMid: "rgba(222, 41, 16, 0.32)",
        glowEnd: "rgba(222, 41, 16, 0)",
        electronCore: "#b81c11",
        cubeStroke: "rgba(184, 28, 17, 0.55)",
        cubeDot: "rgba(140, 20, 12, 0.8)",
        orbitColors: ["#de2910", "#b81c11", "#e86a3a"]
      }
    };
    var currentPal = CANVAS_PALETTES.dark;
    function syncPalette() {
      var cur = document.documentElement.getAttribute("data-theme");
      var pal = cur === "light"
        ? CANVAS_PALETTES.light
        : cur === "cn-red" ? CANVAS_PALETTES["cn-red"] : CANVAS_PALETTES.dark;
      if (pal !== currentPal) {
        currentPal = pal;
        orbits.forEach(function (o, i) { o.color = pal.orbitColors[i]; });
        buildGlowSprites(); // 轨道色随主题变了，辉光精灵同步重烘
      }
    }
    // 电子辉光精灵：辉光径向对称，按轨道色预烘焙成离屏图，每帧 drawImage 贴图——
    // 原先 drawElectron 每帧 3 次 createRadialGradient（60fps ≈ 180 次/秒的渐变对象
    // 分配），烘焙先例同 dust 的 buildGlowSprite；贴图缩到实际辉光半径，stop 比例不变
    var GLOW_SPRITE_R = 32;
    function buildGlowSprites() {
      orbits.forEach(function (o) {
        var c = document.createElement("canvas");
        c.width = c.height = GLOW_SPRITE_R * 2;
        var gctx = c.getContext("2d");
        var g = gctx.createRadialGradient(GLOW_SPRITE_R, GLOW_SPRITE_R, 0, GLOW_SPRITE_R, GLOW_SPRITE_R, GLOW_SPRITE_R);
        g.addColorStop(0, o.color);
        g.addColorStop(0.35, currentPal.glowMid);
        g.addColorStop(1, currentPal.glowEnd);
        gctx.fillStyle = g;
        gctx.fillRect(0, 0, GLOW_SPRITE_R * 2, GLOW_SPRITE_R * 2);
        o.glowSprite = c;
      });
    }
    // 调色板事件驱动：初始化读一次（此刻 head 预置脚本写入的 data-theme 已就位），
    // 之后由 applyTheme 派发的 themechange 驱动——不再每帧轮询 getAttribute（60 次/秒）。
    // 依据：data-theme 的运行时唯一写入方就是 applyTheme（head 内联脚本只在 main.js 之前跑一次）
    syncPalette();
    buildGlowSprites(); // 初次烘焙：初值未变时 syncPalette 不会触发重建
    document.addEventListener("themechange", syncPalette);

    // 鼠标互动：只有立方体朝光标方向微微偏转；电子一律沿轨道匀速行进、不受鼠标影响
    //（原 electronPull 吸引已按用户要求整个移除，20260913d）
    var heroMouse = { x: 0, y: 0, active: false };
    var cubeLean = { x: 0, y: 0 };

    function heroMousePos(e) {
      heroMouse.x = e.clientX;
      heroMouse.y = e.clientY;
      heroMouse.active = true;
    }

    if (!reducedMotion && !staticMode) {
      window.addEventListener("mousemove", heroMousePos, { passive: true });
      document.addEventListener("mouseleave", function () { heroMouse.active = false; });
    }

    function drawOrbit(o) {
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(o.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, o.rxE * W, o.ryE * W, 0, 0, Math.PI * 2);
      ctx.strokeStyle = currentPal.orbitStroke;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    function drawElectron(o, t) {
      var a = o.phase + t * o.speed;
      var ex = Math.cos(a) * o.rxE * W;
      var ey = Math.sin(a) * o.ryE * W;
      var cos = o.cosRot, sin = o.sinRot;
      var x = W / 2 + ex * cos - ey * sin;
      var y = H / 2 + ex * sin + ey * cos;

      var r = 5.5;
      // 辉光贴图：预烘焙精灵一次 drawImage（原每帧 createRadialGradient，见 buildGlowSprites 处说明）
      ctx.drawImage(o.glowSprite, x - r * 4, y - r * 4, r * 8, r * 8);

      ctx.fillStyle = currentPal.electronCore;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    // 立方体线框：绕 Y 轴慢转 + 固定俯角
    var CUBE = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1,  1], [1, -1,  1], [1, 1,  1], [-1, 1,  1]
    ];
    var EDGES = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7]
    ];

    var heroRect = null;
    function updateHeroRect() { heroRect = canvas.getBoundingClientRect(); }
    // 滚动只标脏、下一帧绘制前再量：scroll 事件比帧密，一帧内可能连发多次，
    // 每次都同步量属于白读（前一次的结果立刻被下一次覆盖）。heroRect 只有
    // drawCube 的鼠标偏转一个消费者，统一挪到消费点取，滚动路径零布局读
    var heroRectDirty = false;
    function markHeroRectDirty() { heroRectDirty = true; }

    // 拖拽旋转状态：baseYaw = 自转累计角（拖拽时暂停累加），dragYaw/Pitch = 用户拖拽姿态（保留不回正），
    // spinVel = 松手惯性角速度（指数衰减，衰减完无级交还自转）
    var baseYaw = 0;
    var dragYaw = 0, dragPitch = 0, spinVel = 0;
    var dragging = false, dragPid = null;
    var lastPX = 0, lastPY = 0, lastPT = 0;

    function drawCube(dt) {
      dt = dt || 0;
      var s = W * 0.085;
      if (!dragging) {
        baseYaw += 0.3 * dt;
        dragYaw += spinVel * dt;
        spinVel *= Math.pow(0.04, dt); // 松手惯性：每秒衰到 4%，低于 0.05 rad/s 归零、无级回到自转
        if (Math.abs(spinVel) < 0.05) spinVel = 0;
      }
      var tiltX = -0.42 + dragPitch;
      var rotY = baseYaw + dragYaw;
      // 鼠标偏转：立方体朝光标方向轻微倾斜（最大约 0.3 弧度）；拖拽期间归零，避免和拖拽打架
      if (heroRectDirty) { updateHeroRect(); heroRectDirty = false; }
      var lx = 0, ly = 0;
      if (!dragging && heroMouse.active && heroRect) {
        lx = Math.max(-1, Math.min(1, (heroMouse.x - (heroRect.left + heroRect.width / 2)) / (heroRect.width / 2)));
        ly = Math.max(-1, Math.min(1, (heroMouse.y - (heroRect.top + heroRect.height / 2)) / (heroRect.height / 2)));
      }
      var k = Math.min(1, dt * 4);
      cubeLean.x += (lx - cubeLean.x) * k;
      cubeLean.y += (ly - cubeLean.y) * k;
      tiltX += cubeLean.y * 0.22;
      rotY += cubeLean.x * 0.35;
      // 旋转矩阵的 cos/sin 只随 rotY/tiltX 变、不随顶点变：提出循环，8 顶点 × 4 次 → 4 次/帧
      var cY = Math.cos(rotY), sY = Math.sin(rotY);
      var cX = Math.cos(tiltX), sX = Math.sin(tiltX);
      var pts = CUBE.map(function (v) {
        var x = v[0] * s, y = v[1] * s, z = v[2] * s;
        var x1 = x * cY + z * sY;
        var z1 = -x * sY + z * cY;
        var y1 = y * cX - z1 * sX;
        return [W / 2 + x1, H / 2 + y1];
      });
      ctx.strokeStyle = currentPal.cubeStroke;
      ctx.lineWidth = 1.6;
      ctx.lineJoin = "round";
      EDGES.forEach(function (e) {
        ctx.beginPath();
        ctx.moveTo(pts[e[0]][0], pts[e[0]][1]);
        ctx.lineTo(pts[e[1]][0], pts[e[1]][1]);
        ctx.stroke();
      });
      // 顶点微光
      ctx.fillStyle = currentPal.cubeDot;
      pts.forEach(function (p) {
        ctx.beginPath();
        ctx.arc(p[0], p[1], 1.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    var start = null;
    var lastTs = null;
    var rafPending = false;
    function scheduleFrame() {
      // 防重入：标签页切走再切回时，挂起的旧帧和 visibilitychange 的重触发只会留下一个循环
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(function (ts) {
        rafPending = false;
        frame(ts);
      });
    }
    function frame(ts) {
      if (start === null) start = ts;
      var dt = lastTs === null ? 0.016 : Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      var t = (ts - start) / 1000;
      drawScene(t, dt);
      if (!reducedMotion && !staticMode && !document.hidden && heroVisible) {
        scheduleFrame();
      }
    }

    // 一帧的完整绘制（轨道 + 立方体 + 电子）；static/reduced 的拖拽重绘也走这里
    function drawScene(t, dt) {
      ctx.clearRect(0, 0, W, H);
      orbits.forEach(function (o) { drawOrbit(o); });
      drawCube(dt);
      orbits.forEach(function (o) { drawElectron(o, t); });
    }

    // 滚出首屏就停帧，回到视口再继续（首页往下阅读时动画不必空转）。
    // heroVisible 初始 true：刚加载时 hero 一定在视口里；如果支持 IO 会立刻回调纠正
    //（避免 IO 首次回调前 visibilitychange 触发 scheduleFrame 时 heroVisible 仍是 false，
    //导致 frame() 直接退出、动画永远不启动的 race）
    var heroVisible = true;
    if ("IntersectionObserver" in window && !reducedMotion && !staticMode) {
      new IntersectionObserver(function (entries) {
        var now = entries[0].isIntersecting;
        if (now && !heroVisible) scheduleFrame();
        heroVisible = now;
      }, { threshold: 0 }).observe(canvas);
    }

    // 页面重新可见时恢复动画
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && !reducedMotion && !staticMode) scheduleFrame();
    });

    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        resize();
        updateHeroRect();
        if (reducedMotion || staticMode) {
          // 静态重绘不走 frame()：调色板由 themechange/初始化驱动，这里直接画终态
          drawScene(0, 0);
        }
      }, 120);
    });

    // 静态/减动效模式下 heroRect 无任何消费者（mousemove 监听也没挂），滚动监听整个免掉
    if (!reducedMotion && !staticMode) {
      window.addEventListener("scroll", markHeroRectDirty, { passive: true });
    }

    // 拖拽旋转立方体：命中区收窄到立方体本体附近（中心半径 16% 画布宽），不是整块画布；
    // 横拖偏航、竖拖俯仰，松手带惯性，衰减完无级回到自转。
    // touch-action: pan-y（style.css）保证手机上竖向仍可滚屏
    function inCubeZone(e) {
      var r = canvas.getBoundingClientRect();
      var dx = e.clientX - (r.left + r.width / 2);
      var dy = e.clientY - (r.top + r.height / 2);
      var hit = r.width * 0.16; // 立方体最大投影半径 ≈ 0.12W，留少量余量
      return dx * dx + dy * dy <= hit * hit;
    }
    canvas.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || !inCubeZone(e)) return;
      dragging = true;
      dragPid = e.pointerId;
      lastPX = e.clientX; lastPY = e.clientY;
      lastPT = performance.now();
      spinVel = 0;
      canvas.style.cursor = "grabbing";
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    canvas.addEventListener("pointermove", function (e) {
      // 光标只在立方体附近变 grab，其余区域恢复默认
      if (dragging) return;
      canvas.style.cursor = inCubeZone(e) ? "grab" : "";
    });
    canvas.addEventListener("pointerleave", function () {
      if (!dragging) canvas.style.cursor = "";
    });
    window.addEventListener("pointermove", function (e) {
      if (!dragging || e.pointerId !== dragPid) return;
      var now = performance.now();
      var dtm = Math.max(8, now - lastPT) / 1000;
      var dx = e.clientX - lastPX, dy = e.clientY - lastPY;
      lastPX = e.clientX; lastPY = e.clientY; lastPT = now;
      dragYaw += dx * 0.01;
      // 纵向取反号：向下拖 = 抓住正面往下拉（正面下沉、顶面转向视线），与抓取隐喻一致。
      // clamp 让总俯角（-0.42 + dragPitch）留在 [-1.5, +0.5]，拖过头不会翻过顶点呈倒置
      dragPitch = Math.max(-1.08, Math.min(0.92, dragPitch - dy * 0.008));
      spinVel = (dx * 0.01) / dtm; // 松手惯性取最近一段的拖拽角速度
      if (reducedMotion || staticMode) drawScene(0, 0); // 无帧循环时手动重绘
    });
    ["pointerup", "pointercancel"].forEach(function (ev) {
      window.addEventListener(ev, function (e) {
        if (!dragging || e.pointerId !== dragPid) return;
        dragging = false;
        dragPid = null;
        // pointercancel 的坐标不可信（常是 0,0），不拿它做命中判定——恢复默认，
        // 下次 pointermove 进立方体区再给 grab
        canvas.style.cursor = ev === "pointerup" && inCubeZone(e) ? "grab" : "";
      });
    });

    resize();
    updateHeroRect();
    if (reducedMotion || staticMode) {
      // 静态渲染一帧（调色板已在 1 节初始化时同步；static/reduced 不走 frame()）
      drawScene(0, 0);
    } else {
      scheduleFrame();
    }
  }

  /* ---------- 1.5 自我介绍页名片卡：3D 倾斜跟随光标 + 点击切换校徽 ---------- */
  // 图标切换（触屏也可用，不在下面的指针守卫内）：点击卡片在 小核桃标 ↔ 杭电校徽 间
  // 淡出淡入；两张图叠在 .about-logo-slot 里，纯 opacity/scale 过渡，不打断倾斜跟随。
  // 切换只是"当前页看一眼"的临时状态，**不跨页面保存**（用户 2026-09-10 定）：
  // 每次进页面都从 小核桃标 起步，切到杭电后回首页再进来不会记得。
  // 倾斜只在精确指针（鼠标/触控笔）+ 动效可用时启用；触屏与 reduced/static 整段跳过。
  // 跟随用内联 transform 1:1 无过渡（紧贴光标），移开时临时挂 0.55s 弹性曲线回弹
  // （--ease-spring 带过冲，见 1.5 节 CSS），动画播完清掉内联样式——内联 transform
  // 会压过 .reveal 的进场 transform，不清的话回弹结束后会把入场动画与类规则一起锁死。
  // 跟随期间过渡必须写 none 而不是清空：.reveal 自带 0.8s transform 过渡，清空会
  // 回落到样式表规则，让倾斜拖 0.8s 尾，看起来就是"鼠标有延迟"。
  // 指针事件只记坐标，改样式放到 rAF 一帧一次，避免高频事件触发多轮布局/重绘。
  (function () {
    var card = document.querySelector(".about-card");
    if (!card) return;

    // ---- 图标切换（点击 / 键盘回车空格）：仅当前页面有效，不写任何存储 ----
    var badge = false; // 每次加载都从小核桃标起步
    // 旧版把选择存进 localStorage.aboutCardBadge，现改为不记忆；顺手清掉遗留键，
    // 免得旧访客存储里一直躺着一个再也不会被读取的值
    try { localStorage.removeItem("aboutCardBadge"); } catch (err) {}
    var syncBadgeUI = function () {
      card.classList.toggle("badge-on", badge);
      card.setAttribute("aria-pressed", badge ? "true" : "false");
    };
    syncBadgeUI();
    var toggleBadge = function () {
      badge = !badge;
      syncBadgeUI();
    };
    card.addEventListener("click", function (e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
      toggleBadge();
    });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleBadge(); }
    });

    // ---- 3D 倾斜跟随光标（精确指针 + 动效可用才启用） ----
    if (!fineHover()) return;
    if (reducedMotion || staticMode) return;

    var MAX = 10; // 最大倾斜角（度），双向各 10°
    var resetTimer = null;
    var raf = null;
    var live = false;
    var mx = 0, my = 0; // 最近一次指针位置，rAF 里消费

    function apply() {
      raf = null;
      var r = card.getBoundingClientRect();
      var px = (mx - r.left) / r.width; // 0..1：光标在卡内的横向位置
      var py = (my - r.top) / r.height;
      card.style.setProperty("--rx", (-(py - 0.5) * 2 * MAX).toFixed(2) + "deg");
      card.style.setProperty("--ry", ((px - 0.5) * 2 * MAX).toFixed(2) + "deg");
      card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      card.style.transform =
        "perspective(800px) rotateX(var(--rx)) rotateY(var(--ry)) scale(1.04)";
    }

    function onMove(e) {
      if (!live) {
        live = true;
        card.style.transition = "none"; // 跟随期间 1:1，盖掉 .reveal 的 0.8s 过渡
        clearTimeout(resetTimer);
      }
      mx = e.clientX;
      my = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    }

    function onLeave() {
      if (!live) return;
      live = false;
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      // 回弹：0.55s 弹性曲线，先冲过归位点再落回（比纯 ease-out 更像物理回弹）
      card.style.transition = "transform 0.55s var(--ease-spring)";
      card.style.transform = "perspective(800px) rotateX(0deg) rotateY(0deg)";
      clearTimeout(resetTimer);
      resetTimer = setTimeout(function () {
        card.style.transition = "";
        card.style.transform = ""; // 交还给 .reveal / 类规则
      }, 620);
    }

    card.addEventListener("pointermove", onMove, { passive: true });
    card.addEventListener("pointerleave", onLeave);
  })();

  /* ---------- 1.6 兴趣卡 / 项目卡 / 恩师卡：轻量鼠标跟随倾斜（±5°） ---------- */
  // 与 1.5 名片卡同思路但更轻：无光斑无缩放，纯 rotateX/rotateY，最大 ±5°。
  // 项目卡是异步渲染、搜索还会重渲染，所以用 document 级事件委托（closest 匹配），
  // 卡片什么时候出现都不用管；同一时刻只有一张卡在跟手，状态共享一份即可。
  // 跟随期间只掐 transform 的过渡，背景/边框/阴影的悬停渐变照常保留。
  (function () {
    if (!fineHover()) return;
    if (reducedMotion || staticMode) return;

    var MAX = 5; // 最大倾斜角（度），双向各 5°
    var PERSPECTIVE = 700; // 景深 px
    var current = null; // 当前正在跟随的卡片
    var raf = null;
    var mx = 0, my = 0;

    // 回弹回收定时器挂在元素自己身上：同一时刻可能有多张卡在等回弹结束，
    // 共用一个变量的话，快速划过 A → B 时 B 的 leave() 会把 A 的回收清掉，
    // A 就永久留着内联 transform/transition（回调里的归属判断救不了被取消的定时器）
    function clearReset(el) {
      if (el && el._tiltReset) { clearTimeout(el._tiltReset); el._tiltReset = null; }
    }

    // hover 过渡白名单：只禁 transform，别把背景/边框/阴影的渐入渐出一起掐掉
    // （字符串与 .interest-item / .project-card / .teacher-card 的 transition 声明保持一致）
    var keepTransitions = function (el) {
      if (el.classList.contains("interest-item")) {
        return "background-color 0.22s var(--ease-out), border-color 0.22s var(--ease-out)";
      }
      if (el.classList.contains("teacher-card")) {
        return "border-color 0.25s var(--ease-out), box-shadow 0.25s";
      }
      return "border-color 0.25s, box-shadow 0.25s";
    };

    function apply() {
      raf = null;
      if (!current) return;
      var r = current.getBoundingClientRect();
      var px = (mx - r.left) / r.width; // 0..1：光标在卡内的横向位置
      var py = (my - r.top) / r.height;
      current.style.transform =
        "perspective(" + PERSPECTIVE + "px) rotateX(" +
        (-(py - 0.5) * 2 * MAX).toFixed(2) + "deg) rotateY(" +
        ((px - 0.5) * 2 * MAX).toFixed(2) + "deg)";
    }

    function enter(el, e) {
      if (current === el) { mx = e.clientX; my = e.clientY; schedule(); return; }
      if (current) leave(); // 先让上一张卡回弹（它的回收定时器挂在它自己身上）
      clearReset(el); // 自己上一轮回弹还没清完就又进来 → 作废自己的回收，接着跟手
      current = el;
      el.style.transition = keepTransitions(el); // 跟手 1:1，只有非 transform 属性走过渡
      mx = e.clientX;
      my = e.clientY;
      schedule();
    }

    function schedule() {
      if (!raf) raf = requestAnimationFrame(apply);
    }

    function leave() {
      var el = current;
      if (!el) return;
      current = null;
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      // 回弹：0.45s 弹性曲线，先冲过归位点再落回；悬停渐变一起带回去
      el.style.transition = "transform 0.45s var(--ease-spring), " + keepTransitions(el);
      el.style.transform =
        "perspective(" + PERSPECTIVE + "px) rotateX(0deg) rotateY(0deg)";
      clearReset(el); // 同一张卡重复回弹时只保留最后一个回收
      el._tiltReset = setTimeout(function () {
        el._tiltReset = null;
        el.style.transition = "";
        el.style.transform = ""; // 交还给 .reveal / 类规则
      }, 520);
    }

    document.addEventListener("pointermove", function (e) {
      var el = e.target && e.target.closest
        ? e.target.closest(".interest-item, .project-card, .teacher-card")
        : null;
      if (el) enter(el, e);
      else leave();
    }, { passive: true });
    document.addEventListener("pointerleave", leave);
  })();

  /* ---------- 1.7 兴趣卡小图标：点卡片在右侧空白处弹出/收起 ---------- */
  // 兴趣卡是静态 HTML（about.html），图标 <span class="interest-ico"> 直接写在卡片里，
  // 这里只负责开关 .on 类；显示/隐藏的动画全在 CSS（弹出用 --ease-spring）。
  // 键盘 Enter/空格等效（卡片有 role=button + aria-pressed，状态随开关同步）。
  // reduced-motion / staticMode 不用守卫：transition 被 CSS 层降级，图标照样出现。
  (function () {
    var grid = document.querySelector(".interest-grid");
    if (!grid) return;

    function toggle(card) {
      var on = card.classList.toggle("on");
      card.setAttribute("aria-pressed", on ? "true" : "false");
    }

    grid.addEventListener("click", function (e) {
      var card = e.target.closest ? e.target.closest(".interest-item") : null;
      if (card) toggle(card);
    });
    grid.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
      var card = e.target.closest ? e.target.closest(".interest-item") : null;
      if (!card) return;
      e.preventDefault();
      toggle(card);
    });
  })();

  /* ---------- 6. 星尘粒子层（全站固定背景，鼠标推开 + 滚动反向视差） ---------- */
  if (!reducedMotion) {
    var dustCanvas = document.createElement("canvas");
    dustCanvas.id = "dust-canvas";
    dustCanvas.setAttribute("aria-hidden", "true");
    document.body.insertBefore(dustCanvas, document.body.firstChild);

    var dctx = dustCanvas.getContext("2d");
    var dw = 0, dh = 0, dust = [];
    var dMouse = { x: -9999, y: -9999 };
    var dLastScroll = window.scrollY;
    var dScrollTarget = 0, dScrollOff = 0; // 反向视差：目标偏移（原始累计）/ 已应用偏移（阻尼追赶）
    var dLast = null;
    var dustPending = false;

    // 深浅主题各自的粒子配色；发光粒子用缓存的精灵图，避免每帧重建径向渐变
    var DUST_PALETTES = {
      dark: { glow: "140, 185, 255", dot: "205, 224, 255" },
      light: { glow: "47, 108, 235", dot: "62, 90, 148" },
      "cn-red": { glow: "222, 41, 16", dot: "146, 42, 34" }
    };
    var dustPal = DUST_PALETTES.dark;
    var glowSprite = null;
    function buildGlowSprite() {
      glowSprite = document.createElement("canvas");
      glowSprite.width = glowSprite.height = 64;
      var gctx = glowSprite.getContext("2d");
      var g = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(" + dustPal.glow + ", 0.85)");
      g.addColorStop(1, "rgba(" + dustPal.glow + ", 0)");
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, 64, 64);
    }
    function syncDustPalette() {
      var cur = document.documentElement.getAttribute("data-theme");
      var pal = cur === "light"
        ? DUST_PALETTES.light
        : cur === "cn-red" ? DUST_PALETTES["cn-red"] : DUST_PALETTES.dark;
      if (pal !== dustPal) {
        dustPal = pal;
        buildGlowSprite();
      }
    }
    // 同 hero 的 syncPalette：初始化读一次 + themechange 事件驱动，不再每帧轮询属性
    syncDustPalette();
    /* 初次烘焙：暗色下 pal 与初值同为 dark，syncDustPalette 的「值变了才重建」不会触发，
       glowSprite 会一直停在 null —— 而 dustDraw 对发光粒子无条件 drawImage(glowSprite)，
       于是首帧就抛 TypeError，把 main.js 第 6 节之后的整条执行链全部中断
       （口令弹窗、列表渲染、reveal、页脚年份全不执行，暗色主题=默认主题，影响面最大）。
       2026-10-17 给 hero 补了同款初次烘焙（见 1 节 buildGlowSprites 的注释），dust 侧漏了。 */
    buildGlowSprite();
    document.addEventListener("themechange", syncDustPalette);

    function dustResize() {
      var dpr = cappedDpr();
      dw = window.innerWidth;
      dh = window.innerHeight;
      dustCanvas.width = dw * dpr;
      dustCanvas.height = dh * dpr;
      dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // 按视口面积配置数量，上限 90 颗
      var target = Math.min(90, Math.round((dw * dh) / 22000));
      dust = [];
      for (var i = 0; i < target; i++) {
        var glow = Math.random() < 0.09;
        dust.push({
          x: Math.random() * dw,
          y: Math.random() * dh,
          r: glow ? 1.7 + Math.random() * 1.3 : 0.6 + Math.random() * 1.1,
          vx: (Math.random() - 0.5) * 9,
          vy: (Math.random() - 0.5) * 7 - 3,
          a: 0.10 + Math.random() * 0.28,
          glow: glow,
          tw: Math.random() * Math.PI * 2
        });
      }
    }

    // dMouse mousemove：星尘块已受 !reducedMotion 守门；这里再守 !staticMode
    // （截图/打印 static=1 时 dMouse 默认 (-9999, -9999) 永远不更新，listener 注册也无用）
    if (!staticMode) {
      window.addEventListener("mousemove", function (e) {
        dMouse.x = e.clientX;
        dMouse.y = e.clientY;
      }, { passive: true });
    }

    var dustResizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(dustResizeTimer);
      dustResizeTimer = setTimeout(dustResize, 120);
    });
    if (!staticMode) {
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden) scheduleDust();
      });
    }

    function dustDraw(t, dt) {
      // 滚动反向视差：星辰跟滚轮反向移动——往下滚整体向上漂、往上滚向下漂，总位移 =
      // 滚动增量 × 0.8（比界面慢一点）。位移不一帧砸上去（快速滚动时整层刚性平移 =
      // 瞬移感，用户反馈），走目标偏移 + 指数阻尼追赶（τ≈200ms）：停手后星辰滑行
      // 零点几秒才稳住；追赶未收敛期间 dustFrame 升回 60fps，滑行不卡顿。
      // 单帧实际位移仍钳到一屏内：锚点跳转瞬间目标差距可能上千，超出环绕步长（dh+24）
      // 会把粒子甩到单次环绕收不回的深度；钳住后每帧必能收回（不变量有单元仿真背书）。
      var sy = window.scrollY;
      var dsy = sy - dLastScroll;
      dLastScroll = sy;
      dScrollTarget -= dsy * 0.8;
      var dScrollDy = (dScrollTarget - dScrollOff) * (1 - Math.exp(-dt * 5));
      if (dScrollDy > dh) dScrollDy = dh; else if (dScrollDy < -dh) dScrollDy = -dh;
      dScrollOff += dScrollDy;

      dctx.clearRect(0, 0, dw, dh);
      dctx.fillStyle = "rgb(" + dustPal.dot + ")";
      for (var i = 0; i < dust.length; i++) {
        var p = dust[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt + dScrollDy;

        // 鼠标推开：半径 110px 内的微粒被轻轻推开
        var mdx = p.x - dMouse.x, mdy = p.y - dMouse.y;
        var md2 = mdx * mdx + mdy * mdy;
        var R = 110;
        if (md2 < R * R && md2 > 0.0001) {
          var md = Math.sqrt(md2);
          var f = (1 - md / R) * 60 * dt;
          p.x += (mdx / md) * f;
          p.y += (mdy / md) * f;
        }

        // 边缘环绕
        if (p.x < -12) p.x += dw + 24; else if (p.x > dw + 12) p.x -= dw + 24;
        if (p.y < -12) p.y += dh + 24; else if (p.y > dh + 12) p.y -= dh + 24;

        var alpha = p.a * (0.72 + 0.28 * Math.sin(t * 1.4 + p.tw));
        dctx.globalAlpha = p.glow ? alpha * 0.85 : alpha;
        if (p.glow) {
          var gr = p.r * 6;
          dctx.drawImage(glowSprite, p.x - gr, p.y - gr, gr * 2, gr * 2);
        }
        dctx.beginPath();
        dctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        dctx.fill();
      }
      dctx.globalAlpha = 1;

      if (!document.hidden && !staticMode) scheduleDust();
    }

    // 30fps 重绘（20260924b）：星尘是缓慢漂移，30 帧/秒肉眼看不出差别，但这是一层全视口
    // 画布——软件栅格（浏览器没吃到硬件加速）下它每帧要 9ms，砍半就是直接还回 4~5ms 预算
    // （见手册八·49）。跳过的帧不推进 dLast，dt 会累加到下一次真正重绘，运动速度与 60fps 时一致。
    var DUST_INTERVAL = 1000 / 30;
    function dustFrame(ts) {
      // 阻尼追赶没收敛时跳过 30fps 节流、升回 60fps（平时仍 30fps 省预算），滑行才不一顿一顿
      if (Math.abs(dScrollTarget - dScrollOff) <= 2 && dLast !== null && ts - dLast < DUST_INTERVAL - 1) {
        scheduleDust();
        return;
      }
      var dt = dLast === null ? 0 : Math.min(0.05, (ts - dLast) / 1000);
      dLast = ts;
      dustDraw(ts / 1000, dt);
    }

    function scheduleDust() {
      if (dustPending) return;
      dustPending = true;
      requestAnimationFrame(function (ts) {
        dustPending = false;
        dustFrame(ts);
      });
    }

    dustResize();
    if (staticMode) {
      dustDraw(0, 0);
    } else {
      scheduleDust();
    }
  }

  /* ---------- 6.5 点击星尘迸发（方案 B） ----------
     每次点击在光标处迸出 6~8 颗小星尘：向外散开、微坠、0.6~0.8s 淡尽，
     视觉与背景星尘层同源（柔光圆点）。容器 fixed + pointer-events:none 不挡交互，
     粒子只动 transform/opacity，animationend 自删，快速连点也不会堆积。
     键盘激活（Tab+Enter）产生的 click 恒为 0,0 且 detail=0 —— 与主题圆心同一坑，忽略。 */
  (function () {
    if (reducedMotion || staticMode) return;
    var host = document.createElement("div");
    host.id = "click-dust";
    host.setAttribute("aria-hidden", "true");
    document.body.appendChild(host);

    document.addEventListener("click", function (e) {
      if (!e.clientX && !e.clientY) return;
      var n = 6 + (Math.random() * 3 | 0); // 6~8 颗
      for (var i = 0; i < n; i++) {
        var p = document.createElement("i");
        var ang = Math.random() * Math.PI * 2;
        var r = 22 + Math.random() * 34;
        if (Math.random() < 0.3) p.className = "big";
        p.style.left = e.clientX + "px";
        p.style.top = e.clientY + "px";
        // 椭圆散开（纵向压扁）+ 向下的重力偏置，落点才有"尘归地面"的感觉
        p.style.setProperty("--dx", (Math.cos(ang) * r).toFixed(1) + "px");
        p.style.setProperty("--dy", (Math.sin(ang) * r * 0.72 + 12 + Math.random() * 12).toFixed(1) + "px");
        p.style.setProperty("--t", (0.58 + Math.random() * 0.24).toFixed(2) + "s");
        p.addEventListener("animationend", function () { this.remove(); });
        host.appendChild(p);
      }
    }, { passive: true });
  })();

  /* ---------- 6.7 首页入场：星尘汇聚拼成「自我介绍」按钮（每会话一次，全程 ~2.4s） ----------
     index.html head 的内联门在首帧前挂好 intro-pending（按钮隐藏 + 整页压暗 + 冻结 reveal
     进场；body.inert 由这里挂），本节是动画本体，三段：① 0~1.2s 粒子从四面八方飞向按钮，
     轮廓先落位、内部后填（「不断组成」的过程感）；② 1.2~1.72s **填实**：一道光从左往右把
     按钮扫成实色（前缘亮光 + 内部星点闪，颜色 = 按钮的 --accent，扫完即按钮的"替身"）；
     ③ 1.72s 挂 intro-reveal —— 真按钮在同一位置发光脉冲亮起（替身同形同色，衔接无缝）、
     替身与暗纱同帧淡出，~2.4s 清场（摘类/删画布/解锁/写 sessionStorage 标记）。
     防卡：起点/目标点/时序在第一个 rAF 前同步预算好（此后零布局回读预热），画布一次
     成型，逐帧只画 canvas（无 DOM 粒子、无样式写入），辉光用离屏精灵 drawImage；
     动画期间发生滚动/回流也没关系，每帧回读一次按钮位置做整体偏移跟随，落点不偏。
     手机端：hero 比首屏高，CTA 落在折叠线以下（375×700 实测按钮 top≈761），
     开播前先把按钮瞬时滚进视野（暗纱已盖住整页，跳变藏在纱下），否则星尘朝屏幕外
     汇聚、填实与脉冲全发生在屏幕外，用户只看到星光往屏幕下方流走 = 动画等于没播。 */
  (function () {
    var root = document.documentElement;
    if (!root.classList.contains("intro-pending")) return;
    var onResize = null;
    var rsTimer = null; // onResize 的防抖句柄：finish 里要一并清掉，防收场后还重建一次位图
    var finish = function () {
      clearTimeout(panicT); // panicT 在下方才赋值：提前退路径里是 undefined，clear 无害
      clearTimeout(rsTimer); // 同上：onResize 赋值前提前退是 undefined，clear 无害
      root.classList.remove("intro-pending");
      root.classList.remove("intro-reveal");
      if (onResize) window.removeEventListener("resize", onResize);
      var c = document.getElementById("intro-canvas");
      if (c && c.parentNode) c.parentNode.removeChild(c);
      try { document.body.inert = false; } catch (e) {}
      // 播完才写标记：中途刷新会重播一次，但保证「看过完整动画」才不再播
      try { sessionStorage.setItem("xht-intro-played", "1"); } catch (e) {}
      // 广播给等待方（festival.js 弹窗等开场，20261001c）：事件比固定兜底计时器准——
      // 弱网下计时器会把预算烧在「动画还没开播」上，回调抢在动画结束前执行
      try { document.dispatchEvent(new Event("xht:intro-done")); } catch (e) {}
    };
    /* 卡死自救：rAF 链万一断掉（frame 抛错等），8s 后强制走 finish 清场+广播，
       页面绝不永久压暗锁死；正常播完 finish 先跑并清掉本计时器（20261001c） */
    var panicT = setTimeout(finish, 8000);
    var btn = document.querySelector(".hero-cta .btn-primary");
    if (reducedMotion || staticMode || !btn) { finish(); return; }
    var rect = btn.getBoundingClientRect();
    // 进场时不在页首（刷新恢复了滚动位置等）：不值得播，直接还原终态
    if ((window.scrollY || window.pageYOffset || 0) > 40 ||
        rect.width < 8 || rect.bottom < 0) {
      finish();
      return;
    }
    // 手机端首屏装不下 CTA（按钮落在折叠线以下）：暗纱此刻已盖住整页、交互已锁，
    // 先把按钮滚进视野再播。必须瞬时滚（临时压掉 html 的 scroll-behavior: smooth）：
    // 几何要在第一帧前定死，平滑滚动会让按钮在整个汇聚期里持续漂移。底沿留 32px 呼吸位。
    var need = rect.bottom + 32 - window.innerHeight;
    if (need > 0) {
      var sb = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      window.scrollTo(0, Math.round((window.scrollY || window.pageYOffset || 0) + need));
      root.style.scrollBehavior = sb;
      rect = btn.getBoundingClientRect();
    }
    try { document.body.inert = true; } catch (e) {}

    var W = window.innerWidth, H = window.innerHeight;
    var dpr = cappedDpr(); // 上限 2 的口径与全站画布一致
    var cv = document.createElement("canvas");
    cv.id = "intro-canvas";
    cv.setAttribute("aria-hidden", "true");
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    document.body.appendChild(cv);
    var ctx = cv.getContext("2d");
    ctx.scale(dpr, dpr);
    // 手机端滚动会收合地址栏 → innerHeight 变大：画布 CSS 盒跟着视口长、位图不跟，
    // 整幅星尘被纵向拉伸、落点偏移。视口一变就重建位图（W/H 一起跟）。
    // 防抖 120ms：cv.width 赋值即整块重分配位图（1080p@DPR2 ≈ 33MB），拖窗每秒几十发
    // 事件不能连发重建；动画期粒子落点由逐帧按钮跟随兜着，防抖窗口里的短暂拉伸无感知。
    onResize = function () {
      clearTimeout(rsTimer);
      rsTimer = setTimeout(function () {
        var d = cappedDpr(); // 每次现求值（口径见文件头 23 行）：拖去另一台显示器位图密度才正确
        W = window.innerWidth; H = window.innerHeight;
        cv.width = Math.round(W * d);
        cv.height = Math.round(H * d);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(d, d);
      }, 120);
    };
    window.addEventListener("resize", onResize);

    // 主题色（style.css :root tokens，三主题各一套；读不到按暗色兜底）
    var DOT = (getComputedStyle(root).getPropertyValue("--intro-dot") || "").trim() || "#8ab4ff";
    var ACCENT = (getComputedStyle(root).getPropertyValue("--accent") || "").trim() || "#679efe"; // 填实用（= 按钮底色，替身→真按钮同色无缝）

    // 辉光精灵：离屏一次画好（先铺色、再用 destination-in 做透明羽化，任意颜色格式都稳）
    var SPR = 48;
    var sprite = document.createElement("canvas");
    sprite.width = sprite.height = SPR;
    var sctx = sprite.getContext("2d");
    sctx.fillStyle = DOT;
    sctx.fillRect(0, 0, SPR, SPR);
    sctx.globalCompositeOperation = "destination-in";
    var ag = sctx.createRadialGradient(SPR / 2, SPR / 2, 0, SPR / 2, SPR / 2, SPR / 2);
    ag.addColorStop(0, "rgba(255,255,255,1)");
    ag.addColorStop(0.35, "rgba(255,255,255,0.5)");
    ag.addColorStop(1, "rgba(255,255,255,0)");
    sctx.fillStyle = ag;
    sctx.fillRect(0, 0, SPR, SPR);

    // 目标点 = 按钮的圆角矩形轮廓 + 内部网格（轮廓采样步长 6px，四角 4 点小圆弧近似）
    var bx = rect.left, by = rect.top, bw = rect.width, bh = rect.height;
    var R = 10, per = [];
    function pushLine(x1, y1, x2, y2) {
      var n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 6));
      for (var i = 0; i < n; i++) {
        var t = i / n;
        per.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]);
      }
    }
    function pushArc(cx, cy, a0, a1) {
      for (var i = 0; i < 4; i++) {
        var a = a0 + (a1 - a0) * (i / 4);
        per.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]);
      }
    }
    pushLine(bx + R, by, bx + bw - R, by);
    pushArc(bx + bw - R, by + R, -Math.PI / 2, 0);
    pushLine(bx + bw, by + R, bx + bw, by + bh - R);
    pushArc(bx + bw - R, by + bh - R, 0, Math.PI / 2);
    pushLine(bx + bw - R, by + bh, bx + R, by + bh);
    pushArc(bx + R, by + bh - R, Math.PI / 2, Math.PI);
    pushLine(bx, by + bh - R, bx, by + R);
    pushArc(bx + R, by + R, Math.PI, Math.PI * 1.5);

    // 内部网格（抖动；步长按按钮尺寸自适应，总量封顶保证低端机也满帧）
    var inner = [];
    var gx = Math.max(9, Math.round(bw / 15)), gy = Math.max(9, Math.round(bh / 4));
    for (var ix = bx + gx * 0.6; ix < bx + bw - 3; ix += gx) {
      for (var iy = by + gy * 0.6; iy < by + bh - 3; iy += gy) {
        if (inner.length > 100) break;
        inner.push([ix + (Math.random() - 0.5) * 3, iy + (Math.random() - 0.5) * 3]);
      }
    }

    // 每颗粒子：起点在视口四面八方（7 成视口外、3 成视口内远处），目标点记成
    // 「相对按钮左上角的偏移」—— 滚动/回流时按钮实位置变了，粒子跟着平移不落空
    var parts = [];
    var cxm = bx + bw / 2, cym = by + bh / 2;
    var maxEdge = Math.hypot(Math.max(cxm, W - cxm), Math.max(cym, H - cym));
    function makePart(tx, ty, delayBase) {
      var ang = Math.random() * Math.PI * 2;
      var dist = maxEdge + 40 + Math.random() * 160;
      if (Math.random() < 0.3) dist *= 0.4;
      var big = Math.random() < 0.18;
      parts.push({
        sx: cxm + Math.cos(ang) * dist,
        sy: cym + Math.sin(ang) * dist,
        ox: tx - bx, oy: ty - by,
        delay: delayBase + Math.random() * 220,
        dur: 700 + Math.random() * 160,
        size: (big ? 2.4 : 1.3) + Math.random() * 1.3,
        big: big,
        tw: Math.random() * Math.PI * 2
      });
    }
    for (var i = 0; i < per.length; i++) makePart(per[i][0], per[i][1], 0);
    for (i = 0; i < inner.length; i++) makePart(inner[i][0], inner[i][1], 180);

    // 填实阶段的内部星点（随机散布在按钮内，随填充出现、微微闪烁 —— 星尘"凝成实体"的质感）
    var sparks = [];
    for (i = 0; i < 26; i++) {
      sparks.push({
        x: 0.06 + Math.random() * 0.88,
        y: 0.18 + Math.random() * 0.64,
        s: 1.5 + Math.random() * 1.8,
        ph: Math.random() * Math.PI * 2
      });
    }

    var FILL_AT = 1200;   // 汇聚完成 → 填实开始：一道光把按钮扫成实色（替身）
    var REVEAL_AT = 1720; // 填实完成 → 真按钮脉冲亮起 + 暗纱褪去 + 替身淡出
    var FADE_AT = 1720;   // 画布整体开始淡出（替身 → 真按钮同形同色，衔接无缝）
    var END_AT = 2400;    // 脉冲（0.6s）播完 → 摘类清场
    var t0 = -1, revealed = false;
    function frame(now) {
      if (t0 < 0) t0 = now;
      var t = now - t0;
      ctx.clearRect(0, 0, W, H);
      // 按钮实位置跟随（动画期间滚动/回流，粒子整体平移，落点不偏）
      var r2 = btn.getBoundingClientRect();
      var ox = r2.left - bx, oy = r2.top - by;
      var fade = t <= FADE_AT ? 1 : Math.max(0, 1 - (t - FADE_AT) / 300);
      var boost = revealed ? 1.3 : 1; // 揭幕瞬间星尘集体提亮一下，跟脉冲呼应
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        var k = (t - p.delay) / p.dur;
        if (k <= 0 || fade <= 0) continue;
        var e = k >= 1 ? 1 : 1 - Math.pow(1 - k, 3); // easeOutCubic：冲到位再缓缓锁进
        var x = p.sx + (bx + p.ox + ox - p.sx) * e;
        var y = p.sy + (by + p.oy + oy - p.sy) * e;
        var a = k < 1 ? Math.min(1, 0.25 + k * 2.2) : 0.55 + 0.45 * Math.sin(t * 0.02 + p.tw);
        var al = Math.min(1, a * boost) * fade;
        if (al <= 0.01) continue;
        var gr = p.size * (p.big ? 3.4 : 2.5);
        ctx.globalAlpha = al * 0.85;
        ctx.drawImage(sprite, x - gr, y - gr, gr * 2, gr * 2);
        ctx.globalAlpha = al;
        ctx.fillStyle = DOT;
        ctx.beginPath();
        ctx.arc(x, y, p.big ? 1.5 : 0.9, 0, 6.2832);
        ctx.fill();
      }
      // 填实：一道光从左往右把按钮扫成实色（clip 圆角矩形，前缘亮光 + 内部星点闪）
      if (t >= FILL_AT && fade > 0) {
        var fk = Math.min(1, (t - FILL_AT) / 520);
        var fe = 1 - Math.pow(1 - fk, 2); // easeOutQuad 扫掠
        var fa = Math.min(1, fk * 4) * fade; // 快速升到近实色
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(bx + ox + 10, by + oy);
        ctx.arcTo(bx + ox + bw, by + oy, bx + ox + bw, by + oy + bh, 10);
        ctx.arcTo(bx + ox + bw, by + oy + bh, bx + ox, by + oy + bh, 10);
        ctx.arcTo(bx + ox, by + oy + bh, bx + ox, by + oy, 10);
        ctx.arcTo(bx + ox, by + oy, bx + ox + bw, by + oy, 10);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = fa * 0.95;
        ctx.fillStyle = ACCENT;
        ctx.fillRect(bx + ox, by + oy, bw * fe + 2, bh);
        if (fe < 1) { // 扫掠前缘的一道亮光
          ctx.globalAlpha = 0.6 * fade;
          ctx.fillStyle = "#eaf2ff";
          ctx.fillRect(bx + ox + bw * fe - 2, by + oy, 4, bh);
        }
        for (var s = 0; s < sparks.length; s++) {
          var sp = sparks[s];
          var tw = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(t * 0.006 + sp.ph));
          ctx.globalAlpha = fa * tw;
          ctx.fillStyle = "#dceaff";
          ctx.fillRect(bx + ox + sp.x * bw, by + oy + sp.y * bh, sp.s, sp.s);
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (!revealed && t >= REVEAL_AT) {
        revealed = true;
        root.classList.add("intro-reveal");
      }
      if (t < END_AT) requestAnimationFrame(frame);
      else finish();
    }
    requestAnimationFrame(frame);
  })();

  /* ---------- 2. 滚动进场 ---------- */
  var revealIo = null;
  // 进场播完就把 .reveal / .is-visible 摘掉，把这枚元素交还给它自己的规则：
  // 留着这两个类的话，`.js .reveal` 的 0.8s transform 过渡与 `.is-visible` 的
  // transform:none（权重 0,3,0）会一直压过 `.post-card:hover` 之类的悬停位移（0,2,0），
  // 结果是卡片悬停上浮永远不生效（边框/阴影还在，所以不容易察觉）
  var REVEAL_DONE_MS = 1300; // 0.8s 过渡 + 最长 0.3s 错峰，再留余量
  function markRevealed(el) {
    el.classList.add("is-visible");
    setTimeout(function () {
      el.classList.remove("reveal");
      el.classList.remove("is-visible");
    }, REVEAL_DONE_MS);
  }
  if ("IntersectionObserver" in window && !reducedMotion) {
    revealIo = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            markRevealed(en.target);
            revealIo.unobserve(en.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    );
  }
  // 动态插入的元素（文章卡片）也走同一个观察器
  function watchReveal(el) {
    if (revealIo) revealIo.observe(el);
    else markRevealed(el);
  }
  // 列表重渲染前调用：被 innerHTML 换掉的旧节点不会自动离开观察器
  function unwatchReveal(root) {
    if (!revealIo || !root) return;
    root.querySelectorAll(".reveal").forEach(function (el) { revealIo.unobserve(el); });
  }
  document.querySelectorAll(".reveal").forEach(watchReveal);

  /* ---------- 5. 文章列表（posts.json 驱动：置顶优先，其余按最后更新倒序）
         #post-list     首页，只显示最新 7 篇
         #archive-list  归档页，显示全部
         #sidebar-posts 文章页侧栏导航，当前篇高亮 ---------- */
  /* HTML 转义：posts.json / projects.json 的所有字段进 innerHTML 前必经。
     映射表提为常量：esc 在列表渲染/搜索的热路径上逐字符调用，别每次命中都新建映射对象 */
  var ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return ESC_MAP[c]; });
  };

  /* href 协议白名单：projects.json 的 href 会进两处可点击节点——首页/项目页的
     a.project-card，与 relatedPost 弹窗（8.5）的「获取资源」动作行。esc() 只转义
     HTML 字符，**不判协议**：`javascript:` 里没有 <>&"' 任何一个字符，能原样穿过
     esc 直达 href，点一下就执行；全链路此前无人拦（2026-10-30 审查）。
     只放行 http/https/mailto/tel 与无协议的站内相对路径，其余 scheme
     （javascript:/data:/vbscript:/blob: …）一律当「没有链接」处理：卡片退回
     不可点的 div，弹窗动作行按既有数据边界隐藏（不渲染空链）。
     判协议前先剥 ASCII 空白与控制字符：浏览器解析 scheme 时会忽略它们
     （`jav&#9;ascript:` 在真实浏览器里仍是 javascript:），不剥就能绕过。
     表键与捕获组**都写不带冒号的 scheme 名**（m[1] 是 "https" 不是 "https:"；
     写成带冒号的键会让每一个正常外链都落到 else 分支、全站卡片集体降级——本轮
     探针当场抓到过，别改回去）。 */
  var HREF_SCHEME_OK = { http: 1, https: 1, mailto: 1, tel: 1 };
  var HREF_SCHEME_RE = /^([a-z][a-z0-9+.\-]*):/i;
  function safeHref(u) {
    var raw = u == null ? "" : String(u);
    var probe = raw.replace(/[\u0000-\u0020\u007f]/g, "");
    var m = HREF_SCHEME_RE.exec(probe);
    // 无 scheme = 站内相对路径（含 / 开头与 # 开头），放行
    if (!m) return raw;
    return HREF_SCHEME_OK[m[1].toLowerCase()] ? raw : "";
  }

  // 站点根前缀：文章页在 /posts/ 子目录要回上一级；404 页会被服务在任意深度的
  // 路径下（如 /a/b 也返回 404.html，页面里声明了 window.XHT_AT_404），相对路径
  // 会解析进不存在的子目录，必须改用站点绝对根。forHref=true 给链接拼接用
  //（根页面 "" / 文章页 "../" / 404 页 "/"），false 给 fetch 拼接用——三种页面
  // 恰好拼出 "./posts.json"、"../posts.json"、"/posts.json"。fetch 分支的文章页
  // 必须返回不带尾斜杠的 ".."：写成 "../" 会拼出 "..//"，解析成 //posts.json
  //（仅因 GitHub Pages 归一化根级双斜杠才 200，/posts//x 形态是实打实的 404）
  function siteRoot(forHref) {
    if (window.XHT_AT_404) return forHref ? "/" : "";
    return window.location.pathname.indexOf("/posts/") !== -1 ? (forHref ? "../" : "..") : (forHref ? "" : ".");
  }

  // 文章页链接统一拼接：root 兼容两种形态——siteRoot(true) 的 ""/"../"/"/"（已带尾斜杠）
  // 与 siteRoot(false) 的 ""/".."/"."（裸根，这里补尾斜杠）；slug 统一 esc，
  // 杜绝个别调用点漏转义的口径分叉（2026-10-05 审查发现 post-nav 回填处漏了 esc）
  function postHref(root, slug) {
    var base = root || "";
    if (base && base.charAt(base.length - 1) !== "/") base += "/";
    return base + "posts/" + esc(slug) + ".html";
  }

  // JSON 缓存工厂：同一页面多处列表共用一次请求；失败时清空缓存并 rethrow——
  // 提示照常显示，但缓存不再锁死，下次任何消费方（搜索输入、重新渲染）调用即
  // 重新 fetch，页面不必整页刷新就能自愈。路径按 siteRoot(false) 口径拼接
  //（文章页在 /posts/ 子目录要回站点根、404 页走绝对根），?v= 统一走 DATA_VER
  function makeJsonCache(path) {
    var cache = null;
    return function () {
      if (!cache) {
        cache = fetch(siteRoot(false) + "/" + path + "?v=" + DATA_VER)
          .then(function (r) { return r.json(); })
          .catch(function (e) { cache = null; throw e; });
      }
      return cache;
    };
  }
  var loadPosts = makeJsonCache("posts.json");

  /* 站内显示序 = 置顶优先 → 最后更新倒序（列表 / 侧栏 / post-nav 回填 同源此序；
     feed.xml 自 2026-11-22 起按 updated 降序另算，不再走本函数）：
     排序键 = posts.json 的 updated（最后修订日），无修订回落发布 date（2026-10-05 起）；
     主键并列时再回落发布日倒序（次级键），同日修订的文章顺序稳定可解释。
     修订过的文章按修订日上浮，但**显示**的日期仍是发布日（首页/归档卡片不变），
     文章页 meta 里另有「最近更新」行。
     置顶次序（2026-10-27 起）：pinned 文章按 pinOrder 升序（1 = 最前）；
     无 pinOrder 的置顶文章排在带号的之后、内部仍按 updated‖date 倒序。
     这样「想让谁排前面」只需给号，不必动日期，也不会被修订上浮打乱；
     未置顶文章一律排在所有置顶之后（pinOrder 只影响置顶组内部，对非置顶无意义）。 */
  function sortPosts(posts) {
    function key(p) { return p.updated || p.date; }
    function rank(p) { return typeof p.pinOrder === "number" ? p.pinOrder : Infinity; }
    return posts.slice().sort(function (a, b) {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      if (a.pinned && b.pinned && rank(a) !== rank(b)) return rank(a) < rank(b) ? -1 : 1;
      return key(b).localeCompare(key(a)) || b.date.localeCompare(a.date);
    });
  }

  /* 卡片标题级别跟随所在列表区块的区块标题（20261001d）：区块标题是 h1
     （archive/projects 的「全部×」）→ 卡片用 h2；是 h2（index 各节）→ h3。
     修屏幕阅读器大纲 h1→h3 跳级；向上找最近标题，导航浮层等无标题容器回落 h3。 */
  function listHeadingLevel(container) {
    var el = container;
    while (el && el !== document.body) {
      for (var sib = el.previousElementSibling; sib; sib = sib.previousElementSibling) {
        // 区块标题可能裹在 .section-head 之类的壳里：先看兄弟本身，再翻兄弟内部
        if (/^H[1-4]$/.test(sib.tagName)) return sib.tagName === "H1" ? "h2" : "h3";
        var inner = sib.querySelector ? sib.querySelector("h1,h2,h3,h4") : null;
        if (inner) return inner.tagName === "H1" ? "h2" : "h3";
      }
      el = el.parentElement;
    }
    return "h3";
  }

  function postCardHtml(p, i, root, lvl) {
    // 防线：root 只认字符串。若有人写成 .map(postCardHtml)，map 会把整个数组
    // 当第三个参数传进来，非字符串一律按 "" 处理，避免链接拼出垃圾导致 404
    if (typeof root !== "string") root = "";
    // 标题级别白名单：只有 h2/h3 两档，其余一律按 h3——map 直传、导航搜索
    // 浮层等旧调用点不受影响（h2 仅用于区块标题是 h1 的整页列表）
    if (lvl !== "h2") lvl = "h3";
    var tags = (p.tags || [])
      .map(function (t, j) {
        return '<span class="tag' + (j > 0 ? " tag-gray" : "") + '">' + esc(t) + "</span>";
      })
      .join("");
    var pin = p.pinned ? '<span class="pin-badge">置顶</span>' : "";
    var delay = ' style="--d:' + Math.min(i * 0.05, 0.3).toFixed(2) + 's"';
    return (
      '<a class="post-card reveal"' + delay + ' href="' + postHref(root, p.slug) + '">' +
        '<span class="date">' + esc(p.date) + pin + "</span>" +
        "<div><" + lvl + ">" + esc(p.title) + "</" + lvl + '><p class="excerpt">' + esc(p.excerpt) + "</p></div>" +
        '<div class="meta-col"><span class="tags">' + tags + '</span><span class="arrow" aria-hidden="true">-&gt;</span></div>' +
      "</a>"
    );
  }

  /* 文章搜索：title+excerpt+tags 的小写子串匹配（q 由调用方 trim+lowercase） */
  function postMatches(p, q) {
    var hay = (p.title + " " + p.excerpt + " " + (p.tags || []).join(" ")).toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  /* 渲染文章列表：limit>0 按配额截取（首页 7），搜索态全库匹配不限条数并显示命中总数 */
  function renderPostCards(container, limit, query) {
    var q = (query || "").trim().toLowerCase();
    loadPosts()
      .then(function (posts) {
        var sorted = sortPosts(posts);
        // 搜索时全库匹配、不限条数；否则按各页配额展示
        var shown = q
          ? sorted.filter(function (p) { return postMatches(p, q); })
          : limit > 0 ? sorted.slice(0, limit) : sorted;
        var html = "";
        if (q) {
          html += '<p class="search-hint" role="status" aria-live="polite">找到 <b>' + shown.length + "</b> 篇与「" + esc(query.trim()) + "」相关的文章</p>";
        }
        // 标题级别整列表只算一次：listHeadingLevel 要向上翻祖先链找标题，
        // 逐卡重算会把一次查询放大成几十次 DOM 查询（搜索连打的重渲染热路径最疼）
        var lvl = listHeadingLevel(container);
        html += shown.length
          ? shown.map(function (p, i) { return postCardHtml(p, i, "", lvl); }).join("")
          : '<p class="search-empty" role="status" aria-live="polite">没有找到相关文章，换个关键词试试？</p>';
        unwatchReveal(container);
        container.innerHTML = html;
        if (q) {
          // 打字过程中的连续重渲染，跳过渐显动画避免闪烁
          container.querySelectorAll(".reveal").forEach(function (el) { markRevealed(el); });
        } else {
          container.querySelectorAll(".reveal").forEach(watchReveal);
        }
        // 文章总数没超过首页配额时，就不显示「查看全部文章」入口；搜索中也不显示
        var allLink = document.getElementById("all-posts-link");
        if (allLink) allLink.hidden = q ? true : sorted.length <= limit;
      })
      .catch(function () {
        unwatchReveal(container);
        container.innerHTML = '<p class="sub">文章列表加载失败，请刷新重试。</p>';
      });
  }

  var homeList = document.getElementById("post-list");
  var archiveList = document.getElementById("archive-list");
  var searchInput = document.getElementById("post-search");

  function rerenderLists() {
    var q = searchInput ? searchInput.value : "";
    if (homeList) renderPostCards(homeList, 7, q);
    if (archiveList) renderPostCards(archiveList, 0, q);
  }

  // 文章/项目搜索输入共用的绑定：URL 只增删 q（可分享直达），URL 同步与重渲染
  // 同批走 120ms 防抖。syncUrl=false（首页项目搜索）只本地过滤——首页 ?q= 已被文章搜索占用
  function bindSearchInput(input, rerender, syncUrl) {
    var timer = null;
    input.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        // URL 同步与重渲染同批防抖：replaceState 涉及 URL 序列化+历史条目改写，
        // 逐键执行在快速打字时是纯浪费；防抖后终态 URL 与分享语义不变
        if (syncUrl) {
          var q = input.value.trim();
          try {
            // 以当前 search 为底只增删 q，保留 theme/festival 等其它参数；全空时不留裸 "?"
            var usp = new URLSearchParams(window.location.search);
            if (q) usp.set("q", q); else usp.delete("q");
            var qs = usp.toString();
            window.history.replaceState(null, "",
              window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
          } catch (e) {}
        }
        rerender();
      }, 120);
    });
  }

  if (searchInput) {
    // 支持 archive.html?q=关键词 直接带词搜索，链接可分享
    var initialQ = new URLSearchParams(window.location.search).get("q") || "";
    if (initialQ) searchInput.value = initialQ;
    bindSearchInput(searchInput, rerenderLists, true);
  }

  rerenderLists();

  /* ---------- 5.5 游戏名单页内搜索（仅 posts/games-i-played.html，页内专属小搜索框）
     输入即列候选（中文名 / 英文名 / 档位·熟练度分组），点候选或回车跳到对应条目并高亮
     闪烁，地址写 #g=<名字>（可分享：别人打开同一链接直接定位并高亮）。索引只在初始化
     时扫一遍 DOM（各档位标题 + 熟练度分组标签 + 全部条目），之后纯字符串比较；候选上限
     12 条、面板自己滚。匹配走 normText()（小写 + 去空白/标点/符号），所以「黑神话悟空」
     「call of duty」「s档」「精通」都能命中。 ---------- */
  (function () {
    var wrap = document.getElementById("game-search");
    if (!wrap) return;
    var input = document.getElementById("game-search-input");
    var panel = document.getElementById("game-search-results");
    var prose = wrap.closest(".prose");
    if (!input || !panel || !prose) return;
    var MAX = 12;
    var items = [], tier = "";

    // 按文档顺序扫一遍：档位标题 → 熟练度分组标签 → 条目（三个选择器逗号并列，
    // querySelectorAll 保证返回文档顺序，所以下面顺手记下的 tier 一定对得上）
    prose.querySelectorAll(".tier-head, .prof-label, ul.game-list > li").forEach(function (el) {
      if (el.classList.contains("tier-head")) {
        var h2 = el.querySelector("h2");
        tier = h2 ? h2.textContent.trim() : "";
        items.push({ el: el, zh: tier, en: "", meta: "档位", group: true });
      } else if (el.classList.contains("prof-label")) {
        items.push({ el: el, zh: el.textContent.trim(), en: "", meta: tier, group: true });
      } else {
        var zh = el.querySelector(".zh"), en = el.querySelector(".en");
        items.push({ el: el, zh: zh ? zh.textContent.trim() : "", en: en ? en.textContent.trim() : "", meta: tier });
      }
    });
    if (!items.length) return;
    // 归一化预存进索引（先例同 KEYS_N 的口径注释）：查询侧只归一化输入，
    // 不再每键击对全部条目重复跑 normText 的正则替换（名单越长打字热路径越省）
    items.forEach(function (it) { it.nzh = normText(it.zh); it.nen = normText(it.en); });

    function metaShort(it) { return it.group && it.meta === "档位" ? "档位" : String(it.meta || "").split("·")[0].trim(); }
    function match(q) {
      var nq = normText(q), out = [];
      if (!nq) return out;
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (it.nzh.indexOf(nq) >= 0 || (it.nen && it.nen.indexOf(nq) >= 0)) out.push(it);
      }
      return out;
    }

    var shown = [], active = -1, flashTimer = null, inputTimer = null, lastFlash = null;
    // 面板当前显示的候选对应哪个查询（trim 后）；"" = 面板已关/未渲染。
    // Enter/↑/↓ 前用它判断结果是否落后于输入（2026-11-22）。
    var lastQ = "";

    function close() {
      // 必须清掉待触发的防抖：否则「输入后 30ms 按 Esc」会让 300ms 后的定时器
      // 把刚关掉的面板又 render 出来（panel.hidden = false），看起来像关不掉
      clearTimeout(inputTimer);
      inputTimer = null;
      panel.hidden = true;
      panel.innerHTML = "";
      shown = []; active = -1;
      lastQ = "";
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }
    function render(q) {
      var t = String(q || "").trim();
      if (!t) { close(); return; }
      // 与 setActive/close 配套：走到这里就要整体重渲染，而两条分支都把 active 置 -1（无任何聚焦项），
      // 先清掉 input 上过期的 aria-activedescendant——否则键盘 ↓ 选中后再改关键词，该属性指向
      // 已删除/已变义的 game-search-opt-N（悬空/错位；同 nav 搜索 20261002c 的修法）
      input.removeAttribute("aria-activedescendant");
      var all = match(t);
      if (!all.length) {
        panel.innerHTML = '<p class="search-empty" role="status" aria-live="polite">没找到这款游戏，换个关键词试试？<br>中文名、英文名、档位（如「精通」「S 档」）都行。</p>';
        panel.hidden = false;
        input.setAttribute("aria-expanded", "true");
        shown = []; active = -1;
        lastQ = t;
        return;
      }
      // 提示里的条数用全量匹配数、展示才截断到 MAX —— 直接拿截断后的长度会谎报（20260909b 的教训）
      var html = '<p class="search-hint" role="status" aria-live="polite">找到 <b>' + all.length + "</b> 条与「" + esc(t) + "」相关</p>";
      html += all.slice(0, MAX).map(function (it, i) {
        return '<div class="game-hit" role="option" id="game-search-opt-' + i + '" aria-selected="false" data-i="' + i + '">' +
          '<span class="gh-zh">' + esc(it.zh) + "</span>" +
          (it.en ? '<span class="gh-en">' + esc(it.en) + "</span>" : "") +
          '<span class="gh-meta">' + esc(metaShort(it)) + "</span></div>";
      }).join("");
      panel.innerHTML = html;
      panel.hidden = false;
      input.setAttribute("aria-expanded", "true");
      shown = all.slice(0, MAX);
      active = -1;
      lastQ = t;
    }
    function setActive(i) {
      var rows = panel.querySelectorAll(".game-hit");
      if (!rows.length) return;
      if (i < 0) i = 0;
      if (i > rows.length - 1) i = rows.length - 1;
      active = i;
      for (var k = 0; k < rows.length; k++) rows[k].setAttribute("aria-selected", k === i ? "true" : "false");
      input.setAttribute("aria-activedescendant", rows[i].id);
      if (rows[i].scrollIntoView) rows[i].scrollIntoView({ block: "nearest" });
    }
    function flash(el) {
      // 2.6s 内连续跳转两个条目时，上一个目标的回收定时器会被下面 clearTimeout 作废、
      // 它的 .game-flash 类就没人摘了（reduced-motion 下降级底色会一直挂着）——
      // 换目标前先把旧目标的类摘掉（20261002e）
      if (lastFlash && lastFlash !== el) lastFlash.classList.remove("game-flash");
      lastFlash = el;
      el.classList.remove("game-flash");
      void el.offsetWidth; // 重排一次让动画能重播（只在用户跳转时走一次，不在逐帧路径上）
      el.classList.add("game-flash");
      if (flashTimer) clearTimeout(flashTimer);
      flashTimer = setTimeout(function () { el.classList.remove("game-flash"); }, 2600);
    }
    function go(it, instant) {
      close();
      it.el.scrollIntoView({ behavior: (reducedMotion || staticMode || instant) ? "auto" : "smooth", block: "center" });
      flash(it.el);
      // 只换 hash、保留 pathname 与 search：裸 "#g=..." 会把 ?theme= / ?static= 等
      // 参数一并抹掉，跳转后的地址再分享就丢了主题（与 5.4 文章搜索的 URL 同步同口径，2026-11-24）
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search + "#g=" + encodeURIComponent(it.zh)); } catch (e) {}
      // 触屏：跳完收键盘（否则软键盘盖住落点）；桌面保留焦点，键盘用户还能接着搜
      try { if (!window.matchMedia("(hover: hover)").matches) input.blur(); } catch (e) {}
    }
    // #g=<名字> 回访：把链接贴给别人也能直接落到同一条（名字精确匹配，取第一条）
    function fromHash(instant) {
      var raw = window.location.hash || "";
      if (raw.indexOf("#g=") !== 0) return;
      var name;
      try { name = decodeURIComponent(raw.slice(3)); } catch (e) { name = raw.slice(3); }
      var nq = normText(name), hit = null;
      if (!nq) return;
      for (var i = 0; i < items.length; i++) { if (normText(items[i].zh) === nq) { hit = items[i]; break; } }
      if (hit) go(hit, instant);
    }

    input.addEventListener("input", function () {
      clearTimeout(inputTimer);
      inputTimer = setTimeout(function () { render(input.value); }, 110);
    });
    input.addEventListener("focus", function () { if (input.value.trim()) render(input.value); });
    /* 把压在 110ms 防抖里的查询立刻渲染（幂等：与已显示的一致就不动）。
       Enter/↑/↓ 之前必须调用，否则按键作用在上一轮 shown 上（快速输入后回车会跳错条目）。 */
    function syncRender() {
      var t = String(input.value || "").trim();
      if (t === lastQ) return;
      clearTimeout(inputTimer);
      inputTimer = null;
      render(input.value);
    }
    input.addEventListener("keydown", function (e) {
      // 输入法组合中不响应：回车是确认候选词、Esc 是取消候选、方向键在候选窗内移动
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Escape") {
        close();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter") syncRender();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (panel.hidden) render(input.value); else setActive(active + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive(active - 1);
      } else if (e.key === "Enter") {
        var it = shown[active >= 0 ? active : 0];
        if (it) { e.preventDefault(); go(it); }
      }
    });
    // 候选行 mousedown 吃掉默认行为：否则输入框 blur 会抢在 click 之前把面板关掉
    panel.addEventListener("mousedown", function (e) { if (e.target.closest(".game-hit")) e.preventDefault(); });
    panel.addEventListener("click", function (e) {
      var row = e.target.closest(".game-hit");
      if (!row) return;
      var it = shown[+row.getAttribute("data-i")];
      if (it) go(it);
    });
    document.addEventListener("click", function (e) { if (!wrap.contains(e.target)) close(); });
    window.addEventListener("hashchange", function () { fromHash(false); });

    // 吸附态标记：把「已经贴在 nav 下方」翻译成 .is-stuck（玻璃底淡入）。
    // 判据用几何、不用 IntersectionObserver——sticky 的 top 是 CSS 里的已知常量（开场读一次
    // 算数），rect.top 贴住它就是吸附中；读到 .prose 末尾、包含块用完被顶走时 rect.bottom
    // 会掉到线下方，于是自动摘掉。
    var stickyTop = parseFloat(getComputedStyle(wrap).top) || 0;
    var stuck = false, stuckTicking = false;
    function updateStuck() {
      stuckTicking = false;
      var r = wrap.getBoundingClientRect();
      var on = r.top <= stickyTop + 0.5 && r.bottom > stickyTop + 0.5;
      if (on === stuck) return;
      stuck = on;
      wrap.classList.toggle("is-stuck", on);
    }
    function onScrollStuck() {
      if (stuckTicking) return;
      stuckTicking = true;
      requestAnimationFrame(updateStuck);
    }
    window.addEventListener("scroll", onScrollStuck, { passive: true });
    window.addEventListener("resize", onScrollStuck, { passive: true });
    // 等一帧再按 hash 落点：字体/侧栏/目录落定后量位置才准
    requestAnimationFrame(function () { fromHash(true); updateStuck(); });
  })();

  /* ---------- 5.6 升学路线能量包（仅 about.html，20261003h）
     一根发光能量条沿「1 号站 → 5 号站」的虚线滑行、循环播放（随路线转向）。不走 SVG dash——
     拉伸 SVG + non-scaling-stroke 下 dash 按屏幕像素算，宽度一变就错位重复；
     这里每帧按 live 圆心坐标（.edu-dot 相对 .edu-path）逐段三次贝塞尔插值
     （控制点在段中线，与虚线丝同构），视口多宽、圆点怎么飘，能量都精确贴合路线。
     能量条压在圆点之下、浮于虚线丝之上（.edu-energy z 0 < .edu-stop z 1，CSS 为准）：滑到站点时
     从球底穿过、交接被球盖住不闪现；与虚线逐点重合地滑完全程，无分段交接。
     prefers-reduced-motion 不播；路线滚出视口只停更新不销毁（IntersectionObserver） ---------- */
  (function () {
    var pathBox = document.querySelector(".edu-path");
    var energy = document.querySelector(".edu-energy");
    if (!pathBox || !energy) return;
    if (REDUCED_MQ.matches) return; // live 判：进入本页时系统刚切到减动效也要停

    var CROSS_MS = 4200;   // 全程滑行时长：4.2s 一圈，速度从容（2.6s 用户嫌快）
    var centers = null;    // 五站圆心（相对 .edu-path 内容盒）
    var visible = false;
    var rafId = 0;         // 在播的 rAF 句柄；滚出视口归零停跑，滚回来由 IO 重新拉起

    // 元素集合全程静态，提到帧循环外只查一次；每帧变的只有位置（getBoundingClientRect 现量）
    var dots = pathBox.querySelectorAll(".edu-dot");
    var road = document.querySelector(".edu-road-wire");
    var wd = document.querySelector(".edu-wire-desk");
    var wm = document.querySelector(".edu-wire-mob");
    // 探针/调试开关：URL 带 ?edu-debug 才把进度/坐标写到 data-* 上（平时每帧省 4 次属性写）
    var EDU_DEBUG = /[?&]edu-debug(?:=1)?(?=&|$)/.test(window.location.search);

    function measure() {
      var pr = pathBox.getBoundingClientRect();
      centers = [];
      dots.forEach(function (d) {
        var r = d.getBoundingClientRect();
        centers.push({ x: r.left - pr.left + r.width / 2, y: r.top - pr.top + r.height / 2 });
      });
      // 虚线丝跟着 live 圆心逐帧重绘（归一化到丝盒 0..100）：圆点飘、窗口变，虚线/能量/圆点
      // 三者永远重合；无 JS / reduced-motion 时回落到 HTML 里的静态 d（y 已按 56px 内容区
      // 精确标定，x 锚点按 ~1000px 宽估算随宽度有小漂移）
      if (!road) return;
      var rb = road.getBoundingClientRect();
      if (!rb.width || !rb.height) return;
      // centers 是相对 .edu-path 的本地坐标——road 的原点也要换算成本地（都减 pr 原点），
      // 否则视口坐标混本地坐标，虚线会整体偏移一个容器内边距
      var rbLeft = rb.left - pr.left, rbTop = rb.top - pr.top;
      var prev = null, d = "";
      for (var k = 0; k < centers.length; k++) {
        var nx = (centers[k].x - rbLeft) / rb.width * 100;
        var ny = (centers[k].y - rbTop) / rb.height * 100;
        if (prev) {
          var pdx = nx - prev.nx;
          d += " C" + (prev.nx + pdx / 3).toFixed(2) + " " + prev.ny.toFixed(2) +
               ", " + (prev.nx + pdx * 2 / 3).toFixed(2) + " " + ny.toFixed(2) +
               ", " + nx.toFixed(2) + " " + ny.toFixed(2);
        } else {
          d = "M" + nx.toFixed(2) + " " + ny.toFixed(2);
        }
        prev = { nx: nx, ny: ny };
      }
      if (wd) wd.setAttribute("d", d);
      if (wm) wm.setAttribute("d", d);
    }

    // 全程进度 t ∈ [0,1] → 屏幕点 + 切向角。控制点口径必须与虚线丝完全一致
    // （P1=(1/3 处,本站 y)、P2=(2/3 处,下站 y)），仿射映射下两条三次贝塞尔才逐点重合
    function pointAt(t) {
      var seg = Math.min(Math.floor(t * (centers.length - 1)), centers.length - 2);
      var u = t * (centers.length - 1) - seg;
      var A = centers[seg], B = centers[seg + 1];
      var dx = B.x - A.x;
      var c1x = A.x + dx / 3, c1y = A.y;
      var c2x = A.x + dx * 2 / 3, c2y = B.y;
      var w0 = (1 - u) * (1 - u) * (1 - u);
      var w1 = 3 * (1 - u) * (1 - u) * u;
      var w2 = 3 * (1 - u) * u * u;
      var w3 = u * u * u;
      // 一阶导 = 能量条朝向（沿虚线方向）
      var vx = 3 * (1 - u) * (1 - u) * (c1x - A.x) + 6 * (1 - u) * u * (c2x - c1x) + 3 * u * u * (B.x - c2x);
      var vy = 3 * (1 - u) * (1 - u) * (c1y - A.y) + 6 * (1 - u) * u * (c2y - c1y) + 3 * u * u * (B.y - c2y);
      return { x: w0 * A.x + w1 * c1x + w2 * c2x + w3 * B.x,
               y: w0 * A.y + w1 * c1y + w2 * c2y + w3 * B.y,
               ang: Math.atan2(vy, vx) };
    }

    var t0 = null;
    function frame(now) {
      if (t0 === null) t0 = now;
      rafId = 0;
      if (visible) {
        measure();   // 圆点带 ±5px 飘动，能量每帧跟着活圆心走才贴合
        var t = ((now - t0) % CROSS_MS) / CROSS_MS;
        var p = pointAt(t);
        energy.style.transform = "translate(" + p.x.toFixed(1) + "px, " + p.y.toFixed(1) + "px) translate(-50%, -50%) rotate(" + p.ang.toFixed(4) + "rad)";
        // 探针/调试用（URL 带 ?edu-debug 才写）：当前进度与坐标/朝向
        if (EDU_DEBUG) {
          energy.dataset.t = t.toFixed(4);
          energy.dataset.x = p.x.toFixed(1);
          energy.dataset.y = p.y.toFixed(1);
          energy.dataset.ang = p.ang.toFixed(4);
        }
        // 循环两端淡入淡出（1 号/5 号球心处），路上全程不透明
        var edge = Math.min(t / 0.08, (1 - t) / 0.08, 1);
        energy.style.opacity = edge;
        rafId = requestAnimationFrame(frame);
      }
      // 滚出视口不再排队下一帧：原来空转排队只是省了绘制，循环本身仍在跑；
      // visible 翻回 true 时由 IO 重新拉起，t0 保留——相位无缝接续。
      // 不再开机即跑：首屏时路线多半在视口外，启动交给 IO 的首次回调
    }

    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        visible = en.isIntersecting;
        if (visible && !rafId) rafId = requestAnimationFrame(frame);
      });
    }, { threshold: 0.05 }).observe(pathBox);
    // 不挂 resize：frame() 每帧都重跑 measure()（可见期自动跟随视口变化），
    // 滚出视口后下次 IO 拉起的首帧也会先量——单独的 resize 监听只会给
    // 屏外元素白做一轮布局读，是全文件唯一没节流的 resize 路径（2026-10-07 删）
  })();

  /* ---------- 8. 项目列表（projects.json 驱动）
         #project-list     首页，只显示前 6 个
         #project-all-list projects.html，显示全部 ---------- */
  /* 项目卡图标库：key ↔ projects.json 的 icon 字段；未命中回落 cube */
  var PROJECT_ICONS = {
    cube: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    gamepad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
    gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>',
    presentation: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>'
  };

  /* relatedPost 项目卡的选择弹窗数据：data-project 标题 → 项目数据。
     key 用标题（projects.json 标题唯一，data-project 与 #p= 锚点同键）。 */
  var PROJ_ACTIONS = {};

  function projectCardHtml(p, i, lvl) {
    // 级别白名单同 postCardHtml：map 直传数组等非 "h2" 一律按 h3 兜底
    if (lvl !== "h2") lvl = "h3";
    var tags = (p.tags || [])
      .map(function (t) {
        return '<span class="tag tag-gray">' + esc(t) + "</span>";
      })
      .join("");
    var pin = p.pinned ? '<span class="pin-badge">置顶</span>' : "";
    var delay = ' style="--d:' + Math.min(i * 0.05, 0.3).toFixed(2) + 's"';
    var icon = PROJECT_ICONS[p.icon] || PROJECT_ICONS.cube;
    // relatedPost 项目卡是 button（点击弹选择框，见 8.5）：button 内容模型=短语内容；
    // 标题降为 span.p-title（样式与 h3 同档，CSS 选择器并在一起），icon/desc/foot 也
    // 降为 span（CSS display 保持原块级/弹性布局）。inner 是 button/a/div 三种卡共用
    // 的一段，span 化对 a/div 同样合法（flow 允许 phrasing），统一改、不分叉。
    var isTrigger = !!(p.relatedPost || (p.modalLinks && p.modalLinks.length));
    var titleTag = isTrigger ? "span" : lvl;
    var inner =
      '<span class="p-icon" aria-hidden="true">' + icon + "</span>" +
      // p-date 必须显式闭合：旧写法靠 </h3> 触发解析器隐式闭合，标题降为 span 后
      // </span> 会被 p-date 吃掉、p-title 永不闭合，desc/foot 全被吞进标题
      // 触发卡是 button（内容模型只允许短语内容，不能放 h3），但标题仍要能被
      // 屏读器的「按标题导航」找到：用 role=heading + aria-level=3 把 span 提升为标题语义，
      // 视觉与 DOM 结构不变、按钮语义也不被破坏（2026-11-22）。
      "<" + titleTag + (isTrigger ? ' class="p-title" role="heading" aria-level="3"' : "") + ">" + esc(p.title) + '<span class="p-date">' + esc(p.date) + pin + "</span>" + "</" + titleTag + ">" +
      '<span class="p-desc">' + esc(p.desc) + "</span>" +
      '<span class="p-foot"><span class="tags">' + tags + '</span><span class="p-link mono">' + esc(p.linkText) + "</span></span>";
    if (isTrigger) {
      PROJ_ACTIONS[p.title] = p;
      return '<button class="project-card reveal" type="button"' + delay + ' data-project="' + esc(p.title) + '" data-project-trigger aria-haspopup="dialog">' + inner + "</button>";
    }
    if (p.href) {
      // href 走 safeHref：白名单外的 scheme 视作「没有链接」，退回不可点的 div
      var href = safeHref(p.href);
      if (href) {
        return '<a class="project-card reveal"' + delay + ' data-project="' + esc(p.title) + '" href="' + esc(href) + '" target="_blank" rel="noopener">' + inner + "</a>";
      }
    }
    return '<div class="project-card reveal"' + delay + ' data-project="' + esc(p.title) + '">' + inner + "</div>";
  }

  // 全局搜索点项目跳过来：projects.html#p=<标题> → 定位到对应卡片并高亮片刻，
  // 让用户在完整卡片里读介绍（下拉浮层里的描述是被截断的）
  var highlightTimer = null;
  // 上一次高亮的卡片：连续两次定位（先落 A 再改到 B）时必须先把 A 的类摘掉——
  // 旧实现只 clearTimeout 不摘类，A 就永久留在 highlight 态（同 5.5 节 game-flash
  // 的 20261002e 修法，同类漏摘）
  var lastHighlightCard = null;
  // 从 #p= 里解出目标标题：定位函数与 hashchange 探针共用同一套解码口径
  //（原先解码头在 highlightProjectFromHash 内部，新增探针若不共用就会分叉）
  function decodeHashTarget() {
    var raw = window.location.hash || "";
    if (raw.indexOf("#p=") !== 0) return "";
    var s = raw.slice(3);
    try { return decodeURIComponent(s); } catch (e) { return s; }
  }
  // 拼出「按标题找卡片」的选择器：CSS.escape 可用时用它，否则退回转义引号与反斜杠
  function projectCardSelector(title) {
    var esc = window.CSS && CSS.escape ? CSS.escape(title) : String(title).replace(/["\\]/g, "\\$&");
    return '.project-card[data-project="' + esc + '"]';
  }
  function highlightProjectFromHash() {
    var target = decodeHashTarget();
    if (!target) return;
    var card = document.querySelector(projectCardSelector(target));
    if (!card) return;
    if (lastHighlightCard && lastHighlightCard !== card) lastHighlightCard.classList.remove("highlight");
    lastHighlightCard = card;
    card.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    card.classList.add("highlight");
    if (highlightTimer) clearTimeout(highlightTimer);
    highlightTimer = setTimeout(function () {
      card.classList.remove("highlight");
      if (lastHighlightCard === card) lastHighlightCard = null;
    }, 2600);
  }

  /* 同文档只改 hash 不会重载页面、renderProjects 也不会再跑，定位高亮就永远不出现。
     补一个 hashchange 监听（2026-10-23 审查发现：此前只有游戏名单页有 hashchange，
     项目页没有）。只在真有项目列表容器的页面注册，其它页零开销；
     判定只看 #p= 前缀，首页的 #posts/#projects/#contact 锚点不受影响。
     时机：卡片由 fetch(projects.json) 异步渲染，hash 可能在渲染完成前就变了
     （慢网 / 用户刚进页面就改地址栏）——那时 querySelector 找不到卡片会直接 return。
     所以先探一次：没有卡片就催一次重渲染，渲染完成钩子里会再调 highlightProjectFromHash。
     首页（#project-list，配额 6）也走这条，但项目可能不在前 6 条里 —— 那种情况
     保持原状（找不到就什么也不做），不为了高亮去改首页配额。 */
  if (document.getElementById("project-list") || document.getElementById("project-all-list")) {
    window.addEventListener("hashchange", function () {
      var target = decodeHashTarget();
      if (!target) return;
      if (document.querySelector(projectCardSelector(target))) {
        highlightProjectFromHash();
      } else {
        rerenderProjectLists(); // 渲染完成钩子里会再调 highlightProjectFromHash
      }
    });
  }

  var loadProjects = makeJsonCache("projects.json");

  function sortProjects(projects) {
    // 置顶优先（组内保持 json 里的书写顺序，稳定排序）；其余按日期倒序，新项目排上面
    return projects.slice().sort(function (a, b) {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      if (!a.pinned) return b.date.localeCompare(a.date);
      return 0;
    });
  }

  /* 项目搜索：title+desc+tags 的小写子串匹配（与 postMatches 同口径） */
  function projectMatches(p, q) {
    var hay = (p.title + " " + p.desc + " " + (p.tags || []).join(" ")).toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  /* renderPostCards 的项目版（首页 6 / 项目页全部）；结果提示写外置 [data-project-hint]，不占网格格子 */
  function renderProjects(container, limit, query) {
    var q = (query || "").trim().toLowerCase();
    loadProjects()
      .then(function (projects) {
        var sorted = sortProjects(projects);
        // 搜索时全库匹配、不限条数；否则按各页配额展示
        var shown = q
          ? sorted.filter(function (p) { return projectMatches(p, q); })
          : limit > 0 ? sorted.slice(0, limit) : sorted;
        // 网格容器里只能放卡片，结果提示 / 空态放外置元素，避免占掉第一个格子
        var hint = document.querySelector("[data-project-hint]");
        if (hint) {
          if (q && !shown.length) {
            hint.hidden = false;
            hint.className = "search-empty";
            hint.setAttribute("role", "status");
            hint.setAttribute("aria-live", "polite");
            hint.textContent = "没有找到相关项目，换个关键词试试？";
          } else if (q) {
            hint.hidden = false;
            hint.className = "search-hint";
            hint.setAttribute("role", "status");
            hint.setAttribute("aria-live", "polite");
            hint.innerHTML = "找到 <b>" + shown.length + "</b> 个与「" + esc(query.trim()) + "」相关的项目";
          } else {
            hint.hidden = true;
            hint.innerHTML = "";
          }
        }
        unwatchReveal(container);
        // 标题级别整列表只算一次（同文章列表：listHeadingLevel 要翻祖先链）
        var lvl = listHeadingLevel(container);
        container.innerHTML = shown.map(function (p, i) { return projectCardHtml(p, i, lvl); }).join("");
        if (q) {
          // 打字过程中的连续重渲染，跳过渐显动画避免闪烁
          container.querySelectorAll(".reveal").forEach(function (el) { markRevealed(el); });
        } else {
          container.querySelectorAll(".reveal").forEach(watchReveal);
          // 带着 #p=<标题> 落地时（全局搜索点项目跳转），定位并高亮对应卡片
          highlightProjectFromHash();
        }
        // 项目总数没超过首页配额时，就不显示「查看全部项目」入口；搜索中也不显示
        var allLink = document.getElementById("all-projects-link");
        if (allLink) allLink.hidden = q ? true : projects.length <= limit;
      })
      .catch(function () {
        unwatchReveal(container);
        container.innerHTML = '<p class="sub">项目列表加载失败，请刷新重试。</p>';
        // 失败时把上一次搜索留下的「找到 N 个」提示一并收掉，别和失败文案同屏（20261002e）
        var hint = document.querySelector("[data-project-hint]");
        if (hint) { hint.hidden = true; hint.innerHTML = ""; }
      });
  }

  var projectList = document.getElementById("project-list");
  var projectAllList = document.getElementById("project-all-list");
  var projectSearchInput = document.getElementById("project-search");

  function rerenderProjectLists() {
    var q = projectSearchInput ? projectSearchInput.value : "";
    if (projectList) renderProjects(projectList, 6, q);
    if (projectAllList) renderProjects(projectAllList, 0, q);
  }

  if (projectSearchInput) {
    // projects.html 上支持 ?q= 直达分享；首页的 ?q= 已被文章搜索占用，项目搜索只做本地过滤
    var isProjectsPage = !!projectAllList;
    var initialProjectQ = isProjectsPage ? (new URLSearchParams(window.location.search).get("q") || "") : "";
    if (initialProjectQ) projectSearchInput.value = initialProjectQ;
    // 防抖/URL 同步规则与文章搜索共用 bindSearchInput（见 5 节），只有 syncUrl 开关不同
    bindSearchInput(projectSearchInput, rerenderProjectLists, isProjectsPage);
  }

  rerenderProjectLists();

  /* ---------- 6.8 宽表格可横滑说明（2026-11-22） ----------
     手机端宽表格靠外层 .table-scroll 横向滚动，但纯视觉上「还能往右拖」没有任何提示，
     屏读器用户更无从得知。这里给每个溢出容器的外层补 aria-label 与 role=group，
     并标 tabindex=0（键盘也能用方向键滚动）。只在内容真的溢出时才标——
     窄表不溢出不加，避免屏读器念一堆无意义的「可左右滑动」。 */
  (function () {
    function markScrollables() {
      var boxes = document.querySelectorAll(".prose .table-scroll");
      for (var i = 0; i < boxes.length; i++) {
        var box = boxes[i];
        if (box.scrollWidth > box.clientWidth + 2) {
          box.setAttribute("role", "group");
          box.setAttribute("aria-label", "表格可左右滑动");
          if (!box.hasAttribute("tabindex")) box.setAttribute("tabindex", "0");
        } else {
          box.removeAttribute("role");
          box.removeAttribute("aria-label");
          box.removeAttribute("tabindex");
        }
      }
    }
    markScrollables();
    // 首次标记时字体 / 图片可能还没到：等它们落位再算一次，否则「字体后到才溢出」
    // 的表会一直漏标（只有 resize 才重算）（2026-11-23）
    window.addEventListener("load", markScrollables);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(markScrollables, function () {});
    }
    // 视口变化会改变是否溢出（旋转屏幕 / 拖窗口）
    var t = null;
    window.addEventListener("resize", function () {
      clearTimeout(t);
      t = setTimeout(markScrollables, 150);
    });
  })();

  /* ---------- 模态焦点循环（2026-11-22） ----------
     inert 已经把背景锁住，但 Tab 走到弹窗内最后一个可聚焦元素后，焦点会落到
     浏览器 chrome / 地址栏再绕回来，读屏与键盘用户会丢失位置。这里显式循环：
     在弹窗内收集可聚焦元素，Tab 到末尾回到第一个、Shift+Tab 到开头跳到最后一个。
     只处理「焦点已在弹窗内」的情形；焦点不在弹窗时由各弹窗自己的初始聚焦负责。 */
  function focusablesIn(root) {
    if (!root) return [];
    var sel = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]),' +
      ' select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.prototype.filter.call(root.querySelectorAll(sel), function (el) {
      if (el.hasAttribute("hidden") || el.closest("[hidden]")) return false;
      var cs = getComputedStyle(el);
      return cs.display !== "none" && cs.visibility !== "hidden";
    });
  }
  // 返回 true 表示已接管这次 Tab（调用方随后 preventDefault）
  function trapTab(root, e) {
    if (e.key !== "Tab" || !root) return false;
    var items = focusablesIn(root);
    if (!items.length) return false;
    var first = items[0], last = items[items.length - 1];
    var active = document.activeElement;
    if (!root.contains(active)) { // 焦点漏出去了：直接拉回
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
      return true;
    }
    if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); return true; }
    if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); return true; }
    return false;
  }

  /* ---------- 模态滚动锁（2026-11-22） ----------
     口令弹窗 / 项目选择弹窗 / 节日弹窗都是 position:fixed;inset:0 的全屏浮层，
     但此前没有锁背景滚动：滚轮、PageDown 或触屏滑动会把底层页面滚走，
     关掉弹窗后阅读位置已经不在原处了。
     做法：锁状态由 DOM 现算（三个弹窗谁开着），任何一方开/关后调一次本函数，
     不维护计数器——计数器一旦漏配对就会永久锁死页面。锁住时给 <html> 挂
     .modal-open（overflow:hidden）+ 写入 --modal-scrollbar-w 补偿滚动条宽度，
     内容不会因为滚动条消失而横跳。搜索下拉不是模态，不锁（见 style.css）。 */
  // 三个模态弹窗是否有一个开着（滚动锁与「Esc 归最上层」共用同一套 DOM 判据）
  function overlayAboveSearch() {
    var km = document.getElementById("key-modal");
    var pm = document.getElementById("proj-modal");
    return !!(km && !km.hidden) || !!(pm && !pm.hidden) || !!document.getElementById("fst-modal");
  }
  function syncModalScrollLock() {
    var root = document.documentElement;
    var anyOpen = overlayAboveSearch();
    if (anyOpen) {
      if (!root.classList.contains("modal-open")) {
        var sbw = window.innerWidth - root.clientWidth;
        root.style.setProperty("--modal-scrollbar-w", Math.max(0, sbw) + "px");
        root.classList.add("modal-open");
      }
    } else if (root.classList.contains("modal-open")) {
      root.classList.remove("modal-open");
      root.style.removeProperty("--modal-scrollbar-w");
    }
  }
  // festival.js 只加载在首页、且排在 main.js 之后，直接复用它（同一套 DOM 判据）
  window.__xhtSyncModalScrollLock = syncModalScrollLock;

  /* ---------- 8.5 项目选择弹窗（relatedPost 项目卡专用） ----------
     带 relatedPost 的项目卡渲染成 button（见 projectCardHtml），点击不再直跳
     外链，而是弹出选择框：「获取资源」（原外链，新标签打开）与「阅读相关文章」。
     弹窗节点在这里按需注入一次，不用改各页 HTML；类名复用 .key-modal 体系，
     三主题遮罩/面板配色与减动效兜底随之自动生效。焦点锁与口令弹窗（4.5 setOpen）
     同一套共享规则：锁 main/nav/footer/skip-link，归还时防御性复查其余浮层。 */
  (function () {
    var modal = null;
    var lastFocus = null;

    var DOWNLOAD_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>';
    var BOOK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>';
    var CLOSE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

    function ensureModal() {
      if (modal) return;
      modal = document.createElement("div");
      modal.className = "key-modal";
      modal.id = "proj-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "proj-modal-title");
      modal.hidden = true;
      modal.innerHTML =
        '<div class="key-modal-backdrop" data-proj-close></div>' +
        '<div class="key-modal-panel" role="document">' +
          '<div class="key-modal-head">' +
            '<span class="key-modal-title" id="proj-modal-title"></span>' +
            '<button class="key-modal-close" type="button" aria-label="关闭" data-proj-close>' + CLOSE_SVG + "</button>" +
          "</div>" +
          '<p class="proj-modal-desc"></p>' +
          '<div class="proj-modal-actions">' +
            '<a class="proj-modal-action" data-act="link" target="_blank" rel="noopener">' +
              '<span class="proj-modal-action-icon" aria-hidden="true">' + DOWNLOAD_SVG + "</span>" +
              '<span class="proj-modal-action-body"><span class="proj-modal-action-title">获取资源</span><span class="proj-modal-action-sub mono"></span></span>' +
            "</a>" +
            '<a class="proj-modal-action" data-act="post">' +
              '<span class="proj-modal-action-icon" aria-hidden="true">' + BOOK_SVG + "</span>" +
              '<span class="proj-modal-action-body"><span class="proj-modal-action-title">阅读相关文章</span><span class="proj-modal-action-sub"></span></span>' +
            "</a>" +
          "</div>" +
        "</div>";
      document.body.appendChild(modal);
      // 遮罩/关闭按钮统一走 [data-proj-close]（同 key-modal 的 data-key-close 模式）
      modal.addEventListener("click", function (e) {
        if (e.target && e.target.closest && e.target.closest("[data-proj-close]")) close();
      });
    }

    // relatedPost 兼容两种写法：字符串（只给 slug，标题回落项目名）或对象 {slug, title}
    // 也接受完全没有 relatedPost 的项目（modalLinks 模式）：此时 rp 为 null，
    // 早期版本在这里裸取 rp.slug 会抛 TypeError，整段 openWith 中断（2026-12-08 修）
    function readRelated(rp, fallbackTitle) {
      if (!rp) return { slug: null, title: fallbackTitle };
      var slug = typeof rp === "string" ? rp : rp.slug;
      return { slug: slug, title: (rp && rp.title) || fallbackTitle };
    }

    /* 自定义链接行（2026-12-08 新增，首个用例：核核工具箱的 GitHub + 微软商店）。
       projects.json 里 modalLinks: [{title, sub, href}] —— 卡片渲染成 button，
       点开按数组逐条渲染成和「获取资源」同款的整行动作。
       为什么不再复用「获取资源 + 阅读相关文章」两行：那条路径要求 relatedPost
       （门禁 16 会校验 slug 必须存在），而这里是一个项目挂多个外部链接、
       没有相关文章，字段语义对不上。
       每次都从模板克隆并重建，避免上一个项目留下的行累积。 */
    var LINK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
    function renderModalLinks(p) {
      var box = modal.querySelector(".proj-modal-actions");
      // 清掉上一轮追加的自定义行（认 data-custom 标记，不碰模板里那两行）
      box.querySelectorAll('[data-custom="1"]').forEach(function (el) { el.remove(); });
      var list = p.modalLinks;
      if (!Array.isArray(list) || !list.length) return [];
      var made = [];
      for (var i = 0; i < list.length; i++) {
        var it = list[i] || {};
        var href = safeHref(it.href);
        if (!href) continue;  // 协议白名单（同卡片口径），坏链接不渲染空行
        var a = document.createElement("a");
        a.className = "proj-modal-action";
        a.setAttribute("data-custom", "1");
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener";
        a.innerHTML =
          '<span class="proj-modal-action-icon" aria-hidden="true">' + LINK_SVG + "</span>" +
          '<span class="proj-modal-action-body"><span class="proj-modal-action-title"></span>' +
          '<span class="proj-modal-action-sub mono"></span></span>';
        a.querySelector(".proj-modal-action-title").textContent = it.title || "打开链接";
        a.querySelector(".proj-modal-action-sub").textContent = it.sub || "";
        box.appendChild(a);
        made.push(a);
      }
      return made;
    }

    function openWith(p, card) {
      ensureModal();
      var rp = readRelated(p.relatedPost, p.title);
      modal.querySelector("#proj-modal-title").textContent = p.title;
      var descEl = modal.querySelector(".proj-modal-desc");
      descEl.textContent = p.desc || "";
      descEl.hidden = !p.desc;
      // 数据边界：relatedPost 数据不全时隐藏对应动作行，不渲染空链——
      // href 缺失不用 "#" 兜底（那会新标签打开当前页锚点），slug 缺失不拼
      // posts/undefined.html；check-site 第 16 道门禁管数据，这里管渲染兜底。
      // href 协议白名单同卡片（safeHref）：白名单外的 scheme 视作缺 href → 动作行隐藏
      var linkHref = safeHref(p.href);
      var actLink = modal.querySelector('.proj-modal-action[data-act="link"]');
      actLink.hidden = !linkHref;
      actLink.href = linkHref || "#";
      actLink.querySelector(".proj-modal-action-sub").textContent = p.linkText || "";
      var actPost = modal.querySelector('.proj-modal-action[data-act="post"]');
      // 文章链接统一走 postHref（siteRoot 兼容文章页子目录与 404 绝对根，同 post-nav 口径）
      var hasSlug = !!(rp.slug && typeof rp.slug === "string");
      actPost.hidden = !hasSlug;
      actPost.href = hasSlug ? postHref(siteRoot(true), rp.slug) : "#";
      actPost.querySelector(".proj-modal-action-sub").textContent = rp.title;

      /* modalLinks 模式（2026-12-08）：自定义链接取代模板那两行——否则会同屏出现
         「获取资源 / 阅读相关文章」与「GitHub 仓库 / 微软商店」四行，语义重复。
         没有 modalLinks 的项目保持原行为不变。 */
      var customRows = renderModalLinks(p);
      if (customRows.length) {
        actLink.hidden = true;
        actPost.hidden = true;
      }

      // Safari 点 button 不移焦点（activeElement 停在 body），回落到被点的卡片，
      // 保证 close() 有处还焦点
      lastFocus = document.activeElement !== document.body ? document.activeElement : (card || document.activeElement);
      modal.hidden = false;
      syncModalScrollLock(); // 锁背景滚动（打开弹窗后滚轮不再滚走页面）
      // 焦点锁四件套与 4.5 key-modal 同款：main/nav/footer/skip-link 全锁，
      // 键盘焦点不会逃出弹窗（免费 focus trap）
      var main = document.querySelector("main");
      var nav = document.querySelector("header.nav");
      var footer = document.querySelector("footer.footer");
      if (main) main.setAttribute("inert", "");
      if (nav) nav.setAttribute("inert", "");
      if (footer) footer.setAttribute("inert", "");
      var skipLink = document.querySelector(".skip-link");
      if (skipLink) skipLink.setAttribute("inert", "");
      requestAnimationFrame(function () {
        if (modal.hidden) return;  // 一帧之内弹窗可能已被关掉
        // 焦点落第一个可见动作（数据边界兜底可能隐藏了某条动作行）
        var actions = modal.querySelectorAll(".proj-modal-action");
        for (var i = 0; i < actions.length; i++) {
          if (!actions[i].hidden) { actions[i].focus({ preventScroll: true }); break; }
        }
      });
    }

    function close() {
      modal.hidden = true;
      syncModalScrollLock(); // 归还背景滚动（若其余模态仍开着则由 DOM 判据继续锁）
      // 归还 inert：此刻其余浮层理论上都没开（它们开着时 main 已 inert，点不到
      // 卡片），仍按 4.5 setOpen(false) 的共享规则防御性复查，避免互踩
      var main = document.querySelector("main");
      var nav = document.querySelector("header.nav");
      var footer = document.querySelector("footer.footer");
      var searchOpen = !!document.querySelector(".nav-links.nav-search-open");
      var keyModalNow = document.getElementById("key-modal");
      var keyOpen = !!keyModalNow && !keyModalNow.hidden;
      // fst-modal 用「节点存在」判开关是跨文件约定：festival close 会 remove 节点
      //（不 hidden 复用），若改实现需同步 syncMainInert / Ctrl+K 守卫 / 本文件
      // 4.5 setOpen(false) 的归还复查共四处
      var fstOpen = !!document.getElementById("fst-modal");
      if (main && !searchOpen && !keyOpen && !fstOpen) main.removeAttribute("inert");
      // 口令弹窗同样锁着 nav/footer/skip-link：还开着就不摘（四方共享口径一致）
      if (nav && !fstOpen && !keyOpen) nav.removeAttribute("inert");
      if (footer && !fstOpen && !keyOpen) footer.removeAttribute("inert");
      var skipLink = document.querySelector(".skip-link");
      if (skipLink && !fstOpen && !keyOpen) skipLink.removeAttribute("inert");
      // 焦点还给触发卡片（无障碍约定；此时 main 已解除 inert，可安全聚焦）
      if (lastFocus && typeof lastFocus.focus === "function") {
        try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
      }
      lastFocus = null;
    }

    // 卡片点击走 document 级委托：列表由 innerHTML 重建，挂容器会随重渲染失效；
    // button 原生响应 Enter/Space，键盘与鼠标同路
    document.addEventListener("click", function (e) {
      if (modal && !modal.hidden) return;  // 弹窗开着时点击属于弹窗自己（遮罩关闭已在节点上绑）
      var card = e.target && e.target.closest && e.target.closest(".project-card[data-project-trigger]");
      if (!card) return;
      var p = PROJ_ACTIONS[card.getAttribute("data-project")];
      if (!p) return;
      e.preventDefault();
      openWith(p, card);
    });
    // Esc 关闭（焦点可能还在卡片或地址栏回焦点，document 级才能接住；同 key-modal 兜底）
    document.addEventListener("keydown", function (e) {
      if (!modal || modal.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      // Tab 在弹窗内循环（2026-11-22），不让焦点绕到浏览器 chrome
      if (trapTab(modal, e)) { /* preventDefault 已在 trapTab 内完成 */ }
    });
  })();

  /* ---------- 9. Giscus 评论（GitHub Discussions，仅文章页） ---------- */
  var GISCUS = {
    repo: "xiaohetaoo/xiaohetaoo.github.io",
    repoId: "R_kgDOUHvnPQ",
    category: "Announcements",
    categoryId: "DIC_kwDOUHvnPc4DEhME"
  };
  /* 站内主题 → giscus 主题的唯一判定（注入与 themechange 两处共用）：
     giscus 只有 dark/light 两档，站内三主题里 light 与 cn-red 都是亮色基底 → light，
     其余（含首访无 data-theme、以及任何未知值）→ dark，与站内暗色默认一致。
     原先两处各写一份且默认值相反（一处未知→dark、一处未知→light），
     虽然 detail.theme 受控不会出现未知值，但口径分叉迟早被新调用点踩到。 */
  function giscusThemeOf(theme) {
    return theme === "light" || theme === "cn-red" ? "light" : "dark";
  }
  var giscusBox = document.getElementById("giscus");
  if (giscusBox) {
    var commentsSection = giscusBox.closest(".comments, .section");
    if (GISCUS.categoryId) {
      /* 加速三件套（20260924a，用户报障「留言板加载太慢」）：
         ① 提前建连：main.js 一跑到就把三个外部域的 DNS/TCP/TLS 做掉。giscus.app 必须带
            crossorigin —— client.js 是以 crossOrigin=anonymous 加载的，握手参数不一致
            等于白连一次。
         ② 触发提前 + eager：原来「距评论区 1200px 才注入」且 iframe 是 lazy（脚本虽早，
            真正去取 widget 仍要等滚到附近）；现在 3000px 就注入，并改 data-loading=eager，
            把整条链（widget 文档 → Next 分包 → discussions API → 头像）挪到用户还在读正文时。
         ③ 骨架 + 兜底：加载期间显示骨架条，12s 等不到 widget 报高、或收到 giscus 的 error
            消息，就给「重试 / 去 GitHub 讨论区」的出口，不再是一片空白（这才是用户看到
            「留言板好像失效了」的真身）。 */
      var preconnect = function (href, cors) {
        var l = document.createElement("link");
        l.rel = "preconnect";
        l.href = href;
        if (cors) l.crossOrigin = "anonymous";
        document.head.appendChild(l);
      };
      preconnect("https://giscus.app", true);
      preconnect("https://avatars.githubusercontent.com", false);
      preconnect("https://github.githubassets.com", false);

      var giscusReady = false, giscusTimer = null, giscusInjected = false;
      var dropSkeleton = function () {
        var el = giscusBox.querySelector(".giscus-skeleton");
        if (el) el.remove();
      };
      var showFallback = function (msg) {
        if (giscusReady || giscusBox.querySelector(".giscus-fallback")) return;
        clearTimeout(giscusTimer);
        dropSkeleton(); // 兜底文案已经把话说清了，骨架条留着只会显得自相矛盾
        giscusBox.insertAdjacentHTML("afterbegin",
          '<div class="giscus-fallback"><p>' + esc(msg) + "</p>" +
          '<p class="giscus-fallback-acts"><button type="button" class="giscus-retry">重试</button>' +
          '<a href="https://github.com/xiaohetaoo/xiaohetaoo.github.io/discussions" target="_blank" rel="noreferrer noopener">去 GitHub 讨论区留言</a></p></div>');
        giscusBox.querySelector(".giscus-retry").addEventListener("click", function () {
          giscusBox.innerHTML = ""; // 连旧 iframe 一起清掉再重注入
          giscusInjected = false;
          giscusReady = false;
          injectGiscus();
        });
      };
      var injectGiscus = function () {
        if (giscusInjected) return;
        giscusInjected = true;
        if (!giscusBox.querySelector(".giscus-skeleton")) {
          giscusBox.insertAdjacentHTML("afterbegin",
            '<div class="giscus-skeleton" aria-hidden="true"><span></span><span></span><span></span></div>');
        }
        var giscusScript = document.createElement("script");
        giscusScript.src = "https://giscus.app/client.js";
        giscusScript.setAttribute("data-repo", GISCUS.repo);
        giscusScript.setAttribute("data-repo-id", GISCUS.repoId);
        giscusScript.setAttribute("data-category", GISCUS.category);
        giscusScript.setAttribute("data-category-id", GISCUS.categoryId);
        giscusScript.setAttribute("data-mapping", "pathname");
        giscusScript.setAttribute("data-strict", "0");
        giscusScript.setAttribute("data-reactions-enabled", "1");
        giscusScript.setAttribute("data-emit-metadata", "0");
        giscusScript.setAttribute("data-input-position", "top");
        // 中国红是亮色基底，评论区同样用 light；首访（无 data-theme）是暗色默认，
        // 必须落 dark——判定要按"是亮色基底才给 light"，不能按"≠dark 给 light"
        giscusScript.setAttribute("data-theme", giscusThemeOf(document.documentElement.getAttribute("data-theme")));
        giscusScript.setAttribute("data-lang", "zh-CN");
        // eager（默认值）：配合上面的 3000px 提前触发，让 widget 在用户读到评论区之前就取回来
        giscusScript.setAttribute("data-loading", "eager");
        giscusScript.crossOrigin = "anonymous";
        giscusScript.async = true;
        giscusBox.appendChild(giscusScript);
        clearTimeout(giscusTimer);
        giscusTimer = setTimeout(function () {
          showFallback("评论区还在加载，多半是网络访问 giscus.app / GitHub 太慢。");
        }, 12000);
      };
      // widget 渲染完会 postMessage 报高度（giscus 客户端就是这么定 iframe 高的）→ 视为就绪；
      // 收到 error 消息则立刻给兜底（配置类问题会走这条）
      window.addEventListener("message", function (e) {
        if (e.origin !== "https://giscus.app" || !e.data || !e.data.giscus) return;
        if (e.data.giscus.error) {
          showFallback("评论区加载失败：" + e.data.giscus.error);
          return;
        }
        giscusReady = true;
        clearTimeout(giscusTimer);
        dropSkeleton();
        // 12s 兜底已经弹出、widget 后来又加载成功了：把兜底文案撤掉，
        // 别让「重试」和「还在加载」压在正常评论区上（超时→迟到的组合）
        var lateFallback = giscusBox.querySelector(".giscus-fallback");
        if (lateFallback) lateFallback.remove();
      });
      // 预渲染副本里先不注入：还没被点开就去取 4 个外部域的资源，白花流量（10 节会预渲染本页）
      var armGiscus = function () {
        if ("IntersectionObserver" in window) {
          var giscusIo = new IntersectionObserver(function (entries) {
            if (entries[0].isIntersecting) {
              giscusIo.disconnect();
              injectGiscus();
            }
          }, { rootMargin: "3000px 0px" });
          giscusIo.observe(giscusBox);
        } else {
          injectGiscus();
        }
      };
      if (document.prerendering) {
        document.addEventListener("prerenderingchange", armGiscus, { once: true });
      } else {
        armGiscus();
      }
      // 评论区跟随站内深浅主题切换（监听主题事件，动画路径下也能拿到切换后的值）。
      // 口径与初始注入共用 giscusThemeOf()：原先这里写的是「≠dark 给 light」，
      // 与注入处的「是亮色基底才给 light」默认值相反，未知/异常值会落到不同主题
      document.addEventListener("themechange", function (ev) {
        var t = giscusThemeOf(ev.detail && ev.detail.theme);
        var frame = document.querySelector("iframe.giscus-frame");
        if (frame && frame.contentWindow) {
          frame.contentWindow.postMessage({ giscus: { setConfig: { theme: t } } }, "https://giscus.app");
        }
      });
    } else if (commentsSection) {
      commentsSection.hidden = true;
    }
  }

  /* ---------- 10. 智能预取（把「点开下一页」的下载挪到还在读当前页的时候）
     四档触发，都不打断当前页：
     ① 空闲预热：首屏稳定后，在 requestIdleCallback 里按「最可能点的下一跳」逐个预热
        （文章页 = 推荐阅读 → 上/下篇；首页/归档 = 文章卡；侧栏 / hero CTA / 导航兜底），
        一次一个，上限 idleLeft（快网 8、慢网 3）
     ② 意图预热：鼠标在站内链接上停 120ms、或触屏按下（pointerdown）就立刻预热目标页
     ③ 滚动停止 1.2s 后再补一轮——用户停手的那一刻正是「马上要点」的时刻
     ④ 投机规则（Chromium 121+）：悬停即 prerender、按下即 prefetch，交给浏览器自己管。
        预渲染会真跑目标页的 JS，点开时是「已经在跑」而不是「刚开始加载」，是最彻底的一档
     守卫：省流量（saveData）/ 2g·slow-2g / ?static=1 / 非 http(s) 一律不做；3g
     算慢网——只预取不预渲染、空闲上限收到 3；同页锚点、外链、
     带 ?q= 的搜索页跳过；同一文档（忽略 #锚点）只预热一次。
     用 <link rel="prefetch"> 而不是 fetch：浏览器按最低优先级排队，不抢当前页带宽，
     失败静默，也不占内存（fetch 会把响应留在内存里直到用完）。
     注：GitHub Pages 对所有文件是 max-age=600 + ETag，所以预取的收益窗口是 10 分钟
     （期内点开 = 零请求，之后 = 一次 304 往返）。 ---------- */
  (function () {
    if (staticMode) return;
    if (location.protocol !== "http:" && location.protocol !== "https:") return;
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn) {
      if (conn.saveData) return; // 用户开了省流量模式：一个字节都别预取
      var et = conn.effectiveType;
      if (et === "slow-2g" || et === "2g") return;
    }
    // 慢网只留「意图驱动」的那部分：3g 下空闲预取收窄到 3、滚动不再补，但**不砍预渲染**——
    // 悬停/按下是明确的点击意图，那点流量本来就要花。只看 effectiveType，不看 downlink
    // （浏览器在没测出真实网速前会报默认值，实测无头 Chromium 就报 3g / 1.35Mbps / 700ms，
    // 按 downlink 判会把「其实不慢」的连接一起降级）。saveData 与 2g·slow-2g 仍是硬守卫。
    var slowNet = !!conn && conn.effectiveType === "3g";
    var idleLeft = slowNet ? 3 : 8;   // ① 空闲预热
    var scrollLeft = slowNet ? 0 : 2; // ③ 滚动停止后额外补的（用户停手 = 强意图信号）
    var seen = Object.create(null);
    var warm = function (href, kind) { // kind: "idle" | "scroll" | "intent"
      if (!href) return false;
      if (kind === "idle" && idleLeft <= 0) return false;
      if (kind === "scroll" && scrollLeft <= 0) return false;
      var u;
      try { u = new URL(href, location.href); } catch (e) { return false; }
      if (u.origin !== location.origin) return false;
      if (u.protocol !== "http:" && u.protocol !== "https:") return false;
      if (u.pathname === location.pathname) return false; // 当前页（含纯锚点）
      if (/[?&]q=/.test(u.search)) return false;         // 搜索结果页不值得预热（[?&] 锚定参数名，别让 ?topic= 这类含 q= 子串的误伤）
      u.hash = "";                                        // 同一文档的不同锚点只预热一次
      if (seen[u.href]) return false;
      seen[u.href] = 1;
      if (kind === "idle") idleLeft--;
      else if (kind === "scroll") scrollLeft--;
      var l = document.createElement("link");
      l.rel = "prefetch";
      l.href = u.href;
      document.head.appendChild(l);
      return true;
    };

    // 按优先级分组扫一遍，一次只取一个（对当前页最礼貌）
    var WARM_SEL = [
      ".related-card[href]", ".post-nav a[href]:not(.ghost)", ".post-card[href]",
      ".side-item[href]", ".hero-cta a[href]", ".nav-links a[href]", ".footer a[href]"
    ];
    var warmPass = function (kind) {
      for (var i = 0; i < WARM_SEL.length; i++) {
        var links = document.querySelectorAll(WARM_SEL[i]);
        for (var j = 0; j < links.length; j++) {
          if (warm(links[j].getAttribute("href"), kind)) return true;
        }
      }
      return false;
    };
    var requestIdle = function (fn) {
      if ("requestIdleCallback" in window) requestIdleCallback(fn, { timeout: 2500 });
      else setTimeout(fn, 900);
    };
    var idleTries = 0;
    var idleWarm = function () {
      if (idleLeft <= 0) return;
      if (warmPass("idle")) { requestIdle(idleWarm); return; }
      // 列表是 fetch(posts.json) 渲染出来的：这一轮还没卡片就再等一轮（最多 4 轮）
      if (++idleTries < 4) setTimeout(function () { requestIdle(idleWarm); }, 800);
    };
    var scrollWarm = function () {
      if (scrollLeft <= 0) return;
      if (warmPass("scroll")) requestIdle(scrollWarm);
    };

    // ④ 投机规则：把「悬停预渲染 / 按下预取」交给浏览器（比逐个挂 <link> 更彻底）。
    //    预渲染会真跑目标页的 JS，所以目标页自己必须认 document.prerendering（见 9 节）。
    //    返回是否成功插入——支持时就不必再挂 ② 的手工悬停预取，免得和 prerender 抢同一页。
    var addSpeculation = function () {
      if (!window.HTMLScriptElement || !HTMLScriptElement.supports ||
          !HTMLScriptElement.supports("speculationrules")) return false;
      if (window.XHT_AT_404) return false; // 404 页服务在任意深度，路径模式会失真
      var rules = {
        prefetch: [{ source: "document", where: { href_matches: "/*" }, eagerness: "conservative" }],
        // 预渲染照给（慢网也一样）：悬停/按下是明确的点击意图，这一页本来就要加载
        prerender: [{ source: "document", where: { href_matches: "/*" }, eagerness: "moderate" }]
      };
      var s = document.createElement("script");
      s.type = "speculationrules";
      s.textContent = JSON.stringify(rules);
      document.head.appendChild(s);
      return true;
    };

    var start = function () {
      // 别等 window.load：giscus 的 iframe 是 eager 的，load 会被第三方资源拖后很多秒
      // 甚至不触发（实测 9s 都没等到），挂在它上面等于永不预热。DOMContentLoaded 足够，
      // 列表晚渲染的情况由上面的重试兜住。
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", function () { requestIdle(idleWarm); });
      } else {
        requestIdle(idleWarm);
      }

      // ② 意图预热：悬停 120ms / 触屏按下（只在浏览器不支持投机规则时挂——支持的话
      //    ④ 已经用「悬停即预渲染」覆盖了同一批链接，两条腿一起跑只会互相抢带宽）
      if (!addSpeculation()) {
        var hoverTimer = null, hovered = null;
        if (fineHover()) {
          document.addEventListener("pointerover", function (e) {
            var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
            if (a === hovered) return;
            hovered = a;
            clearTimeout(hoverTimer);
            if (!a) return;
            hoverTimer = setTimeout(function () { warm(a.href, "intent"); }, 120);
          }, { passive: true });
        }
        document.addEventListener("pointerdown", function (e) {
          var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
          if (a) warm(a.href, "intent");
        }, { passive: true });
      }

      // ③ 滚动停止后再补一轮（滚动中不预取，免得跟当前页的绘制抢带宽）
      var scrollTimer = null;
      window.addEventListener("scroll", function () {
        if (scrollLeft <= 0) return;
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(scrollWarm, 1200);
      }, { passive: true });
    };

    // 被预渲染的副本里先别动手：预取与第三方请求都可能在「没被点开」时白花流量，
    // 真的被点开（prerenderingchange）再照常跑一遍
    if (document.prerendering) {
      document.addEventListener("prerenderingchange", start, { once: true });
    } else {
      start();
    }
  })();

  /* ---------- 8.7 阅读进度条（仅文章页） ---------- */
  // 顶部 2px 蓝线，rAF 节流 + scaleX 走合成层；只挂文章页——archive/projects 的
  // main 也复用 .post-page 做布局，只认它会把进度条注到列表页去
  (function () {
    if (!document.querySelector(".post-page .prose")) return;
    var bar = document.createElement("div");
    bar.className = "reading-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    var ticking = false;
    var update = function () {
      var doc = document.documentElement;
      var h = doc.scrollHeight - doc.clientHeight;
      var p = h > 0 ? (window.scrollY / h) * 100 : 0;
      if (p < 0) p = 0; else if (p > 100) p = 100;
      bar.style.transform = "scaleX(" + (p / 100) + ")";
      ticking = false;
    };
    var onScroll = function () {
      if (!ticking) { requestAnimationFrame(update); ticking = true; }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
  })();

  /* ---------- 7. 文章页侧栏：文章导航 ---------- */
  var sideList = document.getElementById("sidebar-posts");
  if (sideList) {
    loadPosts()
      .then(function (posts) {
        var path = window.location.pathname;
        var root = siteRoot(false); // 口径单点（404 页 siteRoot 返回 ""，postHref 兼容裸根）
        // 侧栏与 post-nav 回填共用同一份排序（原来上下各排一次，纯冗余）
        var sorted = sortPosts(posts);
        sideList.innerHTML = sorted
          .map(function (p) {
            var current = path.indexOf("/" + p.slug + ".html") !== -1;
            return (
              '<a class="side-item' + (current ? " current" : "") + '" href="' + postHref(root, p.slug) + '"' +
                (current ? ' aria-current="page"' : "") + ">" +
                '<span class="d">' + esc(p.date) + "</span>" +
                '<span class="t">' + esc(p.title) + "</span>" +
              "</a>"
            );
          })
          .join("");
        // 列表太长时，让当前篇在侧栏里滚到可见位置（nearest 不会牵动整页滚动）
        var currentItem = sideList.querySelector(".side-item.current");
        if (currentItem && currentItem.scrollIntoView) {
          currentItem.scrollIntoView({ block: "nearest" });
        }
        // post-nav 与侧栏同源：静态 HTML 里的上/下篇是写死的，posts.json 增删或
        // 改日期后会过期（显示顺序≠JSON书写顺序），这里按 sortPosts 结果重算
        // 邻居回填（无上/下篇回填 ghost 态），保证 post-nav 和侧栏永远一个顺序
        var nav = document.querySelector(".post-nav");
        if (nav) {
          var cur = -1;
          sorted.forEach(function (p, i) {
            if (path.indexOf("/" + p.slug + ".html") !== -1) cur = i;
          });
          var syncSlot = function (a, target, ghostText, isNext) {
            if (!a || !a.querySelector(".t")) return;
            if (target) {
              a.className = isNext ? "next" : "";
              a.removeAttribute("aria-hidden");
              a.setAttribute("href", postHref(root, target.slug));
              a.querySelector(".t").textContent = target.title;
            } else {
              a.className = isNext ? "next ghost" : "ghost";
              a.setAttribute("aria-hidden", "true");
              a.setAttribute("href", root + "/index.html#posts");
              a.querySelector(".t").textContent = ghostText;
            }
          };
          if (cur !== -1) {
            syncSlot(nav.querySelector("a:not(.next)"), sorted[cur - 1], "这是最新的一篇", false);
            syncSlot(nav.querySelector("a.next"), sorted[cur + 1], "还没有下一篇", true);
          }
        }
      })
      .catch(function () {
        sideList.innerHTML = '<p class="sub">导航加载失败</p>';
      });
  }

  /* ---------- 7.5 文章页右侧目录（自动收集 h2/h3，滚动联动） ---------- */
  // 仅当 .prose 里存在 ≥2 个章节时才生成目录；单章节太短直接跳过
  (function () {
    var prose = document.querySelector(".prose");
    var sideBar = document.querySelector(".post-sidebar");
    if (!prose || !sideBar) return;
    var headings = prose.querySelectorAll("h2, h3");
    if (headings.length < 2) return;

    // 给缺 id 的标题补一个稳定锚点（不覆盖已有 id，如 exist-error 的 ch-0~ch-31）
    var used = {};
    headings.forEach(function (h, i) {
      if (!h.id) {
        var id = "toc-" + i;
        // 递增后缀兜底（循环内计数器必须变化，否则撞名时会原地死循环）
        var n = 0;
        while (used[id] || document.getElementById(id)) { n += 1; id = "toc-" + i + "-" + n; }
        h.id = id;
      }
      used[h.id] = true;
    });

    // 目录容器放在「全部文章」链接之前
    var sideAll = sideBar.querySelector(".side-all");
    var tocKick = document.createElement("span");
    tocKick.className = "kicker";
    tocKick.textContent = "$ cat outline";
    var tocList = document.createElement("nav");
    tocList.className = "side-toc";
    tocList.setAttribute("aria-label", "文章目录");
    var html = "";
    headings.forEach(function (h) {
      var level = h.tagName === "H3" ? 3 : 2;
      html += '<a class="toc-h lv-' + level + '" href="#' + esc(h.id) + '">' + esc(h.textContent) + "</a>";
    });
    tocList.innerHTML = html;
    if (sideAll && sideAll.parentNode === sideBar) {
      sideBar.insertBefore(tocKick, sideAll);
      sideBar.insertBefore(tocList, sideAll);
    } else {
      sideBar.appendChild(tocKick);
      sideBar.appendChild(tocList);
    }

    // 平滑滚动（CSS scroll-behavior 已默认 smooth；点击时用 preventDefault 接管以便 focus 当前项）
    tocList.addEventListener("click", function (ev) {
      var a = ev.target.closest && ev.target.closest("a.toc-h");
      if (!a) return;
      // Ctrl/Cmd/Shift/Alt 点击是「在新标签/新窗口打开」：必须放行默认行为，
      // 否则链接被 preventDefault 吞掉、新标签打不开（2026-11-22）。
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      if (ev.button !== 0) return; // 中键同理交给浏览器
      var id = a.getAttribute("href").slice(1);
      var target = document.getElementById(id);
      if (!target) return;
      ev.preventDefault();
      target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      // 把焦点送到目标标题：键盘用户点完目录后 Tab 会从这里继续，
      // 屏读器也会朗读该标题（原注释声称会 focus，实际没做，2026-11-22 补）。
      // tabindex="-1" 让它可编程聚焦但不进入 Tab 序列；preventScroll 防止聚焦把刚滚好的位置再推一次。
      try {
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      } catch (e) {}
      // 更新 hash 但不触发额外跳转；保留 search，避免 ?theme= / ?static= 被抹掉
      // （与 5.4 / 5.5 的 URL 写法同口径，2026-11-24）
      try { history.replaceState(null, "", window.location.pathname + window.location.search + "#" + id); } catch (e) {}
    });

    // 滚动联动：当前章节 = 距离视口顶部（0）最近、且 top ≤ 0 的那个 h2/h3
    // （修复了 IO + 65% rootMargin 的两个老问题：
    //   ① 滚到底时所有 h 都在 65% 下方 → 选不到 → 退化到选最后一项，但若 lastRect 还在屏幕下沿就高亮错
    //   ② 滚到中部偏下时，可见区里只有最后一个 h 的底部 → 高亮跳到最后而非当前真正阅读的段
    // 新算法不靠 IO 阈值，对每个 h 算 getBoundingClientRect().top：
    //   - 全部 top > 0（未到第一个 h）：高亮第一个（页面顶端）
    //   - 找到 top ≤ 0 且 |top| 最小（最贴近顶部、已滚过）：高亮它
    //   - 全部 top ≤ 0（已滚过所有 h）：高亮最后一个（页面底端）
    // rAF 节流，scroll 触发
    var tocItems = Array.from(tocList.querySelectorAll(".toc-h"));
    var lastCurrent = null;
    var setCurrent = function (id) {
      if (id === lastCurrent) return;
      lastCurrent = id;
      tocItems.forEach(function (a) {
        if (a.getAttribute("href") === "#" + id) {
          a.classList.add("current");
          // 语义同步（2026-11-22）：当前章节用 aria-current="location" 暴露给屏读器，
          // 不只是视觉高亮；其余项必须摘掉，否则会同时存在多个「当前」
          a.setAttribute("aria-current", "location");
        } else {
          a.classList.remove("current");
          a.removeAttribute("aria-current");
        }
      });
      // 当前项在目录里滚到可见位置（nearest 不会牵动整页滚动）
      var cur = tocList.querySelector(".toc-h.current");
      if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest" });
    };
    var ticking = false;
    var updateToc = function () {
      ticking = false;
      if (!headings.length) return;
      // 阈值：h2/h3 离视口顶 0 最近即为当前；这里把"0"放宽到 NAV 下方一点点（80px），
      // 避免"h 正好贴着 0 但还在 reveal 动画 translateY 偏移"导致短暂选错。
      var THRESHOLD = 80;
      var chosen = headings[0].id; // 默认第一个（页面顶端）
      var bestTop = -Infinity;     // 已滚过线（top ≤ THRESHOLD）的标题里最靠下的 top
      var allPast = true;
      for (var i = 0; i < headings.length; i++) {
        var top = headings[i].getBoundingClientRect().top;
        if (top > THRESHOLD) { allPast = false; break; } // 还有 h 在屏幕下方 → 取已滚过里最靠下的
        if (top > bestTop) { bestTop = top; chosen = headings[i].id; }
      }
      // 全部 h 都已滚过顶部（allPast=true 且完整走完循环）：chosen = 最后一个
      if (allPast) chosen = headings[headings.length - 1].id;
      setCurrent(chosen);
    };
    var onScrollToc = function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(updateToc);
    };
    window.addEventListener("scroll", onScrollToc, { passive: true });
    window.addEventListener("resize", onScrollToc, { passive: true });
    // 初始跑一次（首屏就显示正确高亮）
    updateToc();
  })();

  /* ---------- 7.6 文章页文末「推荐阅读」3 篇（按 tag 相似度） ---------- */
  // 注入位置：.post-nav 之后、.comments 之前
  (function () {
    var postNav = document.querySelector(".post-page .post-nav");
    if (!postNav) return;
    var path = window.location.pathname;
    var root = siteRoot(false); // 口径单点（原来手写 ".."/"."，不认 404 绝对根）
    var currentSlug = (path.match(/\/posts\/([^\/]+)\.html/) || [])[1] || "";
    loadPosts()
      .then(function (posts) {
        var current = posts.find(function (p) { return p.slug === currentSlug; });
        if (!current) return;
        var currentTags = (current.tags || []).map(function (t) { return t.toLowerCase(); });
        var scored = posts
          .filter(function (p) { return p.slug !== currentSlug; })
          .map(function (p) {
            var pt = (p.tags || []).map(function (t) { return t.toLowerCase(); });
            var shared = pt.filter(function (t) { return currentTags.indexOf(t) !== -1; }).length;
            return { p: p, shared: shared };
          });
        // 共享 tag 多 → 排前；同分按日期倒序
        scored.sort(function (a, b) {
          if (b.shared !== a.shared) return b.shared - a.shared;
          return (b.p.date || "").localeCompare(a.p.date || "");
        });
        var top3 = scored.slice(0, 3);
        if (top3.length === 0) return;

        var wrap = document.createElement("section");
        wrap.className = "related";
        wrap.setAttribute("aria-label", "推荐阅读");
        var html = '<div class="related-head"><span class="kicker">$ grep tag:' + esc((current.tags && current.tags[0]) || "") + "</span></div>";
        html += '<div class="related-grid">';
        top3.forEach(function (entry, i) {
          var p = entry.p;
          var tags = (p.tags || []).slice(0, 2).map(function (t) { return '<span class="t">' + esc(t) + "</span>"; }).join("");
          html +=
            '<a class="related-card reveal" href="' + postHref(root, p.slug) + '" style="--d:' + (i * 0.05) + 's">' +
              '<span class="date">' + esc(p.date) + "</span>" +
              "<h2>" + esc(p.title) + "</h2>" +
              (tags ? '<div class="tag-row">' + tags + "</div>" : "") +
            "</a>";
        });
        html += "</div>";
        wrap.innerHTML = html;

        // 插在 post-nav 之后；找不到 .comments 时直接跟在 post-nav 后面
        var anchor = postNav.nextElementSibling;
        if (anchor && (anchor.classList.contains("comments") || anchor.tagName === "SECTION")) {
          postNav.parentNode.insertBefore(wrap, anchor);
        } else {
          postNav.parentNode.appendChild(wrap);
        }
        // 触发 reveal 动画
        wrap.querySelectorAll(".reveal").forEach(watchReveal);
      })
      .catch(function () { /* posts.json 加载失败时静默跳过 */ });
  })();

  /* ---------- 4. 导航滚动高亮 ---------- */
  var sections = ["posts", "projects", "contact"]
    .map(function (id) { return document.getElementById(id); })
    .filter(Boolean);
  /* 滚动高亮的锚链接集合，与上方 sections 的 id 一一对应。
     一次性静态快照：nav-links 的文字链接全站静态书写、从不被 JS 重渲染
     （搜索展开只是 display:none），所以快照永不过期 */
  var navAnchors = document.querySelectorAll(".nav-links a[href^='#']");

  if (sections.length && "IntersectionObserver" in window) {
    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            navAnchors.forEach(function (a) {
              var on = a.getAttribute("href") === "#" + en.target.id;
              a.classList.toggle("active", on);
              // 语义同步（2026-11-22）：高亮项同时标给屏读器。这三项是首页内的
              // 章节锚点，用 "location" 而不是 "page"（后者表示「当前就是这一页」，
              // 而这里始终在首页、只是滚动位置在变）。
              if (on) a.setAttribute("aria-current", "location");
              else a.removeAttribute("aria-current");
            });
          }
        });
      },
      /* 判定带取值依据：上沿收 30%、下沿收 60% —— 章节滚过视口上三分之一才点亮、
         滚到下五分之二以内还保持，让「当前章节」跟阅读位置一致而不是一进视口就跳 */
      { rootMargin: "-30% 0px -60% 0px" }
    );
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* ---------- 11. 导航栏全局搜索（放大镜 → 搜索框，下拉浮层：文章在前、项目在后） ---------- */
  // 数据走 loadPosts() / loadProjects()，匹配复用 postMatches() / projectMatches()。
  // 触发：点放大镜按钮 / Ctrl+K / Cmd+K；关闭：点外部 / Esc / 点击任意链接。
  (function () {
    var wrap = document.getElementById("nav-search");
    if (!wrap) return;
    var btn = wrap.querySelector(".nav-search-btn");
    var input = wrap.querySelector(".nav-search-input");
    var panel = wrap.querySelector(".nav-search-results");
    if (!btn || !input || !panel) return;

    // placeholder 按视口切：≤640 短版（屏窄放不下长文案），>640 保留长版。
    // 断点 MQL 全 IIFE 只建这一份（viewportMq），change 监听也只有一个：
    // 先切 placeholder，再做跨断点清理——原两套 MQL/两套监听合并后状态不会分叉
    var longPH = input.placeholder;  // HTML 默认长版
    var shortPH = "搜索";
    var viewportMq = window.matchMedia("(max-width: 640px)");
    function syncPlaceholder() {
      var isMobile = viewportMq.matches;
      input.placeholder = isMobile ? shortPH : longPH;
      // 同步移动端下拉面板里 mobile input 的 placeholder（旋转屏幕时跟随）
      var mi = panel.querySelector(".nav-search-mobile-input");
      if (mi) mi.placeholder = isMobile ? shortPH : longPH;
    }
    syncPlaceholder();

    // 文章页在 /posts/ 子目录，卡片和项目页 href 要加 ../；404 页用绝对根（见 siteRoot）
    var root = siteRoot(true);
    var MAX_POSTS = 4;
    var MAX_PROJECTS = 3;
    var debounce = null;
    var mobileDebounce = null;  // 移动端下拉面板 mobile input 的防抖 timer
    var mobileCloseTimer = null; // 移动端收回动画结束后的清理定时器（重开时要清掉，防止腰斩下一段收回动画）
    var panelCloseTimer = null;  // 桌面端面板收回动画结束后的隐藏定时器（重开时要清掉并摘 closing）
    var open = false;
    // 面板「此刻真正显示」的结果对应哪个查询（小写）；空串 = 面板内容为空。
    // 用它判断 Enter/↑/↓ 时结果是否已跟上输入，避免作用在上一轮结果上（2026-11-22）。
    var renderedQ = "";
    /* 搜索请求代数（2026-11-22）：每次渲染/关闭都 +1，异步结果回来时先核对代数，
       过期就丢弃。没有它时，慢网下「关闭 → 重开 → 改词」会让旧请求的结果晚到
       并覆盖新结果（面板闪一下旧内容）。 */
    var searchGen = 0;

    // 面板挂到 body：留在 .nav（backdrop-filter）子树里，元素的 VT 快照会被
    // Chromium 跳过，搜索结果的共享元素过渡就飞不起来
    document.body.appendChild(panel);
    // 面板宽度与输入框解耦（2026-11-22）：面板固定 min(540, 视口-24)，
    // 右缘优先对齐输入框右缘，再夹进视口内。原先写 panel.style.width = r.width，
    // 面板被迫跟输入框同宽（641px 视口下 127px），结果卡 256px 宽被截断成横向滚动。
    function positionPanel() {
      var vw = document.documentElement.clientWidth;
      var r = input.getBoundingClientRect();
      var w = Math.min(540, vw - 24);
      // clamp：左缘不得小于 12，也不得把右缘推出视口（vw - w - 12）
      var left = Math.min(Math.max(12, r.right - w), Math.max(12, vw - w - 12));
      panel.style.width = w + "px";
      panel.style.left = left + "px";
      panel.style.right = "auto";
    }
    // 清掉 desktop 留下的 panel inline style（width/left/right），让 ≤640 媒体查询
    // 的 width: 100vw + left: 0 接管。避免从桌面缩到手机后 panel 残留 540px。
    function clearPanelInline() {
      panel.style.width = "";
      panel.style.left = "";
      panel.style.right = "";
    }
    // 跨断点切换：< → > 时清 inline style 让桌面 positionPanel 接管；> → < 时清
    // inline style 让 mobile CSS 接管。避免残留。
    var lastIsMobile = viewportMq.matches;
    // 旧 Safari（<14）的 MediaQueryList 只有 addListener（老 Safari 兼容兜底），
    // 缺了它这里抛 TypeError 会中断整个搜索 IIFE（按钮/快捷键全失效）
    var onMqChange = function () {
      var isMobile = viewportMq.matches;
      syncPlaceholder(); // placeholder 跟断点走的监听并进这一个（原来单独一套 mq 监听）
      if (isMobile !== lastIsMobile) {
        lastIsMobile = isMobile;
        clearPanelInline();
        // 跨断点时面板内容（mobile input 副本/旧结果）和定位方式都跟断点走，
        // 直接关掉最干净，避免"桌面壳装着移动端内容"的错乱状态
        if (open) setOpen(false);
      }
    };
    if (viewportMq.addEventListener) viewportMq.addEventListener("change", onMqChange);
    else if (viewportMq.addListener) viewportMq.addListener(onMqChange);
    // resize 路径 rAF 节流：读 getBoundingClientRect + 写 2 个样式是读写交错，
    // 拖窗时逐事件执行会 layout thrashing——一帧内多次事件合并为一次（同全站
    // scroll 监听的节流模式）。mobile 分支的 clearPanelInline 同样收敛进来
    var panelRaf = 0;
    window.addEventListener("resize", function () {
      if (!open || panelRaf) return;
      panelRaf = requestAnimationFrame(function () {
        panelRaf = 0;
        if (!open) return; // 一帧之内面板可能已被关掉
        if (viewportMq.matches) {
          // mobile 模式：CSS 已用 100vw 撑满，清掉 inline style 让它每次自动重算
          clearPanelInline();
        } else {
          positionPanel();
        }
      });
    });
    function hitArea(target) {
      // 输入框/按钮在 wrap 里，结果面板在 body 下，两处都算"点在搜索上"
      return wrap.contains(target) || panel.contains(target);
    }

    // 下拉里每条结果都是一个可键盘选中的 option（文章卡片复用 postCardHtml，
    // 项目是紧凑单行）；选中态同时同步 aria-selected / aria-activedescendant。
    // 项目不直接跳外链：落到全部项目页定位高亮，介绍在那边是完整的
    function navProjectHtml(p) {
      var icon = PROJECT_ICONS[p.icon] || PROJECT_ICONS.cube;
      var href = root + "projects.html#p=" + encodeURIComponent(p.title);
      return (
        '<a class="nav-project" href="' + href + '">' +
          '<span class="nav-project-icon" aria-hidden="true">' + icon + "</span>" +
          '<span class="nav-project-body"><span class="nav-project-title">' + esc(p.title) + "</span>" +
          '<span class="nav-project-desc">' + esc(p.desc) + "</span></span>" +
          '<span class="nav-project-link mono">' + esc(p.linkText) + "</span>" +
        "</a>"
      );
    }

    // 主内容 inert 锁（免费 focus trap）：开 = 锁 main；关 = 仅当口令弹窗或节日弹窗
    // 都没压着 main 时才摘——它们的焦点锁也压着 main，「开着搜索点钥匙按钮」时
    // 摘了 inert 会破弹窗的焦点锁（20260925a）。桌面/移动两条开合路径共用一份规则
    function syncMainInert() {
      var main = document.querySelector("main");
      var keyModalNow = document.getElementById("key-modal");
      var festivalOpen = !!document.getElementById("fst-modal");
      // 项目选择弹窗（8.5）压着 main 时同样不摘：inert 多方共享，见 4.5 setOpen
      var projModalNow = document.getElementById("proj-modal");
      var projOpen = !!projModalNow && !projModalNow.hidden;
      if (main && !projOpen && (open || ((!keyModalNow || keyModalNow.hidden) && !festivalOpen))) main.toggleAttribute("inert", open);
    }

    function bindOptions() {
      var opts = panel.querySelectorAll(".post-card, .nav-project");
      opts.forEach(function (el, i) {
        el.setAttribute("data-option", "");
        el.setAttribute("role", "option");
        el.id = "nav-search-opt-" + i;
        el.setAttribute("aria-selected", "false");
      });
    }

    function options() {
      return panel.querySelectorAll("[data-option]");
    }

    // 选中态同步：descendantInput 指定 aria-activedescendant 写到哪个输入框
    //（桌面 input / 移动 mobileInput 副本，其余逻辑两分支完全一致）
    function setActive(el, descendantInput) {
      var desc = descendantInput || input;
      options().forEach(function (o) {
        o.classList.toggle("focused", o === el);
        o.setAttribute("aria-selected", o === el ? "true" : "false");
      });
      if (el) {
        desc.setAttribute("aria-activedescendant", el.id);
        el.scrollIntoView({ block: "nearest" });
      } else {
        desc.removeAttribute("aria-activedescendant");
      }
    }

    function setOpen(next) {
      open = !!next;
      var isMobile = viewportMq.matches;
      // 移动端（≤640）走下拉式：跳到独立分支，不污染桌面端
      if (isMobile) {
        setMobileOpen(next);
        return;
      }
      // ===== 公共部分：桌面 + 移动都用 =====
      // 1) ARIA 状态
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      input.setAttribute("aria-expanded", open ? "true" : "false");
      // 恢复 panel 的 listbox 角色（幂等）：移动端会摘走换到 .nav-search-mobile-list 上
      // （见 getMobileList），桌面打开必须还原，否则桌面下拉失去 listbox 语义（20261002b）
      panel.setAttribute("role", "listbox");
      panel.setAttribute("aria-label", "搜索结果");
      // 2) 主内容 inert 锁（共享规则单点维护，见 syncMainInert）
      syncMainInert();
      // 3) nav 让位元素 class（≤640 媒体查询让它们 display:none）
      var nav = wrap.closest("nav");
      if (nav) nav.classList.toggle("nav-search-open", open);
      // ===== 桌面特有部分 =====
      wrap.classList.toggle("open", open);
      if (open) {
        // 重开时取消上一轮未完成的收起动画，移除 closing 让 pop 动画重新播
        if (panelCloseTimer) { clearTimeout(panelCloseTimer); panelCloseTimer = null; }
        panel.classList.remove("closing");
        // 没输入内容前不显示空面板（悬空一个圆角框很怪），打了字由 renderResults 展开
        panel.hidden = input.value.trim() === "";
        positionPanel();
        // 宽度过渡 0.22s 结束后输入框右缘才停稳，再对齐一次
        setTimeout(positionPanel, 250);
        // 下一帧再聚焦，让过渡先跑
        requestAnimationFrame(function () {
          input.focus({ preventScroll: true });
          if (input.value) input.select();
        });
      } else {
        // 关闭即作废在飞的请求（2026-11-22）：慢网下关掉面板后旧请求可能晚到，
        // 不加这一句会把它按「open 还是 true」写进已隐藏的面板
        searchGen++;
        renderedQ = "";
        input.value = "";
        input.removeAttribute("aria-activedescendant");
        // 收回动画：面板淡出上移 0.16s 后再隐藏（期间重开由 open 分支取消）
        panel.classList.add("closing");
        if (panelCloseTimer) clearTimeout(panelCloseTimer);
        panelCloseTimer = setTimeout(function () {
          panelCloseTimer = null;
          panel.classList.remove("closing");
          if (!open) {
            panel.hidden = true;
            panel.innerHTML = "";
          }
        }, 170);
      }
    }

    // 移动端（≤640）下拉式：点放大镜 → 浮层从 nav 下方下拉，含 input 副本 + 实时结果。
    // 原 nav 里的 44px 按钮始终保持，input 仍在 nav 里但被下拉面板覆盖视觉。
    function getMobileList() {
      // results 内容放在 panel 内一个固定的子 div 里，mobile input 永远不删。
      // listbox 角色落在这个子 div 上（20261002b）：panel 若仍是 listbox，combobox
      // 副本就成了自己 aria-controls 的那个 listbox 的子节点（结构不合规）——
      // panel 在移动端降为普通容器，与 list 成为兄弟，option 卡是 list 直接子元素
      var list = panel.querySelector(".nav-search-mobile-list");
      if (!list) {
        list = document.createElement("div");
        list.className = "nav-search-mobile-list";
        list.id = "nav-search-mobile-list";
        list.setAttribute("role", "listbox");
        list.setAttribute("aria-label", "搜索结果");
        panel.appendChild(list);
      }
      return list;
    }
    function setMobileOpen(next) {
      open = !!next;
      // ===== 公共部分：与 setOpen 桌面分支共享 =====
      // 1) ARIA 状态
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      input.setAttribute("aria-expanded", open ? "true" : "false");
      // 移动输入框副本的 aria-expanded 同步：副本随面板建/毁，关闭动画期间还挂在 DOM，
      // 屏读器要读到 false（此前只切桌面 input，20261002a 补齐）
      var mobileInputNow = panel.querySelector(".nav-search-mobile-input");
      if (mobileInputNow) mobileInputNow.setAttribute("aria-expanded", open ? "true" : "false");
      // panel 在移动端降为普通容器（listbox 角色已移到 .nav-search-mobile-list 上，
      // 见 getMobileList；桌面 open 分支会幂等恢复，20261002b）
      panel.removeAttribute("role");
      panel.removeAttribute("aria-label");
      // 2) 主内容 inert 锁（与桌面分支同一坑，共享 syncMainInert）
      syncMainInert();
      // 3) nav 让位元素 class
      var nav = wrap.closest("nav");
      if (nav) nav.classList.toggle("nav-search-open", open);
      // ===== 移动特有部分 =====
      // panel 默认有 hidden 属性会 display:none 盖住动画，先清掉
      panel.hidden = false;
      if (open) {
        // 重开时先清掉上一轮关闭安排的清理定时器，否则快速 关→开→关 会让旧定时器
        // 在新一段收回动画中途把面板 hidden（动画被腰斩）
        if (mobileCloseTimer) { clearTimeout(mobileCloseTimer); mobileCloseTimer = null; }
        // 桌面收回的遗留也一并作废：.closing 类与它的 170ms 隐藏定时器不能动刚打开的
        // 移动面板（跨断点快速 关→开 的竞态；CSS 侧 .closing 已圈进桌面断点双保险）
        if (panelCloseTimer) { clearTimeout(panelCloseTimer); panelCloseTimer = null; }
        panel.classList.remove("closing");
        // 先把 listbox 建出来（2026-12-17 审查补）：mobile input 的 aria-controls 写的是
        // nav-search-mobile-list，此前要等第一次输入才创建，面板刚打开时空查询期间屏读器
        // 指向一个不存在的 id。这里提前建空列表，结构不变、只是让引用始终有效。
        getMobileList();
        // 首次打开时插入 mobile input
        if (!panel.querySelector(".nav-search-mobile-input")) {
          var mobileInput = document.createElement("input");
          mobileInput.type = "search";
          mobileInput.className = "nav-search-mobile-input";
          // placeholder 跟 nav 里的 input 保持一致（nav input 的 placeholder 已被 syncPlaceholder 切过）
          mobileInput.placeholder = input.placeholder;
          mobileInput.autocomplete = "off";
          mobileInput.setAttribute("aria-label", "搜索文章与项目"); // 与桌面 .nav-search-input 同名（20261002a 前是「搜索」，屏读器两个框念两个名）
          // ARIA combobox：与桌面端 nav input 一致，屏读器能识别"输入框 + 列表"模式
          mobileInput.setAttribute("role", "combobox");
          mobileInput.setAttribute("aria-expanded", open ? "true" : "false"); // 副本也要有 combobox 展开态（20261002a，与桌面 input 对齐）
          mobileInput.setAttribute("aria-autocomplete", "list");
          mobileInput.setAttribute("aria-controls", "nav-search-mobile-list"); // 指向真正的 listbox（20261002b 前误指 panel 自身）
          mobileInput.addEventListener("input", function () {
            // 防抖：避免每个键击都 fetch + filter
            clearTimeout(mobileDebounce);
            mobileDebounce = setTimeout(function () {
              renderResultsMobile(mobileInput.value);
            }, 120);
          });
          mobileInput.addEventListener("keydown", function (e) {
            // 输入法组合中不响应（回车=确认候选词、Esc=取消候选、方向键在候选窗内移动）
            if (e.isComposing || e.keyCode === 229) return;
            // Esc 关闭后焦点还放大镜；口令/节日弹窗开着时 nav 处于 inert，focus 会抛错，
            // 与站内 focus 调用同款 try/catch，preventScroll 防页面跳顶
            if (e.key === "Escape") { setOpen(false); try { btn.focus({ preventScroll: true }); } catch (e) {} return; }
            // 结果落后于输入时先 flush，再按落地后的结果执行这次按键（同桌面端口径）
            if ((e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter") &&
                (mobileInput.value || "").trim().toLowerCase() !== renderedQ) {
              e.preventDefault();
              var pendingKey = e.key;
              flushSearch(mobileInput).then(function () {
                var fresh = panel.querySelectorAll("[data-option]");
                if (!fresh.length) return;
                if (pendingKey === "Enter") (panel.querySelector(".focused") || fresh[0]).click();
                else setActive(fresh[0], mobileInput);
              });
              return;
            }
            // ↑↓ 在结果间移动（与桌面端 nav input 行为一致：走同一个 setActive，
            // aria-activedescendant 写到 mobileInput 副本）
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              var opts = panel.querySelectorAll("[data-option]");
              if (!opts.length) return;
              e.preventDefault();
              var current = panel.querySelector(".focused");
              var idx = -1;
              opts.forEach(function (o, i) { if (o === current) idx = i; });
              setActive(
                e.key === "ArrowDown"
                  ? opts[Math.min(idx + 1, opts.length - 1)]
                  : opts[Math.max(idx - 1, 0)],
                mobileInput
              );
              return;
            }
            if (e.key === "Enter") {
              e.preventDefault();
              var focused = panel.querySelector(".focused");
              if (!focused) {
                var cards = panel.querySelectorAll(".post-card, .nav-project");
                focused = cards[0];
              }
              if (focused) focused.click();
            }
          });
          panel.insertBefore(mobileInput, panel.firstChild);
        }
        /* 移动端全屏面板的可见关闭按钮（2026-11-22）：
           原先 ≤640 打开搜索会占满屏、只能点面板空白或按 Esc 关，
           触屏用户没有明确出口。这里在面板顶部右侧放一个 44×44 的关闭按钮，
           点击后关闭并把焦点还给放大镜（与 Esc 同语义）。
           放在移动输入框之后插入（再用 insertBefore 到 firstChild），保证 head 在输入框上方。 */
        if (!panel.querySelector(".nav-search-close")) {
          var mHead = document.createElement("div");
          mHead.className = "nav-search-mobile-head";
          var mClose = document.createElement("button");
          mClose.type = "button";
          mClose.className = "nav-search-close";
          mClose.setAttribute("aria-label", "关闭搜索");
          mClose.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
          mClose.addEventListener("click", function (ev) {
            ev.stopPropagation(); // 面板的「点空白关闭」处理器不再重复处理
            setOpen(false);
            try { btn.focus({ preventScroll: true }); } catch (err) {}
          });
          mHead.appendChild(mClose);
          panel.insertBefore(mHead, panel.firstChild);
        }
        // display:none → 渲染的瞬间 transition 不会启动；先以收起位强制 reflow 拿到
        // 过渡起点，再挂 .open，0.26s 下滑才能真正播出来（移动端已禁用桌面 pop 动画）
        void panel.offsetWidth;
        panel.classList.add("open");
        // 等下拉出现后聚焦 mobile input
        setTimeout(function () {
          var mi = panel.querySelector(".nav-search-mobile-input");
          if (mi && open) mi.focus({ preventScroll: true });
        }, 230);
      } else {
        // 收回动画期间保留内容——同步清空会让面板高度瞬间塌掉，只剩空壳在滑（等于没有收回动画）
        panel.classList.remove("open");
        // 桌面端跨断点拖窗过来时 wrap 上可能残留 .open（导航输入框 600px 展开态）。
        // 移动端不用这个类，不摘的话 nav 里输入框会一直保持展开宽度
        wrap.classList.remove("open");
        // 跨断点关闭也清 nav 输入框（与桌面关闭分支一致），拖窗回桌面重开不带旧词；
        // 清的是 nav 那份 input，移动面板渲染用自带 input 副本，收回动画不受影响
        searchGen++; // 关闭即作废在飞请求（同桌面分支）
        renderedQ = "";
        input.value = "";
        input.removeAttribute("aria-activedescendant");
        if (mobileCloseTimer) clearTimeout(mobileCloseTimer);
        mobileCloseTimer = setTimeout(function () {
          mobileCloseTimer = null;
          if (!open) {
            // 动画播完（0.26s）再清空内容 + hidden（280ms 留缓冲）。
            // 清整个 panel 而不是只清 mobile-list：桌面端渲染的结果直接写在
            // panel 根上，跨断点拖窗关面板后会残留到下次重开；mobile input
            // 不用保，重开时检测不到会自动重建
            panel.innerHTML = "";
            panel.hidden = true;
          }
        }, 280);
      }
    }

    // 移动端下拉面板：点击 input/list/结果卡片之外的位置（即 panel 自身的"空白"
    // 比如 panel 的 padding 区域、两个 list 之间的空隙）时关闭下拉。
    // 桌面端走 document click 监听，hitArea 区分内外。mobile 模式下面板占满屏，
    // 没"外部"可点，所以监听 panel 内的"非交互区域"关闭。
    panel.addEventListener("click", function (e) {
      if (!viewportMq.matches) return;  // 桌面端不参与
      if (!open) return;
      var t = e.target;
      // 点击 mobile input / 关闭按钮 / 提交按钮 / 结果卡片 / 链接 → 不关
      if (t.closest(".nav-search-mobile-input")) return;
      if (t.closest(".post-card")) return;
      if (t.closest(".nav-project")) return;
      if (t.closest(".search-hint")) return;
      if (t.closest(".search-empty")) return; // 「没找到」提示也在列表区内，误触它不该把刚打的词连同面板一起关掉（2026-11-23）
      if (t.closest(".nav-search-label")) return;
      // 其他空白区域：关
      setOpen(false);
    });

    // 桌面/移动共用一套渲染：结果 html 完全同源，差异只有三处 —— 写入目标
    // （panel 自身 vs panel 内的 mobile-list 子 div）、面板开合、渐显跳过
    function renderResultsInto(target, query, isMobile) {
      var q = (query || "").trim().toLowerCase();
      var gen = ++searchGen; // 本次渲染的代数；后续任何新渲染/关闭都会让本次结果过期
      if (!q) {
        target.innerHTML = "";
        renderedQ = "";
        if (!isMobile) {
          panel.hidden = true; // 空查询不显示空面板（移动端面板开合由 setMobileOpen 管）
          input.removeAttribute("aria-activedescendant");
        } else {
          // 与有结果路径的移动清理（20261002c）同源：清空查询时 option 已随 innerHTML 删除，
          // 移动输入副本残留的 aria-activedescendant 会指向已不存在的 id（悬空引用）
          var mi = panel.querySelector(".nav-search-mobile-input");
          if (mi) mi.removeAttribute("aria-activedescendant");
        }
        return Promise.resolve();
      }
      return Promise.all([loadPosts(), loadProjects()])
        .then(function (res) {
          // 过期结果直接丢弃：这次请求发出后用户又改了词或关了面板，
          // 再往下写会把新结果覆盖成旧内容（慢网下最明显）
          if (gen !== searchGen) return;
          // 提示语里的条数用「全库匹配数」，展示才截断到 MAX_*。直接拿 slice 后的长度
          // 会谎报：关键词「高中」实际匹配 12 篇，却显示「找到 4 篇文章」（20260909b 修）
          var postHits = sortPosts(res[0]).filter(function (p) { return postMatches(p, q); });
          var projectHits = sortProjects(res[1]).filter(function (p) { return projectMatches(p, q); });
          var posts = postHits.slice(0, MAX_POSTS);
          var projects = projectHits.slice(0, MAX_PROJECTS);
          if (!open) return; // 浮层已经关掉就不用渲染了
          var html = "";
          if (posts.length || projects.length) {
            html += '<p class="search-hint" role="status" aria-live="polite">找到 <b>' + postHits.length + "</b> 篇文章 · <b>" + projectHits.length + "</b> 个项目与「" + esc(query.trim()) + "」相关</p>";
            if (posts.length) {
              html += '<p class="nav-search-label" role="presentation">$ posts</p>';
              html += posts.map(function (p, i) { return postCardHtml(p, i, root); }).join("");
            }
            if (projects.length) {
              html += '<p class="nav-search-label" role="presentation">$ projects</p>';
              html += projects.map(navProjectHtml).join("");
            }
          } else {
            html = '<p class="search-empty" role="status" aria-live="polite">没有找到相关内容，换个关键词试试？</p>';
          }
          if (isMobile) {
            // 只写 list 子 div，保住里面的 mobile input；渐显由 ≤640 CSS 直显
            target.innerHTML = html;
          } else {
            panel.hidden = false; // 有结果了，展开面板
            // 桌面端没有 mobile input 副本，直接写 panel 自身
            target.innerHTML = html;
            // 实时重渲染：跳过渐显避免闪烁（与 archive.search 一致）
            target.querySelectorAll(".reveal").forEach(function (el) { markRevealed(el); });
            setActive(null);
          }
          bindOptions();
          renderedQ = q; // 面板此刻真正显示的是这个查询的结果（Enter/↑/↓ 的新鲜度判据）
          if (isMobile) {
            // 重渲染后 option id 按索引复用（nav-search-opt-N），移动输入副本上残留的
            // aria-activedescendant 会指向一张并未聚焦的卡片，屏读器播报错位——桌面分支
            // 有 setActive(null) 兜底，移动分支此前缺（20261002c 补齐）。新 option 已由
            // bindOptions 全设 aria-selected=false，这里只需再摘掉任何残留 .focused 类
            var mi = panel.querySelector(".nav-search-mobile-input");
            if (mi) mi.removeAttribute("aria-activedescendant");
            target.querySelectorAll(".focused").forEach(function (o) { o.classList.remove("focused"); });
          }
        })
        .catch(function () {});
    }

    function renderResultsMobile(query) {
      return renderResultsInto(getMobileList(), query, true);
    }

    function renderResults(query) {
      return renderResultsInto(panel, query, false);
    }

    /* 把「已经输入、但还压在 120ms 防抖里」的查询立刻渲染，返回 Promise。
       Enter / ↑ / ↓ 之前必须先走一遍：否则按键作用在上一轮刚渲染的结果上，
       快速输入后立刻回车会跳错条目、↓ 不动（2026-11-22 修）。
       查询与已渲染的一致时直接 resolve，不重复发请求。 */
    function flushSearch(which) {
      var src = which || input;
      var q = (src.value || "").trim().toLowerCase();
      if (q === renderedQ) return Promise.resolve();
      if (which) { clearTimeout(mobileDebounce); mobileDebounce = null; return renderResultsMobile(src.value); }
      clearTimeout(debounce);
      debounce = null;
      return renderResults(src.value);
    }

    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      setOpen(!open);
    });

    input.addEventListener("input", function () {
      var q = input.value;
      clearTimeout(debounce);
      debounce = setTimeout(function () { renderResults(q); }, 120);
    });

    // 上下箭头在结果间移动（文章在前、项目在后），回车跳转选中项
    input.addEventListener("keydown", function (e) {
      // 输入法组合中一律不响应：回车是「确认候选词」、Esc 是「取消候选」、方向键在候选窗里移动，
      // 都不该触发搜索行为（keyCode 229 是部分老浏览器/IME 的组合占位键，同口径兼容）
      if (e.isComposing || e.keyCode === 229) return;
      // Esc 关闭后焦点还放大镜；口令/节日弹窗开着时 nav 处于 inert，focus 会抛错，
      // 与站内 focus 调用同款 try/catch，preventScroll 防页面跳顶（与移动端同款）
      if (e.key === "Escape") { setOpen(false); try { btn.focus({ preventScroll: true }); } catch (e) {} return; }
      if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      // 结果还没跟上当前输入（防抖未触发或请求在飞）：先 flush，落地后再执行这次按键。
      // 否则「输入后 0ms 回车」会作用在空/旧结果上（2026-11-22 实测必失效）。
      if ((input.value || "").trim().toLowerCase() !== renderedQ) {
        e.preventDefault();
        var pendingKey = e.key;
        flushSearch().then(function () {
          var fresh = options();
          if (!fresh.length) return;
          if (pendingKey === "Enter") (panel.querySelector(".focused") || fresh[0]).click();
          else setActive(fresh[0]);
        });
        return;
      }
      var opts = options();
      if (!opts.length) return;
      var current = panel.querySelector(".focused");
      var idx = -1;
      opts.forEach(function (o, i) { if (o === current) idx = i; });
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive(opts[Math.min(idx + 1, opts.length - 1)]);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive(opts[Math.max(idx - 1, 0)]);
      } else if (e.key === "Enter") {
        e.preventDefault();
        // 走点击默认行为：文章卡片会带上共享元素过渡（0.5 段监听接管）
        (current || opts[0]).click();
      }
    });

    // 合并的 document click handler：
    //  1) 点 panel/按钮/input 自身 → 命中 hitArea，return
    //  2) 主题按钮点击 → 不关（切明暗不该收起搜索）
    //  3) 点链接（a[href]）：在 panel 内的链接（结果卡片）只收输入框，panel 保留
    //     用于共享元素过渡；其它链接 → 整层关
    //  4) 其它外部点击 → 关
    document.addEventListener("click", function (e) {
      if (!open) return;
      var t = e.target;
      // 主题按钮不触发关
      if (t.closest && t.closest(".theme-toggle")) return;
      // 点 panel/wrap/input 内部：不关
      if (hitArea(t)) {
        // panel 内的链接：保留 panel 用于共享元素过渡，只清输入
        var a = t.closest && t.closest("a[href]");
        // 修饰键点击 = 新标签打开，本页不再发生共享元素过渡，
        // 直接走完整关闭，避免 main 被 inert 锁死在「半关态」
        if (a && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) { setOpen(false); return; }
        if (a) {
          wrap.classList.remove("open");
          var nav = wrap.closest("nav");
          if (nav) nav.classList.remove("nav-search-open");
          btn.setAttribute("aria-expanded", "false");
          input.setAttribute("aria-expanded", "false");
        }
        return;
      }
      // 外部点击：关整个
      setOpen(false);
    });

    /* Esc 兜底（document 级）：上面两个分支的 Esc 只绑在各自 input 上，焦点一旦不在
       输入框（点了放大镜但 rAF 的 focus 还没落地、或用户点了面板空白处），Esc 就没人接，
       面板会僵在 open 态且 main 保持 inert —— 正文点不动，只能刷新或点空白自救。
       口令弹窗（4.5）与节日弹窗都有 document 级兜底，这里补齐同一口径。
       放在 Ctrl+K 之前：同一个 keydown 事件里先处理关闭，避免再走打开逻辑。 */
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !open) return;
      // 搜索上方还压着弹窗（口令 / 项目 / 节日）时，Esc 归最上层：弹窗自己的 document
      // 兜底会关它，这里不能再把关搜索也算上，否则一次 Esc 两层一起消失（2026-11-23）
      if (overlayAboveSearch()) return;
      // 焦点在输入框时上面两个分支已处理过（会 preventDefault 后 return），
      // 这里只在「事件没被处理」的情况下补刀——重复调用 setOpen(false) 是幂等的
      setOpen(false);
      try { btn.focus({ preventScroll: true }); } catch (err) {}
    });

    // Ctrl+K / Cmd+K 全局快捷键；输入框/富文本编辑中不抢（P1 守卫）
    document.addEventListener("keydown", function (e) {
      if (!(e.ctrlKey || e.metaKey) || (e.key !== "k" && e.key !== "K")) return;
      var t = e.target;
      if (t && t.closest && t.closest("input, textarea, select, [contenteditable]")) return;
      // 口令弹窗打开时键盘属于弹窗（nav 处于 inert，input.focus 无效），
      // 不去拉起藏在弹窗（z 220）后面（z 101）的搜索面板，避免留下半开残态
      var keyModal = document.getElementById("key-modal");
      if (keyModal && !keyModal.hidden) return;
      // 节日弹窗（festival.js）开着时键盘同样属于弹窗：不去拉起藏在它（z 220）后面
      // （z 101）的搜索面板，避免留下半开残态
      if (document.getElementById("fst-modal")) return;
      // 项目选择弹窗（8.5，同为 z 220）开着时同理不拉起
      var projModalNow = document.getElementById("proj-modal");
      if (projModalNow && !projModalNow.hidden) return;
      // 首页开场动画期间（暗纱 z 150 + 星尘 z 151，且 body.inert 锁交互）同理：
      // 此时 input.focus() 被 inert 吞掉，只会留下一层看不见、点不着的半开搜索
      // （2026-11-24 补，与上面三个弹窗守卫同口径）
      if (document.documentElement.classList.contains("intro-pending")) return;
      e.preventDefault();
      setOpen(!open);
    });

    // bfcache 返回恢复：点结果卡片跳走时 panel 是刻意留在渲染树里的（给共享元素
    // 过渡拍快照，见上方 document click 处理器），open 也没复位。带 bfcache 的
    // 浏览器（桌面 Chrome/Edge）返回时会原样恢复这个"外壳已收、浮层还开着"的
    // 半关状态——旧结果浮层叠在页面上。这里整体复位。（morph 标记的同类清理
    // 在文件前部的 pagereveal 处理器里）
    window.addEventListener("pageshow", function (e) {
      if (!e.persisted || !open) return;
      open = false;
      // 作废还在飞的渲染代次与「已渲染查询」：恢复后 panel.innerHTML 已清空，
      // renderedQ 若还留着旧值，再输入同一词会在 120ms 防抖窗口内命中
      // 「q === renderedQ」而跳过重绘——Enter 面对空面板无路可走（2026-11-23）
      searchGen++;
      renderedQ = "";
      clearTimeout(debounce);
      clearTimeout(mobileDebounce);
      wrap.classList.remove("open");
      panel.classList.remove("open");
      panel.hidden = true;
      panel.innerHTML = "";
      clearPanelInline();
      input.value = "";
      input.removeAttribute("aria-activedescendant");
      // 键盘 Enter 跳转时焦点仍留在输入框（程序化 click 不移焦点），bfcache 恢复后
      // 它藏在收起的外壳里：打字进隐形框、Ctrl+K 被自家守卫拦住，必须先摘掉焦点
      input.blur();
      btn.setAttribute("aria-expanded", "false");
      input.setAttribute("aria-expanded", "false");
      var nav = wrap.closest("nav");
      if (nav) nav.classList.remove("nav-search-open");
      // inert 归还走共享规则（open 已复位 false：syncMainInert 只在口令/节日弹窗都
      // 没压着 main 时才摘——bfcache 恢复时它们仍可能开着，原内联规则与它逐条等价）
      syncMainInert();
    });
  })();

  /* ---------- 4.5. 口令彩蛋弹窗 ----------
     设计：点击钥匙按钮 → 弹窗打开 → 输入口令 → 命中输出"冒号后"内容；
     不区分大小写、忽略全部空白与全部标点符号、完全匹配。
     个别口令带 a（action）：命中后不显示文案，而走一段多步流程（当前只有生日页入口）。
     数据明文常量（彩蛋属性 > 加密），存放在源码里被人看到也是预期行为。 */
  (function () {
    // 钥匙弹窗主体：所有 DOM 绑定 / 事件 / 渲染逻辑都在 init() 里。
    // 必须延后到 DOMContentLoaded 后跑：main.js script 同步加载时，HTML
    // 里 key-modal 节点（注入在 </body> 前）还没解析完，getElementById 拿 null。
    // 兜底：如果 main.js 加载时已 DCL，直接跑。
    function init() {
    // K：口令 → V：命中后显示的内容；A：命中后触发的特殊动作（渲染分支见 renderResult）。
    // 匹配时忽略大小写、全部空白与全部标点（「施 瑶涵」「施瑶涵!」「awa~」都能命中）。
    var KEYS = [
      { k: "施瑶涵",         v: "宝贝你好呀awa" },
      { k: "睡一会",         v: "宝贝你好呀awa" },
      { k: "syh",            v: "宝贝你好呀awa" },
      { k: "你该罚",         v: "你该罚！！！" },
      { k: "蔡徐坤",         v: "小黑子！" },
      { k: "cxk",            v: "小黑子！" },
      { k: "平阳中学",        v: "尊师重道，敬业乐群" },
      { k: "平中",           v: "凤山之麓，弦溪之东，抗战时期诞生我平中~" },
      // 特殊口令：不直接出文案，先问称呼，校验通过就带 #name= 进生日页
      { k: "7436474582453",   v: "生日快乐！", a: "birthday" },
      // 「小核桃的礼物」是生日流程的第二个入口口令（母表 2026-10-04 新增），与上面同一条流程
      { k: "小核桃的礼物",     v: "生日快乐！", a: "birthday" },
      // 神秘礼物入口（2026-12-11）：口令就写「神秘礼物」，命中后接着逐一问收件人 →
      // 契约，都过了才带 #open 进 gift.html（页面自己那套三问随之跳过）
      { k: "神秘礼物",         v: "礼物在等你", a: "gift" },
      { k: "7755",            v: "生日快乐！" },
      { k: "小核桃",          v: "找我什么事呀awa" },
      { k: "小核桃哦",        v: "哦？找我什么事呀awa" },
      { k: "小核桃哦哦",      v: "哦哦？！你干嘛~~" },
      { k: "牢核",           v: "你该罚！" },
      { k: "牢核蛋",          v: "你该罚！" },
      { k: "oldriveregg",    v: "你该罚！" },
      { k: "妈咪",            v: "想妈咪了qwq" },
      { k: "杭州电子科技大学",  v: "笃学力行、守正求新" },
      { k: "杭电",            v: "笃学力行、守正求新" },
      { k: "HUD",             v: "笃学力行、守正求新" },
      { k: "awa",             v: "awa" },
      { k: "爱国",            v: "爱国！" },
      { k: "创新",            v: "创新！" },
      { k: "和谐",            v: "和谐！" },
      { k: "大肥鱼",          v: "别吃白饭！" }
    ];

    var btn = document.getElementById("key-toggle");
    var modal = document.getElementById("key-modal");
    if (!btn || !modal) return;  // 老页面没有弹窗节点直接退出（安全）
    var input = document.getElementById("key-modal-input");
    var result = document.getElementById("key-modal-result");
    var submit = document.getElementById("key-modal-submit");
    var lastFocus = null;

    /* ---- 两段多步流程共用一套状态机 ----
       key     ：输口令（初始态）
       name    ：生日流程——问称呼，校验一过直接跳生日页
       giftWho ：神秘礼物流程第 2 步——问收件人（拼音首字母）
       giftOk  ：神秘礼物流程第 3 步——确认契约，输入 1 才放行
       长度提示不再单独占一行：原来这里动态建 .key-modal-hint 写「不超过 5 个字，字母算半个」，
       2026-10-18 用户要求并进输入框 placeholder、文案精简为「不超过 5 个字」，该节点已删。
       顺带：步骤行（key-modal-step「第 2 步 · 共 2 步」）同日按用户要求去掉——
       进度感改由标题联动（口令彩蛋 → 收到口令）+ 问句提权承担。
       2026-12-11：多步流程从「一个 name 态」扩到 giftWho / giftOk 两态，文案集中到 MODE_TEXT，
       避免 setMode 里叠三元表达式。 */
    var MODE = "key";
    var flowGen = 0;   // 换屏代次：关弹窗/复位就 +1，作废还在飞的那次换屏
    var labelEl = modal.querySelector(".key-modal-label");
    var titleEl = document.getElementById("key-modal-title");

    // 每种模式的四处文案 + 输入长度上限；key 态是「口令彩蛋」，其余都是「收到口令」
    var MODE_TEXT = {
      key:     { label: "输入口令", title: "口令彩蛋", submit: "提交口令", ph: "请输入口令",
                 aria: "输入口令", max: 60 },
      name:    { label: "怎么称呼你？", title: "收到口令", submit: "继续", ph: "不超过 5 个字",
                 aria: "输入称呼，不超过 5 个字", max: 16 },
      giftWho: { label: "收件人是谁？", title: "收到口令", submit: "继续", ph: "拼音首字母",
                 aria: "输入收件人姓名的拼音首字母", max: 20 },
      giftOk:  { label: "这是一份契约，你确定吗？", title: "收到口令", submit: "继续", ph: "输入 1 继续，0 终止",
                 aria: "输入 1 继续，输入 0 终止", max: 20 }
    };

    function setMode(m) {
      MODE = m;
      var t = MODE_TEXT[m] || MODE_TEXT.key;
      // 非口令态由 CSS 把标签提权成面板里最大的问句（17px/600/--text-1）
      if (labelEl) {
        labelEl.textContent = t.label;
        labelEl.classList.toggle("is-name", m !== "key");
      }
      /* 标题跟着换：口令态是「口令彩蛋」，其余步骤换成「收到口令」——
         面板最大的那行字必须自己变，否则换屏后视觉上像什么都没发生
         （只改小字标签的旧做法已证明不够，2026-10-11）。 */
      if (titleEl) titleEl.textContent = t.title;
      if (submit) submit.setAttribute("aria-label", t.submit);
      // 各步的 placeholder 兼作提示（生日流程：长度约束；礼物流程：该填什么）
      input.placeholder = t.ph;
      // 可访问名随状态同步：placeholder 只给视觉，朗读名不能跟实际用途脱节（20261001d）
      input.setAttribute("aria-label", t.aria);
      input.maxLength = t.max;
    }
    // 回到初始态并清空：关弹窗、以及打开弹窗时兜底调用
    function resetFlow() {
      flowGen++;                       // 作废可能还在飞的换屏动画
      var body = modal.querySelector(".key-modal-body");
      if (body) body.classList.remove("is-swapping", "is-entering");
      input.value = "";
      setMode("key");
      renderResult("");
    }
    // 真正切到称呼态：换屏动画的中点和「减少动态效果」路径共用这一处
    function applyName() {
      input.value = "";
      result.textContent = "写好之后按回车继续";
      result.setAttribute("data-state", "empty");
      setMode("name");
      try { input.focus({ preventScroll: true }); } catch (e) {}
    }
    // 命中特殊口令：抽屉式换屏——旧表单向上滑出（0.22s），切称呼态后从下滑入（0.28s）。
    // 全程不写「口令正确」，靠「换了一屏」表达推进。系统开了「减少动态效果」就直接切。
    // 命中特殊口令即预热生日页 HTML：用户输称呼的几秒里把文档拉进 HTTP 缓存，
    // 跳转基本零等待。传参走 hash（goBirthday）所以请求 URL 不带 query——
    // 这里的预热响应才能被随后的导航命中（HTTP 缓存按完整 URL 键控）。
    function preloadBirthday() {
      try { fetch(siteRoot(false) + "/birthday.html", { cache: "default" }).catch(function () {}); } catch (e) {}
    }
    // 通用抽屉换屏：startName / startGift 共用。reduced 走直接切，其余先上滑再下滑
    function swapTo(apply) {
      var body = modal.querySelector(".key-modal-body");
      var reduced = REDUCED_MQ.matches; // live 判：开弹窗那一刻的减动效状态
      if (!body || reduced) { apply(); return; }
      var gen = ++flowGen;
      body.classList.add("is-swapping");
      setTimeout(function () {
        if (gen !== flowGen) return;   // 这 0.22s 里弹窗被关了/复位了，放弃这次换屏
        apply();
        body.classList.remove("is-swapping");
        body.classList.add("is-entering");
        setTimeout(function () {
          if (gen === flowGen) body.classList.remove("is-entering");
        }, 300);
      }, 220);
    }
    function startName() {
      preloadBirthday();
      swapTo(applyName);
    }
    // 神秘礼物：预热后切到第 2 步（问收件人）。同走 swapTo，视觉与生日流程一致
    function preloadGift() {
      try { fetch(siteRoot(true) + "gift.html", { cache: "default" }).catch(function () {}); } catch (e) {}
    }
    function applyStep(m, hint) {
      input.value = "";
      result.textContent = hint;
      result.setAttribute("data-state", "empty");
      setMode(m);
      try { input.focus({ preventScroll: true }); } catch (e) {}
    }
    function startGift() {
      preloadGift();
      swapTo(function () { applyStep("giftWho", "口令对了，接着写收件人"); });
    }
    // 三步全过：进 gift.html，用 #open 告诉页面「口令已经走完了」。
    // 相对路径交给 siteRoot（文章页在 /posts/ 下要回上一级）；hash 不参与请求，
    // preloadGift 抓到的缓存能被这次导航直接命中。
    function goGift() {
      var base = typeof siteRoot === "function" ? siteRoot(true) : "";
      window.location.href = base + "gift.html#open";
    }
    // 校验通过：直接跳生日页。称呼放在 hash 里传（#name=）——fragment 不参与 HTTP
    // 请求，startName 里预热的 birthday.html 缓存才能被这次导航命中；?name= 仍被
    // 生日页兼容读取（老链接 / 手改 URL 直达）。相对路径交给 siteRoot（文章页在 /posts/ 下要回上一级）
    function goBirthday(name) {
      var base = typeof siteRoot === "function" ? siteRoot(true) : "";
      window.location.href = base + "birthday.html#name=" + encodeURIComponent(name);
    }

    // 口令侧只在初始化时归一化一次（KEYS_N），之后每次查询只归一化输入、再线性比对。
    var KEYS_N = KEYS.map(function (e) { return { e: e, n: normText(e.k) }; });
    function lookup(raw) {
      var q = normText(raw);
      if (!q) return null;   // 全是标点/空白等于没输入，不算命中
      for (var i = 0; i < KEYS_N.length; i++) {
        if (KEYS_N[i].n === q) return KEYS_N[i].e;
      }
      return null;
    }

    // 「不超过 5 个字，字母算半个」：半角（字母/数字）算 0.5，其余（中文、全角）算 1。
    // 按码点遍历，emoji 这类代理对不会被算成两个字。
    function nameWeight(s) {
      var cs = Array.from(String(s == null ? "" : s));
      var w = 0;
      for (var i = 0; i < cs.length; i++) w += cs[i].codePointAt(0) < 0x2e80 ? 0.5 : 1;
      return w;
    }
    // 清理称呼：去掉控制字符，连续空白压成一个空格，首尾去空格（长度是否合规由调用方判断）
    function cleanName(raw) {
      return String(raw == null ? "" : raw)
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .replace(/\s+/g, " ")
        .trim();
    }

    function renderResult(raw) {
      if (MODE !== "key") return;   // 称呼流程中结果区由各步骤自管，别被口令渲染覆盖
      var q = String(raw || "").trim();
      if (!q) {
        result.textContent = "在上方输入口令，回车查看结果";
        result.setAttribute("data-state", "empty");
        return;
      }
      var hit = lookup(raw);
      if (!hit) {
        result.textContent = "没有匹配的口令";
        result.setAttribute("data-state", "miss");
        return;
      }
      if (hit.a === "birthday") {   // 特殊口令：不显示文案，改走「问称呼 → 生日页」
        startName();
        return;
      }
      if (hit.a === "gift") {       // 神秘礼物：问收件人 → 契约 → gift.html#open
        startGift();
        return;
      }
      result.textContent = hit.v;
      result.setAttribute("data-state", "hit");
    }

    function setOpen(next) {
      var willOpen = !!next;
      var main = document.querySelector("main");
      var nav = document.querySelector("header.nav");
      var footer = document.querySelector("footer.footer");
      if (willOpen) {
        lastFocus = document.activeElement;
        if (MODE !== "key") resetFlow();   // 上次可能是称呼流程中被 Esc 关掉的，打开先复位
        modal.hidden = false;
        syncModalScrollLock(); // 锁背景滚动（滚轮/PageDown 不再滚走底层页面）
        // 背后的 main / nav / footer 全部锁住，键盘焦点不会逃出弹窗（免费 focus trap）
        if (main) main.setAttribute("inert", "");
        if (nav) nav.setAttribute("inert", "");
        if (footer) footer.setAttribute("inert", "");
        // skip-link 在 body 直下（header 之外），不锁的话 Tab 会绕出弹窗（20261002e）
        var skipLink = document.querySelector(".skip-link");
        if (skipLink) skipLink.setAttribute("inert", "");
        btn.setAttribute("aria-expanded", "true");
        // 下一帧聚焦，等动画跑一拍；同一帧里就被关掉（Esc/遮罩连点）的话别把焦点
        // 塞进已经 hidden 的输入框——那会把焦点丢给 body，关窗后的归还也跟着错位
        requestAnimationFrame(function () {
          if (modal.hidden) return;
          input.focus({ preventScroll: true });
          input.select();
        });
        renderResult(input.value);
      } else {
        modal.hidden = true;
        syncModalScrollLock(); // 归还背景滚动（其余模态还开着时由 DOM 判据继续锁）
        // 还锁要看脸色（与节日弹窗关闭同款）：搜索面板或节日弹窗还开着时，main 的
        // inert 归它们管（它们自己的 focus trap 仍需生效）；节日弹窗还压着
        // nav/footer，也不能顺手摘（inert 多方共享，见手册八·52）
        var searchOpen = !!document.querySelector(".nav-links.nav-search-open");
        var fstOpen = !!document.getElementById("fst-modal");
        // 项目选择弹窗（8.5）压着 main/nav/footer/skip-link 时同样不摘：inert
        // 四方共享（搜索/口令/节日/项目弹窗），与 8.5 close() 的清单互为镜像
        var projModalNow = document.getElementById("proj-modal");
        var projOpen = !!projModalNow && !projModalNow.hidden;
        if (main && !searchOpen && !fstOpen && !projOpen) main.removeAttribute("inert");
        if (nav && !fstOpen && !projOpen) nav.removeAttribute("inert");
        if (footer && !fstOpen && !projOpen) footer.removeAttribute("inert");
        // skip-link 的 inert 由「最后一个还开着的弹窗」持有：节日弹窗还开着时它仍压着
        // skip-link，这里不摘（festival close 会按 keyOpen 归还，20261002e）
        var skipLink = document.querySelector(".skip-link");
        if (skipLink && !fstOpen && !projOpen) skipLink.removeAttribute("inert");
        btn.setAttribute("aria-expanded", "false");
        // 清空状态（含称呼流程），避免下次打开残留旧结果
        resetFlow();
        // 把焦点还给触发按钮（无障碍约定；nav 已解除 inert，可安全聚焦）
        if (lastFocus && typeof lastFocus.focus === "function") {
          try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
        } else {
          try { btn.focus({ preventScroll: true }); } catch (e) {}
        }
      }
    }

    btn.addEventListener("click", function () {
      setOpen(modal.hidden);
    });
    // 任何带 [data-key-close] 的元素：背景遮罩、关闭按钮
    modal.addEventListener("click", function (e) {
      var t = e.target;
      if (t && t.closest && t.closest("[data-key-close]")) {
        setOpen(false);
      }
    });
    // 不做实时反馈：input 只更新 value，结果只在按 Enter / 点提交按钮后渲染。
    // （设计要求：必须显式确认才显示结果，避免边输入边闪。）
    // 提交按钮 / 回车都走这里：按当前模式分流（key 渲结果、name 校验称呼、
    // giftWho 校验收件人、giftOk 校验契约；通过即跳转）
    function submitOnce() {
      if (MODE === "giftWho") {
        var who = cleanName(input.value);
        // 与原版一致：拼音首字母 syh（不分大小写，normText 已归一）或中文全名
        if (normText(who) === "syh" || who === "施瑶涵") {
          swapTo(function () { applyStep("giftOk", "这是一份契约，输入 1 继续"); });
        } else {
          result.textContent = who ? "不对哦" : "先写收件人吧~";
          result.setAttribute("data-state", "miss");
          try { input.focus({ preventScroll: true }); } catch (e) {}
        }
        return;
      }
      if (MODE === "giftOk") {
        var ok = normText(input.value);
        if (ok === "1") { goGift(); return; }
        if (ok === "0") {
          // 原版这里是 say「程序终止！」后 stop all：这里显示一拍再复位回口令态
          result.textContent = "程序终止！";
          result.setAttribute("data-state", "miss");
          var gen = flowGen;
          setTimeout(function () { if (gen === flowGen) resetFlow(); }, 900);
          return;
        }
        result.textContent = "输入 1 继续，输入 0 终止";
        result.setAttribute("data-state", "miss");
        try { input.focus({ preventScroll: true }); } catch (e) {}
        return;
      }
      if (MODE === "name") {
        var nm = cleanName(input.value);
        if (!nm) {
          result.textContent = "先写个称呼吧~";
          result.setAttribute("data-state", "miss");
        } else if (nameWeight(nm) > 5) {
          result.textContent = "「" + nm + "」太长了：最多 5 个字，字母算半个";
          result.setAttribute("data-state", "miss");
        } else {
          goBirthday(nm);   // 一过就直接走，不再停一步让你按确认
          return;
        }
        try { input.focus({ preventScroll: true }); } catch (e) {}
        return;
      }
      renderResult(input.value);
      input.focus({ preventScroll: true });
    }
    if (submit) {
      submit.addEventListener("click", function () {
        submitOnce();
      });
    }
    // Enter 键提交（不抢 Shift+Enter / IME 组合键）
    input.addEventListener("keydown", function (e) {
      // keyCode 229：Safari 在 compositionend 之后补发的那次 Enter 仍带 229 而 isComposing 已是
      // false——不拦会把正在组的词当口令提交（与 4.4 移动搜索同一口径，2026-11-23）
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        submitOnce();
      }
    });
    // 弹窗内 Esc 关闭；IME 组字中的 Esc 是「取消候选」，不关弹窗
    modal.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        setOpen(false);
      }
    });
    // 全局兜底：弹窗打开时按 Esc 也关（防止焦点跑到 nav）；Tab 在弹窗内循环（2026-11-22）
    document.addEventListener("keydown", function (e) {
      if (modal.hidden) return;
      if (e.key === "Escape" && !e.isComposing && e.keyCode !== 229) {
        setOpen(false);
        return;
      }
      if (trapTab(modal, e)) { /* preventDefault 已在 trapTab 内完成 */ }
    });
    // 初始占位（并把状态机复位到 key 态）
    resetFlow();
    }
    // 等 DOMContentLoaded 后 modal 节点才被解析到（main.js script 之前只有 key-toggle，
    // key-modal 是在 </body> 前注入的）。如果已 DCL 则直接跑。
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init, { once: true });
    } else {
      init();
    }
  })();

  /* ---------- 12. 页脚年份 ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
