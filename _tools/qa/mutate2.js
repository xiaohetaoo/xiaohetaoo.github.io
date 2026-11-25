// 门禁变异测试 第二批（只作用于副本）
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const DST = path.join(os.tmpdir(), 'xht-gate-mut');
if (!fs.existsSync(DST)) { console.log('副本不存在，先跑 mutate.js'); process.exit(1); }

function runGate() {
  try {
    const out = execFileSync(process.execPath, [path.join(DST, '_tools', 'check-site.js')], { encoding: 'utf8' });
    const m = out.match(/== 结果：(\d+) 通过，(\d+) 失败 ==/);
    return { pass: m ? +m[1] : -1, fail: m ? +m[2] : -1, out };
  } catch (e) {
    const out = (e.stdout || '') + (e.stderr || '');
    const m = out.match(/== 结果：(\d+) 通过，(\d+) 失败 ==/);
    return { pass: m ? +m[1] : -1, fail: m ? +m[2] : -1, out };
  }
}
// 把 updates.html 那条 <url> 里的 lastmod 改掉（中间隔着注释）
function mutLastmod(s) {
  const i = s.indexOf('<loc>https://xiaohetaoo.github.io/updates.html</loc>');
  if (i < 0) return s;
  const j = s.indexOf('<lastmod>', i);
  const k = s.indexOf('</lastmod>', j);
  if (j < 0 || k < 0) return s;
  return s.slice(0, j + 9) + '2000-01-01' + s.slice(k);
}
const cases = [
  ['22b 顶层 lastmod', 'sitemap.xml', mutLastmod],
  ['12 文章 lastmod', 'sitemap.xml', (s) => {
    const i = s.indexOf('<loc>https://xiaohetaoo.github.io/posts/kunkun-qu.html</loc>');
    const j = s.indexOf('<lastmod>', i); const k = s.indexOf('</lastmod>', j);
    return s.slice(0, j + 9) + '2026-10-20' + s.slice(k);
  }],
  ['3 文章数链', 'archive.html', (s) => s.replace(/<li><a href="posts\/[^"]+">[^<]*<\/a><\/li>/, '')],
  ['7 post-nav 邻居', 'posts/kunkun-qu.html', (s) => s.replace(/(<nav class="post-nav"[\s\S]*?)href="([^"]+)"/, '$1href="yuedu.html"')],
  ['16 relatedPost', 'projects.json', (s) => s.replace(/"relatedPost":\s*\{[^}]*"slug":\s*"[^"]+"/, (m) => m.replace(/"slug":\s*"[^"]+"/, '"slug": "no-such-post"'))],
  ['19 SEO 矩阵', 'about.html', (s) => s.replace(/(<meta property="og:title" content=")[^"]+/, '$1改过的标题')],
  // 版本无关：只去掉 ?v= 查询串，不绑定具体版本号（否则每次升号本变异例都静默失效）
  ['13 缺 ?v=', 'archive.html', (s) => s.replace(/(assets\/css\/style\.css)\?v=[^"'&\s]+/, '$1')],
  ['5 ItemList 顺序', 'projects.html', (s) => s.replace(/"position":\s*1\b/, '"position": 99')],
  ['20 404 相对路径', '404.html', (s) => s.replace('href="/assets/css/style.css', 'href="assets/css/style.css')],
  // 门禁第 10 道会全仓扫描占位符字面量，测试脚本自己不能带 → 运行时拼接
  ['10 占位符残留', 'about.html', (s) => s.replace('<main', '<!-- ' + ['FIX', 'ME'].join('') + ' -->\n<main')],
  ['4 项目数链', 'projects.json', (s) => s.replace(/^\s*\{[\s\S]*?\},\n/m, '')],
];
const results = [];
for (const [name, rel, fn] of cases) {
  const f = path.join(DST, rel);
  const orig = fs.readFileSync(f, 'utf8');
  const mut = fn(orig);
  if (mut === orig) { results.push([name, '变异未生效', '']); continue; }
  fs.writeFileSync(f, mut, 'utf8');
  const r = runGate();
  fs.writeFileSync(f, orig, 'utf8');
  const names = [...r.out.matchAll(/^\s*[✗×x]\s*(.+)$/gm)].map((m) => m[1].trim()).slice(0, 2);
  results.push([name, r.fail > 0 ? '拦下 (' + r.fail + ')' : '★逃逸★', names.join(' | ').slice(0, 140)]);
}
for (const r of results) console.log(r[0].padEnd(18), r[1].padEnd(12), r[2]);
const after = runGate();
console.log('还原后：', after.pass, '通过 /', after.fail, '失败');
