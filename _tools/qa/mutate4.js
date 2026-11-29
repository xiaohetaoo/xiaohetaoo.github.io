// 门禁变异测试 · 第四批（2026-11-26 新增的三道：24 ARIA idref / 25 head 键重复 / 26 fragment 锚点）
// 只作用于站点副本，绝不改动站点本身；与 mutate.js 共用同一个副本目录
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const SRC = path.join(__dirname, '..', '..');
const DST = path.join(os.tmpdir(), 'xht-gate-mut');
if (!fs.existsSync(DST)) {
  fs.cpSync(SRC, DST, { recursive: true, filter: (s) => !/[\\/](\.git|_notes)([\\/]|$)/.test(s) });
}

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

const base = runGate();
console.log('基线（副本）：', base.pass, '通过 /', base.fail, '失败');

const cases = [
  // 24：把搜索按钮的 aria-controls 指到一个不存在的 id
  ['24 ARIA idref 断链', 'index.html', (s) => {
    const m = s.match(/aria-controls="([^"]+)"/);
    if (!m) return s;
    return s.replace('aria-controls="' + m[1] + '"', 'aria-controls="no-such-panel"');
  }],
  // 25：给 about.html 复制一份同样的 description meta
  ['25 head 键重复', 'about.html', (s) => {
    const m = s.match(/<meta name="description" content="[^"]*"\s*\/?>/);
    if (!m) return s;
    return s.replace(m[0], m[0] + '\n  ' + m[0]);
  }],
  // 26：站内锚点改坏（同页 #posts 目标在 index 里存在，换成不存在的 id）
  ['26 fragment 断锚', 'index.html', (s) => s.replace('href="#contact"', 'href="#contact-nope"')],
  // 27：文章页可见日期与 posts.json 错开一天
  ['27 可见日期漂移', 'posts/kunkun-qu.html', (s) => s.replace(
    /(<div class="meta">\s*<span>)(\d{4}-\d{2}-\d{2})(<\/span>)/,
    (all, a, d, c) => a + '1999-01-01' + c)],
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
  const names = [...r.out.matchAll(/^\s*[✗×x]\s*(.+)$/gm)].map((m) => m[1].trim()).slice(0, 2);
  results.push([name, r.fail > 0 ? '拦下 (' + r.fail + ' 失败)' : '★逃逸★', names.join(' | ').slice(0, 130)]);
}
for (const r of results) console.log(r[0].padEnd(20), r[1].padEnd(16), r[2]);
const after = runGate();
console.log('还原后：', after.pass, '通过 /', after.fail, '失败');
