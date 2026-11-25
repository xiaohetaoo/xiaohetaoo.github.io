// 打印块「源序被压过」审计：@media print 里的声明，是否被样式表更后面的同选择器规则覆盖
// （本文件在 <web>/_tools/qa/ 下，样式表上溯两级推导，不写死绝对路径——2026-11-25）
const fs = require('fs');
const path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'css', 'style.css'), 'utf8');
const noComment = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
const lines = noComment.split('\n');

// 1) 找出所有 @media print 块的行区间
const printBlocks = [];
let depth = 0, start = -1;
for (let i = 0; i < lines.length; i++) {
  const ln = lines[i];
  if (start < 0 && /@media[^{]*print[^{]*\{/.test(ln)) { start = i; depth = 0; }
  if (start >= 0) {
    depth += (ln.match(/\{/g) || []).length;
    depth -= (ln.match(/\}/g) || []).length;
    if (depth <= 0 && /\}/.test(ln)) { printBlocks.push([start, i]); start = -1; }
  }
}
// 2) 块内收集 (selector, prop, hasImportant, line)
function collect(range) {
  const out = [];
  let sel = '';
  for (let i = range[0]; i <= range[1]; i++) {
    const ln = lines[i];
    if (/\{/.test(ln)) { sel = ln.slice(0, ln.indexOf('{')).trim(); continue; }
    const d = ln.match(/^\s*([-a-zA-Z]+)\s*:\s*(.+?);?\s*$/);
    if (d && sel) out.push({ sel: sel.replace(/\s+/g, ' '), prop: d[1], val: d[2], imp: /!important/.test(d[2]), line: i + 1 });
  }
  return out;
}
// 3) 块后所有规则（含块外的普通规则），收集同选择器同属性的声明
function collectAfter(startLine) {
  const out = [];
  let sel = '';
  for (let i = startLine; i < lines.length; i++) {
    const ln = lines[i];
    if (/@media/.test(ln)) { sel = ''; continue; }
    if (/\{/.test(ln)) { sel = ln.slice(0, ln.indexOf('{')).trim(); continue; }
    const d = ln.match(/^\s*([-a-zA-Z]+)\s*:\s*(.+?);?\s*$/);
    if (d && sel) out.push({ sel: sel.replace(/\s+/g, ' '), prop: d[1], val: d[2], imp: /!important/.test(d[2]), line: i + 1 });
  }
  return out;
}
const after = collectAfter(printBlocks.length ? printBlocks[printBlocks.length - 1][1] + 1 : 0);
const flagged = [];
for (const pb of printBlocks) {
  const decls = collect(pb);
  const afterForBlock = collectAfter(pb[1] + 1);
  for (const d of decls) {
    if (d.imp) continue;
    // 同选择器（严格字符串相等）且同属性的后继声明
    const clash = afterForBlock.find((a) => a.sel === d.sel && a.prop === d.prop);
    if (clash) flagged.push('L' + d.line + ' ' + d.sel + ' { ' + d.prop + ': ' + d.val + ' }  ← 被 L' + clash.line + ' 同选择器覆盖（' + clash.val + '）');
  }
}
console.log('print 块数：' + printBlocks.length);
console.log('== 被后继同选择器覆盖的打印声明（' + flagged.length + '）==');
flagged.forEach((f) => console.log('  ' + f));

// 4) 反向：print 块里同选择器在同块内重复声明
const own = [];
for (const pb of printBlocks) {
  const decls = collect(pb);
  const seen = new Map();
  for (const d of decls) {
    const k = d.sel + '|' + d.prop;
    if (seen.has(k)) own.push('L' + d.line + ' ' + d.sel + ' ' + d.prop + ' 重复（前 L' + seen.get(k) + '）');
    seen.set(k, d.line);
  }
}
console.log('\n== print 块内重复声明（' + own.length + '）==');
own.forEach((o) => console.log('  ' + o));
