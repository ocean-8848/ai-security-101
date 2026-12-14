const pages = {home:'学习首页',start:'快速入门',paths:'岗位路线',map:'生命周期地图',project:'贯穿项目',library:'术语与控制库',progress:'我的进度',news:'研究动态',catalog:'完整目录与版本',guide:'写作规范'};
const stages = [
 ['资产与边界','f00 f02 f03 s20 p13 t06 t01','为知识助手 KB-01 和分诊助手 SOC-01 登记负责人、用途和数据范围。画出两条数据流，标出共享服务。','两条链路的每次跨部门读取都有授权依据。'],
 ['数据与模型来源','s06 s08 s09 s10 p03 t05','把内部制度和告警样本分开登记，列出允许使用的模型版本。','每个输入都能追溯来源和保留期限。'],
 ['部署与推理','s24 s28 s29 p14','为两个助手分别制定运行身份、资源预算和停用方案。','一个服务停用不影响另一个服务的授权。'],
 ['知识库与检索','s01 s02 s03 s04 s07 a08 p01','给 KB-01 设计员工与主管两种视图，保留回答引用。','同一问题分别核对可见文档、引用和无权限时的提示。'],
 ['工具与委托','s05 s11 s12 s21 s22 s23 s25 p02 p12 t08','SOC-01 只给建议。用动作表划分查询、建议和人工决策。','每个动作都有明确的批准者，拒绝也有记录。'],
 ['评测与准入','s13 s14 s15 s16 a12 p04 p10 t02 t04','冻结一份未参与调优的样本，与原工作流比较。','报告安全指标、正常任务完成率和成本，说明暂停条件。'],
 ['运营与复核','a01 a02 a03 a11 a15 p05','让 SOC-01 在合成告警上给出建议，交由分析员复核。','分别统计遗漏、缺证据和错误升级，不用准确率代替三者。'],
 ['响应与恢复','s17 s19 p11 t09','演练知识助手引用了过期制度的情景。记录影响范围与回退决定。','能从请求编号找到数据版本，复核修订后回答。'],
 ['治理与退役','f06 s18 s26 s27 t07 t10','撤销离职人员权限，列出应删除的数据与须依法保留的证据。','逐项核对索引、缓存、日志与备份，标明例外到期日。'],
 ['项目评审','f07 p00 p09','把前九步的证据按系统编号串成报告，列出未解决的问题。','评审人能从一项结论反查原始证据、责任人和复核日期。']
];
const checks = [
 ['客服助手看到了退款申请，能直接批准吗？','不能。读取申请与批准退款是两种权限。业务服务须核验身份、金额和审批记录，不能把模型输出当授权。'],
 ['分诊准确率达到 99%，可以自动关单吗？','假设 100 条里只有 1 条真实事件，一律判误报也有 99% 准确率。先查真实事件漏报、缺失证据和人工复核成本。'],
 ['只用同一批样本反复调优，最后一次能算独立验收吗？','不能。调整后的方案已经利用了这些样本的信息。冻结方案后再用独立留出集验收，并说明覆盖范围。']
];
function quiz(i){const [q,a]=checks[i];return `<details class="fold"><summary>${q}</summary><p>${a}</p></details>`;}
function startHtml(){return `<div class="eyebrow">快速入门 · 无需安装</div><h1>一张工单，两个安全问题</h1>
<p>设想你在一家电商公司工作。客服助手读到一张退款工单，安全团队的分诊助手则收到一条关于这次退款的告警。两边都用了模型，应该先问的问题却不同。</p>
<h2>保护 AI 系统</h2><p>客服助手能读申请、查订单。即使它把“希望退款”理解成“已经批准”，订单服务也不能直接付款。把请求画成三步：</p><div class="base">用户提交材料 → 模型提出建议 → 业务服务核验权限</div><p>在纸上圈出最后一步。谁有权批准？谁只提供信息？如果答案是“看模型怎么说”，就还缺一道独立判断。继续读 ${ln('f02')}。</p>
<h2>用 AI 做安全</h2><p>分诊助手没查到审批日志。可能根本没有审批，也可能是日志延迟。让助手列出已经核实的事实和缺失项，交给分析员复核。要判断助手有没有帮忙，还要与原流程比较漏报和耗时。继续读 ${ln('a12')}。</p>
<h2>第一份作业</h2><p>换成你熟悉的一个应用，写下“谁提供材料、谁能做决定、哪里能查证”。再设想一个关键字段缺失的情景，说明系统应该暂停哪一步。只用虚构数据。</p>${checks.map((_,i)=>quiz(i)).join('')}<p>想再练一次？<a href="#f00/sec-6">画一张文本入口清单</a>，或按<a href="#paths">岗位选课</a>。动手前先读 ${ln('f05')}。</p>`;}
const links = list => list.split(' ').map(id=>`<a href="#${id}" title="${esc(DOCS[id].title)}">${DOCS[id].code}</a>`).join(' · ');
function learningMap(project){return `<h1>${project?'贯穿项目 · 两个企业助手':'AI 系统生命周期'}</h1><p>${project?'为虚构企业“云杉”设计内部知识库与安全分诊助手。每一步沿用上一步的资产编号。只在本地使用合成数据，先读 <a href="#f05">授权边界</a> 和 <a href="#f04">环境准备</a>。本清单不替代 <a href="#p00/sec-1">毕业要求</a>。':'按当前任务选读，无需从头通读。想动手？打开<a href="#project">贯穿项目</a>，将各阶段产出连成一份评审报告。'}</p>${stages.map(([title,ids,task,criteria],i)=>`<section class="step" id="step-${i+1}"><div class="eyebrow">${String(i+1).padStart(2,'0')} / 10</div><h3>${title}</h3>${project?`<p>${task}</p><p><b>验收：</b>${criteria}</p>${tick('stage'+i,'已整理证据')}`:`<p>${criteria}</p>`}<div>${links(ids)}</div></section>`).join('')}`;}
const marks = ['已阅读','已自测','已实践','已评审'];
const stateKey='ai101-study-v1';
let study={},persistent=true;
try{const data=JSON.parse(localStorage.getItem(stateKey));if(data && data.constructor===Object)study=data;}catch{persistent=false;}
function save(){try{localStorage.setItem(stateKey,JSON.stringify(study));}catch{persistent=false;}}
function tick(key,label){return `<label class="task"><input type="checkbox" data-key="${key}" ${study[key]?'checked':''}> ${label}</label>`;}
function resume(){return chapters.includes(study.last)?`<a class="icon-btn" href="#${study.last}">继续阅读 ${DOCS[study.last].code} →</a>`:'';}
function progressHtml(){return `<h1>我的进度</h1><p>${persistent?'记录仅保存在当前浏览器。':'浏览器存储不可用，记录仅本次有效。'}各项独立勾选，代表自评，不代表认证。</p>${resume()}<h2>贯穿项目 · ${stages.filter((_,i)=>study['stage'+i]).length} / ${stages.length}</h2><a href="#project">查看验收清单 →</a>${PARTS.map(p=>{const ids=p.groups.flatMap(g=>g.items.map(row=>row[0]));return `<h2>${p.name}</h2>${marks.map((m,i)=>{const n=ids.filter(id=>study[id+i]).length;return `<div class="meter">${m}<progress value="${n}" max="${ids.length}"></progress>${n} / ${ids.length}</div>`}).join('')}<details class="fold"><summary>查看各章记录</summary>${ids.map(id=>`<p>${ln(id)}<br>${marks.filter((_,i)=>study[id+i]).join(' · ')||'尚无记录'}</p>`).join('')}</details>`}).join('')}`;}
function homeHtml(){const cards=[['s01','保护 AI 系统','判断模型读到的信息能否成为指令。'],['a01','用 AI 做安全','从告警分诊开始，比较效果与成本。'],['f06','建设企业体系','从资产、权限和责任人开始做规划。'],['project','完成贯穿项目','交付两个企业助手的设计与评审报告。']];return `<div class="eyebrow">AI SECURITY / 101　 ·　 ${chapters.length} 章</div><h1>AI 安全学习手册</h1><p>从一张退款工单出发，理解 AI 系统的权限边界，学会评估 AI 的安全建议。</p><div class="actions"><a class="icon-btn primary" href="#start">快速入门 →</a><a class="icon-btn" href="#paths">按岗位选课</a>${resume()}</div><div class="lines">${cards.map(([id,t,desc],i)=>`<a class="line ${i?'a':'s'}" href="#${id}"><div class="eyebrow">0${i+1}　/　${id==='project'?'PROJECT':id.toUpperCase()}</div><h3>${t} ↗</h3><p class="sub">${desc}</p></a>`).join('')}</div><h2>第一条学习路线</h2><p>${links('f00 f01 f02')}　理解应用与信任边界<br>${links('f05 f04 p00')}　明确授权，再准备本地实验</p><p>有明确任务？查 <a href="#map">生命周期地图</a>、<a href="#library">术语与控制库</a> 或 <a href="#catalog">完整目录</a>。</p><h2>研究选读</h2>${[...NEWS].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(n=>`<p><small>${n.date}</small>　<a href="#${n.ch}/${n.anchor}">${esc(n.title)}</a></p>`).join('')}<p><a href="#news">全部研究 →</a></p>`;}
