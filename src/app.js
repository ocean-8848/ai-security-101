/* ---------- 建索引 ---------- */
const DOCS=Object.create(null), ORDER=Object.keys(pages);
for(const [id,title] of Object.entries(pages)) DOCS[id]={id,title,code:''};
PARTS.forEach(p => p.groups.forEach(g => g.items.forEach(([id, code, title, one, pts, pre, owasp]) => {
  DOCS[id] = { id, code, title, one, pts, pre: pre || [], owasp: owasp || '', part: p, group: g };
  ORDER.push(id);
})));

const chapters=ORDER.filter(id=>DOCS[id].part);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const ln = id => DOCS[id] ? `<a href="#${id}">${esc((DOCS[id].code ? DOCS[id].code + ' ' : '') + DOCS[id].title)}</a>` : '';

/* ---------- 目录栏 ---------- */
function renderNav() {
  const top = `<div class="toplinks" style="margin-top:14px">${Object.keys(pages).map(id => `<a class="navlink" href="#${id}" data-id="${id}">${esc(DOCS[id].title)}</a>`).join('')}</div>`;
  $('#navGroups').innerHTML = top + PARTS.map(p => `<details class="part" open><summary><h3>${esc(p.name)}</h3></summary><div class="part-body">${p.groups.map(g => `<details class="group" data-g="${g.id}"><summary><h4>${esc(g.name)}<span class="gcount">${g.items.length}</span></h4></summary>${g.items.map(([id, code, title]) => `<a class="navlink" href="#${id}" data-id="${id}"><span class="code">${code}</span><span>${esc(title)}</span></a>`).join('')}</details>`).join('')}</div></details>`).join('');
}
function markNav(id) {
  document.querySelectorAll('.navlink').forEach(a => { if (a.dataset.id === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const d = DOCS[id];
  if (d && d.group) { const g = document.querySelector(`.group[data-g="${d.group.id}"]`); if (g) g.open = true; }
}

/* ---------- 页面 ---------- */
function tableFor(g, line) {
  const third = line === 's' ? '<th>OWASP LLM 2026</th>' : '';
  return `<div class="table-wrap"><table class="stack"><thead><tr><th>#</th><th>章节</th><th>你会学到</th>${third}</tr></thead><tbody>${g.items.map(([id, code, title, one, , , ow]) => `<tr><td class="c">${code}</td><td>${ln(id).replace(/>[A-Z]\d+[a-z]? /, '>')}</td><td>${esc(one)}</td>${line === 's' ? `<td class="c">${esc(ow || '—')}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}
function catalogHtml() {
  const P = id => PARTS.find(p => p.id === id);
  const tiers = id => P(id).groups.map(g => `<div class="tier"><b>${esc(g.name.split(' · ')[0])}</b><span>${g.items.map(([i, c]) => `<a href="#${i}">${c}</a>`).join(' ')} · ${esc(g.name.split(' · ')[1] || '')}</span></div>`).join('');
  const count = chapters.length;
  return `<h1>AI 安全学习手册（Security for AI · AI for Security）</h1>
<blockquote><p>目标：由浅入深，先看懂 AI 系统会在哪里出错，再学会用 AI 把安全工作做得更快更准；最后能以安全工程师的身份动手：做威胁建模、做红队测试、搭安全 Agent 并评估它。<br>形式：章节（文字 + 图）+ 本地靶场 + 评估模板。<br>风格：沿用 Web3 安全学习站的写作规范，80% 受控语言（短句、主动语态、一词一义），20% 比喻和案例。见 <a href="#guide">写作规范</a>。<br>姊妹篇：<a href="https://ocean-8848.github.io/web3-security-101/" target="_blank" rel="noopener">《Web3 安全学习手册》</a>｜<a href="https://ocean-8848.github.io/web3-CEX-101/" target="_blank" rel="noopener">《CEX 交易所学习手册》</a></p></blockquote>
${(() => { const done = ORDER.filter(i => BODY[i]).length; return done < count ? `<blockquote class="info"><p>💡 注意：本站正在写作中，共 ${count} 篇，已有正文 ${done} 篇；其余章节目前是骨架，正文待写。章节标签“正文”和“骨架”标明了状态。</p></blockquote>` : `<blockquote class="info"><p>💡 注意：全站 ${count} 篇都已有正文。主题章讲原理与实践，训练营提供验收标准，模板附填写示例。</p></blockquote>`; })()}
<blockquote class="info"><p>💡 注意：<a href="#news">AI 安全研究动态</a> 每天更新，按时间倒序列出新研究，并链接到写有详细内容的章节。</p></blockquote>
<h2>1. 一张图看懂两条线</h2>
<div class="lines">
  <div class="line s"><h3>Security for AI</h3><p class="sub">保护 AI 系统本身：模型、数据、提示词、工具和 Agent</p>${tiers('s')}</div>
  <div class="line a"><h3>AI for Security</h3><p class="sub">用 AI 做安全：分诊、审计、情报、检测和响应</p>${tiers('a')}</div>
</div>
<div class="base"><b>共同基础</b>：<a href="#f00">F00</a>–<a href="#f07">F07</a>，按需选读，F06、F07 为进阶参考。讲 AI 安全全景、大模型原理、应用架构、威胁建模、实验环境、授权边界，把全站控制收拢成一套企业方案的总体架构（<a href="#f06">F06</a>），以及从学习者到专家的能力地图、自测与作品集（<a href="#f07">F07</a>）。</div>
<div class="camp"><b>训练营与模板</b>：<a href="#p00">P00</a>–<a href="#p14">P14</a> 是动手关卡，L1 练攻防 AI 系统，L2 练用 AI 做安全，L3 练平台与运营（网关、检测响应、编码 Agent 加固、影子 AI 发现、推理服务与 GPU 节点加固），最后做一个毕业项目；<a href="#t01">T01</a>–<a href="#t10">T10</a> 是评估与治理模板。</div>
<p>读图要点：</p>
<ul>
<li>两条线各分入门、进阶、实战三层。S 线另有“平台”一层（<a href="#s20">S20</a>–<a href="#s25">S25</a>、<a href="#s28">S28</a>、<a href="#s29">S29</a>），讲平台化方案、2025–2026 年的新攻击面，以及容器平台和智算集群这些 AI 基础设施，以及“合规”一层（<a href="#s26">S26</a>、<a href="#s27">S27</a>）；A 线另有“扩展”一层（<a href="#a16">A16</a>–<a href="#a19">A19</a>），讲漏洞管理、数据安全、身份与云、业务风控。入门只需要共同基础。</li>
<li>两条线会交叉：A 线搭出的安全 Agent 本身也是 AI 系统，要按 S 线防护（见 <a href="#a11">A11</a>、<a href="#s05">S05</a>）。</li>
<li>S 线章节标出 OWASP LLM Top 10（2026 版）编号，方便和评估报告对照。2025 版与 2026 版的对照见 <a href="#f00">F00</a>。</li>
<li>局限：章节按主题划分，真实事故通常跨越多个章节。</li>
</ul>
<h2>2. 章节目录</h2>
<h3>共同基础</h3>${tableFor(P('base').groups[0])}
${['s', 'a'].map(id => `<h3>${esc(P(id).name)}</h3>${P(id).groups.map(g => `<p><strong>${esc(g.name)}</strong></p>${tableFor(g, id)}`).join('')}`).join('')}
<h3>AI 安全训练营</h3>${P('camp').groups.map(g => `<p><strong>${esc(g.name)}</strong></p>${tableFor(g)}`).join('')}
<h3>模板</h3>${tableFor(P('tpl').groups[0])}
<h2>3. 怎样使用本站</h2>
<ol><li>先读 <a href="#f00">F00</a>，再按 <a href="#paths">学习路线</a> 选一条线。</li><li>每章先读“一句话理解”和第一张图。</li><li>到训练营做对应关卡，只在本地环境里测试。</li><li>回到章节末尾的思考题，用实验结果回答。</li></ol>
<blockquote class="warn"><p>⚠️ 警告：本站只用于学习防御。不要在未授权的模型、应用或系统上做任何测试。授权边界见 <a href="#f05">F05</a>。</p></blockquote>
<h2 id="versions">4. 版本、复测与维护</h2>
<p>内容核对日期：2026-12-12。依据的版本：OWASP LLM Top 10 2026、OWASP Agentic Top 10 2026、MITRE ATLAS 数据 2026.11、NIST AI RMF 1.0、NIST IR 8596 初步草案（2025-12）、ISO/IEC 42001:2023、MCP 规范 2026-07-28、截至 2026-12 的国内标准与法规。</p>
<p>练习代码复测（2026-12-12）：全部练习按章节写的步骤，在新建的 <code>ai-sec-lab/</code> 仓库里从头运行。模型调用走 <a href="#f04">F04</a> 的 <code>labs/llm.py</code>，对面是本地模拟的模型服务，模拟了守规矩、被注入、JSON 格式错误等回答。复测发现并修正了 30 多章练习代码里的问题，多数是模型输出格式不规范时程序崩溃或误判。</p>
<blockquote class="info"><p>💡 注意：复测没有用真实模型。真实模型下的注入成功率、JSON 输出稳定性和评测数字，以你本机（例如 Ollama 上的 7B 模型）实际跑出的结果为准。需要额外工具的部分（garak、promptfoo、PyRIT、Semgrep、CodeQL、YARA、modelscan、OPA）只检查了命令与配置。</p></blockquote>
<p>维护规则：</p>
<ol><li>每季度对照一次上面列出的框架、标准和法规，有变化就改章节并更新核对日期。</li><li>任何章节的练习代码改动后，重跑全部练习。</li><li>没有核实的事实不写具体数值；写进章节前先查官方或原始来源。</li></ol>
${tbl(['日期', '变更'], [
  ['2026-12-14（研究动态）', '研究动态新增 4 项：<a href="#s22">S22</a> AI Hulud 往仓库植入编码 Agent 配置文件窃取凭据（12-10）；<a href="#a05">A05</a> ARGOT 用自然语言中间表示找零日漏洞（12-08）；<a href="#s05">S05</a> 只校验动作落点参数并找回正确目标（12-07）；<a href="#a05">A05</a> 微软 Hyenas 多 Agent 漏洞挖掘，266 个 CVE（12-02）。'],
  ['2026-12-13（研究动态）', '研究动态新增 4 项：<a href="#a16">A16</a> AI 加速找漏洞后的软件生态经济模型（12-10）；<a href="#s22">S22</a> Unit 42 披露 531 个网站诱导编码 Agent 外推仓库（12-05）；<a href="#a03">A03</a> 告警分诊 Agent 基准 Alert-Bench（12-04）；<a href="#s01">S01</a> 多入口注入研究（12-02）。'],
  ['2026-12-12（对照 AI 原生基础设施安全课程补充）', '对照一门以 MAESTRO 七层框架为基础的 AI 原生基础设施安全课程补齐基础设施方向：<a href="#f03">F03</a> 新增 MAESTRO 七层威胁建模（完整走法与七层到本站章节的对照）；新增 <a href="#s28">S28</a> AI 容器与 Kubernetes 平台安全、<a href="#s29">S29</a> 智算集群网络、存储与调度安全、<a href="#p14">P14</a> 推理服务与 GPU 节点加固实操；<a href="#s24">S24</a> 新增私有大模型服务平台（MaaS）多租户运营；<a href="#s18">S18</a> 补 CSA 的 AICM、STAR for AI 与 AISMM；<a href="#f07">F07</a> 新增 AI 基础设施安全路径和外部认证对照。新增和改动的练习代码全部按章节步骤复测通过。共 81 章。'],
  ['2026-12-12（研究动态，第二次）', '研究动态新增 2 项：<a href="#s22">S22</a> 微软披露的 ClickFix 活动，攻击者用编码 Agent 窃取 Cookie（12-08）；<a href="#s18">S18</a> NIST 风险管理框架 2.0 初步草案（12-09）。'],
  ['2026-12-12（研究动态）', '新增 <a href="#news">AI 安全研究动态</a> 页面（每日更新，按时间倒序），各章新增“最新研究”小节。首期收录 5 项（2026-11-30 至 12-10）：<a href="#s12">S12</a> 多 Agent 零信任通信平面、<a href="#s20">S20</a> 超算环境影子 Agent 事故、<a href="#a14">A14</a> 攻击 Agent 的目标选择偏好、<a href="#s01">S01</a> 提示注入的系统层对照试验、<a href="#s15">S15</a> 防御评测质量审计。'],
  ['2026-12-11', '搭好全站框架；55 章写完正文，每章补上企业落地小节；S 线标注 OWASP LLM Top 10 2026 编号。'],
  ['2026-12-12（第二批）', '新增 19 章：<a href="#f07">F07</a> 专家能力地图；<a href="#s20">S20</a> AI 资产与影子 AI、<a href="#s23">S23</a> 浏览器与操作电脑的 Agent、<a href="#s25">S25</a> 多模态与语音、<a href="#s26">S26</a> 生成式 AI 合规工程、<a href="#s27">S27</a> 隐私工程；<a href="#a16">A16</a>–<a href="#a19">A19</a>；训练营 <a href="#p10">P10</a>–<a href="#p13">P13</a>；模板 <a href="#t06">T06</a>–<a href="#t10">T10</a>。加深 13 章：<a href="#f00">F00</a> 与 <a href="#s18">S18</a>（新框架、第三方 AI 风险）、<a href="#s03">S03</a> 与 <a href="#s09">S09</a>（推理服务侧信道）、<a href="#s06">S06</a>（微调与适配器）、<a href="#s08">S08</a> 与 <a href="#p03">P03</a>（模型签名与来源证明）、<a href="#s15">S15</a>、<a href="#s16">S16</a> 与 <a href="#p04">P04</a>（环境式 Agent 评测与持续评测）、<a href="#s17">S17</a>（AI 安全数据平台与链路检测）、<a href="#a11">A11</a> 与 <a href="#a15">A15</a>（AI SOC 平台）。新增和改动的练习代码都按读者步骤用模拟模型跑通。'],
  ['2026-12-12', '新增 <a href="#f06">F06</a> 企业 AI 安全体系、<a href="#s21">S21</a> Agent 安全控制平面、<a href="#s22">S22</a> 编码 Agent 安全、<a href="#s24">S24</a> AI 基础设施与权重保护。全部练习代码复测并修正。核对了 Ollama 接口字段、MCP 首次发布日期和 F01 引用的微调论文。'],
])}`;
}
function pathsHtml() {
  const rows = [
    ['刚入门，想全面了解', 'F00 → F01 → F02 → S01–S05 → A01–A04 → P00', '先建立全景，两条线各走入门层'],
    ['做 AI 应用的开发者', 'F01 → F02 → F03 → S01–S08 → S13 → S14 → S16 → S22 → P01 → P02', '写出不容易被注入和越权的应用，并管好自己用的编码 Agent'],
    ['安全工程师，想测 AI 系统', 'F00–F05 → S 线全部 → P01–P04 → T01–T03', '能做 AI 系统威胁建模与红队测试'],
    ['SOC / 蓝队，想用 AI 提效', 'F00 → F01 → A01 → A02 → A12 → A03 → A04 → A06 → A07 → A11 → A16 → A18 → P05 → P08 → P11', '把 AI 放进分诊、检测和漏洞管理流程，并量出效果'],
    ['安全负责人', 'F00 → F03 → F06 → S14 → S16 → S18 → S21 → A12 → A13 → A15 → T02 → T04 → T05', '定规则、选工具、管预算与合规'],
    ['AI 平台 / 安全架构师', 'F02 → F03 → F06 → S05 → S11 → S14 → S20 → S21 → S22 → S23 → S24 → S17 → P10 → P11', '把单点控制建成平台：资产与态势、网关、控制平面、开发者工具和基础设施'],
    ['AI 基础设施 / 智算平台安全', 'F02 → F03（MAESTRO）→ S08 → S24 → S28 → S29 → S21 → S17 → P03 → P14', '加固推理服务、容器平台和 GPU 集群，运营私有大模型服务平台'],
    ['合规与隐私负责人', 'F00 → F05 → F06 → S03 → S18 → S26 → S27 → T06 → T07 → T10', '把法规和标准变成评测集、标识、删除流程和审计证据'],
    ['想成为 AI 安全专家', 'F00 → F06 → F07 → 按 F07 选方向 → P00 → P01、P02、P05 → P10–P14 → P09', '用能力地图定目标，用训练营和作品集证明能力'],
  ];
  return `<h1>学习路线</h1><p>按你的角色选一条。每条路线都从共同基础开始。</p><div class="table-wrap"><table class="stack"><thead><tr><th>你的角色</th><th>推荐路线</th><th>重点</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1].replace(/\b([FSAPT]\d\d)\b/g, m => DOCS[m.toLowerCase()] ? `<a href="#${m.toLowerCase()}">${m}</a>` : m)}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div><blockquote class="info"><p>💡 注意：路线里的范围（例如 S01–S05）表示按顺序读完这一段。</p></blockquote>`;
}
function guideHtml() {
  const R = [['R1', '一句话只表达一个动作或一个事实'], ['R2', '操作步骤句 ≤ 20 字；描述句 ≤ 30 字'], ['R3', '用主动语态，主语明确'], ['R4', '步骤用编号列表，一步一个动作'], ['R5', '一个术语只用一个词，全文一致（例如始终写“提示注入”）'], ['R6', '首次出现的术语给出英文和一句定义'], ['R7', '不用模糊词：大概、一些、相关、等等'], ['R8', '条件写在前，结果写在后'], ['R9', '警告用 ⚠️ 警告，注意用 💡 注意'], ['R10', '示例数值标注“示例”；事故金额标注“约”和“事发时”']];
  return `<h1>写作规范</h1><p>本站沿用 Web3 安全学习站的写作规范（ASD-STE100 中文化，80% 遵循）。目标：读者一次读懂，不需要回读。</p><div class="table-wrap"><table class="stack"><thead><tr><th>编号</th><th>规则</th></tr></thead><tbody>${R.map(r => `<tr><td class="c">${r[0]}</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table></div>
<h2>章节模板</h2><p>Security for AI 章节：${SUBS.s.join(' → ')}。</p><p>AI for Security 章节：${SUBS.a.join(' → ')}。</p><p>每章至少 1 个比方（🎯 打个比方，并写出局限）、2–3 道思考题；检查项编号全书唯一，例如 <code>PI-1</code>（提示注入）、<code>AG-1</code>（Agent 权限）。</p>
<h2>事实规则</h2><ul><li>区分三层：公开事实 / 业界通用做法 / 本站示例。</li><li>模型能力、框架版本和法规会变化，写“截至某年公开资料”，并给出处类型。</li><li>每个案例单独查找并核对公开来源。</li></ul>`;
}
function pager(id) {
  const i = ORDER.indexOf(id), p = ORDER[i - 1], n = ORDER[i + 1];
  const t = x => esc((DOCS[x].code ? DOCS[x].code + ' ' : '') + DOCS[x].title);
  return `<nav class="pager">${p ? `<a href="#${p}"><span class="k">上一篇</span><span class="t">${t(p)}</span></a>` : ''}${n ? `<a class="next" href="#${n}"><span class="k">下一篇</span><span class="t">${t(n)}</span></a>` : ''}</nav>`;
}
function labelCells() {
  document.querySelectorAll('.stack').forEach(t => { const h = [...t.querySelectorAll('thead th')].map(x => x.textContent); t.querySelectorAll('tbody tr').forEach(r => [...r.cells].forEach((c, i) => c.dataset.l = h[i] || '')); });
}

/* ---------- 主题 ---------- */
function setTheme(t) { document.documentElement.dataset.theme = t; $('#themeBtn').textContent = t === 'dark' ? '☀' : '☾'; try { localStorage.setItem('aisec-theme', t); } catch (e) {} }
let saved = null; try { saved = localStorage.getItem('aisec-theme'); } catch (e) {}
if (saved) setTheme(saved);
$('#themeBtn').addEventListener('click', () => { const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; setTheme(dark ? 'light' : 'dark'); });
$('#menuBtn').addEventListener('click', () => document.body.classList.toggle('menu-open'));
$('#q').addEventListener('input', e => search(e.target.value));
$('#view').addEventListener('change',e=>{if(e.target.dataset.key){study[e.target.dataset.key]=e.target.checked;save();}});
$('#results').addEventListener('click', () => { $('#q').value = ''; search(''); });
window.addEventListener('hashchange', route);
renderNav();
route();
