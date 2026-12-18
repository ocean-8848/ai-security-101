(() => {
/* 面向读者的显示层：正文里的控制编号（OV-C3 这类）对读者没有意义，显示时换成控制的名称或去掉；
   控制清单、检查表里只当行号用的“编号”列不显示。源文本（BODY）不变，编号仍是写作和脚本用的内部标识。
   由 window.renderDias 带起：每次换页后对 #view 处理一遍。代码块和程序输出（<pre>）不动。 */
const ID = '[A-Z]{2,4}-C\\d+', M = '\u0001';
const MAP = window.CTL_NAMES || {};   // plain-data.js：编号 → [名称, 章节]
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const strip = h => h.replace(/<[^>]+>/g, '');
const bigrams = s => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) if (/[\u4e00-\u9fff]{2}/.test(s.slice(i, i + 2))) o.add(s.slice(i, i + 2)); return o; };
function plainHtml(h, cur) {
  const C = '(?:<code>)?', E = '(?:</code>)?';
  // 区间：PI-C1–C9（9） → 9 条控制；PI-C2–C4 → 逐条列出
  h = h.replace(new RegExp(C + '([A-Z]{2,4}-C)(\\d+)' + E + '\\s*[–—-]\\s*' + C + '(?:[A-Z]{2,4}-)?C(\\d+)' + E + '(（\\d+）)?', 'g'), (m, p, a, b, n) => {
    const ids = []; for (let i = +a; i <= +b && ids.length < 40; i++) ids.push(p + i);
    if (n || ids.length > 4) return ids.length + ' 条控制';
    return ids.map(i => M + i + M).join('、');
  });
  h = h.replace(new RegExp(C + '([A-Z]{2,4}-C)(\\d+)' + E + '((?:\\s*[、/]\\s*' + C + 'C\\d+' + E + ')+)', 'g'), (m, p, n, rest) => p + n + rest.replace(/C(\d+)/g, (x, k) => p + k).replace(/<\/?code>/g, ''));
  h = h.replace(new RegExp(C + '(' + ID + ')' + E + '(（\\d+）)?', 'g'), (m, i, n) => n ? '1 条控制' : M + i + M);
  const T = M + '(' + ID + ')' + M, name = i => MAP[i] && MAP[i][0];
  const ref = i => { const d = MAP[i]; return !d ? '' : '\u0002' + (d[1] === cur ? `<span class="ctl-ref">${esc(d[0])}</span>` : `<a class="ctl-ref" href="#${d[1]}">${esc(d[0])}</a>`) + '\u0003'; };
  // 整个括号里只有编号：本章的去掉，别的章节改成“见 S18”
  h = h.replace(new RegExp('\\s*[（(](?:展开：|见 ?|对接 ?|对应 ?|对应控制：)?' + M + ID + M + '(?:\\s*[、，,；/和]\\s*' + M + ID + M + ')*[）)]', 'g'), m => {
    const chs = new Map();
    for (const [, i] of m.matchAll(new RegExp(T, 'g'))) { const d = MAP[i]; if (d && d[1] !== cur) chs.set(d[1], (chs.get(d[1]) || []).concat(d[0])); }
    return chs.size ? '（见 ' + [...chs].map(([ch, names]) => `<a href="#${ch}" title="${esc(names.join('、'))}">${ch.toUpperCase()}</a>`).join('、') + '）' : '';
  });
  // 编号后面紧跟着它自己的说明（“SC-C1 统一准入入口”）：只去掉编号；否则编号在句子里当名词用，换成控制名称
  h = h.replace(new RegExp('(.{0,3})' + T + '(\\s+)(?=([^<' + M + ']{2,14}))', 'g'), (m, before, i, sp, after) => {
    const nm = name(i);
    if (!nm) return before;
    const b = bigrams(nm), lead = after.trim().slice(0, 3), hit = [...bigrams(after)].some(x => b.has(x)) || (lead.length === 3 && nm.includes(lead));
    if (hit && !/[按用由见补靠走经过]\s*$/.test(strip(before))) return before;
    return before + ref(i) + sp;
  });
  h = h.replace(new RegExp(T, 'g'), (m, i) => ref(i));
  h = h.replace(/([\u4e00-\u9fff，。；：、（]) +\u0002/g, '$1').replace(/\u0003 +(?=[\u4e00-\u9fff，。；：、）])/g, '').replace(/[\u0002\u0003]/g, '');
  return h.replace(/[（(]\s*[）)]/g, '').replace(/([、，；])\s*(?=[、，；。）])/g, '').replace(/([：:])\s*([。；])/g, '$2').replace(/(的) +(?=[\u4e00-\u9fff])/g, '$1');
}
function plain(root) {
  if (!root) return;
  const cur = location.hash.slice(1).split('/')[0], one = new RegExp('^' + ID + '$'), any = new RegExp(ID);
  // “编号”列：控制编号一律不显示；其他编号如果正文别处没有引用，也只是行号，不显示
  root.querySelectorAll('table').forEach(t => {
    const th = t.querySelector('thead th');
    if (!th || th.textContent.trim() !== '编号' || t.querySelectorAll('thead th').length < 3) return;
    const cells = [...t.querySelectorAll('tbody tr')].map(r => r.cells[0]).filter(Boolean), codes = cells.map(c => c.textContent.trim());
    let drop = codes.every(c => one.test(c));
    if (!drop && codes.every(c => /^[A-Za-z][\w.-]{0,11}$/.test(c))) {
      const hold = cells.map(c => c.textContent); cells.forEach(c => { c.textContent = ''; });
      const rest = root.textContent; cells.forEach((c, i) => { c.textContent = hold[i]; });
      drop = !codes.some(c => rest.includes(c));
    }
    if (drop) { th.remove(); cells.forEach(c => c.remove()); }
  });
  const hosts = new Set(), skip = n => n.closest('pre, script, style, svg, .dia-view');
  root.querySelectorAll('code').forEach(c => { if (one.test(c.textContent.trim()) && !skip(c)) hosts.add(c.parentElement); });
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) if (any.test(n.data) && n.parentElement && !skip(n.parentElement)) hosts.add(n.parentElement.tagName === 'CODE' ? n.parentElement.parentElement : n.parentElement);
  // 从里到外处理，外层的改写不会盖掉内层
  [...hosts].filter(h => h && ![...hosts].some(o => o !== h && h.contains(o))).forEach(h => { const out = plainHtml(h.innerHTML, cur); if (out !== h.innerHTML) h.innerHTML = out; });
  [...hosts].filter(h => h && h.isConnected && any.test(h.innerHTML)).forEach(h => { const out = plainHtml(h.innerHTML, cur); if (out !== h.innerHTML) h.innerHTML = out; });
}
const draw = window.renderDias;
window.renderDias = () => { if (draw) draw(); try { plain(document.querySelector('#view')); } catch (e) { console.error('plain', e); } };
window.plainHtml = plainHtml;
})();
