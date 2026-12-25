(() => {
/* 示意图：结构图用 Mermaid，实物图用 dia-kit.js 的等距物件；点击后全屏查看，可平移和缩放。
   “横向分层带”类的结构图先交给 dia-band.js 画成 HTML，画不了的才用 Mermaid。
   画法与配色跟 AI-Development-Security-Solution 的《编写规范》第 6 节一致。由 index.html 在每次换页后调用 window.renderDias()。
   图的定义在 dia-data.js（window.DIA_DATA）里，键是原 ASCII 图去掉空白后的哈希；
   正文里的 <pre> 文字版保留为数据源和兜底：哈希对不上或渲染失败时照常显示文字版。 */
const MERMAID_SRC = ['https://cdn.jsdelivr.net/npm/mermaid@11.17.2/dist/mermaid.min.js', 'https://unpkg.com/mermaid@11.17.2/dist/mermaid.min.js'];
const DIA = window.DIA_DATA || {}, K = window.DIAKIT;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
document.body.insertAdjacentHTML('beforeend', (K ? K.iconSheet() : '') + `<div class="viewer" id="viewer" hidden role="dialog" aria-modal="true" aria-labelledby="viewerTitle">
  <div class="viewer-bar">
    <span class="vt" id="viewerTitle">示意图</span>
    <button class="vbtn" id="vOut" type="button" aria-label="缩小">−</button>
    <span class="zoomv" id="vZoom">100%</span>
    <button class="vbtn" id="vIn" type="button" aria-label="放大">+</button>
    <button class="vbtn" id="v100" type="button">1:1</button>
    <button class="vbtn vfit" id="vFit" type="button">适应屏幕</button>
    <button class="vbtn vclose" id="vClose" type="button" aria-label="关闭">✕ 关闭</button>
    <span class="viewer-hint">拖拽或滚轮平移 · Ctrl+滚轮 / 双指捏合 / + − 缩放 · 双击放大 · 0 适应屏幕 · Esc 关闭</span>
  </div>
  <div class="viewer-port fig" id="viewerPort"><div class="viewer-stage" id="viewerStage"></div></div>
</div>`);
function diaHash(t) { let h = 5381; for (const ch of t.replace(/[ \t\r\n\u3000]/g, '')) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0; return h.toString(36); }

// ---------- 实物图：{ layout: 'story' | 'pair' | 'columns' | 'lanes' | 'row', … }，物件写名字或 [名字, 参数…] ----------
const WRAPS = new Set(['dome', 'tank', 'glassed', 'noEntry', 'okay', 'beside', 'laptop']);
const colour = c => ({ red: K.RED, green: K.GREEN, blue: K.BLUE, gold: K.GOLD, ink: K.INK }[c] || c);
function art(a) {
  if (typeof a === 'string') { if (typeof K[a] !== 'function') throw new Error('没有这个物件：' + a); return K[a](); }
  const [name, ...args] = a;
  if (typeof K[name] !== 'function') throw new Error('没有这个物件：' + name);
  return K[name](...args.map(v => WRAPS.has(name) && (Array.isArray(v) || (typeof v === 'string' && typeof K[v] === 'function')) ? art(v)
    : v && typeof v === 'object' && !Array.isArray(v) && v.tone ? { ...v, tone: colour(v.tone) } : v));
}
const steps = list => list.map(p => ({ ...p, art: art(p.art), c: p.c && colour(p.c), k: p.k ? colour(p.k) : undefined }));
const cell = c => [art(c[0]), ...c.slice(1)];
let picSeq = 0;
function picSvg(s) {
  const alt = s.alt || '';
  let f;
  if (s.layout === 'story') f = K.story(alt, steps(s.steps), s.links, s.fixes.map(([n, ...c]) => [n, ...cell(c)]), s.title);
  else if (s.layout === 'pair') f = K.pair(alt, [s.bad[0], steps(s.bad[1]), s.bad[2]], [s.good[0], steps(s.good[1]), s.good[2]]);
  else if (s.layout === 'columns') f = K.columns(alt, s.cols.map(([a, t, bad, good]) => [art(a), t, cell(bad), cell(good)]), s.end);
  else if (s.layout === 'lanes') {   // 几条路各画一排：[标题, 站点, 箭头上的字, 颜色]
    const L = s.lanes.map(([t, st, links, c]) => [t, steps(st), links, colour(c || 'red')]), S = Math.max(...L.map(l => K.room(l[1]))) + 40, H = S + 112;
    f = [K.W, L.length * H, alt, L.map(([t, st, links, c], i) => K.at(0, i * H, K.head(32, t, c) + K.accent(c, K.row(S, st, links, s.number === true)))).join('')];
  }
  else if (s.layout === 'row') { const st = steps(s.steps), S = K.room(st); f = [K.W, S + 118, alt, K.row(S, st, s.links, s.number !== false)]; }
  else throw new Error('没有这个版式：' + s.layout);
  return K.svg('pic' + (++picSeq), f[0], f[1], esc(f[2]), f[3]);
}

// ---------- Mermaid：图源写固定的浅色色值，画好后换成 dia-kit.js 的 CSS 变量，所以切换主题时不用重画 ----------
const MMD_VAR = {
  '#fffefb': 'panel', '#b99a6b': 'pe', '#2d2a26': 'ink', '#5b6370': 'soft', '#fbf7ef': 'bg1', '#f6efe1': 'band', '#d9c9a8': 'rule', '#fefefe': 'bg1',
  '#f8edcc': 'goldT', '#b38300': 'gold', '#e3ebf9': 'sigT', '#2f66c9': 'sig', '#ece6f8': 'violT', '#6b4fbb': 'viol', '#fbead0': 'oraT', '#b65f00': 'ora', '#dcf2e7': 'fixT', '#0e8f63': 'fix', '#fae1e5': 'riskT', '#c93246': 'risk',
};
const toHex = (r, g, b) => '#' + [r, g, b].map(v => (+v).toString(16).padStart(2, '0')).join('');
const followTheme = svg => svg.replace(/#[0-9a-f]{6}\b|rgb\((\d+), ?(\d+), ?(\d+)\)/gi, (m, r, g, b) => { const v = MMD_VAR[r === undefined ? m.toLowerCase() : toHex(r, g, b)]; return v ? `var(--g-${v})` : m; });
const MMD_BG = '#fbf7ef', MMD_INK = '#2d2a26';
// 每张流程图都可以直接用的类：bad 控制失效点（红），ctl 控制点（绿）；gov / usr / sec / run 是四种层底色，grp 是层内分组，row 是一条长链折行时每一行的浅色衬底。
const CLASSES = `
classDef bad fill:#fae1e5,stroke:#c93246,color:#2d2a26
classDef ctl fill:#dcf2e7,stroke:#0e8f63,color:#2d2a26
classDef gov fill:#f8edcc,stroke:#b38300,color:#2d2a26
classDef usr fill:#e3ebf9,stroke:#2f66c9,color:#2d2a26
classDef sec fill:#ece6f8,stroke:#6b4fbb,color:#2d2a26
classDef run fill:#fbead0,stroke:#b65f00,color:#2d2a26
classDef grp fill:#fffefb,stroke:#b99a6b,stroke-dasharray:4 3,color:#2d2a26
classDef row fill:#fffefb,stroke:none,color:#2d2a26`;
let mermaidLoad = null, mmdReady = false, diaSeq = 0, diaGen = 0;
function loadMermaid() {
  if (window.mermaid) return Promise.resolve();
  if (!mermaidLoad) mermaidLoad = MERMAID_SRC.reduce((p, src) => p.catch(() => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => window.mermaid ? ok() : no(); s.onerror = no; document.head.appendChild(s); })), Promise.reject()).catch(e => { mermaidLoad = null; throw e; });
  return mermaidLoad;
}
function initMermaid() {
  if (mmdReady) return;
  mmdReady = true;
  window.mermaid.initialize({
    startOnLoad: false, securityLevel: 'strict', theme: 'base',
    fontFamily: '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
    flowchart: { curve: 'basis', padding: 11, nodeSpacing: 26, rankSpacing: 40 },
    sequence: { actorMargin: 16, width: 128, messageMargin: 30, messageFontSize: 15, actorFontSize: 15, noteFontSize: 14, mirrorActors: false },
    gantt: { leftPadding: 150, barHeight: 18, fontSize: 12, sectionFontSize: 13 },
    themeVariables: {
      darkMode: false, background: MMD_BG, fontSize: '14px',
      primaryColor: '#fffefb', primaryBorderColor: '#b99a6b', primaryTextColor: MMD_INK,
      secondaryColor: '#e3ebf9', tertiaryColor: '#f6efe1',
      lineColor: '#5b6370', textColor: MMD_INK, mainBkg: '#fffefb', nodeBorder: '#b99a6b',
      clusterBkg: '#f6efe1', clusterBorder: '#d9c9a8', titleColor: MMD_INK,
      edgeLabelBackground: MMD_BG, noteBkgColor: '#f8edcc', noteTextColor: MMD_INK, noteBorderColor: '#b38300',
      actorBkg: '#fffefb', actorBorder: '#b99a6b', actorTextColor: MMD_INK, actorLineColor: '#b99a6b',
      signalColor: '#5b6370', signalTextColor: MMD_INK, labelBoxBkgColor: '#f6efe1', labelBoxBorderColor: '#d9c9a8',
      labelTextColor: MMD_INK, loopTextColor: MMD_INK, activationBkgColor: '#e3ebf9', activationBorderColor: '#2f66c9',
      sequenceNumberColor: '#fefefe',
      sectionBkgColor: '#f6efe1', altSectionBkgColor: '#fbf7ef', sectionBkgColor2: '#f6efe1',
      taskBkgColor: '#e3ebf9', taskBorderColor: '#2f66c9', taskTextColor: MMD_INK, taskTextLightColor: MMD_INK, taskTextOutsideColor: MMD_INK,
      activeTaskBkgColor: '#dcf2e7', activeTaskBorderColor: '#0e8f63', gridColor: '#d9c9a8', todayLineColor: '#c93246',
      stateLabelColor: MMD_INK, stateBkg: '#fffefb', stateBorder: '#b99a6b', transitionColor: '#5b6370', transitionLabelColor: MMD_INK,
    },
  });
}
// 节点文字以图标开头时，换成 dia-kit.js 画的物件。渲染前留出两行空位，并用一个私用区字符记住是哪一个。
const ICON_HEIGHT = 44, MARK = /[\ue000-\uf8ff]/;
const iconId = cp => { const id = 'icon-' + cp.toString(16); return document.getElementById(id) ? id : null; };
const iconList = [];
const markIcons = src => src.replace(/(^\s*(?:participant|actor) \w+ as |[[({]")(\p{Extended_Pictographic})\ufe0f?\s*/gmu, (m, before, e) => {
  const id = iconId(e.codePointAt(0));
  if (!id) return m;
  const mark = String.fromCharCode(0xe000 + iconList.push(id) - 1);
  return before.endsWith('"') ? `${before}${mark}<br/> <br/>` : before + mark;
});
function putIcon(parent, mark, x, y, height) {
  const id = iconList[mark.charCodeAt(0) - 0xe000], u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  const [, , w, h] = document.getElementById(id).getAttribute('viewBox').split(' ').map(Number);
  const s = Math.min(height / h, height * 1.7 / w);
  for (const [k, v] of Object.entries({ href: '#' + id, width: w * s, height: h * s, x: x - w * s / 2, y: y + height - h * s })) u.setAttribute(k, v);
  parent.appendChild(u);
}
function takeMark(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) { const m = n.data.match(MARK); if (m) { n.data = n.data.replace(MARK, ' '); return m[0]; } }
  return null;
}
function finish(svg) {
  svg.querySelectorAll('g.cluster > rect').forEach(r => { r.setAttribute('rx', 14); r.setAttribute('ry', 14); });
  svg.querySelectorAll('g.node').forEach(n => {
    const sh = n.querySelector(':scope > rect');
    if (sh && !(+sh.getAttribute('rx'))) { sh.setAttribute('rx', 8); sh.setAttribute('ry', 8); }
    const label = n.querySelector('g.label'), mark = label && takeMark(label);
    if (!mark) return;
    const y = +(label.getAttribute('transform') || '').match(/,\s*(-?[\d.]+)/)?.[1] || 0;
    putIcon(n, mark, 0, y - 5, ICON_HEIGHT);
  });
  svg.querySelectorAll('text.actor').forEach(t => {
    const mark = takeMark(t);
    if (!mark) return;
    const r = t.parentNode.querySelector('rect.actor');
    if (!r) return;
    const x = +r.getAttribute('x') + r.getAttribute('width') / 2, y = +r.getAttribute('y');
    t.querySelectorAll('tspan').forEach(s => { s.textContent = s.textContent.trim(); });
    t.style.transform = 'translateY(19px)';
    putIcon(t.parentNode, mark, x, y + 4, 36);
  });
  svg.classList.add('fig');
  svg.style.backgroundColor = 'var(--g-bg1)';
}
async function drawMermaid(view, src) {
  if (/^\s*(flowchart|graph)\b/.test(src)) src += CLASSES;
  const id = 'mmd' + (++diaSeq);
  try {
    const { svg } = await window.mermaid.render(id, markIcons(src));
    const holder = document.createElement('div');
    holder.innerHTML = followTheme(svg);
    const el = holder.firstElementChild;
    view.replaceChildren(el);
    finish(el);
    el.style.setProperty('--dw', el.viewBox.baseVal.width);   // 字号下限要用，见 dia.css
    markScroll(view);
  } catch (e) { document.getElementById('d' + id)?.remove(); throw e; }
}

// 图比容器宽时，在图下提示可以左右滑动
const markScroll = view => { const f = view.closest('.dia'); if (f) f.classList.toggle('scrolls', view.scrollWidth > view.clientWidth + 2); };
addEventListener('resize', () => document.querySelectorAll('.dia-view.ready').forEach(markScroll));
function ready(view) {
  view.classList.add('ready');
  const chip = document.createElement('span');
  chip.className = 'zoom-chip'; chip.textContent = '⤢ 点击放大';
  view.prepend(chip);
  markScroll(view);
}
function renderDias() {
  const gen = ++diaGen, jobs = [];
  document.querySelectorAll('#view pre').forEach(pre => {
    if (pre.querySelector('code') || pre.closest('.dia-alt')) return;
    const d = DIA[diaHash(pre.textContent)]; if (!d || !K) return;
    const h = diaHash(pre.textContent), fig = document.createElement('figure'); fig.className = 'dia'; fig.dataset.h = h;
    fig.innerHTML = `<p class="dia-more">← 左右滑动看全图，或点图全屏查看 →</p><div class="dia-view fig${d.k === 'pic' ? ' pic' : ''}" role="button" tabindex="0" aria-label="示意图：${esc(d.c || '')}。点击放大"></div>${d.k === 'm' ? legend(d.s) : ''}<figcaption>${esc(d.c || '')}</figcaption>`
      + (d.p && d.p.length ? `<div class="dia-points"><b>读图要点</b><ul>${d.p.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '')
      + '<details class="dia-alt"><summary>文字版</summary></details>';
    pre.replaceWith(fig); fig.querySelector('.dia-alt').appendChild(pre);
    const view = fig.querySelector('.dia-view');
    if (d.k === 'pic') { try { view.innerHTML = picSvg(d.s); ready(view); } catch (e) { console.error('示意图', e); diaFail(fig); } }
    else if (bandInto(view, d.s)) ready(view);
    else { view.innerHTML = '<p class="dia-wait">正在绘制示意图……</p>'; jobs.push([fig, d]); }
  });
  if (jobs.length) loadMermaid().then(async () => {
    if (gen !== diaGen) return;
    initMermaid();
    for (const [fig, d] of jobs) {
      if (gen !== diaGen || !fig.isConnected) return;
      const view = fig.querySelector('.dia-view');
      try { await drawMermaid(view, d.s); ready(view); } catch (e) { console.error('示意图', e); diaFail(fig); }
    }
  }, () => { if (gen === diaGen) jobs.forEach(j => diaFail(j[0])); });
}
// 分层带优先用 dia-band.js 画成可重排的 HTML；它画不了的才交给 Mermaid
const bandIcon = e => { const id = iconId(e.codePointAt(0)); if (!id) return ''; const [, , w, h] = document.getElementById(id).getAttribute('viewBox').split(' ').map(Number), k = Math.min(34 / h, 46 / w); return `<svg class="bi" width="${(w * k).toFixed(1)}" height="${(h * k).toFixed(1)}" aria-hidden="true"><use href="#${id}" width="${w * k}" height="${h * k}"/></svg>`; };
function bandInto(view, src) {
  let h = null;
  try { h = window.DIABAND && window.DIABAND(src, bandIcon); } catch (e) { console.error('分层带', e); }
  if (h) { view.classList.add('banded'); view.innerHTML = h; }
  return !!h;
}
// 图里用了绿色或红色时，图下写明含义
const legend = src => { const c = /:::ctl|\bctl\b/.test(src), b = /:::bad|\bbad\b/.test(src); return c || b ? `<p class="dia-key">${c ? '<span class="k ctl">绿色：控制点</span>' : ''}${b ? '<span class="k bad">红色：失效点或攻击入口</span>' : ''}</p>` : ''; };
function diaFail(fig) { if (!fig.isConnected) return; const pre = fig.querySelector('.dia-alt pre'); if (pre) fig.replaceWith(pre); }

// ---------- 全屏查看：平移与缩放 ----------
const viewer = (() => {
  const box = $('#viewer'), port = $('#viewerPort'), stage = $('#viewerStage'), zoomLabel = $('#vZoom'), titleEl = $('#viewerTitle');
  let svg = null, home = null, opener = null, w = 0, h = 0, s = 1, x = 0, y = 0;
  const MIN = 0.1, MAX = 8;
  const apply = () => { stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`; zoomLabel.textContent = Math.round(s * 100) + '%'; };
  const rect = () => port.getBoundingClientRect();
  function zoomAt(f, cx, cy) { const ns = Math.min(MAX, Math.max(MIN, s * f)); x = cx - (cx - x) * ns / s; y = cy - (cy - y) * ns / s; s = ns; apply(); }
  const zoomCenter = f => { const r = rect(); zoomAt(f, r.width / 2, r.height / 2); };
  function fit() {
    const r = rect(), pad = 24;
    s = Math.min(MAX, Math.max(MIN, Math.min((r.width - pad * 2) / w, (r.height - pad * 2) / h)));
    x = (r.width - w * s) / 2; y = (r.height - h * s) / 2; apply();
  }
  // 先放进整张图；如果那样小得看不清（手机上的宽图），就从左边用看得清的大小开始，让读者平移。
  function initial() { fit(); if (s >= 0.45) return; const r = rect(); s = 0.6; x = 16; y = Math.max(16, (r.height - h * s) / 2); apply(); }
  function actual() { const r = rect(); s = 1; x = (r.width - w) / 2; y = Math.max(24, (r.height - h) / 2); apply(); }
  function open(view) {
    const el = view.querySelector(':scope > svg, :scope > .bands');
    if (!el) return;
    const band = !el.ownerSVGElement && el.classList.contains('bands');
    const vb = (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), bb = el.getBoundingClientRect();
    w = vb[2] || bb.width; h = vb[3] || bb.height;
    svg = el; opener = view; home = { parent: el.parentNode, next: el.nextSibling, style: el.getAttribute('style'), width: el.getAttribute('width'), height: el.getAttribute('height') };
    view.style.minHeight = bb.height + 'px';
    if (band) { w = innerWidth < 700 ? 360 : 960; el.style.width = w + 'px'; }
    else { el.setAttribute('width', w); el.setAttribute('height', h); el.style.maxWidth = 'none'; }
    stage.appendChild(el);
    const doc = $('#view h1'), cap = view.parentNode.querySelector('figcaption');
    titleEl.textContent = [doc && doc.textContent, cap && cap.textContent].filter(Boolean).join(' · ') || '示意图';
    box.hidden = false;
    if (band) h = el.offsetHeight;
    document.documentElement.style.overflow = 'hidden';
    initial();
    $('#vClose').focus();
  }
  function close() {
    if (box.hidden) return;
    if (svg && home) {
      home.style === null ? svg.removeAttribute('style') : svg.setAttribute('style', home.style);
      home.width === null ? svg.removeAttribute('width') : svg.setAttribute('width', home.width);
      home.height === null ? svg.removeAttribute('height') : svg.setAttribute('height', home.height);
      if (home.parent.isConnected) home.parent.insertBefore(svg, home.next); else svg.remove();
    }
    box.hidden = true; svg = null;
    document.documentElement.style.overflow = '';
    if (opener) opener.style.minHeight = '';
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  }
  // 滚轮：默认平移；按住 Ctrl/⌘ 或触控板捏合时缩放
  port.addEventListener('wheel', e => {
    e.preventDefault();
    const r = rect();
    if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-Math.max(-25, Math.min(25, e.deltaY)) * 0.01), e.clientX - r.left, e.clientY - r.top);
    else { x -= e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX; y -= e.shiftKey && !e.deltaX ? 0 : e.deltaY; apply(); }
  }, { passive: false });
  // 指针：一个拖动，两个捏合
  const pts = new Map();
  let last = null;
  port.addEventListener('pointerdown', e => { port.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); port.classList.add('dragging'); last = null; });
  port.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { x += e.clientX - prev.x; y += e.clientY - prev.y; apply(); return; }
    const [a, b] = [...pts.values()], r = rect();
    const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
    if (last) { x += mx - last.mx; y += my - last.my; zoomAt(d / last.d, mx, my); }
    last = { d, mx, my };
  });
  const up = e => { pts.delete(e.pointerId); last = null; if (!pts.size) port.classList.remove('dragging'); };
  port.addEventListener('pointerup', up);
  port.addEventListener('pointercancel', up);
  port.addEventListener('dblclick', e => { const r = rect(); zoomAt(2, e.clientX - r.left, e.clientY - r.top); });
  $('#vIn').addEventListener('click', () => zoomCenter(1.25));
  $('#vOut').addEventListener('click', () => zoomCenter(0.8));
  $('#vFit').addEventListener('click', fit);
  $('#v100').addEventListener('click', actual);
  $('#vClose').addEventListener('click', close);
  addEventListener('resize', () => { if (!box.hidden) fit(); });
  addEventListener('hashchange', close);
  document.addEventListener('keydown', e => {
    if (box.hidden) {
      const view = e.target.closest && e.target.closest('.dia-view.ready');
      if (view && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(view); }
      return;
    }
    const k = e.key, step = 60;
    if (k === 'Escape') close();
    else if (k === '+' || k === '=') zoomCenter(1.25);
    else if (k === '-' || k === '_') zoomCenter(0.8);
    else if (k === '0') fit();
    else if (k === 'ArrowLeft') { x += step; apply(); }
    else if (k === 'ArrowRight') { x -= step; apply(); }
    else if (k === 'ArrowUp') { y += step; apply(); }
    else if (k === 'ArrowDown') { y -= step; apply(); }
    else if (k === 'Tab') { const f = [...box.querySelectorAll('button')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); return; }
    else return;
    e.preventDefault();
  });
  document.addEventListener('click', e => { const view = e.target.closest && e.target.closest('.dia-view.ready'); if (view && box.hidden) open(view); });
  return { open, close };
})();

window.renderDias = renderDias;
window.redrawMermaid = () => {};   // 颜色走 CSS 变量，切换主题不用重画
})();
