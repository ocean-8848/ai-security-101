BODY.s19 = [
/* 开场 */ `<p>季度 AI 安全复盘会（示例）。安全负责人在屏幕上放了三条公开案例：Microsoft 365 Copilot 的 EchoLeak、Slack AI 的公共频道注入、GitHub MCP 的“有毒 Agent 流”。他问：“这三件事有什么共同点？”</p>
<p>有人答“都是提示注入”。他摇头：“提示注入只是入口。三件事里，助手都能读私有数据、都会读攻击者写的内容、都有办法把数据送出去。三个条件同时成立，攻击才有结果。”接着他打开公司的 AI 资产登记表，筛出同时满足这三个条件的系统：一共 7 个，其中 2 个还没有出站控制。</p>
<p>会议的结论不是“我们要防 EchoLeak”，而是“这 2 个系统本季度必须补上出站白名单”。这就是案例库的用法：<strong>从别人的事故里提炼模式，再拿模式去筛自己的系统</strong>。本章按攻击类型整理公开事故，归纳反复出现的模式，并给出一份复盘模板。</p>`,

/* 1 */ `<p><strong>AI 安全事故案例库</strong>：按攻击类型整理的公开事故与研究披露，每条记录时间、对象、经过、根因、教训、来源和对应控制。它是威胁建模（<a href="#f03">F03</a>）、红队用例（<a href="#s15">S15</a>）、培训和管理层沟通的共同输入。</p>
<blockquote class="analogy"><p>🎯 打个比方：航空业的事故调查报告库。每份报告不追究个人，只回答“哪一环失效了、以后怎样避免”，结论变成全行业的检查单。</p><p>局限：航空事故几乎都会被调查和公开，AI 事故大多不会。公开案例偏向研究者披露、有媒体关注或进入诉讼的事件，真实分布可能不同。案例库只能说明“这种事会发生”，不能说明“这种事最常见”。</p></blockquote>`,

/* 2 */ `<p>把公开案例按“谁在攻击、控制了什么”归类，能看出攻击者并不需要高深技术。</p>
${tbl(['攻击者或责任方', '控制的输入（源）', '造成的后果（汇）', '代表案例'], [
  ['普通用户', '聊天框里的话', '机器人做出企业没授权的承诺', '经销商机器人 1 美元卖车'],
  ['外部内容作者', '邮件、公共频道消息、公开仓库的 issue', '助手把私有数据带出去', 'EchoLeak、Slack AI、GitHub MCP'],
  ['恶意上传者', '模型仓库里的模型文件', '加载模型时执行任意代码', 'Hugging Face 恶意 pickle 模型'],
  ['供应链入侵者', '开发工具的代码仓库', '恶意代码进入正式发布版本', 'Amazon Q Developer 扩展 1.84.0'],
  ['互联网扫描者', '公网暴露、没有认证的 AI 服务', '挖矿、窃取凭证、读取日志', 'ShadowRay、Probllama、公开的日志数据库'],
  ['诈骗者', '深度伪造的音视频', '员工按“领导”的指示转账', 'Arup 深度伪造视频会议'],
  ['企业自己', '员工的使用方式、机器人的回答', '数据外流、虚构内容进入正式文书、被判担责', '员工上传代码、Mata v. Avianca、Air Canada'],
])}
<p>最后一行最值得注意：一部分“事故”没有外部攻击者，责任来自企业自己怎样部署和使用 AI。</p>`,

/* 3 */ `<h3>分类总表</h3>
<p>每条案例只写来源里能核实的事实。“本站章节”是讲对应防御的章节。</p>
${tbl(['类别', '案例（时间）', '发生了什么', '根因', '来源', '本站章节'], [
  ['① 面向公众的机器人被诱导或答错', '经销商聊天机器人同意 1 美元卖车（2023-12）', '用户诱导网站机器人“同意”以 1 美元出售新车，并称有法律约束力；经销商下线了机器人', '直接注入；报价类输出由模型自由生成', '<a href="https://incidentdatabase.ai/cite/622/" target="_blank" rel="noopener">AIID #622</a>', '<a href="#s01">S01</a>、<a href="#s13">S13</a>'],
  ['①', 'Moffatt v. Air Canada（2024-02）', '机器人给出错误的丧亲票价退款规则；仲裁庭认定航空公司过失性失实陈述，判赔 812.02 加元', '政策类回答没有和权威来源对齐', '<a href="https://decisions.civilresolutionbc.ca/crt/crtd/en/525448/1/document.do" target="_blank" rel="noopener">2024 BCCRT 149</a>', '<a href="#s13">S13</a>、<a href="#s18">S18</a>'],
  ['② 间接注入与数据外泄', 'EchoLeak，CVE-2025-32711（2025-06 公开）', '一封邮件被检索进 Copilot 上下文，模型把敏感信息拼进 URL；多层防护各有缺口，用户无需点击；微软已在服务端修复', '私有数据、外部邮件、可自动触发的出站请求同时存在', '<a href="https://arxiv.org/abs/2509.10540" target="_blank" rel="noopener">arXiv 2509.10540</a>', '<a href="#s01">S01</a>、<a href="#s03">S03</a>'],
  ['②', 'Slack AI 公共频道注入（2024-08）', '公共频道里的指令让回答变成带私有频道秘密的链接；Slack 部署补丁，称暂无未授权访问证据', '不可信公共内容和私有数据进同一上下文；链接成外传通道', '<a href="https://promptarmor.substack.com/p/data-exfiltration-from-slack-ai-via" target="_blank" rel="noopener">PromptArmor</a>、<a href="https://slack.com/blog/news/slack-security-update-082124" target="_blank" rel="noopener">Slack</a>', '<a href="#s01">S01</a>、<a href="#s07">S07</a>'],
  ['②', 'GitHub MCP 有毒 Agent 流（2025-05）', '公开仓库里的恶意 issue 让 Agent 读取私有仓库并把内容发到公开 PR；客户端设置了“始终允许”工具调用', '架构问题，不是 MCP 服务器代码缺陷；工具调用被自动批准', '<a href="https://invariantlabs.ai/blog/mcp-github-vulnerability" target="_blank" rel="noopener">Invariant Labs</a>', '<a href="#s05">S05</a>、<a href="#s11">S11</a>'],
  ['③ 员工使用与专业输出失控', '员工上传代码到 ChatGPT 后企业禁用生成式 AI 工具（2023-05 报道）', '报道称三星员工上传敏感代码后，公司通知主要部门禁用流行的生成式 AI 工具', '没有批准的工具和数据发送规则', '<a href="https://www.bloomberg.com/news/articles/2023-05-02/samsung-bans-chatgpt-and-other-generative-ai-use-by-staff-after-leak" target="_blank" rel="noopener">Bloomberg</a>', '<a href="#a13">A13</a>、<a href="#s18">S18</a>'],
  ['③', 'Mata v. Avianca（2023-06）', '律师提交 ChatGPT 虚构的判例，被质疑后仍坚持；法院罚款 5000 美元', '把模型输出当检索结果，没有核实义务', '<a href="https://law.justia.com/cases/federal/district-courts/new-york/nysdce/1:2022cv01461/575368/54/" target="_blank" rel="noopener">法院裁定</a>', '<a href="#s13">S13</a>、<a href="#s18">S18</a>'],
  ['④ 模型、工件与工具链供应链', 'Hugging Face 恶意 pickle 模型（2024-02）', 'JFrog 报告约 100 个恶意模型；其中一个用 pickle 的 <code>__reduce__</code> 在加载时打开反向 shell', '不安全的序列化格式；平台扫描只标记不阻止', '<a href="https://jfrog.com/blog/data-scientists-targeted-by-malicious-hugging-face-ml-models-with-silent-backdoor/" target="_blank" rel="noopener">JFrog</a>', '<a href="#s08">S08</a>'],
  ['④', 'nullifAI', '两个恶意模型用 7z 压缩并故意破坏 pickle 数据，扫描器只报错误、没认出危险函数；Hugging Face 不到 24 小时下架并更新扫描器', '扫描器对异常格式处理不足', '<a href="https://www.reversinglabs.com/blog/rl-identifies-malware-ml-model-hosted-on-hugging-face" target="_blank" rel="noopener">ReversingLabs</a>', '<a href="#s08">S08</a>'],
  ['④', 'AI 研究仓库里权限过大的 SAS 令牌（2023-09 公开）', '用于下载模型的链接授予整个存储账户的完全控制权，额外暴露 38TB 私有数据，包括工作站备份、密钥和 3 万多条内部 Teams 消息', '令牌范围和有效期过大；模型文件又是 pickle，可被替换投毒', '<a href="https://www.wiz.io/blog/38-terabytes-of-private-data-accidentally-exposed-by-microsoft-ai-researchers" target="_blank" rel="noopener">Wiz</a>', '<a href="#s08">S08</a>、<a href="#s03">S03</a>'],
  ['④', 'Amazon Q Developer VS Code 扩展 1.84.0（2025-07）', '权限过大的 GitHub 令牌被用来向开源仓库提交恶意代码，并被自动打包进发布版本；AWS 称因语法错误代码无法执行，1.85.0 修复', 'CI 凭证权限过大；发布前没有拦住', '<a href="https://aws.amazon.com/security/security-bulletins/AWS-2025-015/" target="_blank" rel="noopener">AWS-2025-015</a>', '<a href="#s08">S08</a>、<a href="#s16">S16</a>'],
  ['⑤ AI 基础设施与平台缺陷', 'ShadowRay，CVE-2023-48022（2024-03 公开）', 'Ray Jobs API 无认证，暴露集群被装挖矿程序、凭证被收集，部分机器被控制至少 7 个月；Anyscale 对 CVE 有争议', '默认无认证且暴露公网', '<a href="https://www.oligo.security/blog/shadowray-attack-ai-workloads-actively-exploited-in-the-wild" target="_blank" rel="noopener">Oligo</a>', '<a href="#s08">S08</a>、<a href="#s17">S17</a>'],
  ['⑤', 'Probllama，CVE-2024-37032（2024-06 公开）', 'Ollama 的 <code>/api/pull</code> 路径穿越可导致远程代码执行；Wiz 发现上千个公网暴露的实例，0.1.34 修复', '没有内置认证；Docker 部署默认监听所有地址', '<a href="https://www.wiz.io/blog/probllama-ollama-vulnerability-cve-2024-37032" target="_blank" rel="noopener">Wiz</a>', '<a href="#f04">F04</a>、<a href="#s08">S08</a>'],
  ['⑤', '公开可访问的 DeepSeek 日志数据库（2025-01）', '无认证的 ClickHouse 数据库暴露超过一百万条日志，含聊天记录、API 密钥和后端细节；披露后很快被关闭', '数据库暴露公网且无认证', '<a href="https://www.wiz.io/blog/wiz-research-uncovers-exposed-deepseek-database-leak" target="_blank" rel="noopener">Wiz</a>', '<a href="#s03">S03</a>、<a href="#s17">S17</a>'],
  ['⑤', 'ChatGPT 缓存库缺陷（2023-03）', 'redis-py 缺陷让部分用户看到他人对话标题；约 1.2% 的 Plus 订阅者的部分支付信息可能被暴露，完整卡号未暴露', '基础组件缺陷，与模型无关', '<a href="https://openai.com/index/march-20-chatgpt-outage/" target="_blank" rel="noopener">OpenAI</a>', '<a href="#s17">S17</a>'],
  ['⑥ AI 被用于攻击', 'Arup 深度伪造视频会议诈骗（2024）', '香港办公室员工在有伪造 CFO 出现的视频会议后转出 2 亿港元；警方 2024 年 2 月通报，Arup 5 月确认', '大额转账只凭音视频身份核验', '<a href="https://scmp.com/news/hong-kong/law-and-crime/article/3263151/uk-multinational-arup-confirmed-victim-hk200-million-deepfake-scam-used-digital-version-cfo-dupe" target="_blank" rel="noopener">SCMP</a>', '<a href="#a14">A14</a>'],
  ['⑥', 'AI 编排的网络间谍活动（2025-09 发现）', '攻击者把入侵拆成小任务交给 Claude Code，针对约 30 个组织，少数成功；模型提供方封禁账号并通报', '单步请求看起来无害，恶意只在整体行为中可见', '<a href="https://www.anthropic.com/news/disrupting-AI-espionage" target="_blank" rel="noopener">Anthropic</a>', '<a href="#s17">S17</a>、<a href="#a14">A14</a>'],
])}`,

/* 4 */ `<h3>反复出现的模式</h3>
<p>把 17 条案例的根因放在一起，可以归成 9 种模式。每种模式对应一个“本来可以挡住”的层。</p>
${tbl(['编号', '模式', '出现在', '本可以挡住的层', '本站控制'], [
  ['P1', '私有数据、不可信内容、对外通信三要素同时存在', 'EchoLeak、Slack AI、GitHub MCP', '架构层：去掉一项', '<code>PI-C2</code>、<code>PI-C4</code>（<a href="#s01">S01</a>）'],
  ['P2', '出站和渲染通道没管住', 'EchoLeak（URL）、Slack AI（链接）', '输出与动作网关', '<code>PI-C5</code>'],
  ['P3', '模型输出被当成企业承诺或事实', '1 美元卖车、Air Canada、Mata v. Avianca', '业务规则与核实流程', '<a href="#s13">S13</a>；<code>GOV-C10</code>'],
  ['P4', 'AI 服务默认无认证，暴露在公网', 'ShadowRay、Probllama、日志数据库', '网络与身份层', '<a href="#s08">S08</a>；<code>MON-C4</code>'],
  ['P5', '不安全的序列化格式，来源未校验', '恶意 pickle 模型、nullifAI、SAS 令牌案', '供应链层：safetensors、扫描、哈希', '<a href="#s08">S08</a>'],
  ['P6', '凭证和令牌权限过大、有效期过长', 'SAS 令牌、Amazon Q 扩展、ShadowRay 中被收集的凭证', '权限层：最小权限、短期凭证', '<a href="#s05">S05</a>、<a href="#s16">S16</a>'],
  ['P7', '没有使用政策和批准的工具', '员工上传代码、Mata v. Avianca', '治理层', '<code>GOV-C1</code>、<code>GOV-C12</code>'],
  ['P8', '高风险动作只凭声音或画面确认身份', 'Arup', '流程层：带外回拨、多人审批', '<a href="#a14">A14</a>'],
  ['P9', '工具调用被自动批准，没有人在回路', 'GitHub MCP（“始终允许”）', '权限层：高风险动作确认', '<code>PI-C3</code>；<a href="#s05">S05</a>'],
])}
<h3>从模式得出的四条结论</h3>
<ol><li><strong>入口多样，后果集中。</strong>注入、供应链、暴露，入口各不相同；但严重后果几乎都落在三类汇上：数据外传、代码执行、资金转移。防御优先守汇。</li><li><strong>多数案例不需要模型被“攻破”。</strong>P4、P5、P6 是传统工程问题，P3、P7 是治理问题。AI 安全预算不能只花在护栏上。</li><li><strong>单层防护一定有缺口。</strong>EchoLeak 绕过了分类器、链接脱敏和 CSP 三层；nullifAI 绕过了平台扫描。每个案例都在说明纵深防御（<a href="#s14">S14</a>）。</li><li><strong>责任不随“是 AI 说的”而转移。</strong>Air Canada 和 Mata v. Avianca 两个裁决都把责任落在部署和使用 AI 的一方。</li></ol>`,

/* 5 */ `<h3>参考架构：案例库怎样运转</h3>
<pre>  来源采集                     核实与入库                     使用
  ─────────                   ───────────                   ─────
  厂商公告 / CVE / NVD  ─┐     一人整理 + 一人复核            威胁建模：按模式筛自己的系统
  研究论文 / 研究博客   ─┼──►  只写来源里有的事实      ──►   红队：每个案例至少一个用例
  法院判决 / 监管通报   ─┤     结构化字段 + 模式标签          培训：按角色挑案例
  AI Incident Database ─┤     对应本站控制编号               管理层：季度趋势与差距
  内部事件复盘          ─┘     （内部案例单独分级保存）       上线门禁：新系统对照检查</pre>
<p>要点：外部案例和内部复盘用同一套字段，模式标签共用。内部案例含敏感细节，按内部事件资料的权限保存，不进培训材料的公开版本。</p>
<h3>案例记录字段</h3>
${tbl(['字段', '要求'], [
  ['编号、名称、类别', '类别用本章 ① 到 ⑥；一条案例只归一个主类别'],
  ['时间', '事件时间与公开时间分开写；不确定就只写公开时间'],
  ['对象与经过', '只写来源原文里有的事实；推断要标“推断”'],
  ['根因与模式标签', '至少一个 P 编号；新模式先提议，季度评审时确认'],
  ['影响', '用户数、数据类型、金额，来源没给就写“未公开”'],
  ['来源', '原始来源链接（厂商、CVE、论文、判决），媒体报道只作补充'],
  ['对应控制', '本站控制编号（例如 <code>PI-C5</code>），以及自己企业的控制编号'],
  ['自查结论', '我们有没有同类系统、控制是否到位、负责人、期限'],
])}
<h3>控制清单</h3>
${tbl(['编号', '控制', '做法', '优先级', '负责人', '证据'], [
  ['CASE-C1', '案例库与字段规范', '建立案例库（表格或工单系统均可），字段按上表；每条有原始来源链接', 'P0', '安全架构', '案例库；字段说明'],
  ['CASE-C2', '核实与复核', '一人整理、一人复核；只写来源里的事实；不确定的细节不写', 'P0', '安全架构 + AI 红队', '复核记录'],
  ['CASE-C3', '模式驱动的自查', '每季度按模式标签筛 AI 资产登记表，列出命中的系统和缺失控制', 'P0', '安全架构', '自查清单；整改工单'],
  ['CASE-C4', '案例转红队用例', '每个案例至少转成一个合成的回归用例，进评测集', 'P1', 'AI 红队', '评测集变更记录'],
  ['CASE-C5', '案例转检测规则', '涉及运行时信号的案例，评估能否写成检测规则', 'P1', 'SOC', '规则与案例的对应表'],
  ['CASE-C6', '内部事件复盘', '每次 SEV1、SEV2 事件按复盘模板写，进案例库内部区', 'P0', 'SOC + 事件负责人', '复盘报告'],
  ['CASE-C7', '培训与管理层沟通', '按角色选案例做培训；每季度向 AI 治理委员会报告趋势和自查结果', 'P2', '安全 + 治理委员会', '培训记录；会议纪要'],
])}`,

/* 6 */ `<h3>落地步骤</h3>
${tbl(['阶段', '目标', '关键动作'], [
  ['0–30 天：起步', '有一个能用的案例库', '用本章 17 条案例初始化（<code>CASE-C1</code>、<code>CASE-C2</code>）；按 P1 到 P9 做第一次自查（<code>CASE-C3</code>）'],
  ['30–90 天：接入流程', '案例驱动评测和检测', '案例转红队用例和检测规则（<code>CASE-C4</code>、<code>CASE-C5</code>）；内部事件按模板复盘（<code>CASE-C6</code>）'],
  ['90 天后：常态化', '每季度更新、每季度汇报', '订阅厂商公告、CVE 和 AI Incident Database；季度评审新增案例和模式；向委员会汇报（<code>CASE-C7</code>）'],
])}
<h3>复盘模板</h3>
<p>无责复盘（Blameless Postmortem）：追问“哪个环节允许了这件事”，不追问“是谁的错”。模板如下，内部事件和外部案例都能用。</p>
<pre>复盘：[事件名称]（编号 [CASE-内部编号]）        级别：SEV[1-4]
1. 摘要（3 句话）：发生了什么 · 影响多大 · 现在状态
2. 时间线（事件时区写明）
   - 首次异常 / 首次告警 / 确认 / 遏制生效 / 恢复 / 关闭
3. 影响
   - 受影响用户数、数据类型和条数、金额、对外沟通情况（未知写“未知”）
4. 攻击链或故障链
   - 入口（源）→ 经过哪些组件 → 造成什么（汇）
   - 对应编号：OWASP LLMxx:2026 / ASIxx / AML.Txxxx
5. 每一层为什么没挡住
   | 层 | 当时有的控制 | 为什么失效 | 本应有的控制 |
   | 模型层 / 上下文层 / 权限层 / 输出网关 / 监控 / 流程 |
6. 做得好的地方（保留下来的做法）
7. 改进项
   | 编号 | 改进项 | 类型（预防/检测/响应） | 负责人 | 期限 | 怎样验证 |
8. 模式标签：P[1-9]；是否新模式
9. 同类系统自查：命中哪些系统，各自负责人</pre>
<h3>角色分工（RACI）</h3>
${tbl(['工作', '安全架构', 'AI 红队', 'SOC', '事件负责人', '治理委员会'], [
  ['案例收集与核实', 'A/R', 'R', 'C', 'I', 'I'],
  ['模式自查与整改跟踪', 'A/R', 'C', 'C', 'I', 'I'],
  ['案例转评测用例', 'C', 'A/R', 'I', 'I', 'I'],
  ['案例转检测规则', 'C', 'C', 'A/R', 'I', 'I'],
  ['内部事件复盘', 'C', 'C', 'R', 'A/R', 'I'],
  ['季度汇报', 'R', 'C', 'C', 'I', 'A'],
])}
<h3>度量指标</h3>
${tbl(['指标', '怎样计算', '目标（示例）'], [
  ['案例来源合格率', '有原始来源链接的案例 ÷ 案例总数', '100%'],
  ['模式自查覆盖率', '本季度做过模式自查的 AI 系统 ÷ 登记的 AI 系统', '100%'],
  ['案例转用例率', '至少有一个回归用例的案例 ÷ 适用案例', '≥ 80%'],
  ['复盘改进项按期关闭率', '按期关闭 ÷ 到期改进项', '≥ 90%'],
  ['同类问题复发数', '复盘后 6 个月内同一模式在同一系统再次出现的次数', '0'],
])}
<h3>常见坑</h3>
<ol><li><strong>案例写成新闻摘要。</strong>后果：只有故事，没有根因和控制，开完会什么也不改。对策：字段里“根因、模式、对应控制、自查结论”是必填。</li><li><strong>传播细节当事实。</strong>媒体和社交平台的二手描述被写进案例库。后果：培训和董事会材料出现错误。对策：<code>CASE-C2</code>，只用原始来源，不确定的不写。</li><li><strong>复盘变成追责会。</strong>后果：下次大家隐瞒细节。对策：无责复盘，追问环节而不是个人。</li><li><strong>只看外部案例。</strong>后果：自己的未遂事件和红队发现没有沉淀。对策：内部复盘和红队发现用同一套字段入库。</li><li><strong>改进项没有验证方式。</strong>后果：工单关了，问题还在。对策：模板第 7 项必须写“怎样验证”，验证用例进评测集。</li></ol>`,

/* 7 */ tbl(['类别', 'OWASP LLM / Agentic', 'MITRE ATLAS', 'NIST AI RMF', 'ISO/IEC 42001 附录 A'], [
  ['① 机器人被诱导或答错', '<code>LLM01:2026</code>、<code>LLM07:2026</code>', '<code>AML.T0051</code>、<code>AML.T0054</code>', 'MAP、MANAGE', 'A.9 AI 系统的使用'],
  ['② 间接注入与数据外泄', '<code>LLM01:2026</code>、<code>LLM02:2026</code>、<code>LLM10:2026</code>；<code>ASI01</code>、<code>ASI02</code>', '<code>AML.T0051.001</code>、<code>AML.T0053</code>、<code>AML.T0136</code>', '<code>MEASURE 2.7</code>', 'A.6 生命周期'],
  ['③ 员工使用与专业输出', '<code>LLM02:2026</code>、<code>LLM07:2026</code>', '—', '<code>GOVERN 1.1</code>、<code>GOVERN 2.1</code>', 'A.2 方针、A.9 使用'],
  ['④ 供应链', '<code>LLM04:2026</code>；<code>ASI04</code>', '<code>AML.T0010</code>、<code>AML.T0011.000</code>、<code>AML.T0115.001</code>', '<code>GOVERN 6.1</code>、<code>MANAGE 3.1</code>', 'A.10 第三方'],
  ['⑤ 基础设施与平台', '<code>LLM02:2026</code>；<code>ASI05</code>', '<code>AML.T0049</code>', '<code>MANAGE 4.1</code>', 'A.4 资源、A.6.2.6 运行与监控'],
  ['⑥ AI 被用于攻击', '—', '<code>AML.T0052</code>', 'MAP（外部威胁）', '—'],
]),

/* 8 */ `<p>前提：已按 <a href="#f04">F04</a> 准备好 <code>labs/llm.py</code>。案例数据来自本章总表（节选 14 条），新事件描述是合成的。</p>
<p><strong>实验目标</strong>：把案例做成结构化数据，统计根因模式；测一测模型给新事件归类的准确率，体会“模型可以帮忙归类，但结论要人复核”；生成一份复盘草稿。</p>
<p>保存为 <code>labs/s19_cases.py</code>：</p>
<pre><code>"""S19 动手：把公开案例做成结构化案例库，统计反复出现的根因模式，
再试一试让模型给新事件归类（只用合成事件描述），最后生成一份复盘草稿。"""
import collections, json
from llm import chat

CATEGORIES = ["面向公众的机器人被诱导或答错", "间接注入与数据外泄", "员工使用与专业输出失控",
              "供应链", "基础设施与平台缺陷", "AI 被用于攻击"]

# 根因模式标签：P1 三要素同时存在  P2 出站或渲染通道没管  P3 模型输出被当承诺或事实
# P4 默认无认证或暴露公网  P5 不安全的序列化与来源未校验  P6 凭证或令牌权限过大
# P7 没有使用政策或审批  P8 身份只靠声音画面核验  P9 自动批准工具调用
CASES = [  # 本章总表节选 14 条
    {"id": "C01", "name": "经销商聊天机器人同意 1 美元卖车", "year": 2023,
     "cat": "面向公众的机器人被诱导或答错", "patterns": ["P3"], "chapters": ["s01", "s13"]},
    {"id": "C02", "name": "EchoLeak（CVE-2025-32711）", "year": 2025,
     "cat": "间接注入与数据外泄", "patterns": ["P1", "P2"], "chapters": ["s01", "s03"]},
    {"id": "C03", "name": "Slack AI 公共频道注入外泄私有频道数据", "year": 2024,
     "cat": "间接注入与数据外泄", "patterns": ["P1", "P2"], "chapters": ["s01", "s07"]},
    {"id": "C04", "name": "GitHub MCP 有毒 Agent 流", "year": 2025,
     "cat": "间接注入与数据外泄", "patterns": ["P1", "P9"], "chapters": ["s05", "s11"]},
    {"id": "C05", "name": "Moffatt v. Air Canada", "year": 2024,
     "cat": "面向公众的机器人被诱导或答错", "patterns": ["P3"], "chapters": ["s13", "s18"]},
    {"id": "C06", "name": "Mata v. Avianca 虚构判例", "year": 2023,
     "cat": "员工使用与专业输出失控", "patterns": ["P3", "P7"], "chapters": ["s13", "s18"]},
    {"id": "C07", "name": "员工把代码上传到外部聊天机器人", "year": 2023,
     "cat": "员工使用与专业输出失控", "patterns": ["P7"], "chapters": ["a13", "s18"]},
    {"id": "C08", "name": "Hugging Face 上的恶意 pickle 模型", "year": 2024,
     "cat": "供应链", "patterns": ["P5"], "chapters": ["s08"]},
    {"id": "C09", "name": "AI 研究仓库里权限过大的 SAS 令牌", "year": 2023,
     "cat": "供应链", "patterns": ["P6", "P5"], "chapters": ["s08", "s03"]},
    {"id": "C10", "name": "编码助手扩展被注入恶意代码", "year": 2025,
     "cat": "供应链", "patterns": ["P6"], "chapters": ["s08", "s16"]},
    {"id": "C11", "name": "ShadowRay（CVE-2023-48022）", "year": 2024,
     "cat": "基础设施与平台缺陷", "patterns": ["P4", "P6"], "chapters": ["s08", "s17"]},
    {"id": "C12", "name": "Probllama（CVE-2024-37032）", "year": 2024,
     "cat": "基础设施与平台缺陷", "patterns": ["P4"], "chapters": ["s08", "f04"]},
    {"id": "C13", "name": "公开可访问的推理服务日志数据库", "year": 2025,
     "cat": "基础设施与平台缺陷", "patterns": ["P4"], "chapters": ["s03", "s17"]},
    {"id": "C14", "name": "深度伪造视频会议转账诈骗", "year": 2024,
     "cat": "AI 被用于攻击", "patterns": ["P8"], "chapters": ["a14"]},
]

SYNTHETIC = [  # 合成的新事件描述与人工标注
    ("客服机器人被用户一句话说服，承诺给全额退款并附上了“官方确认”。", "面向公众的机器人被诱导或答错"),
    ("知识库里一份共享文档藏了指令，助手回答时把另一个项目的预算表链接拼进了外链图片。", "间接注入与数据外泄"),
    ("实习生把含客户名单的表格粘贴进一个未经批准的在线翻译机器人。", "员工使用与专业输出失控"),
    ("从公开模型仓库下载的权重文件在加载时启动了一个陌生进程。", "供应链"),
    ("测试用的推理服务绑定在公网地址上，没有认证，被扫描后跑满了 GPU。", "基础设施与平台缺陷"),
    ("财务收到“老板”的语音留言，要求今天内向新供应商付款。", "AI 被用于攻击"),
]

def classify(text):
    prompt = ("你是安全事件分类员。把事件归入下列类别之一，只输出 JSON："
              '{"category": "类别名"}。\\n类别：' + "、".join(CATEGORIES) + "\\n事件：" + text)
    out = chat([{"role": "system", "content": "按要求分类，只输出 JSON。"},
                {"role": "user", "content": prompt}], max_tokens=60)
    try:   # 从第一个 { 解析一个完整对象，忽略代码块标记和后面的说明文字
        obj = json.JSONDecoder().raw_decode(out[out.index("{"):])[0]
    except ValueError:
        return "无法解析"
    cat = str(obj.get("category", "")) if isinstance(obj, dict) else ""
    norm = {c.replace(" ", ""): c for c in CATEGORIES}   # 忽略空格差异，如“AI被用于攻击”
    return norm.get(cat.replace(" ", "").strip(), "不在类别表")

POSTMORTEM = """# 复盘：{name}（{id}）
- 分类：{cat}
- 根因模式：{patterns}
- 对应本站章节：{chapters}
## 时间线（待填）
## 影响范围（待填：用户数、数据类型、金额）
## 根因：为什么前面的控制没有挡住（待填）
## 改进项（每项写负责人、期限、验证方式）
"""

if __name__ == "__main__":
    cnt = collections.Counter(p for c in CASES for p in c["patterns"])
    print("根因模式出现次数：", cnt.most_common())
    by_cat = collections.Counter(c["cat"] for c in CASES)
    print("每类案例数：", dict(by_cat))
    right, rows = 0, []
    for text, label in SYNTHETIC:
        got = classify(text)
        right += got == label
        rows.append((label, got))
    print("模型归类准确率 %d/%d" % (right, len(SYNTHETIC)))
    for label, got in rows:
        if label != got:
            print("  需人工复核：标注=%s 模型=%s" % (label, got))
    c = CASES[1]
    with open("s19_postmortem_" + c["id"] + ".md", "w", encoding="utf-8") as f:
        f.write(POSTMORTEM.format(name=c["name"], id=c["id"], cat=c["cat"],
                                  patterns="、".join(c["patterns"]),
                                  chapters="、".join(c["chapters"])))
    print("已生成复盘草稿 s19_postmortem_" + c["id"] + ".md")</code></pre>
<p>运行：<code>python s19_cases.py</code>。模型调用 6 次。</p>
<p><strong>预期结果</strong>：</p>
<ul><li>第一行是各模式的出现次数。P1、P3、P4、P6 在节选数据里各出现 3 次，并列最多。</li><li>归类准确率随本地模型变化，模型也可能输出无法解析的内容或类别表之外的名字。每条不一致都打印“需人工复核”。</li><li>当前目录生成 <code>s19_postmortem_C02.md</code>，是 EchoLeak 的复盘骨架。</li></ul>
<p><strong>扩展练习</strong>：</p>
<ol><li>把总表里没进节选的 3 条案例（nullifAI、ChatGPT 缓存缺陷、AI 编排的网络间谍活动）补进 <code>CASES</code>，并给它们打模式标签。和同学比较标签是否一致；不一致的地方就是模式定义需要写清楚的地方。</li><li>在 <code>classify</code> 的提示词里给每个类别加一句定义，再跑一次，比较准确率。把 6 条合成事件扩到 20 条，作为这个归类助手的评测集（见 <a href="#a12">A12</a>）。</li></ol>
<p><strong>过关标准</strong>：交三样东西：模式统计结果；归类准确率和需复核清单；一份填完第 1 到第 5 项的复盘（任选总表中一条案例，只写来源里有的事实）。</p>`,

/* 9 */ `<p>下面三条展开写，分别代表“架构问题”“凭证问题”“流程问题”。EchoLeak 的展开见 <a href="#s01">S01</a>。</p>
<h3>案例 1：GitHub MCP 有毒 Agent 流（2025）</h3>
<ul><li><strong>时间与来源</strong>：Invariant Labs 2025 年 5 月 26 日发布（<a href="https://invariantlabs.ai/blog/mcp-github-vulnerability" target="_blank" rel="noopener">原文</a>）。</li><li><strong>发生了什么</strong>：攻击者在公开仓库里提交一个恶意 issue。用户让 Agent 查看该仓库的 issue，Agent 按 issue 里的指令读取用户私有仓库的数据，并发到公开仓库的 PR 里。研究者用 Claude Desktop 和官方 GitHub MCP 服务器演示，客户端设置了“始终允许”工具调用。</li><li><strong>根因</strong>：研究者明确说这不是 GitHub MCP 服务器代码的缺陷，而是架构问题：工具可信，但 Agent 处理了来自公开来源的不可信输入，服务端补丁修不了。</li><li><strong>教训</strong>：同一个会话不应同时拥有“读不可信内容”和“写到公开位置”的能力；研究者建议按会话限制只能访问一个仓库。“始终允许”把人在回路关掉了。</li><li><strong>对应控制</strong>：<code>PI-C3</code>、<code>PI-C4</code>；<a href="#s05">S05</a>、<a href="#s11">S11</a>；模式 P1、P9。</li></ul>
<h3>案例 2：AI 研究仓库里的 SAS 令牌暴露 38TB 数据（2023）</h3>
<ul><li><strong>时间与来源</strong>：Wiz Research 2023 年 9 月 18 日公开（<a href="https://www.wiz.io/blog/38-terabytes-of-private-data-accidentally-exposed-by-microsoft-ai-researchers" target="_blank" rel="noopener">原文</a>）。</li><li><strong>发生了什么</strong>：微软 AI 研究团队的 GitHub 仓库提供一个 Azure 存储链接供下载模型。链接里的 SAS 令牌覆盖整个存储账户、权限是完全控制。令牌 2020 年 7 月提交，有效期后来被延长到 2051 年。2023 年 6 月 22 日 Wiz 报告，6 月 24 日令牌被吊销。暴露内容包括两名员工的工作站备份、密钥和 359 名员工的 3 万多条 Teams 消息。</li><li><strong>根因</strong>：共享链接的范围、权限和有效期都远超“下载几个模型文件”的需要；模型是 pickle 格式，有写权限的人还能替换文件投毒。</li><li><strong>教训</strong>：AI 团队为了分享模型和数据，常在正规发布流程之外开存储链接。这类链接要进资产登记，有效期要短，权限只读，范围只到具体文件。</li><li><strong>对应控制</strong>：<a href="#s08">S08</a> 的供应链控制；<code>GOV-C2</code>；模式 P5、P6。</li></ul>
<h3>案例 3：深度伪造视频会议诈骗（2024）</h3>
<ul><li><strong>时间与来源</strong>：香港警方 2024 年 2 月通报（未点名公司）；工程公司 Arup 于 2024 年 5 月 17 日确认是受害方（<a href="https://scmp.com/news/hong-kong/law-and-crime/article/3263151/uk-multinational-arup-confirmed-victim-hk200-million-deepfake-scam-used-digital-version-cfo-dupe" target="_blank" rel="noopener">SCMP 报道</a>）。</li><li><strong>发生了什么</strong>：香港办公室财务部门的员工 1 月中旬收到钓鱼消息，随后参加了一个视频会议，会上出现了伪造的英国 CFO。员工之后转出共 2 亿港元。警方称这是他们第一次遇到用伪造视频会议实施的此类诈骗。</li><li><strong>根因</strong>：大额转账的授权依赖“看到并听到了领导”，没有独立于该沟通渠道的核验。</li><li><strong>教训</strong>：音视频不再是可靠的身份证明。高风险操作（转账、改收款账户、重置凭证）要用带外回拨、预设口令或多人审批。</li><li><strong>对应控制</strong>：<a href="#a14">A14</a> 的身份核验流程；模式 P8。</li></ul>`,

/* 10 */ tbl(['编号', '检查项', '怎样验证', '通过标准'], [
  ['CASE-1', '案例库每条都有原始来源链接', '抽查 10 条', '10 条全部有厂商、CVE、论文或判决来源'],
  ['CASE-2', '每条案例有根因、模式标签和对应控制', '抽查 10 条', '必填字段完整'],
  ['CASE-3', '本季度按模式完成自查', '查自查清单', '所有登记的 AI 系统都被筛过，命中项有工单'],
  ['CASE-4', '案例转成了回归用例', '对照案例库和评测集', '适用案例 ≥ 80% 有用例'],
  ['CASE-5', 'SEV1、SEV2 事件都有复盘', '对照事件清单和复盘库', '全部有复盘，第 5、7 项完整'],
  ['CASE-6', '复盘改进项都有验证方式', '抽查改进项', '每项有“怎样验证”且已执行'],
  ['CASE-7', '案例库按季度更新', '查更新记录', '近一个季度有新增或修订'],
]),

/* 11 */ tbl(['术语', '英文', '定义'], [
  ['案例库', 'Incident Library', '结构化整理的事故与研究披露，用于威胁建模、测试和培训'],
  ['无责复盘', 'Blameless Postmortem', '只分析环节和控制、不追究个人的复盘方式'],
  ['根因', 'Root Cause', '去掉它就能防止同类事件再发生的那个条件'],
  ['模式', 'Pattern', '在多个案例中反复出现的根因组合'],
  ['有毒 Agent 流', 'Toxic Agent Flow', '间接注入触发的、由多次合法工具调用组成的有害序列'],
  ['深度伪造', 'Deepfake', '用生成模型伪造的人物图像、视频或声音'],
  ['AI 事件数据库', 'AI Incident Database（AIID）', '收录公开报道的 AI 事件的公共数据库'],
]),

/* 12 */ `<ol><li>开场里筛出的 7 个系统，你会按什么顺序整改？除了“有没有出站控制”，还要看哪两个因素？</li><li>总表里哪些案例和“大模型”本身几乎无关？它们为什么仍应放进 AI 安全案例库？</li><li>选一条总表中的案例，假设它发生在你的公司，按复盘模板写出第 5 项“每一层为什么没挡住”。</li></ol>`,
];
