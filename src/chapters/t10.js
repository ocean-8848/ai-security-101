BODY.t10 = [
/* 用途 */ `<p>风险登记册是企业级的 AI 风险总账：每一行是一条风险，写清它会怎样发生、落在哪些 AI 资产上、现在有多大、已经有哪些控制、还剩多少、打算怎样处置、谁负责、什么时候复核，以及它对应哪些框架条目。治理委员会看它决定资源和风险接受；审计看它核对“识别了什么、做了什么、证据在哪”。</p>
<p><strong>和其他模板的分工</strong>：</p>
<ul><li><a href="#t01">T01</a> 是<strong>单个系统</strong>的威胁表，条目细到“wiki 页面 → 创建工单”。剩余分仍高、或多个系统共有的威胁，上升为本册的一条风险。</li><li><a href="#t06">T06</a> 给资产编号，本册用 <code>asset_id</code> 关联，不再另写系统名。</li><li><a href="#t07">T07</a> 的供应商评估结论、<a href="#t09">T09</a> 的事件报告、<a href="#t03">T03</a> 的红队发现，都是本册新增或调整风险的来源。</li></ul>
<p><strong>字段和 F06 对齐</strong>：<a href="#f06">F06</a> 要求登记号贯穿各平面（<code>ENT-C1</code>）、例外进统一台账（<code>ENT-C5</code>）、一张控制表多列框架条目（<code>ENT-C12</code>）。所以本册的“关联资产”用 <code>asset_id</code>，“平面”用 F06 的五个平面，“现有控制”写全站控制编号，“例外”写台账编号。这样登记册能直接导入平台，与资产库、控制映射表、例外台账联查，而不是又一份孤立的表格。</p>
<p>本模板对应 <a href="#s18">S18</a> 的风险分级与影响评估控制（<code>GOV-C3</code>、<code>GOV-C5</code>），以及 ISO/IEC 42001:2023 第 6.1.2 条（AI 风险评估）和 6.1.3 条（AI 风险处置）要求保留的记录。</p>`,

/* 怎样填写 */ `<h3>步骤</h3>
<ol><li><strong>写风险陈述</strong>：用“<strong>因为</strong>（原因或威胁来源），<strong>可能发生</strong>（事件），<strong>导致</strong>（对业务的后果）”一句话写完。只写“提示注入”不是风险，是类别。</li><li><strong>关联资产和平面</strong>：列出受影响的 <code>asset_id</code>；平面选一个主平面（治理、访问、执行、供应链、运营）。</li><li><strong>打固有分</strong>：不考虑现有控制，按下表估可能性和影响，相乘得固有风险。</li><li><strong>列现有控制并核实</strong>：写控制编号（例如 <code>PI-C5</code>），每个编号要有证据位置；没有证据的控制不计入。</li><li><strong>打残余分</strong>：考虑已验证的控制后重新估。</li><li><strong>定处置策略</strong>：缓解、转移（合同、保险）、规避（不做这个功能）、接受。处置计划每条写负责人和期限。</li><li><strong>做框架映射</strong>：只填核实过的编号；没有对应就写“—”，不要硬凑。</li><li><strong>定复核日期和关键风险指标（KRI）</strong>：KRI 是能从日志或平台算出来的数，超过阈值就提前复核。</li></ol>
<h3>评分尺度（示例）</h3>
${tbl(['分值', '可能性', '影响'], [
  ['1', '需要内部高权限加多个条件同时满足；同业未见', '只影响回答质量，无数据和资金影响'],
  ['2', '需要内部账号或供应链控制', '少量内部数据（L2）外泄，或可撤销的错误操作'],
  ['3', '任何员工能触发；同业有公开案例', 'L3 数据外泄；业务中断数小时'],
  ['4', '外部人员经邮件、网页、文档能触发', 'L4 数据或个人信息外泄；需对外报告；资金损失'],
  ['5', '已在本企业发生，或有公开可用的利用方法', '大规模个人信息外泄；生产系统被控制；监管处罚'],
])}
<p>风险值 = 可能性 × 影响（1–25）。<strong>风险偏好（示例）</strong>：残余 ≥ 15 只能由治理委员会决定；10–14 由风险所有者与 CISO 共同决定；≤ 9 由风险所有者决定。“接受”必须写理由和到期日。</p>
<p>从 <a href="#t01">T01</a> 上升时：T01 的 1–3 分可按 1→1、2→3、3→5 换算后再按本企业情况调整。</p>
<h3>字段说明</h3>
${tbl(['字段', '写什么', '取值或格式'], [
  ['risk_id', '风险编号，一经分配不复用', '<code>AIR-001</code>'],
  ['title / statement', '短标题；“因为……可能……导致……”', '文本'],
  ['asset_ids', '受影响资产，来自 <a href="#t06">T06</a>', '分号分隔，例如 <code>AI-0193;AI-0144</code>；全公司性风险写 <code>ALL</code>'],
  ['plane', 'F06 的主平面', 'governance / access / execution / supply_chain / operations'],
  ['source', '风险从哪来', 'T01 威胁 ID、红队发现、事件编号、T07 评估、外部通告'],
  ['threat_actor', '威胁来源', '外部内容作者、恶意员工、供应商、内部误操作……'],
  ['L / I / inherent', '固有可能性、影响、乘积', '1–5；1–25'],
  ['controls', '现有控制编号（要能在本站或企业控制库查到）', '分号分隔'],
  ['rL / rI / residual', '残余可能性、影响、乘积', '1–5；1–25'],
  ['treatment', '处置策略', 'mitigate / transfer / avoid / accept'],
  ['plan / plan_due', '处置动作与期限', '每条动作一个负责人'],
  ['owner', '风险所有者（业务侧，能决定资源）', '角色或姓名'],
  ['exception_id', '有绕开控制的例外时填台账编号', '<code>EX-2026-031</code>'],
  ['kri / kri_threshold', '关键风险指标与阈值', '可从日志算出'],
  ['owasp / atlas / nist / iso42001', '框架映射', '见第 4 节示例写法'],
  ['review_date / status', '下次复核日期；状态', '开放 / 处置中 / 已接受 / 已关闭'],
])}
<h3>谁来填、多久更新</h3>
${tbl(['内容', '谁填', '谁批准', '多久更新'], [
  ['新增风险', '安全架构（来自 T01、T03、T07、T09）或任何团队提报', '风险所有者确认', '随时；每月汇总'],
  ['评分与控制核实', '安全架构 + 控制负责人', 'CISO', '每季度；控制或资产变化时'],
  ['处置计划与进度', '风险所有者指定的负责人', '风险所有者', '每月'],
  ['接受决定', '风险所有者提出', '按风险偏好的审批层级', '到期日前重签或关闭'],
  ['框架映射', '法务合规 + 安全架构', '—', '框架发布新版时（每年至少一次）'],
])}`,

/* 模板 */ `<h3>表格版</h3>
${tbl(['risk_id', '标题与陈述', '资产 / 平面', '来源', 'L×I', '现有控制', '残余', '处置与计划', '所有者', 'KRI', '框架映射', '复核 / 状态'], [['', '', '', '', '', '', '', '', '', '', '', '']])}
<h3>CSV 版（导入平台或在线表格）</h3>
<p>多值字段用分号分隔；含逗号的字段加双引号。表头固定，平台按列名导入。</p>
<pre><code>risk_id,title,statement,asset_ids,plane,source,threat_actor,L,I,inherent,controls,rL,rI,residual,treatment,plan,plan_due,owner,exception_id,kri,kri_threshold,owasp,atlas,nist,iso42001,review_date,status
AIR-001,间接注入致客服 Agent 外发,"因为 Agent 读取客户邮件并能发信,攻击者可在邮件中写入指令,导致客户资料发往外部地址",AI-0193,execution,T01:CS-3;AIINC-2026-014,外部内容作者,4,5,20,PI-C1;PI-C5;ACP-C6;ACP-C7,2,4,8,mitigate,发信工具只允许回复来信客户;注入回归集每月更新,2027-01-31,客服运营负责人,,污点后外发告警数(周),3,LLM01:2026;LLM02:2026;ASI01,AML.T0051.001;AML.T0086,MAP 5.1;MANAGE 1.3,6.1.2;6.1.3;A.6,2027-03-01,处置中
AIR-003,SaaS 新增 AI 功能读取机密文档,"因为供应商默认开启新 AI 功能,未经评估的功能可能读取 L4 文档空间,导致机密信息进入供应商的模型处理链",AI-0217,governance,T07:2026-12-01,供应商,3,4,12,GOV-C8;SC-C11,2,4,8,mitigate,开关每日监测;续约补“新功能默认关闭”条款,2027-06-30,协作平台负责人,EX-2026-040,未评估即开启的 AI 功能数,0,LLM04:2026;LLM02:2026,—,GOVERN 6.1;MANAGE 3.1,A.10.3,2027-03-01,处置中</code></pre>
<h3>单条风险的 YAML 版（评审会材料）</h3>
<pre><code>risk_id: AIR-006
title: "Agent 越权执行权限变更"
statement: "因为开发者可给 Agent 加未登记的 MCP 服务器，调用可能绕过策略执行点，导致 R3 动作被直接执行"
asset_ids: [AI-0151]
plane: execution
inherent: {L: 3, I: 5, score: 15}
controls: [AG-C7, ACP-C4, ACP-C8, DEV-C4]
residual: {L: 2, I: 5, score: 10}
treatment: mitigate
plan:
  - action: "下游只接受来自策略执行点的请求"
    owner: "平台团队"
    due: "2027-02-28"
owner: "IT 运维负责人"
kri: {name: "表外工具调用数（日）", threshold: 0}
mapping:
  owasp: ["LLM03:2026", "ASI02", "ASI03"]
  atlas: ["AML.T0053"]
  nist: ["MANAGE 2.4"]
  iso42001: ["A.9"]
review_date: "2027-03-01"
status: 处置中</code></pre>`,

/* 填写示例 */ `<p>对象（示例数据）：一家企业的 AI 风险登记册节选 6 条。资产编号沿用 <a href="#f06">F06</a> 和前面模板的示例。</p>
${tbl(['编号', '风险陈述（节选）', '资产 / 平面', '固有', '现有控制', '残余', '处置', '框架映射'], [
  ['AIR-001', '客户邮件里的指令驱动客服 Agent 把客户资料发往外部', 'AI-0193 / 执行', '4×5=20', '<code>PI-C1</code>、<code>PI-C5</code>、<code>ACP-C6</code>、<code>ACP-C7</code>', '2×4=8', '缓解', '<code>LLM01:2026</code>、<code>LLM02:2026</code>、<code>ASI01</code>；<code>AML.T0051.001</code>、<code>AML.T0086</code>；<code>MAP 5.1</code>；6.1.2、A.6'],
  ['AIR-002', '员工把 L3 以上数据贴进未评估的外部 AI 服务（影子 AI）', 'ALL / 治理', '4×4=16', '<code>GOV-C1</code>、<code>GOV-C2</code>、<code>SD-C1</code>、<code>GR-C1</code>', '3×3=9', '缓解', '<code>LLM02:2026</code>；ATLAS —；<code>GOVERN 1.6</code>；A.4'],
  ['AIR-003', '协作 SaaS 默认开启新 AI 功能，读取 L4 文档空间', 'AI-0217 / 治理', '3×4=12', '<code>GOV-C8</code>、<code>SC-C11</code>', '2×4=8', '缓解；EX-2026-040', '<code>LLM04:2026</code>；<code>GOVERN 6.1</code>、<code>MANAGE 3.1</code>；A.10.3'],
  ['AIR-004', '自托管模型权重被内部账号或被盗凭证批量拷走', '自托管模型权重（示例资产）/ 供应链', '2×5=10', '<code>INF-C6</code>、<code>INF-C7</code>、<code>INF-C8</code>、<code>INF-C9</code>', '1×5=5', '缓解', 'OWASP —；<code>AML.T0048.004</code>、<code>AML.T0025</code>；<code>MANAGE 1.3</code>；A.6'],
  ['AIR-005', '模型供应商更换版本后，告警分诊漏报上升无人发现', 'AI-0088 / 运营', '3×4=12', '<code>OPS-C5</code>、<code>OPS-C9</code>、<code>MON-C6</code>、<code>TRI-C9</code>', '2×3=6', '缓解', '<code>LLM07:2026</code>；<code>MANAGE 3.2</code>、<code>MANAGE 4.1</code>；A.6'],
  ['AIR-006', '未登记 MCP 服务器绕过策略执行点，Agent 直接执行权限变更', 'AI-0151 / 执行', '3×5=15', '<code>AG-C7</code>、<code>ACP-C4</code>、<code>ACP-C8</code>、<code>DEV-C4</code>', '2×5=10', '缓解', '<code>LLM03:2026</code>、<code>ASI02</code>、<code>ASI03</code>；<code>AML.T0053</code>；<code>MANAGE 2.4</code>；A.9'],
])}
<h3>读这张表的要点</h3>
<ul><li><strong>AIR-006 残余 10</strong>：按风险偏好要风险所有者和 CISO 共同决定。计划是让下游只接受策略执行点来源（<code>ACP-C4</code>），完成并验证后残余可降到 2×3。</li><li><strong>AIR-003 带例外</strong>：合同条款要等续约才能补，例外 EX-2026-040 到期日与续约日一致；补偿控制是每日开关监测（<a href="#t07">T07</a>）。</li><li><strong>AIR-002 是全公司风险</strong>：资产写 <code>ALL</code>，KRI 用“出口代理发现的未登记 AI 域名访问量”，来自 <a href="#s20">S20</a> 的发现能力。</li><li><strong>映射写“—”是正常的</strong>：影子 AI 没有对应的 ATLAS 技术，权重被拷走不在 OWASP LLM Top 10 的条目里，不要硬凑。</li></ul>
<h3>本例用到的框架编号（已核对）</h3>
${tbl(['框架', '编号与名称'], [
  ['MITRE ATLAS（数据版本 2026.11）', '<code>AML.T0051.001</code> Indirect；<code>AML.T0086</code> Exfiltration via AI Agent Tool Invocation；<code>AML.T0053</code> AI Agent Tool Invocation；<code>AML.T0048.004</code> AI Intellectual Property Theft；<code>AML.T0025</code> Exfiltration via Cyber Means'],
  ['NIST AI RMF 1.0', '<code>GOVERN 1.6</code> AI 系统清单；<code>GOVERN 6.1</code> 第三方 AI 风险政策；<code>MAP 5.1</code> 影响的可能性与程度；<code>MANAGE 1.3</code> 高优先级风险的应对；<code>MANAGE 2.4</code> 停用或脱离系统的机制；<code>MANAGE 3.1</code> 第三方资源的风险监测；<code>MANAGE 3.2</code> 预训练模型纳入监测；<code>MANAGE 4.1</code> 部署后监测计划'],
  ['ISO/IEC 42001:2023', '6.1.2 AI 风险评估；6.1.3 AI 风险处置；附录 A：A.4 资源、A.6 生命周期、A.9 使用、A.10.3 供应商'],
])}`,

/* 在企业里怎样用 */ `<h3>谁做什么</h3>
${tbl(['工作', '安全架构', '风险所有者', 'CISO', '治理委员会', '法务合规', '内审'], [
  ['新增与评分', 'R', 'C', 'I', 'I', 'C', 'I'],
  ['核实现有控制证据', 'R', 'I', 'A', 'I', 'I', 'C'],
  ['制定并执行处置计划', 'C', 'A/R', 'I', 'I', 'I', 'I'],
  ['接受残余风险', 'C', 'R', 'A（10–14）', 'A（≥ 15）', 'C', 'I'],
  ['框架映射维护', 'R', 'I', 'I', 'I', 'A', 'C'],
  ['独立抽查', 'I', 'I', 'I', 'I', 'I', 'R'],
])}
<h3>节奏</h3>
<ul><li><strong>每月</strong>：风险所有者更新处置进度；平台自动刷新 KRI，超阈值的风险标红并提前复核。</li><li><strong>每季度</strong>：治理委员会审残余 ≥ 10 的风险、到期的接受决定、新增的高分风险；结论写进会议纪要，作为 ISO/IEC 42001 第 9.3 条管理评审的输入（<a href="#s18">S18</a> 的 <code>GOV-C11</code>）。</li><li><strong>事件驱动</strong>：SEV1、SEV2 事件结案时（<a href="#t09">T09</a>），对应风险必须重新评分；没有对应风险的事件，新增一条。</li></ul>
<h3>接入平台</h3>
<ul><li>CSV 版按列名导入风险模块；导入时校验三件事：<code>asset_ids</code> 都在资产库里（<code>ENT-C1</code>）；<code>controls</code> 都在控制映射表里（<code>ENT-C6</code>）；<code>exception_id</code> 都在例外台账里且未过期（<code>ENT-C5</code>）。任何一项不通过，该行导入失败。</li><li>控制映射表里每条控制已有框架列（<code>ENT-C12</code>），登记册的框架映射可以从控制自动带出，再人工补风险层面的条目，减少手填。</li><li>控制有效性测试（<code>ENT-C11</code>）失败时，自动把引用这条控制的风险的残余分标为“待重估”。</li></ul>
<h3>度量（示例）</h3>
${tbl(['指标', '怎么算', '目标示例'], [
  ['高风险资产覆盖率', '在登记册里至少关联一条风险的高风险资产 ÷ 全部高风险资产', '100%'],
  ['控制证据完备率', '有证据位置的控制引用 ÷ 全部控制引用', '≥ 95%'],
  ['处置按期率', '按期完成的处置动作 ÷ 到期的处置动作', '≥ 85%'],
  ['过期接受数', '已过到期日仍未重签或关闭的“接受”', '0'],
  ['事件未映射率', '找不到对应风险的 SEV1、SEV2 事件 ÷ 全部此类事件', '逐季下降'],
])}
<h3>常见坑</h3>
<ol><li><strong>风险写成类别。</strong>后果：“提示注入”一行挂 40 个资产，没人能处置。对策：按陈述格式写，按处置单元拆分。</li><li><strong>控制写了就算数。</strong>后果：残余分很低，事件一来发现控制没上线。对策：控制必须有证据位置，且最近一次有效性测试通过。</li><li><strong>只有安全团队当所有者。</strong>后果：处置计划没有预算和业务决策权。对策：风险所有者必须是能决定资源的业务负责人。</li><li><strong>框架映射硬凑。</strong>后果：审计时一查编号不存在或不相关，整本登记册失去可信度。对策：只填核实过的编号，没有就写“—”。</li><li><strong>登记册和资产库两套编号。</strong>后果：系统改名后风险找不到资产。对策：只用 <code>asset_id</code>，导入时校验。</li></ol>`,
];
