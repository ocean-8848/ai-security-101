(() => {
/* 示意图：Mermaid 与等距（isometric）SVG，点击放大。由 index.html 在每次换页后调用 window.renderDias()。 */
/* 图的定义在 dia-data.js（window.DIA_DATA）里，键是原 ASCII 图去掉空白后的哈希；
   正文里的 <pre> 文字版保留为数据源和兜底：哈希对不上或渲染失败时照常显示文字版。 */
const MERMAID_SRC = ['https://cdn.jsdelivr.net/npm/mermaid@11.17.2/dist/mermaid.min.js', 'https://unpkg.com/mermaid@11.17.2/dist/mermaid.min.js'];
const DIA = window.DIA_DATA || {};
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
document.body.insertAdjacentHTML('beforeend', `<div id="zoomBox" role="dialog" aria-modal="true" aria-label="放大查看示意图" hidden>
  <div class="zoom-bar"><span class="cap" id="zoomCap"></span><button class="icon-btn" id="zoomOut" type="button" aria-label="缩小">−</button><span id="zoomPct">100%</span><button class="icon-btn" id="zoomIn" type="button" aria-label="放大">＋</button><button class="icon-btn" id="zoomFit" type="button">适应屏幕</button><button class="icon-btn" id="zoomClose" type="button" aria-label="关闭">✕ 关闭</button></div>
  <div id="zoomStage"></div>
</div>`);
function diaHash(t) { let h = 5381; for (const ch of t.replace(/[ \t\r\n\u3000]/g, '')) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0; return h.toString(36); }

const ISO_KINDS = {
  user: ['用户 / 入口', '--ink-2', '--tint'], app: ['应用 / Agent', '--info', '--info-soft'], model: ['模型', '--buy', '--buy-soft'],
  data: ['数据 / 存储', '--warn', '--warn-soft'], ctl: ['安全控制点', '--gold', '--gold-soft'], ext: ['外部 / 不可信', '--sell', '--sell-soft'],
  tool: ['工具 / 系统', '--ink-2', '--paper'],
};
const txtW = (s, px) => [...s].reduce((w, c) => w + (c.charCodeAt(0) > 0x2e7f ? 1 : 0.56), 0) * px;
function wrapTxt(s, max) {
  const out = [];
  String(s).split('|').forEach(seg => {
    let line = '', w = 0;
    for (const c of seg) { const cw = c.charCodeAt(0) > 0x2e7f ? 1 : 0.56; if (w + cw > max && line) { out.push(line); line = ''; w = 0; } line += c; w += cw; }
    out.push(line);
  });
  return out;
}
function isoSvg(spec) {
  const kv = k => { const d = ISO_KINDS[k] || ISO_KINDS.tool; return `--c:var(${d[1]});--cs:var(${d[2]})`; };
  const used = new Set();
  let body = '', minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  const ext = (x, y) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); };
  const text = (x, y, lines, o = {}) => {
    const px = o.px || 12.5, lh = px * 1.4, anchor = o.anchor || 'middle';
    lines.forEach((l, i) => { const w = txtW(l, px); const x0 = anchor === 'middle' ? x - w / 2 : x; ext(x0 - 4, y + i * lh - px); ext(x0 + w + 4, y + i * lh + 5); });
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${px}"${o.bold ? ' font-weight="700"' : ''}${o.fill ? ` fill="${o.fill}"` : ''} class="iso-t">${lines.map((l, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${esc(l)}</tspan>`).join('')}</text>`;
  };
  const pts = a => a.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  if (spec.type === 'stack') {
    const W = 150, Hh = 62, T = 16, cx = 176, tx = 372;
    let y = 78; const rows = [];
    spec.layers.forEach(L => { const lines = wrapTxt(L.text || '', 27); const h = Math.max(72, 26 + lines.length * 17.5 + 12); rows.push({ L, lines, cy: y }); y += h; });
    for (let i = rows.length - 1; i >= 0; i--) {
      const { L, lines, cy } = rows[i]; used.add(L.kind || 'tool');
      const top = [[cx, cy - Hh], [cx + W, cy], [cx, cy + Hh], [cx - W, cy]];
      body += `<g style="${kv(L.kind)}"><polygon points="${pts([[cx - W, cy], [cx, cy + Hh], [cx, cy + Hh + T], [cx - W, cy + T]])}" fill="var(--c)" fill-opacity=".55" stroke="var(--c)"/><polygon points="${pts([[cx + W, cy], [cx, cy + Hh], [cx, cy + Hh + T], [cx + W, cy + T]])}" fill="var(--c)" fill-opacity=".8" stroke="var(--c)"/><polygon points="${pts(top)}" fill="var(--cs)" stroke="var(--c)"/><path d="M${cx + W} ${cy} H${tx - 10}" stroke="var(--c)" stroke-dasharray="3 3" fill="none"/><circle cx="${cx + W}" cy="${cy}" r="3" fill="var(--c)"/></g>`;
      ext(cx - W - 2, cy - Hh - 2); ext(cx + W, cy + Hh + T + 2);
    }
    rows.forEach(({ L, lines, cy }) => { body += text(tx, cy - 4, [L.label], { anchor: 'start', px: 14, bold: true }) + (lines[0] ? text(tx, cy + 15, lines, { anchor: 'start', fill: 'var(--ink-2)' }) : ''); });
    if (spec.flow === 'down' || spec.flow === 'up') {
      const x = cx - W - 22, y0 = rows[0].cy, y1 = rows[rows.length - 1].cy, d = spec.flow === 'down' ? 1 : -1, tip = d > 0 ? y1 : y0;
      body += `<path d="M${x} ${y0} V${y1}" stroke="var(--ink-2)" stroke-width="1.5" fill="none"/><polygon points="${pts([[x, tip + 9 * d], [x - 5, tip], [x + 5, tip]])}" fill="var(--ink-2)"/>`;
      if (spec.flowLabel) body += `<text transform="translate(${x - 10} ${(y0 + y1) / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="var(--ink-2)" class="iso-t">${esc(spec.flowLabel)}</text>`;
      ext(x - 26, y0 - 4);
    }
  } else {
    const A = 150, B = 87, S = 0.15, CH = 40;
    const P = (x, y, z = 0) => [(x - y) * A, (x + y) * B - z];
    const N = {}; (spec.nodes || []).forEach(n => N[n.id] = n);
    (spec.zones || []).forEach(z => {
      const x0 = z.x - 0.5, y0 = z.y - 0.5, x1 = x0 + z.w, y1 = y0 + z.h, c = [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)];
      c.forEach(p => ext(p[0], p[1]));
      body += `<g style="${kv(z.kind || 'tool')}"><polygon points="${pts(c)}" fill="var(--c)" fill-opacity=".07" stroke="var(--c)" stroke-dasharray="6 4"/></g>` + text(c[0][0], c[0][1] - 8, [z.label || ''], { px: 12, bold: true, fill: 'var(--ink-2)' });
    });
    let labels = '';
    (spec.edges || []).forEach(e => {
      const a = N[e.from], b = N[e.to]; if (!a || !b) return;
      let g = [[a.x, a.y]];
      if (a.x !== b.x && a.y !== b.y) g.push(e.via === 'y' ? [a.x, b.y] : [b.x, a.y]);
      g.push([b.x, b.y]);
      const trim = (p, q, d) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + (q[0] - p[0]) / L * d, p[1] + (q[1] - p[1]) / L * d]; };
      const gap = S + 0.13; g[0] = trim(g[0], g[1], gap); g[g.length - 1] = trim(g[g.length - 1], g[g.length - 2], gap + 0.04);
      const s = g.map(p => P(p[0], p[1]));
      s.forEach(p => ext(p[0], p[1]));
      const col = e.kind === 'ext' ? 'var(--sell)' : e.kind === 'ctl' ? 'var(--gold)' : 'var(--ink-2)';
      const head = (tip, from) => { const dx = tip[0] - from[0], dy = tip[1] - from[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L; return `<polygon points="${pts([[tip[0] + ux * 4, tip[1] + uy * 4], [tip[0] - ux * 8 - uy * 5, tip[1] - uy * 8 + ux * 5], [tip[0] - ux * 8 + uy * 5, tip[1] - uy * 8 - ux * 5]])}" fill="${col}"/>`; };
      body += `<polyline points="${pts(s)}" fill="none" stroke="${col}" stroke-width="1.6"${e.dash ? ' stroke-dasharray="5 4"' : ''} stroke-linejoin="round"/>` + head(s[s.length - 1], s[s.length - 2]) + (e.both ? head(s[0], s[1]) : '');
      if (e.label) {
        let bi = 0, bl = 0; for (let i = 0; i < s.length - 1; i++) { const l = Math.hypot(s[i + 1][0] - s[i][0], s[i + 1][1] - s[i][1]); if (l > bl) { bl = l; bi = i; } }
        labels += text((s[bi][0] + s[bi + 1][0]) / 2, (s[bi][1] + s[bi + 1][1]) / 2 - 7, wrapTxt(e.label, 10), { px: 11.5, fill: e.kind === 'ext' ? 'var(--sell)' : 'var(--ink)' });
      }
    });
    [...(spec.nodes || [])].sort((p, q) => (p.x + p.y) - (q.x + q.y)).forEach(n => {
      used.add(n.kind || 'tool');
      const h = n.kind === 'user' ? 16 : CH, x = n.x, y = n.y;
      const b = [P(x - S, y - S), P(x + S, y - S), P(x + S, y + S), P(x - S, y + S)], t = b.map(p => [p[0], p[1] - h]);
      ext(b[3][0] - 2, t[0][1] - 2); ext(b[1][0] + 2, b[2][1] + 2);
      let shape;
      if (n.kind === 'data') {
        const c = P(x, y), rx = S * 2 * A * 0.72, ry = rx * B / A;
        shape = `<path d="M${c[0] - rx} ${c[1] - h} V${c[1]} A${rx} ${ry} 0 0 0 ${c[0] + rx} ${c[1]} V${c[1] - h}" fill="var(--c)" fill-opacity=".7" stroke="var(--c)"/><ellipse cx="${c[0]}" cy="${c[1] - h}" rx="${rx}" ry="${ry}" fill="var(--cs)" stroke="var(--c)"/>`;
      } else {
        shape = `<polygon points="${pts([t[3], t[2], b[2], b[3]])}" fill="var(--c)" fill-opacity=".55" stroke="var(--c)"/><polygon points="${pts([t[1], t[2], b[2], b[1]])}" fill="var(--c)" fill-opacity=".8" stroke="var(--c)"/><polygon points="${pts(t)}" fill="var(--cs)" stroke="var(--c)"/>`;
      }
      body += `<g style="${kv(n.kind)}" stroke-linejoin="round">${shape}</g>`;
      const lines = wrapTxt(n.label || "", 11);
      labels += text(b[2][0], b[2][1] + 17, lines.slice(0, 1), { bold: true }) + (lines.length > 1 ? text(b[2][0], b[2][1] + 17 + 17, lines.slice(1), { px: 11.5, fill: 'var(--ink-2)' }) : '');
    });
    body += labels;
  }
  /* 图例 */
  const ks = Object.keys(ISO_KINDS).filter(k => used.has(k));
  let lx = minX + 4; const ly = maxY + 30; let legend = '';
  if (ks.length > 1) ks.forEach(k => { const d = ISO_KINDS[k]; legend += `<rect x="${lx}" y="${ly - 10}" width="12" height="12" rx="2" fill="var(${d[2]})" stroke="var(${d[1]})"/><text x="${lx + 17}" y="${ly}" font-size="11.5" fill="var(--ink-2)" class="iso-t">${d[0]}</text>`; lx += 17 + txtW(d[0], 11.5) + 16; });
  if (legend) { ext(lx, ly + 8); }
  const pad = 14, vw = maxX - minX + pad * 2, vh = maxY - minY + pad * 2;
  /* var() 不能写在 SVG 表现属性里，统一挪进 style */
  body = (body + legend).replace(/<(\w+)((?:\s[\w-]+="[^"]*")*)\s*(\/?)>/g, (m, tag, attrs, sl) => { let st = ''; attrs = attrs.replace(/\s(fill|stroke)="(var\([^"]*\))"/g, (x, k, val) => { st += k + ':' + val + ';'; return ''; }); return st ? `<${tag}${attrs} style="${st}"${sl}>` : m; }); legend = '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(minX - pad).toFixed(0)} ${(minY - pad).toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}" width="${vw.toFixed(0)}" role="img" class="iso">${body}${legend}</svg>`;
}

let mermaidLoad = null;
function loadMermaid() {
  if (window.mermaid) return Promise.resolve();
  if (!mermaidLoad) mermaidLoad = MERMAID_SRC.reduce((p, src) => p.catch(() => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => window.mermaid ? ok() : no(); s.onerror = no; document.head.appendChild(s); })), Promise.reject()).catch(e => { mermaidLoad = null; throw e; });
  return mermaidLoad;
}
function mermaidInit() {
  const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
  const dark = cs.colorScheme.trim() === 'dark';
  window.mermaid.initialize({
    startOnLoad: false, securityLevel: 'strict', theme: 'base', fontFamily: v('--f-body'),
    flowchart: { htmlLabels: true, curve: 'basis', nodeSpacing: 36, rankSpacing: 44, padding: 10, useMaxWidth: true },
    sequence: { useMaxWidth: true, mirrorActors: false, actorMargin: 36, messageMargin: 34 },
    themeVariables: {
      darkMode: dark, background: v('--paper'), fontSize: '14px', primaryColor: v('--tint'), primaryTextColor: v('--ink'), primaryBorderColor: v('--ink-2'),
      secondaryColor: v('--info-soft'), tertiaryColor: v('--ground'), lineColor: v('--ink-2'), textColor: v('--ink'), mainBkg: v('--tint'), nodeBorder: v('--ink-2'),
      clusterBkg: v('--ground'), clusterBorder: v('--rule'), titleColor: v('--ink'), edgeLabelBackground: v('--paper'),
      actorBkg: v('--tint'), actorBorder: v('--ink-2'), actorTextColor: v('--ink'), actorLineColor: v('--ink-2'), signalColor: v('--ink'), signalTextColor: v('--ink'),
      labelBoxBkgColor: v('--tint'), labelBoxBorderColor: v('--ink-2'), labelTextColor: v('--ink'), loopTextColor: v('--ink'),
      noteBkgColor: v('--gold-soft'), noteBorderColor: v('--gold'), noteTextColor: v('--ink'), activationBkgColor: v('--info-soft'), activationBorderColor: v('--info'), sequenceNumberColor: v('--paper'),
    },
  });
  const c = (k, a, b) => `\nclassDef ${k} fill:${v(a)},stroke:${v(b)},color:${v('--ink')}`;
  return c('ext', '--sell-soft', '--sell') + c('ctl', '--gold-soft', '--gold') + c('ok', '--buy-soft', '--buy') + c('info', '--info-soft', '--info') + c('warn', '--warn-soft', '--warn') + `\nclassDef mute fill:${v('--paper')},stroke:${v('--rule')},color:${v('--ink-2')}`;
}
let diaSeq = 0, diaGen = 0;
function renderDias() {
  const gen = ++diaGen, jobs = [];
  document.querySelectorAll('#view pre').forEach(pre => {
    if (pre.querySelector('code') || pre.closest('.dia-alt')) return;
    const d = DIA[diaHash(pre.textContent)]; if (!d) return;
    const fig = document.createElement('figure'); fig.className = 'dia';
    fig.innerHTML = `<div class="dia-view" role="button" tabindex="0" aria-label="示意图：${esc(d.c || '')}。点击放大"></div><figcaption>${esc(d.c || '')}<span class="dia-hint">点击图片放大</span></figcaption><details class="dia-alt"><summary>文字版</summary></details>`;
    pre.replaceWith(fig); fig.querySelector('.dia-alt').appendChild(pre);
    const view = fig.querySelector('.dia-view');
    if (d.k === 'iso') { try { view.innerHTML = isoSvg(d.s); } catch (e) { diaFail(fig); } }
    else { view.innerHTML = '<p class="dia-wait">正在绘制示意图……</p>'; jobs.push([fig, d]); }
  });
  if (jobs.length) loadMermaid().then(async () => {
    if (gen !== diaGen) return;
    const defs = mermaidInit();
    for (const [fig, d] of jobs) {
      if (gen !== diaGen || !fig.isConnected) return;
      try { const r = await window.mermaid.render('mmd' + (++diaSeq), /^\s*(flowchart|graph)\b/.test(d.s) ? d.s + defs : d.s); if (fig.isConnected) fig.querySelector('.dia-view').innerHTML = r.svg; }
      catch (e) { document.getElementById('dmmd' + diaSeq)?.remove(); diaFail(fig); }
    }
  }, () => { if (gen === diaGen) jobs.forEach(j => diaFail(j[0])); });
}
function diaFail(fig) { if (!fig.isConnected) return; const pre = fig.querySelector('.dia-alt pre'); if (pre) fig.replaceWith(pre); }
function redrawMermaid() {
  if (!window.mermaid) return;
  const gen = ++diaGen, defs = mermaidInit();
  (async () => { for (const fig of document.querySelectorAll('#view figure.dia')) { const pre = fig.querySelector('.dia-alt pre'), d = pre && DIA[diaHash(pre.textContent)]; if (!d || d.k === 'iso') continue; if (gen !== diaGen) return; try { const r = await window.mermaid.render('mmd' + (++diaSeq), /^\s*(flowchart|graph)\b/.test(d.s) ? d.s + defs : d.s); fig.querySelector('.dia-view').innerHTML = r.svg; } catch (e) {} } })();
}

/* 放大查看：点图打开；在大图上点击在“适应屏幕”和 2 倍之间切换，也可用按钮逐级缩放 */
const zoom = { z: 1, fit: 1, w: 0, h: 0, svg: null, from: null };
function zoomSet(z, cx, cy) {
  const st = $('#zoomStage'), old = zoom.z; zoom.z = Math.min(8, Math.max(0.5, z));
  const r = zoom.svg.getBoundingClientRect(), px = cx == null ? st.clientWidth / 2 : cx, py = cy == null ? st.clientHeight / 2 : cy;
  const fx = (px - (r.left - st.getBoundingClientRect().left)) / r.width, fy = (py - (r.top - st.getBoundingClientRect().top)) / r.height;
  const w = zoom.w * zoom.fit * zoom.z, h = zoom.h * zoom.fit * zoom.z;
  zoom.svg.setAttribute('width', w); zoom.svg.setAttribute('height', h);
  zoom.svg.style.cursor = zoom.z > 1 ? 'zoom-out' : 'zoom-in';
  $('#zoomPct').textContent = Math.round(zoom.z * 100) + '%';
  if (old !== zoom.z) { st.scrollLeft = fx * w - px; st.scrollTop = fy * h - py; if (w <= st.clientWidth) st.scrollLeft = 0; if (h <= st.clientHeight) st.scrollTop = 0; }
}
function zoomOpen(view) {
  const src = view.querySelector('svg'); if (!src) return;
  const vb = src.viewBox.baseVal, box = $('#zoomBox'), st = $('#zoomStage');
  zoom.from = view; zoom.w = vb && vb.width ? vb.width : src.getBoundingClientRect().width; zoom.h = vb && vb.height ? vb.height : src.getBoundingClientRect().height;
  zoom.svg = src.cloneNode(true); zoom.svg.removeAttribute('style'); zoom.svg.style.maxWidth = 'none'; zoom.svg.style.flex = 'none'; zoom.svg.style.margin = 'auto';
  st.innerHTML = ''; st.appendChild(zoom.svg);
  $('#zoomCap').textContent = view.parentNode.querySelector('figcaption')?.firstChild?.textContent || '';
  box.hidden = false; document.body.style.overflow = 'hidden';
  zoom.fit = Math.min((st.clientWidth - 32) / zoom.w, (st.clientHeight - 32) / zoom.h, 2.2); zoom.z = 0; zoomSet(1);
  $('#zoomClose').focus();
}
function zoomClose() { const box = $('#zoomBox'); if (box.hidden) return; box.hidden = true; $('#zoomStage').innerHTML = ''; document.body.style.overflow = ''; if (zoom.from && zoom.from.isConnected) zoom.from.focus({ preventScroll: true }); }
$('#view').addEventListener('click', e => { const v = e.target.closest('.dia-view'); if (v) zoomOpen(v); });
$('#view').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('dia-view')) { e.preventDefault(); zoomOpen(e.target); } });
$('#zoomStage').addEventListener('click', e => { const st = $('#zoomStage').getBoundingClientRect(); if (e.target.closest('svg')) zoomSet(zoom.z > 1 ? 1 : 2, e.clientX - st.left, e.clientY - st.top); else zoomClose(); });
$('#zoomStage').addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const st = $('#zoomStage').getBoundingClientRect(); zoomSet(zoom.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - st.left, e.clientY - st.top); }, { passive: false });
$('#zoomIn').addEventListener('click', () => zoomSet(zoom.z * 1.25));
$('#zoomOut').addEventListener('click', () => zoomSet(zoom.z / 1.25));
$('#zoomFit').addEventListener('click', () => zoomSet(1));
$('#zoomClose').addEventListener('click', zoomClose);
document.addEventListener('keydown', e => { if ($('#zoomBox').hidden) return; if (e.key === 'Escape') zoomClose(); else if (e.key === '+' || e.key === '=') zoomSet(zoom.z * 1.25); else if (e.key === '-') zoomSet(zoom.z / 1.25); else if (e.key === '0') zoomSet(1); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redrawMermaid);

window.renderDias = renderDias;
window.redrawMermaid = redrawMermaid;
})();
