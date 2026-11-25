// 门禁变异测试（只作用于站点副本，绝不改动站点本身）
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

// 站点根由脚本位置推导（本文件在 <web>/_tools/qa/ 下，上溯两级），
// 不再写死 D:\zcode\web —— 换机器/换目录 clone 后仍可直接跑（2026-11-25）
const SRC = path.join(__dirname, '..', '..');
const DST = path.join(os.tmpdir(), 'xht-gate-mut');
fs.rmSync(DST, { recursive: true, force: true });
fs.cpSync(SRC, DST, { recursive: true, filter: (s) => !/[\\/](\.git|_notes)([\\/]|$)/.test(s) });

function runGate() {
  try {
    const out = execFileSync(process.execPath, [path.join(DST, '_tools', 'check-site.js')], { encoding: 'utf8' });
    const m = out.match(/== 结果：(\d+) 通过，(\d+) 失败 ==/);
    return { ok: true, pass: m ? +m[1] : -1, fail: m ? +m[2] : -1, out };
  } catch (e) {
    const out = (e.stdout || '') + (e.stderr || '');
    const m = out.match(/== 结果：(\d+) 通过，(\d+) 失败 ==/);
    return { ok: false, pass: m ? +m[1] : -1, fail: m ? +m[2] : -1, out };
  }
}

const base = runGate();
console.log('基线（副本）：', base.pass, '通过 /', base.fail, '失败');

// 占位符字面量拆开拼（门禁第 10 道会全仓扫描各类模板占位串，测试脚本自己不能带着它们进仓库）
const AT = String.fromCharCode(64) + String.fromCharCode(64);

const cases = [
  // 版本无关：只挑一个「不同」的版本串，不绑定当前具体版本号（否则每次升号本变异例都静默失效）
  ['1 版本三件套', 'index.html', (s) => s.replace(/\?v=[0-9a-z]+/, '?v=19990101a')],
  ['11b feed 顺序', 'feed.xml', (s) => {
    const es = [...s.matchAll(/<entry>[\s\S]*?<\/entry>/g)].map((m) => m[0]);
    const A = AT + 'A' + AT;
    return s.replace(es[0], A).replace(es[1], es[0]).replace(A, es[1]);
  }],
  ['19b Article 日期', 'posts/kunkun-qu.html', (s) => s.replace(/"datePublished":\s*"[^"]+"/, '"datePublished": "2020-01-01"')],
  // loc 与 lastmod 之间现在夹着多行注释（2026-11-24 补），正则要允许中间有注释块
  ['22b 顶层 lastmod', 'sitemap.xml', (s) => s.replace(/(<loc>https:\/\/xiaohetaoo\.github\.io\/updates\.html<\/loc>\s*(?:<!--[\s\S]*?-->\s*)?<lastmod>)[^<]+/, '$12000-01-01')],
  ['6 loc 带 fragment', 'sitemap.xml', (s) => s.replace('<loc>https://xiaohetaoo.github.io/about.html</loc>', '<loc>https://xiaohetaoo.github.io/about.html#x</loc>')],
  ['6 loc 重复', 'sitemap.xml', (s) => s.replace('<loc>https://xiaohetaoo.github.io/about.html</loc>', '<loc>https://xiaohetaoo.github.io/index.html</loc>')],
  ['21 重复 id', 'about.html', (s) => s.replace('<main', '<div id="main"></div><main')],
  ['23 li 配对', 'updates.html', (s) => s.replace('<li class="upd-item reveal">', '<li class="upd-item reveal"><li class="upd-item reveal">')],
  ['14 死链', 'index.html', (s) => s.replace('href="archive.html"', 'href="archive-nope.html"')],
  ['18 日期真实性', 'posts.json', (s) => s.replace(/"date":\s*"\d{4}-\d{2}-\d{2}"/, '"date": "2026-02-31"')],
];

const results = [];
for (const [name, rel, fn] of cases) {
  const f = path.join(DST, rel);
  const orig = fs.readFileSync(f, 'utf8');
  const mut = fn(orig);
  if (mut === orig) { results.push([name, '变异未生效（模式没命中）', '']); continue; }
  fs.writeFileSync(f, mut, 'utf8');
  const r = runGate();
  fs.writeFileSync(f, orig, 'utf8');
  const names = [...r.out.matchAll(/^\s*[✗×x]\s*(.+)$/gm)].map((m) => m[1].trim()).slice(0, 3);
  results.push([name, r.fail > 0 ? '拦下 (' + r.fail + ' 失败)' : '★逃逸★', names.join(' | ').slice(0, 150)]);
}
for (const r of results) console.log(r[0].padEnd(18), r[1].padEnd(16), r[2]);
const after = runGate();
console.log('还原后：', after.pass, '通过 /', after.fail, '失败');
console.log('副本目录：', DST);
