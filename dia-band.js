(() => {
/* 分层带版式：把 dia-data.js 里“横向分层带”一类的 Mermaid 源画成 HTML。层名在左、节点在右横排并自动换行，
   所以图又矮又宽，手机上会重排，不用横向滚动，也不用联网加载 Mermaid。由 dia.js 调用 window.DIABAND(源码)。
   只认 README“示意图”一节写的那一小部分语法；认不出或关系太复杂就返回 null，由 dia.js 交给 Mermaid 画。
   原则是不丢信息：每条连线要么画成箭头，要么写成层下面的“另有连线”。 */
const NODE = /^(\w+)(\(\["[^"]*"\]\)|\[\("[^"]*"\)\]|\["[^"]*"\]|\{"[^"]*"\}|\("[^"]*"\))?(?::::(\w+))?/;
const EDGE = /^\s*(==>|<-->|-->|-\.->|---|-\.-|~~~)(?:\|"?([^|"]*)"?\|)?\s*/;
const MAX_NOTES = 3;   // 跨层连线超过这个数，交给 Mermaid 画
const esc = s => String(s).replace(/&nbsp;/g, ' ').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const html = s => esc(s).replace(/&lt;br\/?&gt;/g, '<br>');
const plain = s => s.replace(/^\p{Extended_Pictographic}\ufe0f?\s*/u, '').replace(/<br\/?>/g, ' ').trim();

const brief = n => plain((n.text ?? n.id).split(/<br\/?>/)[0]);   // 说明里只写节点的第一行

function parse(src) {
  const root = { id: '', kids: [], group: true }, byId = {}, edges = [], stack = [root];
  let dir = null;
  const node = (id, shape, cls) => {
    let n = byId[id];
    if (!n) { n = byId[id] = { id, up: stack[stack.length - 1] }; n.up.kids.push(n); }
    if (shape) { n.text = shape.match(/"([^"]*)"/)[1]; n.round = shape.startsWith('(['); n.store = shape.startsWith('[('); n.ask = shape.startsWith('{'); }
    if (cls) n.cls = cls;
    return n;
  };
  for (let l of src.split('\n')) {
    l = l.trim();
    let m;
    if (!l || l.startsWith('%%') || l.startsWith('direction ')) continue;
    if ((m = l.match(/^flowchart (\w+)$/))) { dir = m[1]; continue; }
    if ((m = l.match(/^subgraph (\w+)\["([^"]*)"\]$/))) { const g = byId[m[1]] = { id: m[1], text: m[2], kids: [], group: true, up: stack[stack.length - 1] }; g.up.kids.push(g); stack.push(g); continue; }
    if (l === 'end') { stack.pop(); if (!stack.length) return null; continue; }
    if ((m = l.match(/^class ([\w,]+) (\w+)$/))) { for (const id of m[1].split(',')) { if (!byId[id]) return null; byId[id].cls = m[2]; } continue; }
    let from = null, op = null;
    while (l) {
      m = l.match(NODE); if (!m) return null;
      const n = node(m[1], m[2], m[3]); l = l.slice(m[0].length);
      if (from && op[1] !== '~~~') edges.push({ a: from, b: n, op: op[1], label: op[2] || '' });
      if (!l.trim()) break;
      op = l.match(EDGE); if (!op) return null;
      from = n; l = l.slice(op[0].length);
    }
  }
  return stack.length === 1 && dir !== 'LR' ? { root, edges } : null;
}

// 把一条连线提到 box 的直接子项之间；两端不都在 box 里，或在同一个子项里，返回 null
function lift(e, box) {
  const top = n => { while (n && n.up !== box) n = n.up; return n; };
  const a = top(e.a), b = top(e.b);
  return a && b && a !== b ? { ...e, from: a, to: b } : null;
}
const count = n => n.group ? n.kids.reduce((s, k) => s + count(k), 0) : 1;
const link = e => `<span class="bn-to${e.op === '-.->' || e.op === '-.-' ? ' dot' : ''}">${e.label ? `<small>${html(e.label)}</small>` : ''}<i aria-hidden="true">${e.op === '---' || e.op === '-.-' ? '—' : e.op === '<-->' ? '⇄' : '→'}</i></span>`;

function card(n, icon) {
  let t = n.text ?? n.id, art = '';
  const m = t.match(/^(\p{Extended_Pictographic})\ufe0f?\s*/u);
  if (m) { art = icon(m[1]); if (art) t = t.slice(m[0].length); }
  return `<span class="bn${n.cls ? ' ' + n.cls : ''}${n.round ? ' round' : ''}${n.store ? ' store' : ''}${n.ask ? ' ask' : ''}">${art}<span>${html(t)}</span></span>`;
}
function item(n, edges, icon) {
  if (!n.group) return card(n, icon);
  const body = inside(n, edges, icon); if (body === null) return null;
  const t = n.text.trim();
  return t ? `<span class="bg"><b>${html(t)}</b><span class="bf">${body}</span></span>` : `<span class="bf">${body}</span>`;
}
// 一层里面：每个连通的部分是一条链，或“一对多”“多对一”
function inside(box, edges, icon) {
  let E = edges.map(e => lift(e, box)).filter(Boolean);
  const done = new Set(), out = [], skips = [];
  // 跨级连线（a→b→c 之外还有 a→c）不画箭头，写成说明
  const reach = (a, b, not) => E.some(e => e !== not && e.from === a && (e.to === b || reach(e.to, b, not)));
  if (E.some(e => reach(e.to, e.from))) return null;                      // 有环
  for (const e of [...E]) if (reach(e.from, e.to, e)) { skips.push(e); E = E.filter(x => x !== e); }
  for (const e of E) if ((e.a !== e.from && count(e.from) > 1 && e.from.text.trim()) || (e.b !== e.to && count(e.to) > 1 && e.to.text.trim())) return null;
  const outs = n => E.filter(e => e.from === n), ins = n => E.filter(e => e.to === n);
  const draw = n => { done.add(n); return item(n, edges, icon); };
  const stack = parts => `<span class="bstack">${parts.join('')}</span>`;
  for (const first of box.kids) {
    if (done.has(first)) continue;
    const comp = new Set([first]);
    for (let grew = true; grew;) { grew = false; for (const e of E) if (comp.has(e.from) !== comp.has(e.to)) { comp.add(e.from); comp.add(e.to); grew = true; } }
    const inner = E.filter(e => comp.has(e.from)), heads = [...comp].filter(n => !ins(n).length);
    if (inner.length !== comp.size - 1 || !heads.length) return null;     // 有环或有汇合
    let row = '';
    if (heads.length > 1) {                                               // 多对一：汇合之后是一条链
      const t = outs(heads[0])[0].to;
      if (heads.some(h => outs(h).length !== 1 || outs(h)[0].to !== t)) return null;
      const parts = heads.map(h => `<span class="bstep">${draw(h)}${link(outs(h)[0])}</span>`);
      row = stack(parts); heads.splice(0, heads.length, t);
    }
    let n = heads[0], step = draw(n);
    if (step === null) return null;
    row += `<span class="bstep">${step}</span>`;
    for (let o = outs(n); o.length; o = outs(n)) {
      if (o.length > 1) {                                                 // 一对多：后面不能再分叉
        const parts = [];
        for (const e of o) { let s = `<span class="bstep">${link(e)}${draw(e.to)}`, k = e.to; while (outs(k).length) { if (outs(k).length > 1) return null; const f = outs(k)[0]; s += link(f) + draw(f.to); k = f.to; } parts.push(s + '</span>'); }
        row += stack(parts); break;
      }
      n = o[0].to; step = draw(n); if (step === null) return null;
      row += `<span class="bstep">${link(o[0])}${step}</span>`;
    }
    out.push(comp.size > 1 ? `<span class="bchain">${row}</span>` : row);
  }
  if (out.some(x => x.includes('null'))) return null;
  if (skips.length) out.push(`<span class="bnote">另有连线：${skips.map(e => `“${esc(brief(e.a))}” → “${esc(brief(e.b))}”${e.label ? '：' + html(e.label) : ''}`).join('；')}</span>`);
  return out.join('');
}

window.DIABAND = (src, icon = () => '') => {
  const g = parse(src); if (!g) return null;
  const { root, edges } = g, E = edges.map(e => lift(e, root)).filter(Boolean);
  if (!root.kids.some(k => k.group)) return null;
  // 顺序：按连线的先后排，回头的线不算；没有先后关系的按书写顺序
  const at = new Map(root.kids.map((k, i) => [k, i])), rest = [...root.kids], order = [];
  while (rest.length) { const i = rest.findIndex(k => !E.some(e => e.to === k && rest.includes(e.from) && at.get(e.from) < at.get(k))); order.push(...rest.splice(Math.max(0, i), 1)); }
  const name = (n, top) => n === top || count(top) === 1 ? '' : `“${brief(n)}”`;
  const title = n => plain(n.text ?? n.id).split(' · ')[0];
  const notes = new Map(), arrows = new Map();
  let far = 0;
  for (const e of E) {
    const i = order.indexOf(e.from), near = order[i + 1] === e.to;
    if (near) { if (!arrows.has(i)) arrows.set(i, []); arrows.get(i).push(e); }
    else { far++; if (!notes.has(e.from)) notes.set(e.from, []); notes.get(e.from).push(`${name(e.a, e.from)}${e.op === '---' || e.op === '-.-' ? ' — ' : ' → '}${title(e.to)}${name(e.b, e.to)}${e.label ? '：' + html(e.label) : ''}`); }
  }
  if (far > MAX_NOTES) return null;
  let h = '';
  for (const [i, n] of order.entries()) {
    const note = notes.has(n) ? `<span class="bnote">另有连线：${notes.get(n).map(x => x.replace(/“[^”]*”/g, m => esc(m))).join('；')}</span>` : '';
    if (n.group) {
      const body = inside(n, edges, icon); if (body === null) return null;
      const [t, ...sub] = n.text.split(' · ');
      h += `<div class="band ${n.cls || ''}"><div class="bt"><b>${html(t)}</b>${sub.length ? `<span>${html(sub.join(' · '))}</span>` : ''}</div><div class="bf">${body}${note}</div></div>`;
    } else h += `<div class="bsolo">${card(n, icon)}${note}</div>`;
    if (i === order.length - 1) break;
    const A = arrows.get(i);
    if (!A) { h += '<div class="bgap"></div>'; continue; }
    const words = A.map(e => { const a = name(e.a, e.from), b = name(e.b, e.to), who = a && b ? `${a} → ${b}` : a ? `从${a}` : b ? `到${b}` : ''; return [esc(who), html(e.label.replace(/<br\/?>/g, ' '))].filter(Boolean).join('：'); }).filter(Boolean);
    h += `<div class="bdown${A.every(e => e.op.startsWith('-.')) ? ' dot' : ''}"><i aria-hidden="true">▼</i>${words.length ? `<span>${words.join('；')}</span>` : ''}</div>`;
  }
  return `<div class="bands">${h}</div>`;
};
})();
