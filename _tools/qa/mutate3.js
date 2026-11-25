// 门禁变异测试 第三批：覆盖前两批没测到的门禁（只作用于副本）
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const DST = path.join(os.tmpdir(), 'xht-gate-mut');
if (!fs.existsSync(DST)) { console.log('副本不存在'); process.exit(1); }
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
function swapFirstTwo(s, re) {
  const ms = [...s.matchAll(re)];
  if (ms.length < 2) return s;
  const a = ms[0][0], b = ms[1][0];
  const AT = String.fromCharCode(64) + String.fromCharCode(64);   // 占位符字面量不进仓库（门禁第 10 道）
  return s.replace(a, AT + 'A' + AT).replace(b, a).replace(AT + 'A' + AT, b);
}
const cases = [
  ['2 JSON-LD 可解析', 'about.html', (s) => s.replace('"@context": "https://schema.org"', '"@context": https://schema.org')],
  ['8 feed 根结构', 'feed.xml', (s) => s.replace('<entry>', '游离文本<entry>')],
  ['9 lastmod 格式', 'sitemap.xml', (s) => s.replace(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/, '<lastmod>2026-13-45</lastmod>')],
  ['10.5 模板陷阱', 'posts/kunkun-qu.html', (s) => s.replace('<main', '<!-- ' + ['__', 'SLUG', '__'].join('') + ' -->\n<main')],
  ['11 feed category', 'feed.xml', (s) => s.replace(/<category term="[^"]+"/, '<category term="不存在的标签"')],
  ['22 feed title', 'feed.xml', (s) => s.replace(/<title>[^<]+<\/title>(?![\s\S]*<entry>)/, '<title>改过的标题</title>')],
  ['21 双 h1', 'about.html', (s) => s.replace('<main', '<h1>多出来的</h1>\n<main')],
  ['6 sitemap 缺条目', 'sitemap.xml', (s) => s.replace(/<url>\s*<loc>https:\/\/xiaohetaoo\.github\.io\/posts\/kunkun-qu\.html<\/loc>[\s\S]*?<\/url>/, '')],
  ['3 noscript 文章序', 'archive.html', (s) => swapFirstTwo(s, /<li><a href="posts\/[^"]+">[^<]*<\/a><\/li>/g)],
  ['4 noscript 项目序', 'projects.html', (s) => {
    const i = s.indexOf('<ul class="fallback-list">');
    if (i < 0) return s;
    const j = s.indexOf('</ul>', i);
    const head = s.slice(0, i), body = s.slice(i, j), tail = s.slice(j);
    return head + swapFirstTwo(body, /<li>[\s\S]*?<\/li>/g) + tail;
  }],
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
  results.push([name, r.fail > 0 ? '拦下 (' + r.fail + ')' : '★逃逸★', names.join(' | ').slice(0, 130)]);
}
// 15：新增未登记的根目录 HTML
const extra = path.join(DST, 'zz-unregistered.html');
fs.writeFileSync(extra, '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>x</title></head><body><h1>x</h1></body></html>', 'utf8');
let r15 = runGate();
fs.rmSync(extra, { force: true });
results.push(['15 未登记新页', r15.fail > 0 ? '拦下 (' + r15.fail + ')' : '★逃逸★', [...r15.out.matchAll(/^\s*[✗×x]\s*(.+)$/gm)].map((m) => m[1].trim()).slice(0, 2).join(' | ').slice(0, 130)]);
// 17：删掉一篇已登记文章的页面文件
const victim = path.join(DST, 'posts', 'kunkun-qu.html');
const bak = fs.readFileSync(victim);
fs.rmSync(victim);
let r17 = runGate();
fs.writeFileSync(victim, bak);
results.push(['17 文章页缺失', r17.fail > 0 ? '拦下 (' + r17.fail + ')' : '★逃逸★', [...r17.out.matchAll(/^\s*[✗×x]\s*(.+)$/gm)].map((m) => m[1].trim()).slice(0, 2).join(' | ').slice(0, 130)]);

for (const r of results) console.log(r[0].padEnd(20), r[1].padEnd(12), r[2]);
const after = runGate();
console.log('还原后：', after.pass, '通过 /', after.fail, '失败');
