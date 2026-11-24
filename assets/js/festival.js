/* ============================================================
   节日祝福弹窗（festival.js）
   文案来源：《节日祝福弹窗》定稿（2026-09-25 审核通过，逐字一致）。
   外部实现收录版（20260925a），收录时修了三处：
   ① 预渲染守卫：投机规则会把首页设为「悬停即预渲染」（main.js 10 节），
      预渲染副本里不得执行任何逻辑——尤其不能写「看过」标记，否则访客
      还没真进首页，当天的祝福就永远不弹了。与 9/10 节同款守卫。
   ② 等开场动画：首页开场动画期间 body.inert（main.js 6.7），此刻弹窗
      点不到也关不掉、还会和动画叠在一起（实测复现过）。改为等 main.js
      finish 广播的 xht:intro-done 再弹；原「一秒十查 + 6 秒兜底」在弱网下
      会把 6 秒整个烧在「动画还没开播」上，弹窗插进星尘里——20261001c
      实测复现后改事件驱动，12 秒死人开关只防 main.js 半路暴毙。
   ③ 焦点锁：弹窗开着时按口令弹窗同款给 main/nav/footer 挂 inert；
      关闭时同样按规矩还——main 要看搜索/口令弹窗是否开着（它们也可能
      正压着 main），不能无脑摘。
   规则：只在节日当天弹一次；看过就不再弹（localStorage 记 id）。
   id 命名：统一为「名字-年份」后缀（20261002e 用户拍板；mid-autumn-2026 / chuxi-2027 式），
   2031+ 扩表照此命名防撞名。改 id 的代价：旧「看过」标记失配（同节日会再弹一次）、
   旧 ?festival= 预览链接失效——用户已知晓接受。
   预览：?festival=<id> 无视日期和「看过」标记强制弹出，不写标记。
   ?static=1 是全站静态渲染约定（入场动画同款），弹窗一并让路。
   样式自包含（注入 <style>），不改 style.css；配色全部走全站 CSS 变量，
   深色 / 浅色 / cn-red 主题自动跟随，浅色两套主题的阴影单独换暖褐/冷灰。
   ============================================================ */
(function () {
  "use strict";

  /* ---------- 1. 文案数据（date 为核实过的公历日；lunar 只做展示，没有农历说法的留空）
     覆盖到 2030-12-13（2026-09-27 补齐农历三年；2026-10-01 用户拍板再加纪念/爱国类 10 节日，
   固定公历日逐年列全到 2030，无农历换算风险）。已核实的坑：
     2028 闰五月——端午按【前一个五月】算，落 5-28 而非闰五月的 6-24；
     2025–2029 连续五年除夕都是腊月廿九（没有大年三十）；2030 除夕的农历标注不确定，留空走公历眉线。
     新增两字段：tone:"solemn"＝庄重变体（纪念/哀悼日：烛光、素色标题、纯淡入，样式见 3 节 solemn 覆写）；
     eyebrow＝专用眉线字（如「国家公祭日」），缺省仍按农历/公历自动算。 ---------- */
  /* 文案表：同节日的祝福逐年逐字相同，抽成单点（**20261011c 审查批收口**，随「CSS 三族
     token 收口 / 模板 head 注释修复」同批完成）——改一处全五年生效，
     扩 2031+ 时每条少抄一遍全文，也不会出现「改了 2027 忘了 2028」的文案漂移。
     （归属勘误 2026-10-29：原注释写「2026-10-17 审查批」有误，`git log -S "var T = {"` 实测
       首见于 163dc8c，即 20261011c，而非 a7ed7b2 的 20261017b） */
  var T = {
    midAutumn: "中秋快乐！愿你抬头有圆月，低头有月饼，身边有伊人。千里共婵娟，我们云端常相见。",
    nationalDay: "国庆快乐！祝祖国生日快乐，也祝你假期愉快！",
    guangfu: "1945 年 10 月 25 日，台湾光复、重回祖国怀抱。两岸同根，共盼团圆。",
    gongji: "铭记 1937·12·13。缅怀南京大屠杀死难同胞，铭记历史、珍爱和平，吾辈自强。",
    chuxi: "除夕快乐！旧岁将尽，万事翻篇，我们来年再见！",
    chunjie: "新年快乐，所愿皆成。心期不负，万事昌隆。",
    yuanxiao: "元宵快乐！愿你像碗里的汤圆，日子甜甜糯糯，家人团团圆圆，心事都圆圆满满。",
    qingming: "慎终追远，缅怀先人与英烈。春和景明，亦是我们守护的人间。",
    wenchuan: "缅怀汶川大地震遇难同胞。逝者安息，生者奋发；防灾减灾，警钟长鸣。",
    duanwu: "端午安康！愿粽叶包住烦恼，糯米粘住好运，日子「粽」是顺利。",
    party: "建党节快乐！1997 年的今天香港回归，双喜同贺。",
    qiqi: "1937 年 7 月 7 日，卢沟桥的枪声划破夜空，全民族抗战由此开始。山河不屈，吾辈自强。",
    tangshan: "缅怀唐山大地震罹难同胞。灾难压不垮的，是重建家园的人们。",
    army: "建军节快乐！致敬最可爱的人，愿钢铁长城永固，山河无恙。",
    qixi: "七夕快乐，有情人成。孤身跋涉，世予温情。",
    shengli: "1945 年 9 月 3 日，中国人民抗日战争迎来胜利。正义必胜，和平必胜，人民必胜。",
    jiujiuba: "1931 年 9 月 18 日，柳条湖的爆炸声撕裂沈阳的夜。警钟长鸣，吾辈自强。",
    martyrs: "山河已无恙，英魂照汗青。今日之和平，是他们用生命换来的黎明。"
  };
  var FESTIVALS = [
    { id: "mid-autumn-2026", name: "中秋节", lunar: "八月十五", date: "2026-09-25", text: T.midAutumn },
    { id: "national-day-2026", name: "国庆节", lunar: "", date: "2026-10-01", text: T.nationalDay },
    { id: "guangfu-2026", name: "台湾光复纪念日", lunar: "", eyebrow: "铭记十·二五", tone: "solemn", date: "2026-10-25", text: T.guangfu },
    { id: "gongji-2026", name: "国家公祭日", lunar: "", eyebrow: "国家公祭日", tone: "solemn", date: "2026-12-13", text: T.gongji },
    { id: "chuxi-2027", name: "除夕", lunar: "腊月廿九", date: "2027-02-05", text: T.chuxi },
    { id: "chunjie-2027", name: "春节", lunar: "正月初一", date: "2027-02-06", text: T.chunjie },
    { id: "yuanxiao-2027", name: "元宵节", lunar: "正月十五", date: "2027-02-20", text: T.yuanxiao },
    { id: "qingming-2027", name: "清明节", lunar: "", eyebrow: "清明", tone: "solemn", date: "2027-04-05", text: T.qingming },
    { id: "wenchuan-2027", name: "全国防灾减灾日", lunar: "", eyebrow: "铭记五·一二", tone: "solemn", date: "2027-05-12", text: T.wenchuan },
    { id: "duanwu-2027", name: "端午节", lunar: "五月初五", date: "2027-06-09", text: T.duanwu },
    { id: "party-2027", name: "建党节", lunar: "", eyebrow: "七·一", date: "2027-07-01", text: T.party },
    { id: "qiqi-2027", name: "七七事变纪念日", lunar: "", eyebrow: "铭记七七", tone: "solemn", date: "2027-07-07", text: T.qiqi },
    { id: "tangshan-2027", name: "唐山大地震纪念日", lunar: "", eyebrow: "缅怀七·二八", tone: "solemn", date: "2027-07-28", text: T.tangshan },
    { id: "army-2027", name: "建军节", lunar: "", eyebrow: "八·一", date: "2027-08-01", text: T.army },
    { id: "qixi-2027", name: "七夕", lunar: "七月初七", date: "2027-08-08", text: T.qixi },
    { id: "shengli-2027", name: "抗战胜利纪念日", lunar: "", eyebrow: "铭记九·三", tone: "solemn", date: "2027-09-03", text: T.shengli },
    { id: "mid-autumn-2027", name: "中秋节", lunar: "八月十五", date: "2027-09-15", text: T.midAutumn },
    { id: "jiujiuba-2027", name: "九一八纪念日", lunar: "", eyebrow: "勿忘九一八", tone: "solemn", date: "2027-09-18", text: T.jiujiuba },
    { id: "martyrs-2027", name: "烈士纪念日", lunar: "", eyebrow: "致敬英烈", tone: "solemn", date: "2027-09-30", text: T.martyrs },
    { id: "national-day-2027", name: "国庆节", lunar: "", date: "2027-10-01", text: T.nationalDay },
    { id: "guangfu-2027", name: "台湾光复纪念日", lunar: "", eyebrow: "铭记十·二五", tone: "solemn", date: "2027-10-25", text: T.guangfu },
    { id: "gongji-2027", name: "国家公祭日", lunar: "", eyebrow: "国家公祭日", tone: "solemn", date: "2027-12-13", text: T.gongji },
    { id: "chuxi-2028", name: "除夕", lunar: "腊月廿九", date: "2028-01-25", text: T.chuxi },
    { id: "chunjie-2028", name: "春节", lunar: "正月初一", date: "2028-01-26", text: T.chunjie },
    { id: "yuanxiao-2028", name: "元宵节", lunar: "正月十五", date: "2028-02-09", text: T.yuanxiao },
    { id: "qingming-2028", name: "清明节", lunar: "", eyebrow: "清明", tone: "solemn", date: "2028-04-04", text: T.qingming },
    { id: "wenchuan-2028", name: "全国防灾减灾日", lunar: "", eyebrow: "铭记五·一二", tone: "solemn", date: "2028-05-12", text: T.wenchuan },
    { id: "duanwu-2028", name: "端午节", lunar: "五月初五", date: "2028-05-28", text: T.duanwu },
    { id: "party-2028", name: "建党节", lunar: "", eyebrow: "七·一", date: "2028-07-01", text: T.party },
    { id: "qiqi-2028", name: "七七事变纪念日", lunar: "", eyebrow: "铭记七七", tone: "solemn", date: "2028-07-07", text: T.qiqi },
    { id: "tangshan-2028", name: "唐山大地震纪念日", lunar: "", eyebrow: "缅怀七·二八", tone: "solemn", date: "2028-07-28", text: T.tangshan },
    { id: "army-2028", name: "建军节", lunar: "", eyebrow: "八·一", date: "2028-08-01", text: T.army },
    { id: "qixi-2028", name: "七夕", lunar: "七月初七", date: "2028-08-26", text: T.qixi },
    { id: "shengli-2028", name: "抗战胜利纪念日", lunar: "", eyebrow: "铭记九·三", tone: "solemn", date: "2028-09-03", text: T.shengli },
    { id: "jiujiuba-2028", name: "九一八纪念日", lunar: "", eyebrow: "勿忘九一八", tone: "solemn", date: "2028-09-18", text: T.jiujiuba },
    { id: "martyrs-2028", name: "烈士纪念日", lunar: "", eyebrow: "致敬英烈", tone: "solemn", date: "2028-09-30", text: T.martyrs },
    { id: "national-day-2028", name: "国庆节", lunar: "", date: "2028-10-01", text: T.nationalDay },
    { id: "mid-autumn-2028", name: "中秋节", lunar: "八月十五", date: "2028-10-03", text: T.midAutumn },
    { id: "guangfu-2028", name: "台湾光复纪念日", lunar: "", eyebrow: "铭记十·二五", tone: "solemn", date: "2028-10-25", text: T.guangfu },
    { id: "gongji-2028", name: "国家公祭日", lunar: "", eyebrow: "国家公祭日", tone: "solemn", date: "2028-12-13", text: T.gongji },
    { id: "chuxi-2029", name: "除夕", lunar: "腊月廿九", date: "2029-02-12", text: T.chuxi },
    { id: "chunjie-2029", name: "春节", lunar: "正月初一", date: "2029-02-13", text: T.chunjie },
    { id: "yuanxiao-2029", name: "元宵节", lunar: "正月十五", date: "2029-02-27", text: T.yuanxiao },
    { id: "qingming-2029", name: "清明节", lunar: "", eyebrow: "清明", tone: "solemn", date: "2029-04-04", text: T.qingming },
    { id: "wenchuan-2029", name: "全国防灾减灾日", lunar: "", eyebrow: "铭记五·一二", tone: "solemn", date: "2029-05-12", text: T.wenchuan },
    { id: "duanwu-2029", name: "端午节", lunar: "五月初五", date: "2029-06-16", text: T.duanwu },
    { id: "party-2029", name: "建党节", lunar: "", eyebrow: "七·一", date: "2029-07-01", text: T.party },
    { id: "qiqi-2029", name: "七七事变纪念日", lunar: "", eyebrow: "铭记七七", tone: "solemn", date: "2029-07-07", text: T.qiqi },
    { id: "tangshan-2029", name: "唐山大地震纪念日", lunar: "", eyebrow: "缅怀七·二八", tone: "solemn", date: "2029-07-28", text: T.tangshan },
    { id: "army-2029", name: "建军节", lunar: "", eyebrow: "八·一", date: "2029-08-01", text: T.army },
    { id: "qixi-2029", name: "七夕", lunar: "七月初七", date: "2029-08-16", text: T.qixi },
    { id: "shengli-2029", name: "抗战胜利纪念日", lunar: "", eyebrow: "铭记九·三", tone: "solemn", date: "2029-09-03", text: T.shengli },
    { id: "jiujiuba-2029", name: "九一八纪念日", lunar: "", eyebrow: "勿忘九一八", tone: "solemn", date: "2029-09-18", text: T.jiujiuba },
    { id: "mid-autumn-2029", name: "中秋节", lunar: "八月十五", date: "2029-09-22", text: T.midAutumn },
    { id: "martyrs-2029", name: "烈士纪念日", lunar: "", eyebrow: "致敬英烈", tone: "solemn", date: "2029-09-30", text: T.martyrs },
    { id: "national-day-2029", name: "国庆节", lunar: "", date: "2029-10-01", text: T.nationalDay },
    { id: "guangfu-2029", name: "台湾光复纪念日", lunar: "", eyebrow: "铭记十·二五", tone: "solemn", date: "2029-10-25", text: T.guangfu },
    { id: "gongji-2029", name: "国家公祭日", lunar: "", eyebrow: "国家公祭日", tone: "solemn", date: "2029-12-13", text: T.gongji },
    { id: "chuxi-2030", name: "除夕", lunar: "", date: "2030-02-02", text: T.chuxi },
    { id: "chunjie-2030", name: "春节", lunar: "正月初一", date: "2030-02-03", text: T.chunjie },
    { id: "yuanxiao-2030", name: "元宵节", lunar: "正月十五", date: "2030-02-17", text: T.yuanxiao },
    { id: "qingming-2030", name: "清明节", lunar: "", eyebrow: "清明", tone: "solemn", date: "2030-04-05", text: T.qingming },
    { id: "wenchuan-2030", name: "全国防灾减灾日", lunar: "", eyebrow: "铭记五·一二", tone: "solemn", date: "2030-05-12", text: T.wenchuan },
    { id: "duanwu-2030", name: "端午节", lunar: "五月初五", date: "2030-06-05", text: T.duanwu },
    { id: "party-2030", name: "建党节", lunar: "", eyebrow: "七·一", date: "2030-07-01", text: T.party },
    { id: "qiqi-2030", name: "七七事变纪念日", lunar: "", eyebrow: "铭记七七", tone: "solemn", date: "2030-07-07", text: T.qiqi },
    { id: "tangshan-2030", name: "唐山大地震纪念日", lunar: "", eyebrow: "缅怀七·二八", tone: "solemn", date: "2030-07-28", text: T.tangshan },
    { id: "army-2030", name: "建军节", lunar: "", eyebrow: "八·一", date: "2030-08-01", text: T.army },
    { id: "qixi-2030", name: "七夕", lunar: "七月初七", date: "2030-08-05", text: T.qixi },
    { id: "shengli-2030", name: "抗战胜利纪念日", lunar: "", eyebrow: "铭记九·三", tone: "solemn", date: "2030-09-03", text: T.shengli },
    { id: "mid-autumn-2030", name: "中秋节", lunar: "八月十五", date: "2030-09-12", text: T.midAutumn },
    { id: "jiujiuba-2030", name: "九一八纪念日", lunar: "", eyebrow: "勿忘九一八", tone: "solemn", date: "2030-09-18", text: T.jiujiuba },
    { id: "martyrs-2030", name: "烈士纪念日", lunar: "", eyebrow: "致敬英烈", tone: "solemn", date: "2030-09-30", text: T.martyrs },
    { id: "national-day-2030", name: "国庆节", lunar: "", date: "2030-10-01", text: T.nationalDay },
    { id: "guangfu-2030", name: "台湾光复纪念日", lunar: "", eyebrow: "铭记十·二五", tone: "solemn", date: "2030-10-25", text: T.guangfu },
    { id: "gongji-2030", name: "国家公祭日", lunar: "", eyebrow: "国家公祭日", tone: "solemn", date: "2030-12-13", text: T.gongji }

  ];

  var STORE_KEY = "xht-festival-greet"; // 存「最近弹过的节日 id」，换节日自动重新具备弹出资格

  /* ---------- 2. 命中判断 ----------
     用本地时区的年月日拼串比较：访客本地是哪天就算哪天，
     避免 UTC 偏移把晚上的祝福弹到第二天（或提前）。 */
  function todayStr() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
  }

  /* 眉线小字：有农历说法用「农历××」，没有就用当年公历「×月×日」 */
  function eyebrowOf(f) {
    if (f.lunar) return "农历" + f.lunar;
    var parts = f.date.split("-");
    return parseInt(parts[1], 10) + "月" + parseInt(parts[2], 10) + "日";
  }

  function byId(id) {
    for (var i = 0; i < FESTIVALS.length; i++) {
      if (FESTIVALS[i].id === id) return FESTIVALS[i];
    }
    return null;
  }

  function pickFestival(want) {
    /* want：boot 里解析好的 ?festival= 参数值（null = 无预览请求）。
       预览参数的 id 允许小写字母/数字/连字符；id 统一带年份后缀（见文件头命名口径）。
       正则与扫表只在 boot 里做一次，结果经参数传进来（原来 pickFestival/previewId
       各解析各的，同一串参数处理三遍） */
    if (want) return byId(want);
    var today = todayStr();
    for (var j = 0; j < FESTIVALS.length; j++) {
      if (FESTIVALS[j].date === today) return FESTIVALS[j];
    }
    return null;
  }

  /* 预览请求给出的 id：只有「参数里写了一个真实存在的节日 id」才算预览。
     ?festival=（空值）或 ?festival=typo（写错 id）返回 null——否则当天的节日
     会被当成「每次访问都重弹、永不写看过」的强制预览（20261002e）。 */
  function previewId() {
    var want = (location.search.match(/[?&]festival=([a-z0-9-]+)/) || [])[1];
    return want && byId(want) ? want : null;
  }

  function alreadyShown(id) {
    try { return localStorage.getItem(STORE_KEY) === id; } catch (e) { return false; }
  }

  function markShown(id) {
    try { localStorage.setItem(STORE_KEY, id); } catch (e) { /* 隐私模式等：弹就弹了，不记 */ }
  }

  /* ---------- 3. 样式 ----------
     居中构图：眉线小字 → 渐变大标题 → 细分隔线 → 祝福正文；
     顶部用柔光晕替代硬渐变条，标题渐变沿用全站 hero 的三色套路。
     阴影分主题：深色用黑影，浅色/中国红换成各自深色低透明度（同 style.css 卡片做法）。 */
  var CSS =
    /* 居中交给 .fst-panel 的 margin:auto（2026-11-23，同 style.css .key-modal 的改法）：
       flex 的 align/justify:center 在面板高过容器时上下对称溢出，顶部那截滚不到 */
    ".fst-modal{position:fixed;inset:0;z-index:var(--z-modal);display:flex;" +
    "padding:16px;overflow-y:auto;overscroll-behavior:contain}" +
    ".fst-modal[hidden]{display:none}" +
    /* 蒙层三主题恒为深黑（浅色/cn-red 也不变浅）：节日祝福是全屏仪式感弹窗，深蒙层
       更聚焦，庄重款还特意加深——有意与 key-modal 的浅底蒙层口径不同（20261002e 拍板保留） */
    /* 蒙层用 fixed（2026-11-24，同 style.css .key-modal-backdrop）：.fst-modal 自己可滚，
       absolute 蒙层会随内容滚走，面板高过视口时底部露出一条没压暗的原始页面 */
    ".fst-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.55);" +
    "backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);cursor:pointer;" +
    "animation:fst-fade .2s var(--ease-out) both}" +
    ".fst-panel{position:relative;isolation:isolate;width:100%;max-width:400px;margin:auto;background:var(--bg-panel);" +
    "border:1px solid var(--border-strong);border-radius:var(--radius-lg);" +
    "padding:34px 30px 28px;text-align:center;overflow:hidden;" +
    "box-shadow:0 24px 70px rgba(0,0,0,.5),0 4px 14px rgba(0,0,0,.28);" +
    "animation:fst-pop .42s var(--ease-spring) both}" +
    ":root[data-theme='light'] .fst-panel{box-shadow:0 18px 50px rgba(16,24,40,.16),0 4px 12px rgba(16,24,40,.08)}" +
    ":root[data-theme='cn-red'] .fst-panel{box-shadow:0 18px 50px rgba(90,30,20,.16),0 4px 12px rgba(90,30,20,.08)}" +
    ".fst-halo{position:absolute;top:-96px;left:50%;transform:translateX(-50%);z-index:-1;" +
    "width:320px;height:200px;border-radius:50%;pointer-events:none;" +
    "background:radial-gradient(closest-side,var(--accent-dim),transparent 72%)}" +
    ".fst-close{position:absolute;top:14px;right:14px;width:30px;height:30px;display:flex;" +
    "align-items:center;justify-content:center;border:1px solid var(--border);border-radius:var(--radius-pill);" +
    "background:none;color:var(--text-3);cursor:pointer;transition:color .15s,border-color .15s,background .15s}" +
    ".fst-close:hover{color:var(--text-1);border-color:var(--border-strong);background:var(--bg-panel-2)}" +
    ".fst-close:focus-visible{outline:2px solid var(--accent);outline-offset:2px}" +
    ".fst-eyebrow{font-size:11px;letter-spacing:.34em;padding-left:.34em;color:var(--text-3)}" +
    ".fst-title{margin:10px 0 0;font-size:30px;font-weight:700;line-height:1.25;letter-spacing:.1em;" +
    "color:var(--text-strong)}" +
    "@supports ((-webkit-background-clip:text) or (background-clip:text)){" +
    ".fst-title{background:linear-gradient(115deg,var(--grad-start),var(--accent-bright) 62%,var(--glow-hi));" +
    "-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}}" +
    ".fst-rule{width:30px;height:2px;margin:16px auto 14px;border-radius:1px;" +
    "background:linear-gradient(90deg,var(--grad-start),var(--accent))}" +
    ".fst-text{margin:0;font-size:16px;line-height:2.05;color:var(--text-1);text-wrap:pretty}" +
    /* 庄重变体（tone:"solemn"，纪念/哀悼类）：撤金辉换烛光、标题去渐变改素色、
       弹出改纯淡入、蒙层加深；机制（等开场/每访客每年一次/预览/关闭）与庆祝款全同。 */
    ".fst-modal.solemn .fst-backdrop{background:rgba(0,0,0,.66)}" +
    ".fst-modal.solemn .fst-panel{animation:fst-fade .34s var(--ease-out) both}" +
    ".fst-modal.solemn .fst-halo{background:radial-gradient(closest-side,rgba(255,214,150,.22),transparent 70%)}" +
    ".fst-modal.solemn .fst-title{background:none;-webkit-background-clip:border-box;background-clip:border-box;-webkit-text-fill-color:currentColor;color:var(--text-1)}" +
    ".fst-modal.solemn .fst-rule{background:var(--border-strong)}" +
    "@keyframes fst-fade{from{opacity:0}to{opacity:1}}" +
    "@keyframes fst-pop{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}" +
    "@media (max-width:510px){.fst-modal{padding:12px}.fst-panel{max-width:none;border-radius:var(--radius)}}" +
    /* reduce 兜底：庄重款面板动画选择器特异性 (0,3,0) 高于裸 .fst-panel (0,1,0)，必须单列进选择器列表
       （同规则内各选择器按自身特异性比较，且本条在源序上更靠后、同分胜出），否则 reduce 下庄重款仍播 fst-fade */
    "@media (prefers-reduced-motion:reduce){.fst-backdrop,.fst-panel,.fst-modal.solemn .fst-panel{animation:none}}";

  function injectStyle() {
    if (document.getElementById("fst-style")) return; // 幂等：预览流程连开多个节日不往 head 堆重复样式表
    var el = document.createElement("style");
    el.id = "fst-style";
    el.textContent = CSS;
    document.head.appendChild(el);
  }

  /* ---------- 4. 弹窗 DOM 与行为 ---------- */
  /* 模态滚动锁（2026-11-22）：与 main.js 同名函数共用一套 CSS 钩子（html.modal-open +
     --modal-scrollbar-w）。本文件只加载在首页、且排在 main.js 之后，正常直接复用；
     万一主脚本异常没跑到，这里按同样的 DOM 判据兜一次，避免背景被滚走。 */
  function syncModalScrollLock() {
    if (typeof window.__xhtSyncModalScrollLock === "function") { window.__xhtSyncModalScrollLock(); return; }
    var root = document.documentElement;
    var km = document.getElementById("key-modal");
    var pm = document.getElementById("proj-modal");
    var anyOpen = !!(km && !km.hidden) || !!(pm && !pm.hidden) || !!document.getElementById("fst-modal");
    if (anyOpen) {
      if (!root.classList.contains("modal-open")) {
        root.style.setProperty("--modal-scrollbar-w", Math.max(0, window.innerWidth - root.clientWidth) + "px");
        root.classList.add("modal-open");
      }
    } else if (root.classList.contains("modal-open")) {
      root.classList.remove("modal-open");
      root.style.removeProperty("--modal-scrollbar-w");
    }
  }

  function buildModal(f) {
    var root = document.createElement("div");
    /* 庄重变体挂根节点：纪念/哀悼日（tone:"solemn"）灰调烛光，庆祝款不加类 */
    root.className = "fst-modal" + (f.tone === "solemn" ? " solemn" : "");
    root.id = "fst-modal";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "fst-title");

    /* 结构对齐 key-modal：backdrop 负责点关，panel 承载内容 */
    root.innerHTML =
      '<div class="fst-backdrop" data-fst-close></div>' +
      '<div class="fst-panel" role="document">' +
      '<div class="fst-halo" aria-hidden="true"></div>' +
      '<button class="fst-close" type="button" aria-label="关闭" data-fst-close>' +
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>' +
      "</button>" +
      '<div class="fst-eyebrow"></div>' +
      '<h2 class="fst-title" id="fst-title"></h2>' +
      '<div class="fst-rule" aria-hidden="true"></div>' +
      '<p class="fst-text"></p>' +
      "</div>";

    root.querySelector(".fst-eyebrow").textContent = f.eyebrow || eyebrowOf(f); // 纪念类专用眉线优先
    root.querySelector(".fst-title").textContent = f.name;
    root.querySelector(".fst-text").textContent = f.text;
    return root;
  }

  function open(f, preview) {
    if (document.getElementById("fst-modal")) return; // 防重复注入（脚本被引两次等）

    injectStyle();
    var root = buildModal(f);
    document.body.appendChild(root);
    syncModalScrollLock(); // 锁背景滚动（#fst-modal 已在 DOM 里，判据由此成立）

    /* 焦点锁（对齐 key-modal）：main/nav/footer 全部锁住，键盘焦点出不去；
       弹窗自身在 body 直下、不在被锁子树里，close 按钮照常可聚焦可点。
       skip-link 也是 body 直下的可聚焦元素（在 header 之外），不一起锁的话
       Tab 会从弹窗绕到「跳到主要内容」上逃出对话框（20261002e 补）。 */
    var mainEl = document.querySelector("main");
    var navEl = document.querySelector("header.nav");
    var footerEl = document.querySelector("footer.footer");
    var skipLink = document.querySelector(".skip-link");
    if (mainEl) mainEl.setAttribute("inert", "");
    if (navEl) navEl.setAttribute("inert", "");
    if (footerEl) footerEl.setAttribute("inert", "");
    if (skipLink) skipLink.setAttribute("inert", "");

    var prevFocus = document.activeElement;
    var closeBtn = root.querySelector(".fst-close");
    // preventScroll 与站内其它 focus 调用同口径（2026-11-23）：聚焦不该顺带滚动页面
    if (closeBtn) { try { closeBtn.focus({ preventScroll: true }); } catch (e) { closeBtn.focus(); } }

    function close() {
      root.remove();
      syncModalScrollLock(); // 归还背景滚动（其余模态还开着时由 DOM 判据继续锁）
      document.removeEventListener("keydown", onKey);
      /* 还锁要看脸色（与 key-modal 关闭同款）：main 可能正被搜索面板或
         口令弹窗压着——它们先来，就替它们保留；nav/footer 同理，口令弹窗
         也锁着这两处（inert 多方共享，摘之前清点，见手册八·52）。 */
      var keyModal = document.getElementById("key-modal");
      var keyOpen = !!keyModal && !keyModal.hidden;
      // 项目选择弹窗（main.js 8.5）压着的锁同样不摘（inert 四方共享口径）
      var projModal = document.getElementById("proj-modal");
      var projOpen = !!projModal && !projModal.hidden;
      var searchOpen = !!document.querySelector(".nav-links.nav-search-open");
      if (mainEl && !searchOpen && !keyOpen && !projOpen) mainEl.removeAttribute("inert");
      if (navEl && !keyOpen && !projOpen) navEl.removeAttribute("inert");
      if (footerEl && !keyOpen && !projOpen) footerEl.removeAttribute("inert");
      /* skip-link 的 inert 由「最后一个还开着的弹窗」持有：口令弹窗还开着时它
         仍压着 skip-link，这里不摘（key-modal 关闭时会按 fstOpen 归还，20261002e） */
      if (skipLink && !keyOpen && !projOpen) skipLink.removeAttribute("inert");
      // 还焦点不带动滚动：prevFocus 可能是页面深处的元素（例如从正文中途打开预览），
      // 裸 focus() 会把它滚进视口、把用户读到的位置弄丢（2026-11-23，同站内口径）
      if (prevFocus && prevFocus.focus) { try { prevFocus.focus({ preventScroll: true }); } catch (e) {} }
    }
    function onKey(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      /* Tab 在弹窗内循环（2026-11-22）：inert 只挡住背景，走到最后一个可聚焦元素后
         焦点仍会绕到浏览器 chrome。这里显式首尾相接。 */
      if (e.key === "Tab") {
        var sel = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
        var items = Array.prototype.filter.call(root.querySelectorAll(sel), function (el) {
          var cs = getComputedStyle(el);
          return cs.display !== "none" && cs.visibility !== "hidden";
        });
        if (!items.length) return;
        var first = items[0], last = items[items.length - 1];
        var act = document.activeElement;
        if (!root.contains(act)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
        if (!e.shiftKey && act === last) { e.preventDefault(); first.focus(); return; }
        if (e.shiftKey && act === first) { e.preventDefault(); last.focus(); return; }
      }
    }

    root.addEventListener("click", function (e) {
      if (e.target.closest("[data-fst-close]")) close();
    });
    document.addEventListener("keydown", onKey);

    /* 预览模式不写「看过」标记：刷新还能再弹，方便逐个节日过一遍。
       preview 由 boot 判好传入（参数给的是真实存在的 id），脏参数回落的当天节日照常写。
       此刻开场动画已结束、弹窗真实可见可关，「打开即算看过」成立。 */
    if (!preview) markShown(f.id);
  }

  /* ---------- 5. 等开场动画播完（main.js 6.7 的 finish 会摘 intro-pending、解除 inert，
     并广播 xht:intro-done）---------- */
  function waitIntroDone(fn) {
    var busy = document.documentElement.classList.contains("intro-pending") || document.body.inert === true;
    if (!busy) { fn(); return; }
    /* 动画在播（或刚接管）：等 finish 的广播再弹。不再「一秒十查 + 6 秒兜底」——
       弱网下 main.js 迟到时 6 秒会整个烧在「动画还没开播」上，回调抢在动画结束前
       执行，弹窗正好插进星尘里（20261001c 实测复现后改事件驱动）。
       12 秒死人开关只防 main.js 半路暴毙（广播永远不来），别让祝福失踪。 */
    var fired = false;
    var go = function () {
      if (fired) return;
      fired = true;
      document.removeEventListener("xht:intro-done", go);
      fn();
    };
    document.addEventListener("xht:intro-done", go, { once: true });
    /* 12s 超时路径是「广播永远不来」的死人开关：此时 intro 大概率卡在 body.inert
       （main.js 6.7 挂的、暴毙后没人摘），直接 open 会得到一只自身被 inert 波及、
       看得见点不动的弹窗——先把 inert 摘掉再弹。动画若还活着，xht:intro-done 早在
       8s panic 前触发 go（fired 幂等），这段超时代码不会跑（20261002e 补）。 */
    setTimeout(function () {
      try { if (document.body.inert === true) document.body.inert = false; } catch (e) {}
      go();
    }, 12000);
  }

  /* ---------- 6. 入口 ---------- */
  function boot() {
    if (/[?&]static(?:=1)?(?=&|$)/.test(location.search)) return; // 静态渲染约定：不弹
    var want = previewId();             // 参数只在这里解析一次，往下全部传值
    var f = pickFestival(want);
    if (!f) return;
    var preview = !!want;               // want 非 null 即「真实存在的节日 id」（见 previewId）；
    if (!preview && alreadyShown(f.id)) return; // 脏参数回落的当天节日不算预览
    waitIntroDone(function () { open(f, preview); });
  }

  /* 预渲染守卫：副本里什么都不做（尤其不写「看过」），真被点开（prerenderingchange）
     再照常跑一遍——日期也按「被点开那天」重新算。 */
  if (document.prerendering) {
    document.addEventListener("prerenderingchange", boot, { once: true });
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
