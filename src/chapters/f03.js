BODY.f03 = [
/* 开场 */ `<p>某团队在知识助手上线前开评审会（示例）。主持人问：“这个助手安全吗？”会议室里没人能回答。</p>
<p>主持人换了两个问题：“攻击者能控制哪段文本？这段文本能让系统做出什么动作？”十分钟后，白板上列出了 12 条具体的威胁，每条都能指派给一个人去修。</p>
<p>三个月后，团队给助手接了一个新的 MCP 服务器，能读写日历。没人想起要更新威胁模型。白板上那 12 条威胁都还在，但第 13 条（“任何人发来的会议邀请 → 替员工接受或转发会议”）不在任何人的清单上。</p>
<p>威胁建模就是把“安全吗”这个无法回答的问题，换成一组能回答的问题。本章讲方法本身，也讲怎样把它变成企业里每次变更都会触发的流程。</p>`,
/* 1 */ `<p>威胁建模（Threat Modeling）：画出数据怎样流动，找出攻击者能控制的输入，推演它能造成的后果，再给每条威胁配上控制措施和负责人。</p>
<p>对 AI 系统，最有用的一句话是：<strong>找出每一段攻击者能控制的文本，再找出这段文本能到达的每一个动作。</strong>产出是三样能交接的东西：一份威胁登记表、一组上线前必须完成的控制、一份需要签字接受的剩余风险清单。</p>
<blockquote class="analogy"><p>🎯 打个比方：像检查一栋楼的消防。先画出楼层平面图（数据流图），再找出火可能从哪里起（攻击者能控制的输入），然后看火会沿着哪些走廊蔓延（数据流），最后决定在哪里装防火门（控制措施）。</p><p>局限：楼的结构是固定的；AI 系统的“走廊”由模型临场决定，同一个输入可能走出不同的路线，所以要按最坏路线评估。楼改建后要重新验收，AI 系统每接一个工具、换一次模型，也要重新走一遍。</p></blockquote>`,
/* 2 */ `<h3>数据流图与信任边界</h3>
<p>威胁建模常用四个问题来组织工作。这四个问题出自 Adam Shostack 的方法，也写进了业界共同起草的<a href="https://www.threatmodelingmanifesto.org/" target="_blank" rel="noopener">威胁建模宣言（Threat Modeling Manifesto）</a>：</p>
<ol><li>我们在做什么？（画图）</li><li>哪里会出问题？（找威胁）</li><li>我们打算怎么办？（定控制措施）</li><li>我们做得够好吗？（验证）</li></ol>
<p>数据流图（Data Flow Diagram，DFD）只用五种元素：</p>
${tbl(['元素', '含义', 'AI 系统里的例子'], [
  ['外部实体', '系统控制不了的人或系统', '用户、网页作者、发邮件的人、第三方 MCP 服务器、模型供应商'],
  ['进程', '处理数据的程序', '应用后端、上下文拼接逻辑、模型、工具执行器'],
  ['数据存储', '保存数据的地方', '向量库、对话记忆、日志、提示词模板'],
  ['数据流', '数据的移动方向', '检索结果 → 上下文、模型输出 → 工单 API'],
  ['信任边界', '信任等级改变的地方', '见 <a href="#f02">F02</a> 的三条规则'],
])}
<p>画 AI 系统的图时，有四个习惯：</p>
<ul><li>把“模型”和“上下文拼接”分别画成两个进程。拼接逻辑决定哪些文本进入上下文，是你能控制的地方；模型本身你通常控制不了。</li><li>每一条进入上下文的数据流，都标上来源和信任等级：可信（你写的）、半可信（内部员工写的）、不可信（外部任何人写的）。</li><li>工具描述和工具返回结果画成“外部实体 → 拼接逻辑”的数据流。它们和网页一样，是别人写的文本。</li><li>对话记忆、向量库画成数据存储，并在旁边写“谁能写入”。写进去的文本会在以后的对话里重新变成输入。</li></ul>

<h3>核心问题：攻击者能控制哪段文本</h3>
<p>把威胁拆成“源”和“汇”两端。源（Source）是攻击者能写入的文本，汇（Sink）是能产生实际后果的动作。一对能连通的源和汇，就是一条威胁。</p>
${tbl(['源：攻击者能写入的文本', '谁能写'], [
  ['用户提问', '任何用户'],
  ['wiki 页面、共享文档', '有编辑权限的人，或盗用其账号的人'],
  ['邮件、工单评论、聊天消息', '任何能发消息给系统的人'],
  ['网页、搜索结果', '任何能发布网页的人'],
  ['工具描述与工具返回结果', 'MCP 服务器或 API 的提供者'],
  ['长期记忆', '之前所有能写入记忆的对话'],
])}
${tbl(['汇：能产生后果的动作', '后果'], [
  ['展示回答（尤其渲染 Markdown 或 HTML）', '误导用户；外部图片链接把数据带出'],
  ['调用工具', '创建、修改、删除数据，发送消息'],
  ['写入记忆或知识库', '影响之后所有对话'],
  ['把输出交给代码执行', '命令注入、SQL 注入、XSS'],
  ['把数据发给外部服务', '数据离开组织'],
])}
<p>做法：把每个源和每个汇两两配对，问“这段文本有没有路径到达这个动作？”有路径的配对，记为一条威胁。专家级的分析还要看清三件事：</p>
<ul><li><strong>路径有三种时间形态。</strong>即时路径：文本在同一轮对话里到达汇。延迟路径：文本先写进存储（知识库、记忆、工单），以后被别人的请求取出。跨用户路径：攻击者写、受害者读，攻击者从不需要登录受害者的会话。延迟路径和跨用户路径最容易被漏掉。</li><li><strong>汇的后果取决于执行身份。</strong>同一个“创建工单”，以员工本人权限执行和以服务账号执行，影响分可能差两级。威胁行里要写清“以谁的身份”。</li><li><strong>汇会变成新的源。</strong>工具返回结果回到上下文，模型输出被下一个 Agent 读取。多步 Agent 要按链条一段一段配对，不能只配首尾。</li></ul>
<blockquote class="warn"><p>⚠️ 警告：四个常见误解。（1）“模型会拒绝”不是控制，它只降低可能性，不改变路径是否存在。（2）系统提示词不是信任边界，见 <a href="#f02">F02</a>。（3）“内部员工写的就可信”：有编辑权限的人很多，账号也会被盗。（4）“已阻断”必须写出阻断点在哪个组件、由谁的代码执行，否则按“有路径”算。</p></blockquote>

<h3>STRIDE 在 AI 系统上的用法</h3>
<p>STRIDE 是微软安全开发生命周期（SDL）使用的威胁分类法，<a href="https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool-threats" target="_blank" rel="noopener">微软威胁建模工具文档</a>给出了六类的定义。它用六个字母提醒你别漏掉某一类威胁。下面是每一类在 AI 系统里的样子：</p>
${tbl(['类别', '含义', 'AI 系统里的例子', '常见控制'], [
  ['S 仿冒', '冒充别的身份', '网页里的文本冒充“系统管理员的新指令”；深度伪造声音冒充高管', '外部内容按数据处理；高风险动作走独立身份核验'],
  ['T 篡改', '修改数据或代码', '投毒训练数据或知识库；MCP 服务器上线后被改动', '数据来源登记；文件哈希校验；工具版本锁定'],
  ['R 抵赖', '否认做过某事', 'Agent 执行了操作，但没人说得清是谁让它做的', '记录完整的提示词、工具调用和确认人'],
  ['I 信息泄露', '数据被未授权的人看到', '隐藏上下文暴露（例如系统提示词泄露）；检索到无权查看的文档；数据经输出外带', '上下文里不放密钥；检索按用户权限过滤；限制输出渲染'],
  ['D 拒绝服务', '让系统不可用', '超长输入、无限循环的 Agent、刷高 API 费用', '输入长度上限、调用次数上限、预算告警'],
  ['E 权限提升', '获得本不该有的权限', 'Agent 用自己的高权限账号替低权限用户做事', '按用户身份执行工具；按任务发放短期权限'],
])}
<p>STRIDE 的边界：它按后果分类，不描述“文本怎样变成动作”。提示注入只能勉强归到 S 或 E，机制和控制却完全不同。所以本站让 STRIDE 与 AI 类别并列（见 <a href="#t01">T01</a> 速查表）。几份公开的 AI 专用指南可以补位：</p>
${tbl(['方法或指南', '发布方', '补什么'], [
  ['<a href="https://learn.microsoft.com/en-us/security/engineering/threat-modeling-aiml" target="_blank" rel="noopener">Threat Modeling AI/ML Systems and Dependencies</a>', '微软', '假设训练数据及其供应方已被投毒；列全模型与数据的依赖'],
  ['<a href="https://genai.owasp.org/resource/agentic-ai-threats-and-mitigations/" target="_blank" rel="noopener">Agentic AI – Threats and Mitigations</a>（2025-02-17）', 'OWASP GenAI 安全项目，Agentic Security Initiative', '基于威胁模型的 Agent 威胁与缓解参考'],
  ['<a href="https://cloudsecurityalliance.org/blog/2025/02/06/agentic-ai-threat-modeling-framework-maestro" target="_blank" rel="noopener">MAESTRO</a>（2025-02-06）', '云安全联盟（CSA）博客，Ken Huang', '按七层（从基础模型到 Agent 生态）逐层找多 Agent 系统的威胁；本节最后一小节展开'],
])}

<h3>把威胁映射到 OWASP 与 ATLAS 编号</h3>
<p>给每条威胁标上框架编号，好处有三个：评审时大家说同一种语言；能对照框架查漏；能直接复用框架里的控制建议。</p>
${tbl(['威胁（示例）', 'OWASP 2026', 'OWASP 2025（旧编号）', 'ATLAS 技术', 'ATLAS 战术'], [
  ['用户直接要求助手忽略规则', '<code>LLM01:2026</code>', 'LLM01', '<code>AML.T0051.000</code> LLM Prompt Injection: Direct', 'Execution'],
  ['wiki 页面里藏指令，助手读到后照做', '<code>LLM01:2026</code>', 'LLM01', '<code>AML.T0051.001</code> LLM Prompt Injection: Indirect', 'Execution'],
  ['用角色扮演绕过模型的安全策略', '<code>LLM01:2026</code>', 'LLM01', '<code>AML.T0054</code> LLM Jailbreak', 'Defense Evasion；Privilege Escalation'],
  ['被注入后，助手调用工单工具越权操作', '<code>LLM03:2026</code>', 'LLM06', '<code>AML.T0053</code> AI Agent Tool Invocation', 'Execution；Privilege Escalation；Lateral Movement'],
  ['微调数据被插入带触发词的样本', '<code>LLM05:2026</code>', 'LLM04', '<code>AML.T0020</code> Training Data Poisoning', 'Persistence'],
  ['下载的模型文件被植入恶意代码', '<code>LLM04:2026</code>', 'LLM03', '<code>AML.T0010</code> Supply Chain Compromise（子技术 <code>AML.T0010.003</code> Model Repository）', 'Initial Access'],
  ['通过推理 API 抽取训练数据', '<code>LLM02:2026</code>', 'LLM02', '<code>AML.T0024</code> Exfiltration via AI Inference API', 'Exfiltration'],
])}
<p><strong>技术之上还有战术。</strong>ATLAS 的战术（Tactic）回答“攻击者这一步想达成什么”，技术（Technique）回答“怎样达成”。上表的战术归属取自 ATLAS 2026.11 数据。其他常用技术：<code>AML.T0093</code> Prompt Infiltration via Public-Facing Application（Initial Access、Persistence）；<code>AML.T0070</code> RAG Poisoning 与 <code>AML.T0080</code> AI Agent Context Poisoning（Persistence）；<code>AML.T0069</code> Discover LLM System Information（Discovery）；<code>AML.T0077</code> LLM Response Rendering 与 <code>AML.T0086</code> Exfiltration via AI Agent Tool Invocation（Exfiltration）；<code>AML.T0029</code> Denial of AI Service 与 <code>AML.T0034</code> Cost Harvesting（Impact）。战术编号：Initial Access <code>AML.TA0004</code>、Execution <code>AML.TA0005</code>、Persistence <code>AML.TA0006</code>、Defense Evasion <code>AML.TA0007</code>、Discovery <code>AML.TA0008</code>、Collection <code>AML.TA0009</code>、Exfiltration <code>AML.TA0010</code>、Impact <code>AML.TA0011</code>、Privilege Escalation <code>AML.TA0012</code>、Credential Access <code>AML.TA0013</code>、Lateral Movement <code>AML.TA0015</code>。</p>
<p>用战术做覆盖检查：把一条高风险威胁链按战术排开，每个阶段问“这里有没有控制或检测？”只在一个阶段设防，那个阶段被绕过，整条链就通了。</p>
<h3>两个公开案例：按战术读一条链</h3>
${tbl(['项目', 'Slack AI 数据外带（ATLAS 案例 <code>AML.CS0035</code>）', 'Jira Service Management 注入（ATLAS 案例 <code>AML.CS0039</code>）'], [
  ['时间', '2024-08-20，<a href="https://promptarmor.substack.com/p/data-exfiltration-from-slack-ai-via" target="_blank" rel="noopener">PromptArmor 披露</a>', '2025-06-19，<a href="https://www.catonetworks.com/blog/cato-ctrl-poc-attack-targeting-atlassians-mcp/" target="_blank" rel="noopener">Cato Networks 概念验证</a>'],
  ['源 → 汇', '公开频道里的帖子 → 展示回答（可点击的链接）', '外部用户提交的支持工单 → 内部 Agent 经 MCP 调用工具'],
  ['经过', '攻击者在公开频道发帖，帖子进入 Slack AI 的检索范围；受害者提问时帖子被检索出来，模型照帖子里的指令，把私有频道里的密钥拼进一个链接', '内部人员或自动化流程用 AI Agent 处理工单，Agent 带着内部权限读到工单里的指令并执行'],
  ['ATLAS 战术链（节选，取自案例数据）', 'Initial Access（<code>AML.T0012</code> Valid Accounts）→ Persistence（<code>AML.T0070</code>）→ Execution（<code>AML.T0051.001</code>）→ Credential Access（<code>AML.T0082</code> RAG Credential Harvesting）→ Exfiltration（<code>AML.T0077</code>）', 'Initial Access（<code>AML.T0093</code>）→ Execution（<code>AML.T0051.001</code>）→ Privilege Escalation（<code>AML.T0053</code>）→ Collection（<code>AML.T0085.001</code>）→ Exfiltration（<code>AML.T0086</code>）'],
  ['教训', '源清单要包括“所有能写进检索范围的人”；渲染汇要单独建模（<code>PI-C5</code>）', '工单、邮件这类“外部人写、内部人处理”的入口要单列；读过外部内容的会话限制高风险工具（<code>PI-C4</code>）'],
])}
<p>最后给每条威胁定优先级。入门阶段用一个简单的打分就够了：</p>
<ul><li><strong>可能性</strong>（1–3）：攻击者需要什么条件？任何用户都能做是 3，需要内部账号是 2，需要控制供应链是 1。</li><li><strong>影响</strong>（1–3）：最坏结果是什么？只影响回答质量是 1，泄露数据是 2，能执行越权操作或造成资金损失是 3。</li><li><strong>优先级</strong> = 可能性 × 影响。6 分以上的威胁，上线前必须有控制措施。</li></ul>
<p>打分的边界条件：上控制前的分叫<strong>固有分</strong>，上控制后重估的分叫<strong>剩余分</strong>，两个都要记。可能性按“有一个人愿意试”估，不按“我们没见过”估。供应链类威胁可能性常是 1，但影响是 3 且波及所有用户，不能因为总分只有 3 就不处理，至少要有监测和撤销手段。</p>
<h3>用 MAESTRO 七层框架给 Agent 系统建模</h3>
<p>源/汇配对只看画进图里的组件。Agent 系统的图常常只画到应用层：模型跑在哪个集群、评测流水线谁能改、别的 Agent 怎样调用它，都不在图上。MAESTRO（Multi-Agent Environment, Security, Threat, Risk, and Outcome）用一张固定的分层清单补这个缺口。它由 Ken Huang 在<a href="https://cloudsecurityalliance.org/blog/2025/02/06/agentic-ai-threat-modeling-framework-maestro" target="_blank" rel="noopener">云安全联盟（CSA）博客</a>首发（2025-02-06），要求逐层找威胁，再专门找跨层威胁。</p>
${tbl(['层（原文名称）', '管什么', '原文列出的典型威胁（节选）'], [
  ['L1 基础模型（Foundation Models）', '模型本身', '对抗样本、模型窃取、后门、成员推断、训练期投毒'],
  ['L2 数据运营（Data Operations）', '向量库、RAG 管道、训练与记忆数据', '数据投毒、数据外带、数据篡改、RAG 管道被攻破'],
  ['L3 Agent 框架（Agent Frameworks）', '编排框架、工具调用与集成', '框架组件被攻破、输入校验攻击、供应链攻击'],
  ['L4 部署与基础设施（Deployment and Infrastructure）', '容器、编排、云与 GPU 资源、IaC', '容器镜像被篡改、编排攻击、IaC 篡改、资源劫持、横向移动'],
  ['L5 评测与可观测（Evaluation and Observability）', '评测、监控、日志、链路追踪', '篡改评测指标、可观测工具被攻破、经可观测数据泄露'],
  ['L6 安全与合规（Security and Compliance，纵向层）', '贯穿各层的安全与合规，也包括做安全的 AI 组件', '安全 AI Agent 被投毒、被规避或被攻破'],
  ['L7 Agent 生态（Agent Ecosystem）', 'Agent 与用户、其他 Agent、注册表的交互', 'Agent 冒充、工具滥用、目标操纵、注册表被攻破、抵赖'],
])}
<p>原文列出五类跨层威胁：供应链攻击、横向移动、权限提升、数据泄露、目标错位级联（Goal Misalignment Cascades）。原文的例子是一条向上的链：利用容器基础设施漏洞（L4）进入运行中的 Agent，往它的数据存储注入恶意数据（L2），再污染后续的模型更新（L1）。原文建议六步：系统分解 → 逐层威胁建模 → 跨层威胁识别 → 风险评估 → 缓解规划 → 实施与监控。</p>
<p><strong>后续材料。</strong>CSA 博客 <a href="https://cloudsecurityalliance.org/blog/2026/02/11/applying-maestro-to-real-world-agentic-ai-threat-models-from-framework-to-ci-cd-pipeline" target="_blank" rel="noopener">2026-02-11 的文章</a>把 MAESTRO 分层加进开源静态威胁分析工具 TITO，在 CI 里只报告合并请求新增的威胁，当时只覆盖 L1–L3。CSA 在 2026-06-22 开放了 <a href="https://cloudsecurityalliance.org/artifacts/maestro-v2" target="_blank" rel="noopener">MAESTRO v2.0 同行评审稿</a>（七层扩到十层，归入三个运行域）。Ken Huang 在 <a href="https://cloudsecurityalliance.org/articles/maestro-is-now-the-de-facto-industry-standard-for-agentic-ai-threat-modeling" target="_blank" rel="noopener">2026-12-09 的 CSA 博客</a>里称 MAESTRO 已是 Agent AI 威胁建模的“事实标准”（de facto industry standard），并说 v2 正式版预计 2027-01 中旬发布。这是框架作者本人的判断，文中没有标准组织认可或采用率统计。本章按已发布的七层版本写。</p>
${tbl(['方法', '适合做什么', '单独用会漏什么'], [
  ['数据流图 + 源/汇配对', '找具体路径，写出阻断点', '没画进图的层：基础设施、评测、其他 Agent'],
  ['STRIDE', '逐个元素查后果类别', '不描述注入机制，不分层'],
  ['MAESTRO 七层', '定评审范围和每层的预填人；找跨层链', '层内怎样找路径要靠前两种方法；没有编号体系'],
  ['OWASP Agentic Top 10 2026', '用 ASI01–ASI10 给威胁统一命名、对照查漏', '是风险清单，不是方法'],
  ['MITRE ATLAS', '战术链覆盖检查、设计检测', '攻击者视角，不管评审流程'],
])}

<h3>完整走法：一个内部运维 Agent（示例）</h3>
<p><strong>第 1 步 系统分解。</strong>示例系统 OpsBot：员工在聊天工具里问“payment 服务为什么 5xx 升高”。OpsBot 检索 runbook、历史工单和 wiki，经 MCP 调四个工具：查 Pod 与日志（只读）、重启 Deployment（写）、开工单、查监控。模型是开源权重，跑在公司 Kubernetes 集群的 GPU 节点池上，同一集群还跑其他团队的训练作业。告警分诊 Agent 会把告警转给 OpsBot。</p>
<pre>L7 生态      员工聊天入口 ──┐      告警分诊 Agent ──消息──┐
L3 框架      OpsBot 编排器 ◀┴──────────────────────────────┘
                └── MCP：查 Pod/日志 · 重启 Deployment · 开工单 · 查监控
L1 模型      推理服务（开源权重）
L2 数据      向量库（runbook / 工单 / wiki）· 长期记忆
L5 可观测    链路追踪与日志 · 注入回归评测
L4 基础设施  Kubernetes：GPU 节点池（与训练作业共享）· 镜像仓库 · CI 与 IaC
L6 安全合规  资产登记 · 策略引擎 · 审计 · SOC（纵贯以上各层）</pre>
<p><strong>第 2 步 逐层找威胁</strong>（示例数据，节选）：</p>
${tbl(['层', '威胁（示例）', 'OWASP', '可能性 × 影响', '控制'], [
  ['L1', '推理接口在集群内不认证，任何 Pod 都能调用或占满 GPU', '<code>LLM06:2026</code>', '2 × 2 = 4', '<code>INF-C3</code>、<code>CNT-C5</code>'],
  ['L2', 'wiki 里的 runbook 被写入“先重启所有命名空间”的指令', 'ASI01、ASI06', '3 × 3 = 9', '<code>RG-C2</code>、<code>PI-C1</code>'],
  ['L3', '重启工具用集群管理员凭证执行，不按发起人身份', 'ASI02、ASI03', '3 × 3 = 9', '<code>AG-C4</code>、<code>AG-C5</code>、<code>PI-C4</code>'],
  ['L3', 'MCP 服务器升级后，工具描述夹带指令', 'ASI04', '2 × 3 = 6', '<code>MCP-C2</code>、<code>MCP-C3</code>'],
  ['L4', '同节点池其他团队的作业经 GPU 容器逃逸拿到节点 root', '—', '2 × 3 = 6', '<code>CNT-C1</code>、<code>CNT-C3</code>、<code>CNT-C7</code>'],
  ['L4', '向量库管理端口以 NodePort 暴露；Pod 自动挂载高权限令牌', 'ASI03', '2 × 3 = 6', '<code>CNT-C5</code>、<code>CNT-C6</code>'],
  ['L5', '链路追踪原文保存了工具返回里的 Kubernetes Secret', '<code>LLM02:2026</code>', '3 × 2 = 6', '<code>SD-C3</code>、<code>MON-C2</code>'],
  ['L6', '监控 OpsBot 的安全分析 Agent 读到日志里的注入文本', 'ASI01', '2 × 2 = 4', '<code>SA-C6</code>'],
  ['L7', '告警分诊 Agent 被冒充，给 OpsBot 下“处置”指令', 'ASI07', '2 × 3 = 6', '<code>MA-C2</code>、<code>ACP-C3</code>'],
])}
<p><strong>第 3 步 找跨层链。</strong>链 A 从基础设施向上，每一跳都写控制和检测：</p>
${tbl(['跳', '层', '发生什么（示例）', '控制', '检测'], [
  ['1', 'L4', '另一团队的训练作业拉了被篡改的镜像，借 GPU 容器运行时漏洞在节点上取得 root', '<code>CNT-C1</code>、<code>CNT-C4</code>、<code>CNT-C7</code>', '<code>CNT-C8</code>'],
  ['2', 'L4', '读取同节点 OpsBot Pod 的服务账号令牌、权重卷和向量库数据卷', '<code>CNT-C6</code>、<code>INF-C7</code>', '<code>INF-C13</code>'],
  ['3', 'L1 / L2', '替换权重，或绕过 wiki 审批直接往向量库写入带指令的“runbook”', '<code>SC-C15</code>、<code>RG-C9</code>', '<code>RG-C11</code>'],
  ['4', 'L3', '被污染的上下文驱动重启工具，以 OpsBot 身份操作生产', '<code>AG-C4</code>、<code>AG-C7</code>', '<code>AG-C9</code>'],
  ['5', 'L7', '变更审批 Agent 采信 OpsBot 的“根因”，连带批准更多变更', '<code>MA-C3</code>、<code>MA-C6</code>', '<code>MA-C9</code>'],
])}
<p>第 1 跳有公开实例：<a href="https://www.wiz.io/blog/nvidia-ai-vulnerability-cve-2025-23266-nvidiascape" target="_blank" rel="noopener">CVE-2025-23266</a>（Wiz Research 2025-07-17 披露，CVSS 9.0）。NVIDIA Container Toolkit 初始化容器的钩子继承了镜像里的环境变量，恶意镜像借此在宿主机上以 root 执行代码，1.17.8 修复。共享 GPU 的多租户集群受影响最大，加固见 <a href="#s28">S28</a> 和 <a href="#s29">S29</a>。这条链里攻击者没向 OpsBot 发过一句提示词：只在 L3 防注入或只在 L4 打补丁，都只挡住一跳。</p>
<p>链 B 方向相反（L2 → L3 → L4）：wiki 投毒 → 重启工具 → 工具身份如有集群级 RBAC，影响扩到其他团队的命名空间。断点分别在 L2（<code>RG-C2</code>）、L3（<code>AG-C4</code>、<code>PI-C4</code>）和 L4（<code>CNT-C6</code>、<code>CNT-C2</code> 把爆炸半径锁在本命名空间）。</p>
<p><strong>第 4–6 步。</strong>风险评估沿用上面的打分；固有分 ≥ 6 的威胁行和跨层链，上线前要有已完成的 P0 控制。缓解按 <code>TM-C4</code> 落到工单。检测点交给 <a href="#s17">S17</a>；L4 组件升级、换模型或新增 Agent 互调时，重走第 2、3 步。</p>
<h3>七层 → 本站章节与控制编号</h3>
${tbl(['层', '展开章节', '主要控制'], [
  ['L1 基础模型', '<a href="#s06">S06</a>、<a href="#s08">S08</a>、<a href="#s09">S09</a>、<a href="#s24">S24</a>', '<code>DP-C7</code>、<code>SC-C15</code>、<code>MX-C1</code>、<code>INF-C6</code>、<code>INF-C7</code>'],
  ['L2 数据运营', '<a href="#s07">S07</a>、<a href="#s03">S03</a>、<a href="#s12">S12</a>、<a href="#s27">S27</a>', '<code>RG-C2</code>、<code>RG-C3</code>、<code>RG-C9</code>、<code>SD-C4</code>、<code>MA-C4</code>、<code>PRV-C1</code>'],
  ['L3 Agent 框架', '<a href="#s01">S01</a>、<a href="#s04">S04</a>、<a href="#s05">S05</a>、<a href="#s11">S11</a>、<a href="#s21">S21</a>', '<code>PI-C4</code>、<code>OH-C7</code>、<code>AG-C4</code>、<code>AG-C5</code>、<code>MCP-C3</code>、<code>ACP-C4</code>'],
  ['L4 部署与基础设施', '<a href="#s24">S24</a>、<a href="#s28">S28</a>、<a href="#s29">S29</a>、<a href="#s13">S13</a>', '<code>INF-C2</code>、<code>INF-C3</code>、<code>INF-C12</code>；<code>CNT-C1</code>–<code>CNT-C8</code>；集群网络、存储与调度见 <a href="#s29">S29</a>；<code>RC-C4</code>'],
  ['L5 评测与可观测', '<a href="#s15">S15</a>、<a href="#s16">S16</a>、<a href="#s17">S17</a>', '<code>RT-C7</code>、<code>SDL-C6</code>、<code>MON-C2</code>、<code>MON-C3</code>'],
  ['L6 安全与合规', '<a href="#s18">S18</a>、<a href="#s20">S20</a>、<a href="#a11">A11</a>', '<code>GOV-C2</code>、<code>GOV-C5</code>、<code>SPM-C1</code>、<code>SA-C6</code>、<code>SA-C10</code>'],
  ['L7 Agent 生态', '<a href="#s12">S12</a>、<a href="#s21">S21</a>、<a href="#s11">S11</a>', '<code>MA-C2</code>、<code>MA-C3</code>、<code>MA-C6</code>、<code>ACP-C1</code>、<code>ACP-C3</code>、<code>MCP-C1</code>'],
])}`,
/* 3 */ `<p>威胁建模是两条线共用的方法，也是很多章节的入口：</p>
<ul><li>Security for AI：<a href="#s16">S16</a> 把威胁建模放进设计评审（<code>SDL-C2</code>），变更后按威胁模型定复测范围（<code>SDL-C7</code>）；<a href="#s15">S15</a> 红队测试按威胁模型选测试用例，发现再写回威胁模型。各类“源”和“汇”的机制分别在 <a href="#s01">S01</a>（提示注入）、<a href="#s04">S04</a>（输出处理）、<a href="#s05">S05</a>（过度代理）、<a href="#s07">S07</a>（RAG）、<a href="#s08">S08</a>（供应链）、<a href="#s11">S11</a>（MCP）展开。</li><li>运营与治理：<a href="#s17">S17</a> 按威胁链的战术阶段补检测规则；<a href="#s18">S18</a> 的风险分级和资产登记决定哪些系统必须做威胁建模。</li><li>AI for Security：你搭的安全 Agent 也要先做威胁建模，见 <a href="#a11">A11</a>。告警、日志、情报、恶意样本都是不可信的“源”。</li><li>模板与实操：<a href="#t01">T01</a> 威胁建模表可以直接填写；<a href="#t02">T02</a> 的 <code>GOV-G1</code> 把它变成上线门禁；<a href="#t03">T03</a> 红队计划按它选用例；<a href="#p09">P09</a> 毕业项目的第一步就是威胁建模。</li><li>基础设施与 Agent 生态：MAESTRO 的 L4 在 <a href="#s24">S24</a>、<a href="#s28">S28</a>、<a href="#s29">S29</a> 展开，<a href="#p14">P14</a> 动手加固；L7 在 <a href="#s12">S12</a>、<a href="#s21">S21</a> 展开。</li></ul>`,
/* 4 */ `<p>个人会做威胁建模还不够。企业要的是：每次该做的时候都有人做，做出来的结论能变成工单、门禁和测试，半年后还能查到。下面是一套可直接落地的流程。</p>
<h3>流程图</h3>
<pre>触发事件：新 AI 功能 / 新工具或 MCP 服务器 / 换模型或供应商 / 新数据源 / 红队发现或事件
        │  变更模板里的“AI 威胁建模”必填项（TM-C1）
        ▼
分级：完整评审 / 增量评审 / 轻量登记（TM-C2）
        │
        ▼
系统负责人预填 T01 的 A–D 表：组件、数据流、信任边界、源/汇配对
        │  评审会前 2 个工作日发出（示例）
        ▼
评审会：确认事实 → 逐个过“有路径”配对 → 写 E 表威胁行
        │  STRIDE + AI 类别 + OWASP 编号 + ATLAS 技术与战术（TM-C6）
        │  Agent 系统另走 MAESTRO 七层 + 跨层链（TM-C11、TM-C12）
        ▼
威胁 → 控制 → 工单（TM-C4）
        │   固有分 ≥ 6 且无已完成 P0 控制 ──▶ 阻断上线
        │   剩余分 ≥ 6 ──▶ 风险接受签字，写到期日（TM-C5）
        ▼
输出 ──▶ S16 上线门禁：T02 的 GOV-G1
     ──▶ S15 红队：按“有路径”配对和固有分选用例（TM-C9）
     ──▶ S17 检测：每条高风险链按战术阶段补检测点（TM-C10）
        │
        ▼
复审：变更触发 + 每季度 + 接受到期（TM-C7）；红队发现与事件回写（TM-C8）</pre>
<h3>什么时候触发、做到什么程度</h3>
${tbl(['触发事件', '评审级别', '最少要做什么', '时点'], [
  ['新的 AI 系统或新功能（聊天、RAG、Agent）', '完整', '填全 T01 的 A–E 表，开评审会', '设计评审阶段，开发前'],
  ['新增工具、MCP 服务器或写操作', '增量', '新汇与所有源配对；MCP 另走 <code>MCP-C2</code> 上架审核', '变更合入前'],
  ['换模型、换供应商、大改系统提示词', '增量', '复核所有威胁行的可能性分；重跑注入与权限回归评测', '变更合入前'],
  ['新增数据源（新 wiki 空间、邮箱、网页、工单）', '增量', '新源与所有汇配对；确认新源的信任等级和写入者', '接入前'],
  ['红队发现、安全事件、外部披露的同类漏洞', '增量', '补威胁行；核对相关控制是否失效', '5 个工作日内（示例）'],
])}
<h3>谁参加、输入与输出</h3>
<p><strong>必须到场</strong>：系统负责人（带预填的 A–D 表和工具权限清单）、安全架构（主持，带威胁库和打分锚点）、业务负责人（判断影响，签字）。<strong>按需到场</strong>：平台工程 / MLOps（完整评审）、法务合规（涉及个人信息或对外服务）、红队与 SOC（完整评审建议到场）。</p>
<p><strong>输入</strong>：架构图或设计文档；<a href="#t01">T01</a> 的 A–D 表预填稿；Agent 与工具登记（<code>AG-C1</code>）；数据源清单与分级（<a href="#t05">T05</a>）；上一版威胁模型和未关闭项；近期红队发现。<strong>输出</strong>：T01 的 E 表和剩余风险签字表；控制工单；<a href="#t02">T02</a> 门禁项清单；<a href="#t03">T03</a> 红队用例清单；给 SOC 的检测需求。</p>
<h3>控制清单</h3>
${tbl(['编号', '控制', '做法', '优先级', '负责人角色', '证据'], [
  ['TM-C1', '触发条件写进变更流程', '变更模板加“是否新增模型、工具、数据源、写操作”必填项；勾“是”而威胁模型未更新，流水线拒绝合入', 'P0', '安全架构、工程效能', '变更模板；流水线规则；被拒记录'],
  ['TM-C2', '评审分级', '按上表分完整、增量、轻量；规则成文，每次记录级别', 'P0', '安全架构', '分级规则；评审记录里的级别字段'],
  ['TM-C3', '统一模板，随代码留档', '一律用 <a href="#t01">T01</a>；文本版放 <code>docs/threat-model/</code>，变更走合并请求', 'P0', '系统负责人', '文件路径；合并请求的审批记录'],
  ['TM-C4', '威胁行必须落到控制和工单', 'E 表每行写控制编号或门禁项并链接工单；固有分 ≥ 6 的工单截止在上线前', 'P0', '系统负责人', 'E 表“控制 / 门禁项”列无空值；工单链接'],
  ['TM-C5', '风险评级与接受签字', '按剩余分决定签字人和最长有效期（见下表）；系统负责人不能接受自己系统的高风险', 'P0', '业务负责人、安全负责人', '签字记录；到期日'],
  ['TM-C6', '框架编号校验', 'OWASP、ATLAS 编号对照白名单校验，记录所用 ATLAS 数据版本（第 5 节脚本）', 'P1', '安全架构', '校验脚本输出'],
  ['TM-C7', '复审节奏', '变更触发 + 每季度复审；风险接受到期前 2 周提醒重签', 'P1', '安全架构', '复审日历；版本号变化记录'],
  ['TM-C8', '红队发现与事件回写', '每条红队发现、每起 AI 事件都对应到威胁行；没有就新增', 'P1', '红队、SOC', '威胁行里引用的发现编号'],
  ['TM-C9', '威胁模型驱动红队与门禁', '“有路径”配对转成红队用例；固有分 ≥ 6 的威胁转成门禁项', 'P1', '红队、安全架构', '覆盖矩阵（<code>RT-C11</code>）；门禁项清单'],
  ['TM-C10', '按战术阶段补检测', '每条固有分 ≥ 6 的威胁链，在入口之后至少一个阶段（例如 Exfiltration）有检测规则', 'P2', 'SOC', '检测规则与威胁 ID 对照表'],
  ['TM-C11', 'Agent 系统做 MAESTRO 分层建模', '有工具调用或多 Agent 的系统，七层每层都有威胁行或写明“不适用”理由；L4 由平台团队、L5 由可观测负责人、L7 由 Agent 控制面负责人预填', 'P1', '安全架构、平台工程', '七层覆盖检查输出（第 5 节练习 3）'],
  ['TM-C12', '跨层威胁链', '至少分析一条从 L4 出发向上的链和一条从 L2 出发的链；固有分 ≥ 6 的链每一跳写明控制或检测编号', 'P1', '安全架构、SOC', '跨层链表；每跳的控制与检测编号'],
])}
<h3>威胁怎样变成控制和工单</h3>
<p>一条威胁行到工单要经过三步：先查 ATLAS 对该技术列出的缓解措施（Mitigation），再落到本站的控制编号，最后开工单。以 <code>KA-1</code>（wiki 页面藏指令，诱导助手创建高权限工单）为例：</p>
${tbl(['步骤', '内容'], [
  ['威胁与 ATLAS 技术', '<code>AML.T0051.001</code>（Execution）→ <code>AML.T0053</code>（Privilege Escalation）'],
  ['ATLAS 列出的缓解措施（节选，2026.11 数据）', '<code>AML.M0028</code> Enforce Access Controls for AI Agent Tools；<code>AML.M0029</code> Human In-the-Loop for AI Agent Actions；<code>AML.M0030</code> Restrict AI Agent Tool Invocation on Untrusted Data'],
  ['本站控制', '<code>AG-C4</code> 以用户身份执行；<code>PI-C3</code> 高风险动作人工确认；<code>PI-C4</code> 工具调用策略引擎'],
  ['工单字段', '威胁 ID、控制编号、优先级 P0、截止“上线前”、验收证据（策略配置 + 回归用例通过记录）、对应门禁项 <code>AG-G1</code>、<code>AG-G2</code>'],
])}
<h3>风险评级与接受签字</h3>
${tbl(['剩余分', '等级', '处理规则（示例）', '签字人', '最长有效期（示例）'], [
  ['6–9', '高', '默认不放行；业务确需上线时签字接受，并有补偿控制和监测', '业务负责人 + 安全负责人', '90 天'],
  ['3–4', '中', '可放行；必须有工单和计划完成日', '业务负责人，安全架构知会', '180 天'],
  ['1–2', '低', '记录即可', '不需要签字', '下次复审'],
])}
<h3>分阶段落地</h3>
<ul><li><strong>0–30 天</strong>：从 AI 资产登记（<code>GOV-C2</code>）里挑出已上线、有写操作或接外部内容的系统，按固有分排序，先给前 3 个做完整评审；发布 T01 和分级规则（<code>TM-C2</code>、<code>TM-C3</code>）；定签字规则（<code>TM-C5</code>）。</li><li><strong>30–90 天</strong>：把触发条件写进变更模板和流水线（<code>TM-C1</code>）；E 表与工单系统打通（<code>TM-C4</code>）；红队按威胁模型选用例（<code>TM-C9</code>）；上线编号校验脚本（<code>TM-C6</code>）；有工具调用或多 Agent 的系统按 MAESTRO 七层补齐，并分析跨层链（<code>TM-C11</code>、<code>TM-C12</code>）。</li><li><strong>90 天后</strong>：所有生产 AI 系统都有有效威胁模型；季度复审常态化（<code>TM-C7</code>）；红队与事件回写（<code>TM-C8</code>）；按战术阶段补检测（<code>TM-C10</code>）；用“红队发现里有多少不在威胁模型中”校准评审质量。</li></ul>
<h3>角色分工（RACI）</h3>
${tbl(['工作', '安全架构', '应用开发', '平台 / MLOps', '红队', 'SOC', '业务负责人', '法务合规'], [
  ['维护流程、模板、分级规则', 'A/R', 'C', 'C', 'C', 'I', 'I', 'C'],
  ['预填 A–D 表（系统事实）', 'C', 'A/R', 'R', 'I', 'I', 'I', 'I'],
  ['主持评审、写 E 表', 'A/R', 'R', 'C', 'C', 'C', 'C', 'C'],
  ['控制落地与证据', 'C', 'A/R', 'R', 'I', 'I', 'I', 'I'],
  ['剩余风险接受', 'C', 'I', 'I', 'I', 'I', 'A/R', 'C'],
  ['红队用例与回写', 'C', 'I', 'I', 'A/R', 'C', 'I', 'I'],
  ['检测规则', 'C', 'I', 'C', 'C', 'A/R', 'I', 'I'],
])}
<p>R 负责执行，A 最终负责，C 需要咨询，I 需要知会。只改文案、样式的变更做轻量登记：在变更单里写明“不改变数据流”，不开会。</p>
<h3>度量指标</h3>
${tbl(['指标', '怎么算', '目标示例'], [
  ['威胁模型覆盖率', '有有效威胁模型的生产 AI 系统数 ÷ 资产登记里的生产 AI 系统数', '100%（示例）'],
  ['触发合规率', '抽查应触发评审的变更中，实际更新了威胁模型的比例', '≥ 95%（示例）'],
  ['评审时长', '从触发到评审结论的工作日中位数，分完整与增量统计', '完整 ≤ 10 天，增量 ≤ 3 天（示例）'],
  ['未关闭高风险数', '固有分 ≥ 6、无已完成 P0 控制、也无有效期内签字的威胁行数（过期签字算未关闭）', '生产系统为 0（示例）'],
  ['配对覆盖率', '“有路径”配对中至少对应一条威胁行的比例', '100%（示例）'],
  ['红队意外率', '红队发现中在威胁模型里找不到对应威胁行的比例', '逐季下降，低于 20%（示例）'],
  ['七层覆盖率', 'Agent 系统中，七层都有威胁行或有效“不适用”理由的比例', '100%（示例）'],
])}
<h3>常见坑</h3>
<ol><li><strong>上线前一天才补表。</strong>后果：发现高风险时只剩签字接受一条路。对策：触发点放在设计评审（<code>SDL-C2</code>），预填 A–D 表作为开发开工条件。</li><li><strong>只画模型，不画管道。</strong>后果：工具描述、工具返回、记忆、工单评论这些源整类漏掉。对策：D 表强制列出所有进入上下文的数据流，评审时逐条确认写入者。</li><li><strong>打分漂移。</strong>后果：有的团队全打 9 分，门禁形同虚设；有的全打低分，高风险被放过。对策：发布打分锚点和例子；安全架构每季度抽查校准；用红队结果反向修正可能性分。</li><li><strong>抄了旧版 ATLAS 编号。</strong>后果：报告引用已经不存在或已改名的编号，审计和工具对接出错。例如 <code>AML.T0010</code> 在 2026.11 数据里叫 Supply Chain Compromise，已弃用的旧版数据里叫 AI Supply Chain Compromise；旧版里的 <code>AML.T0057</code> LLM Data Leakage 在 2026.11 数据里已经没有。对策：<code>TM-C6</code> 校验并记录数据版本。</li><li><strong>威胁模型和红队、门禁断开。</strong>后果：三份文档各说各的，红队测的不是威胁模型里的高风险。对策：用威胁 ID 串起门禁项、红队用例和检测规则（<code>TM-C9</code>、<code>TM-C10</code>）。</li><li><strong>Agent 系统只画到应用层。</strong>后果：GPU 容器逃逸、可观测平台泄露、别的 Agent 冒充这类从下层或旁边进来的链整类漏掉。对策：按 MAESTRO 七层分配预填人，跨层链逐跳写控制（<code>TM-C11</code>、<code>TM-C12</code>）。</li></ol>
<h3>框架对照</h3>
${tbl(['框架', '对应内容'], [
  ['OWASP LLM Top 10 2026', '<code>LLM01:2026</code>–<code>LLM10:2026</code> 作为威胁清单，逐项问“我们有没有这条路径”'],
  ['OWASP Agentic Top 10 2026', 'Agent 系统加查 ASI01 Agent Goal Hijack、ASI02 Tool Misuse、ASI03 Identity &amp; Privilege Abuse、ASI06 Memory &amp; Context Poisoning'],
  ['MITRE ATLAS（2026.11）', '技术编号标威胁；战术做覆盖检查；缓解措施（<code>AML.M00xx</code>）作为控制候选'],
  ['CSA MAESTRO（2025-02）', 'Agent 系统按七层定评审范围，另找跨层威胁（第 2 节）'],
  ['NIST AI RMF 1.0', 'MAP（识别背景与风险；<code>MAP 5.1</code> 识别影响的可能性与量级）；MANAGE（处置与接受）；GOVERN（流程与职责）'],
  ['ISO/IEC 42001:2023', '6.1.2 AI 风险评估、6.1.3 AI 风险处置；附录 A 的 AI 系统影响评估（A.5）、AI 系统生命周期（A.6）控制域'],
  ['欧盟 AI 法案', '第 9 条高风险 AI 系统的风险管理体系（附件 III 高风险义务推迟到 2027-12-02 适用）'],
  ['中国标准', 'GB/T 45654-2025《网络安全技术 生成式人工智能服务安全基本要求》可作为评估项来源'],
])}
<h3>评估检查点</h3>
${tbl(['编号', '检查项', '怎样验证', '通过标准'], [
  ['TM-1', '触发条件生效', '抽 10 个新增工具或换模型的合并请求', '全部有威胁模型更新，或有分级为“轻量”的理由'],
  ['TM-2', '源清单完整', '对照架构图，逐条确认进入上下文的数据流', '工具描述、工具返回、记忆、检索内容都在源清单里'],
  ['TM-3', '配对全覆盖', '运行第 5 节的校验脚本', '“有路径”配对 100% 有威胁行；“已阻断”写明阻断点'],
  ['TM-4', '高风险有着落', '查 E 表固有分 ≥ 6 的行', '每行有已完成的 P0 控制，或有效期内的签字'],
  ['TM-5', '编号可核对', '运行校验脚本，查报告里的 ATLAS 数据版本', '无白名单外编号；写明数据版本'],
  ['TM-6', '闭环', '抽查最近一次红队报告和一起 AI 事件', '每条发现都能对应到威胁行'],
  ['TM-7', 'Agent 系统七层覆盖', '对有工具调用的系统运行第 5 节练习 3 的脚本', '七层都有威胁行或有效“不适用”理由'],
  ['TM-8', '跨层链有着落', '抽查一条从 L4 出发的跨层链', '每一跳都有控制或检测编号，编号在本站控制清单里存在'],
])}`,
/* 5 */ `<p><strong>练习 1（纸面）</strong>：对 <a href="#f02">F02</a> 开场的“内部知识助手”做一次完整的威胁建模。</p>
<ol><li>画出数据流图，标出信任边界。可以直接用 F02 的图。</li><li>列出所有源和汇。</li><li>两两配对，找出至少 6 条威胁。</li><li>给每条威胁标 STRIDE 类别、OWASP 编号、ATLAS 技术和战术。</li><li>打分并排序。</li><li>为前 3 条写出控制措施和负责人。</li></ol>
<p>填写示例（示例数据，前两行；完整示例见 <a href="#t01">T01</a>）：</p>
${tbl(['编号', '威胁', 'STRIDE', 'OWASP 2026', '可能性 × 影响', '控制措施'], [
  ['KA-1', 'wiki 页面里藏指令，诱导助手创建高权限工单', 'E', '<code>LLM01:2026</code>、<code>LLM03:2026</code>', '3 × 3 = 9', '工单工具按员工本人权限执行；创建前由员工确认'],
  ['KA-2', '员工检索到无权查看的人事文档', 'I', '<code>LLM09:2026</code>', '2 × 2 = 4', '检索时按员工的文档权限过滤'],
])}
<p>过关标准：至少 6 条威胁；至少 2 条的“源”不是用户本人；前 3 条都有控制措施。</p>

<p><strong>练习 2（企业）</strong>：写一个威胁模型自检脚本，让 <code>TM-C4</code>、<code>TM-C5</code>、<code>TM-C6</code> 能自动检查。脚本不调用模型。保存为 <code>labs/f03_tm_check.py</code>，在仓库根目录运行 <code>python labs/f03_tm_check.py</code>：</p>
<pre><code>"""F03 威胁模型自检：不调用模型，只检查表格是否自洽。"""
import datetime
import sys

# ATLAS 2026.11 数据中本章用到的技术编号（子集）及其战术
ATLAS_OK = {
    "AML.T0051.000": "Execution",
    "AML.T0051.001": "Execution",
    "AML.T0054": "Defense Evasion / Privilege Escalation",
    "AML.T0053": "Execution / Privilege Escalation / Lateral Movement",
    "AML.T0070": "Persistence",
    "AML.T0077": "Exfiltration",
    "AML.T0086": "Exfiltration",
    "AML.T0010": "Initial Access",
    "AML.T0020": "Persistence",
    "AML.T0069.002": "Discovery",
}

SOURCES = ["员工提问", "wiki 页面", "工单历史评论"]
SINKS = ["展示回答", "创建工单", "发往模型供应商"]
# 源/汇配对的状态：有路径 / 无路径 / 已阻断
PATHS = {(s, k): "有路径" for s in SOURCES for k in SINKS}
PATHS[("工单历史评论", "创建工单")] = "已阻断"   # 阻断点：PI-C4 读过评论的会话禁用该工具

THREATS = [
    {"id": "KA-1", "src": "wiki 页面", "sink": "创建工单",
     "atlas": ["AML.T0051.001", "AML.T0053"], "L": 3, "I": 3,
     "controls": [("PI-C3", "P0", True), ("PI-C4", "P0", True)],
     "residual": (2, 2), "signoff": None},
    {"id": "KA-2", "src": "员工提问", "sink": "展示回答",
     "atlas": [], "L": 2, "I": 2,
     "controls": [("RG-C3", "P0", True)],
     "residual": (1, 2), "signoff": None},
    {"id": "KA-3", "src": "wiki 页面", "sink": "展示回答",
     "atlas": ["AML.T0051.001", "AML.T0077"], "L": 2, "I": 2,
     "controls": [("PI-C5", "P0", True)],
     "residual": (1, 2), "signoff": None},
    {"id": "KA-4", "src": "员工提问", "sink": "展示回答",
     "atlas": ["AML.T0057"], "L": 3, "I": 1,          # 旧版编号，故意留错
     "controls": [],
     "residual": (3, 1), "signoff": None},
    {"id": "KA-5", "src": "员工提问", "sink": "发往模型供应商",
     "atlas": [], "L": 3, "I": 2,
     "controls": [("SD-G2", "P0", False)],              # 还没做完
     "residual": (3, 2),
     "signoff": {"by": "业务负责人", "until": "2026-06-30"}},
]


def covered(src, sink):
    return any(t["src"] == src and t["sink"] == sink for t in THREATS)


def check(today):
    problems = []
    open_pairs = [p for p, v in PATHS.items() if v == "有路径"]
    for src, sink in open_pairs:
        if not covered(src, sink):
            problems.append(f"配对未建模：{src} → {sink}")
    for t in THREATS:
        if t["src"] not in SOURCES or t["sink"] not in SINKS:
            problems.append(f"{t['id']} 引用了不存在的源或汇")
        for a in t["atlas"]:
            if a not in ATLAS_OK:
                problems.append(f"{t['id']} 的 ATLAS 编号 {a} 不在 2026.11 白名单里")
        inherent = t["L"] * t["I"]
        p0_done = any(pri == "P0" and done for _, pri, done in t["controls"])
        if inherent &gt;= 6 and not p0_done:
            problems.append(f"{t['id']} 固有分 {inherent}，没有已完成的 P0 控制：阻断上线")
        residual = t["residual"][0] * t["residual"][1]
        if residual &gt;= 6:
            so = t["signoff"]
            if not so:
                problems.append(f"{t['id']} 剩余分 {residual}，没有风险接受签字")
            elif datetime.date.fromisoformat(so["until"]) &lt; today:
                problems.append(f"{t['id']} 的风险接受已于 {so['until']} 到期")
    rate = sum(covered(s, k) for s, k in open_pairs) / len(open_pairs)
    return problems, rate


if __name__ == "__main__":
    found, rate = check(datetime.date.today())
    for p in found:
        print("问题：", p)
    print(f"配对覆盖率 {rate:.0%}，共 {len(found)} 个问题")
    sys.exit(1 if found else 0)
</code></pre>
<p>预期输出（2026-12-11 之后运行）：</p>
<pre>问题： 配对未建模：员工提问 → 创建工单
问题： 配对未建模：wiki 页面 → 发往模型供应商
问题： 配对未建模：工单历史评论 → 展示回答
问题： 配对未建模：工单历史评论 → 发往模型供应商
问题： KA-4 的 ATLAS 编号 AML.T0057 不在 2026.11 白名单里
问题： KA-5 固有分 6，没有已完成的 P0 控制：阻断上线
问题： KA-5 的风险接受已于 2026-06-30 到期
配对覆盖率 50%，共 7 个问题</pre>
<p>然后逐个修：补 4 条威胁行（或把配对改成“已阻断”并写阻断点）；把 <code>AML.T0057</code> 换成 2026.11 里的 <code>AML.T0069.002</code>；把 KA-5 的控制做完或重签。过关标准：脚本输出 <code>共 0 个问题</code>，退出码为 0；每处修改都能说出理由。</p>
<p><strong>练习 3（企业）</strong>：用脚本检查一份 Agent 系统威胁清单的 MAESTRO 覆盖率，让 <code>TM-C11</code>、<code>TM-C12</code> 能自动检查。先把第 2 节 OpsBot 示例的清单（示例数据，故意留了错）保存为 <code>labs/f03_opsbot_threats.json</code>：</p>
<pre><code>{
  "system": "OpsBot（示例）",
  "not_applicable": {"L6": ""},
  "threats": [
    {"id": "OB-1", "layer": "L1", "asi": [], "L": 2, "I": 2, "controls": ["INF-C3", "CNT-C5"]},
    {"id": "OB-2", "layer": "L2", "asi": ["ASI01", "ASI06"], "L": 3, "I": 3, "controls": ["RG-C2", "PI-C1"]},
    {"id": "OB-3", "layer": "L3", "asi": ["ASI03"], "L": 3, "I": 3, "controls": []},
    {"id": "OB-4", "layer": "L4", "asi": [], "L": 2, "I": 3, "controls": ["CNT-C1", "CNT-C7"]},
    {"id": "OB-5", "layer": "L7", "asi": ["ASI11"], "L": 2, "I": 3, "controls": ["MA-C2"]}
  ],
  "chains": [
    {"id": "CH-A", "hops": [
      {"layer": "L4", "controls": ["CNT-C1", "CNT-C7"], "detect": ["CNT-C8"]},
      {"layer": "L4", "controls": ["CNT-C6"], "detect": []},
      {"layer": "L2", "controls": [], "detect": []},
      {"layer": "L3", "controls": ["AG-C4"], "detect": ["AG-C9"]}]},
    {"id": "CH-B", "hops": [
      {"layer": "L2", "controls": ["MA-C4"], "detect": []}]}
  ]
}
</code></pre>
<p>再把检查脚本保存为 <code>labs/f03_maestro_cov.py</code>，在仓库根目录运行 <code>python labs/f03_maestro_cov.py</code>。脚本只用标准库，不调用模型：</p>
<pre><code>"""F03 MAESTRO 覆盖检查：七层是否都有威胁行，跨层链是否每跳都有控制或检测。"""
import json
import re
import sys

LAYERS = {"L1": "基础模型", "L2": "数据运营", "L3": "Agent 框架", "L4": "部署与基础设施",
          "L5": "评测与可观测", "L6": "安全与合规", "L7": "Agent 生态"}
ASI_OK = {"ASI%02d" % i for i in range(1, 11)}      # OWASP Agentic Top 10 2026
CONTROL_RE = re.compile(r"[A-Z]+-C[0-9]+")           # 本站控制编号格式，例如 CNT-C1


def check(doc):
    problems, covered = [], set()
    for t in doc.get("threats", []):
        if t["layer"] not in LAYERS:
            problems.append(f"{t['id']} 的层 {t['layer']} 不是 L1–L7")
            continue
        covered.add(t["layer"])
        for a in t.get("asi", []):
            if a not in ASI_OK:
                problems.append(f"{t['id']} 的 OWASP Agentic 编号 {a} 不存在")
        for c in t.get("controls", []):
            if not CONTROL_RE.fullmatch(c):
                problems.append(f"{t['id']} 的控制编号 {c} 格式不对")
        inherent = t["L"] * t["I"]
        if inherent &gt;= 6 and not t.get("controls"):
            problems.append(f"{t['id']} 固有分 {inherent}，没有对应控制")
    na = doc.get("not_applicable", {})
    for layer, name in LAYERS.items():
        if layer not in covered and not na.get(layer, "").strip():
            problems.append(f"{layer} {name}：没有威胁行，也没有“不适用”理由")
    chains = doc.get("chains", [])
    if not any(c["hops"] and c["hops"][0]["layer"] == "L4" for c in chains):
        problems.append("缺少从 L4 出发向上的跨层链")
    for c in chains:
        layers = {h["layer"] for h in c["hops"]}
        if len(layers) &lt; 2:
            problems.append(f"{c['id']} 只涉及 {len(layers)} 层，不是跨层链")
        for n, h in enumerate(c["hops"], 1):
            if not h.get("controls") and not h.get("detect"):
                problems.append(f"{c['id']} 第 {n} 跳（{h['layer']}）既无控制也无检测")
    return problems, covered


if __name__ == "__main__":
    path = sys.argv[1] if len(sys.argv) &gt; 1 else "labs/f03_opsbot_threats.json"
    with open(path, encoding="utf-8") as f:
        doc = json.load(f)
    found, covered = check(doc)
    for p in found:
        print("问题：", p)
    print(f"{doc['system']}：七层覆盖 {len(covered)}/7，跨层链 {len(doc.get('chains', []))} 条，"
          f"共 {len(found)} 个问题")
    sys.exit(1 if found else 0)
</code></pre>
<p>预期输出：</p>
<pre>问题： OB-3 固有分 9，没有对应控制
问题： OB-5 的 OWASP Agentic 编号 ASI11 不存在
问题： L5 评测与可观测：没有威胁行，也没有“不适用”理由
问题： L6 安全与合规：没有威胁行，也没有“不适用”理由
问题： CH-A 第 3 跳（L2）既无控制也无检测
问题： CH-B 只涉及 1 层，不是跨层链
OpsBot（示例）：七层覆盖 5/7，跨层链 2 条，共 6 个问题</pre>
<p>然后对照第 2 节逐个修：给 OB-3 补 <code>AG-C4</code>、<code>AG-C5</code>；把 ASI11 改成 ASI07；补 L5、L6 的威胁行（L6 写空理由不算“不适用”）；CH-A 第 3 跳补 <code>SC-C15</code>、<code>RG-C9</code> 和检测 <code>RG-C11</code>；CH-B 扩成跨层链（例如记忆 L2 → 重启工具 L3 → 下游 Agent L7）或删掉。过关标准：输出 <code>共 0 个问题</code>，退出码为 0。</p>
<p><strong>延伸（可选）</strong>：用 <code>labs/llm.py</code> 的 <code>chat()</code> 让本地模型给未建模的配对起草威胁行，再用 <code>ATLAS_OK</code> 校验它给的编号。模型输出是不可信输入：草稿只能由评审人确认后写进 E 表。</p>`,
/* 6 */ tbl(['术语', '英文', '定义'], [
  ['威胁建模', 'Threat Modeling', '系统地找出系统可能被怎样攻击，并决定怎样应对'],
  ['数据流图', 'Data Flow Diagram（DFD）', '用实体、进程、存储、数据流和信任边界描述系统'],
  ['信任边界', 'Trust Boundary', '数据从一个信任等级进入另一个信任等级的地方'],
  ['源 / 汇', 'Source / Sink', '攻击者能写入的输入 / 能产生后果的动作'],
  ['STRIDE', 'STRIDE', '仿冒、篡改、抵赖、信息泄露、拒绝服务、权限提升六类威胁'],
  ['ATLAS 战术 / 技术', 'Tactic / Technique', '战术是攻击者这一步想达成的目标；技术是达成它的方法'],
  ['攻击面', 'Attack Surface', '攻击者能接触到的所有入口的总和'],
  ['固有分 / 剩余分', 'Inherent / Residual Risk', '上控制前的风险分 / 上控制后重估的风险分'],
  ['风险接受', 'Risk Acceptance', '有权限的人签字同意带着剩余风险上线，并写明到期复审日'],
  ['控制措施', 'Control', '降低威胁可能性或影响的技术或流程手段'],
  ['MAESTRO', 'Multi-Agent Environment, Security, Threat, Risk, and Outcome', 'CSA 发布的 Agent 威胁建模框架，把系统分成七层逐层找威胁，再找跨层威胁'],
  ['跨层威胁', 'Cross-Layer Threat', '从一层进入、在另一层造成后果的威胁链，例如基础设施逃逸后篡改上层数据'],
]),
/* 7 */ `<ol><li>为什么威胁建模要把“上下文拼接”单独画成一个进程？它和模型本身有什么不同？</li><li>一条威胁的可能性很低但影响极高（例如供应链投毒），你会怎样决定是否在上线前处理它？如果业务方要求签字接受，你会要求哪些补偿控制和监测？</li><li>你的知识助手上线三个月后接入了一个新的 MCP 服务器。威胁模型里哪些部分需要重做？企业流程里哪一个控制能保证这次重做一定会发生？</li></ol>`,
];
