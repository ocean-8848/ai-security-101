(() => {
/* 面向读者的显示层：读者是人，编号记不住。正文里的控制编号（OV-C3 这类）显示时换成控制的名称或去掉；
   外部框架的条目编号（ASI04、LLM06:2026、AML.T0010、CWE-89）换成条目名称；章节代号（S16、P09）换成章节标题；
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
    return ids.join('、');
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
  h = h.replace(new RegExp('([^' + M + ']{0,3})' + T + '(\\s+)(?=([^<' + M + ']{2,14}))', 'g'), (m, before, i, sp, after) => {
    const nm = name(i);
    if (!nm) return before;
    const b = bigrams(nm), lead = after.trim().slice(0, 3), hit = [...bigrams(after)].some(x => b.has(x)) || (lead.length === 3 && nm.includes(lead));
    if (hit && !/[按用由见补靠走经过]\s*$/.test(strip(before))) return before;
    return before + ref(i) + sp;
  });
  h = h.replace(new RegExp(T, 'g'), (m, i) => ref(i));
  h = h.replace(/([\u4e00-\u9fff，。；：、（]) +\u0002/g, '$1').replace(/\u0003 +(?=[\u4e00-\u9fff，。；：、）])/g, '').replace(/[\u0002\u0003]/g, '');
  return h.replace(/（\s*）/g, '').replace(/([、，；])\s*(?=[、，；。）])/g, '').replace(/([：:])\s*([。；])/g, '$2').replace(/(的) +(?=[\u4e00-\u9fff])/g, '$1');
}
// ---------- 外部框架的条目编号（ASI04、LLM06:2026、AML.T0010、CWE-89）：换成条目的名称，编号放进悬停提示 ----------
const FW = window.FW_NAMES || {}, FWRE = '(?:AML\\.)?T\\d{4}(?:\\.\\d{3})?|AML\\.M\\d{4}|LLM\\d{2}(?::2026)?|ASI\\d{2}|CWE-\\d+';
const fwKey = c => { const k = c.replace(/:2026$/, ''); return FW[k] ? k : FW['AML.' + k] ? 'AML.' + k : null; };
const hide = c => c[0] + '\u2060' + c.slice(1);   // 提示文字里的编号加一个不可见字符，免得再被替换
function fwHtml(h) {
  const RANGE = new RegExp('(?:<code>)?(?:' + FWRE + ')(?:</code>)?\\s*[–—~～]\\s*(?:<code>)?(?:' + FWRE + ')(?:</code>)?', 'g'), keep = [];
  h = h.replace(RANGE, m => '\u0004' + (keep.push(m) - 1) + '\u0004');
  const back = x => x.replace(/\u0004(\d+)\u0004/g, (m, i) => keep[i]);
  const tok = new RegExp('<code>(' + FWRE + ')</code>|(?<![\\w.#/-])(' + FWRE + ')(?![\\w-]|\\.\\d)', 'g');
  h = h.split(/(<[^>]+>)/).reduce((acc, part, i, all) => acc + (part[0] === '<' ? part : part.replace(tok, (m, a, b) => fwKey(a || b) ? M + (a || b) + M : m)), '');
  h = h.replace(new RegExp('<code>' + M + '([^' + M + ']+)' + M + '</code>', 'g'), M + '$1' + M);
  return back(h.replace(new RegExp('([^' + M + ']{0,12})' + M + '([^' + M + ']+)' + M + '(\\s*)([（(]([^）)<]{2,70})[）)])?', 'g'), (m, before, code, sp, paren, inner, at, all) => {
    const k = fwKey(code); if (!k) { return m.split(M).join(''); } const d = FW[k], names = d.slice(0, -1), src = d[d.length - 1], low = s => s.replace(/&amp;/g, '&').toLowerCase();
    if (/((?:编号|版本号)[^。；]{0,4}例如|编号如?|改成|写成|填成?|而不是|不是|没有|[A-Z]{2,3}\d{2}[–—-])\s*$/.test(strip(before)) || /^\s*(不存在|已经没有|不在|在 20\d\d\.\d+)/.test(all.slice(at + m.length, at + m.length + 8))) return before + code + sp + (paren || '');
    const rest = low(all.slice(at + m.length - (paren || '').length - 0, at + m.length + 80).replace(/^\s+/, ''));
    const word = (all.slice(0, at + before.length - 1).match(/[一-鿿A-Za-z ]{2,16}$/) || [''])[0], wb = bigrams(word.trim().slice(-Math.max(...names.map(n => n.length)))), nb = names.map(bigrams);
    if (/（$/.test(before) && /^）/.test(all.slice(at + m.length)) && nb.some(b => b.size && [...b].filter(x => wb.has(x)).length * 2 >= b.size)) return before + '\u0005';   // “SQL 注入（CWE-89）”：括号里换出来还是同一个名称，整个括号去掉
    if (paren && names.some(n => low(n).includes(low(inner)))) return before + `<span class="fw-ref" title="${esc(src + ' ' + hide(code))}">${esc(names[0])}</span>`;   // 名称里已经有括号里的词（SSRF）
    if (paren && names.some(n => low(inner).includes(low(n)))) return before + inner;                      // 编号（名称） → 名称
    if (!paren && names.some(n => rest.startsWith(low(n)))) return before;                                   // 编号 名称 → 名称
    return before + `<span class="fw-ref" title="${esc(src + ' ' + hide(code))}">${esc(names[0])}</span>` + (paren ? sp + paren : /^[\u4e00-\u9fff]/.test(rest) ? '' : sp);
  }).replace(/（\u0005）/g, ''));
}
// ---------- 章节代号（S16、P09）：换成章节标题，链接保留 ----------
let CH = null;
function chapters() {
  CH = {};
  document.querySelectorAll('.navlink[data-id]').forEach(a => { const c = a.querySelector('.code'), t = a.querySelector('span:last-child'); if (c && t && t !== c) CH[c.textContent.trim()] = [a.dataset.id, t.textContent.trim()]; });
}
function chapterNames(root) {
  if (!CH || !Object.keys(CH).length) chapters();
  root.querySelectorAll('a[href^="#"]').forEach(a => {   // 链接文字是“代号 标题”的，只去掉代号
    const m = a.textContent.match(/^\s*([FSAPT]\d{2})\s+(?=\S)/), t = m && CH[m[1]] && [...a.childNodes].find(n => n.nodeType === 3 && n.data.includes(m[1]));
    if (t && !a.closest('pre, svg, .toc')) t.data = t.data.replace(new RegExp('\\s*' + m[1] + '\\s*'), '');
  });
  root.querySelectorAll('a[href^="#"]').forEach(a => { const d = CH[a.textContent.trim()]; if (d && !a.closest('pre, svg, .toc')) { a.title = hide(a.textContent.trim()); a.textContent = '《' + d[1] + '》'; a.classList.add('ch-ref'); } });
  const re = /(?<![\w.#《-]|(?<!(?:^|\W)[FSAPT]\d\d|<\/a>)\/|(?<!\w)[A-Z]\d[–—~～-])([FSAPT]\d{2})(?![\w.-])/g, walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), todo = [];
  for (let n; (n = walk.nextNode());) {
    re.lastIndex = 0;
    if (!re.test(n.data) || !n.parentElement) continue;
    const a = n.parentElement.closest('a');
    if (a) {   // 链接里“代号 + 标题”（上一篇、下一篇、详见…）：只去掉代号
      if (a.classList.contains('ch-ref') || a.closest('pre, svg, .toc')) continue;
      const c = n.data.trim().match(/^[FSAPT]\d{2}$/) || n.data.match(/([FSAPT]\d{2})(?=\s)/), d = c && CH[c[1] || c[0]];
      if (d && a.textContent.includes(d[1].slice(0, 3))) n.data = n.data.replace(c[1] || c[0], '').replace(/^\s+(?=\S)/, '');
      continue;
    }
    if (!n.parentElement.closest('pre, code, svg, script, style, .dia-view, .eyebrow, h1, td.c, .keep')) todo.push(n);
  }
  todo.forEach(n => {
    const html = esc(n.data).replace(new RegExp(re.source + '(\\s*)(.{0,4})', 'g'), (m, c, sp, nx) => CH[c] && nx.length >= 3 && CH[c][1].startsWith(nx.slice(0, 3)) ? nx : CH[c] ? `<a class="ch-ref" href="#${CH[c][0]}" title="${hide(c)}">《${esc(CH[c][1])}》</a>` + sp + nx : m).replace(/\u0000/g, '').replace(re, (m, c) => CH[c] ? `<a class="ch-ref" href="#${CH[c][0]}" title="${hide(c)}">《${esc(CH[c][1])}》</a>` : m);
    if (html !== esc(n.data)) { const t = document.createElement('template'); t.innerHTML = html; n.replaceWith(t.content); }
  });
  // “《X》（见《X》）”：括号里重复的那一个去掉
  root.querySelectorAll('a.ch-ref').forEach(a => {
    const p = a.previousSibling, n = a.nextSibling, before = p && p.nodeType === 3 && p.previousSibling;
    if (before && before.nodeType === 1 && before.getAttribute('href') === a.getAttribute('href') && /^\s*（见\s*$/.test(p.data) && n && n.nodeType === 3 && /^\s*）/.test(n.data)) { p.remove(); n.data = n.data.replace(/^\s*）/, ''); a.remove(); }
  });
  // 标题两边不留多余的空格
  root.querySelectorAll('a.ch-ref').forEach(a => { for (const [sib, re2] of [[a.previousSibling, / +$/], [a.nextSibling, /^ +/]]) if (sib && sib.nodeType === 3 && /[\u4e00-\u9fff，。；：、（）]/.test(sib.data.replace(re2, '').slice(re2.source[0] === '^' ? 0 : -1)[0] || '')) sib.data = sib.data.replace(re2, ''); });
}
function plain(root) {
  if (!root) return;
  const cur = location.hash.slice(1).split('/')[0], one = new RegExp('^' + ID + '$'), any = new RegExp(ID + '|' + FWRE), oneFw = new RegExp('^(?:' + FWRE + ')$');
  const both = h => { const k = []; return fwHtml(plainHtml(h.replace(/<span class="keep">.*?<\/span>/gs, m => '\u0006' + (k.push(m) - 1) + '\u0006'), cur)).replace(/\u0006(\d+)\u0006/g, (m, i) => k[i]); };   // <span class="keep">：作者标明要原样显示的编号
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
  const old = [...root.querySelectorAll('table')].filter(t => /2025 版/.test(t.tHead ? t.tHead.textContent : ''));
  const hosts = new Set(), skip = n => n.closest('pre, script, style, svg, .dia-view, .keep') || old.some(t => t.contains(n));
  root.querySelectorAll('code').forEach(c => { if ((one.test(c.textContent.trim()) || oneFw.test(c.textContent.trim())) && !skip(c)) hosts.add(c.parentElement); });
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) if (any.test(n.data) && n.parentElement && !skip(n.parentElement)) hosts.add(n.parentElement.tagName === 'CODE' ? n.parentElement.parentElement : n.parentElement);
  // 从里到外处理，外层的改写不会盖掉内层
  [...hosts].filter(h => h && ![...hosts].some(o => o !== h && h.contains(o))).forEach(h => { const out = both(h.innerHTML); if (out !== h.innerHTML) h.innerHTML = out; });
  [...hosts].filter(h => h && h.isConnected && any.test(h.innerHTML.replace(/<[^>]+>/g, ''))).forEach(h => { const out = both(h.innerHTML); if (out !== h.innerHTML) h.innerHTML = out; });
  chapterNames(root);
}
const draw = window.renderDias;
window.renderDias = () => { if (draw) draw(); try { plain(document.querySelector('#view')); } catch (e) { console.error('plain', e); } };
window.plainHtml = plainHtml;
})();
