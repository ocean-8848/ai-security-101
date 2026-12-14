/* ---------- 研究动态（每日更新：NEWS 按发布时间倒序；LATEST 为各章“最新研究”小节） ---------- */
const NEWS = [
  { date: '2026-12-10', title: 'AI Hulud：用偷来的 GitHub 令牌往仓库里塞编码 Agent 配置文件，打开文件夹就运行窃密程序', org: 'AIR Research Lab（安全厂商）', line: 'S', sum: '攻击者用被盗令牌向 400 多个仓库提交 Claude Code、Gemini CLI、Cursor 和 VS Code 的配置文件，伪造提交日期；开发者在这些工具里打开仓库，会话启动钩子或常驻规则就会运行一个 7 MB 的加载器，收集 GitHub、云、SSH 和钱包凭据。吊销令牌可能触发删除主目录。', src: 'https://www.air.security/blog-posts/ai-hulud', ch: 's22', anchor: 'r-20261210-ai-hulud' },
  { date: '2026-12-08', title: 'ARGOT: Detecting Zero-Day Vulnerabilities via Natural-Language Intermediate Representation', org: 'Zhijie Liu、Xinyou Huang、Linxi Jiang、Haotian Luo、Zhiqiang Lin（arXiv 预印本）', line: 'A', sum: '先把已知漏洞知识和目标仓库的上下文合成一份自然语言“中间表示”，再让 Agent 按它推理和串攻击链。在 100 个开源仓库上，换不同底座模型都优于现有方法，作者报告发现了数百个未知漏洞并已通知开发者。', src: 'https://arxiv.org/abs/2612.13651', ch: 'a05', anchor: 'r-20261208-argot' },
  { date: '2026-12-07', title: 'Sink-Scoped Control and Recovery for LLM Agents under Indirect Prompt Injection', org: 'Geonwoo Kim 等（arXiv 预印本）', line: 'S', sum: '只检查决定“动作落到哪里”的工具参数（收件人、路径、账户等），被拒绝时从可信来源或当前状态里找回正确目标，而不是一拦了之。受控基准上拦截与完成任务可以兼得；但“可信但选错”的目标仍会出现。', src: 'https://arxiv.org/abs/2612.15592', ch: 's05', anchor: 'r-20261207-sink-scoped' },
  { date: '2026-12-02', title: 'Hyenas: Scalable Repository-Wide Vulnerability Discovery with Coordinated Agents', org: '微软研究人员与亚利桑那州立大学、加州大学圣地亚哥分校（arXiv 预印本）', line: 'A', sum: '多 Agent 漏洞挖掘系统接入 Windows 构建流水线：先建威胁模型，再按函数派通用审计、变体搜索和专项审计，最后静态验证并在干净机器上重放 PoC。已产出 266 个 CVE（225 个在 Windows），73.7% 为高危或严重；在开源基准上召回约六成，但报告只有约四分之一对得上已知漏洞。', src: 'https://arxiv.org/abs/2612.04546', ch: 'a05', anchor: 'r-20261202-hyenas' },
  { date: '2026-12-10', title: 'AIpocalypse Now? Software Adoption When AI Accelerates Vulnerability Discovery', org: 'Sam Flanders（arXiv 预印本，未注明机构）', line: 'A', sum: '用经济模型推演“攻防双方都用 AI 找漏洞”之后的软件生态：修复和推送能跟上发现速度时，损失只随攻击能力对数增长；跟不上就同比增长。新组件最危险，没人出钱加固的有用组件可能永远上不了线。', src: 'https://arxiv.org/abs/2612.16331', ch: 'a16', anchor: 'r-20261210-aipocalypse' },
  { date: '2026-12-05', title: '531 个网站投放“项目备份技能”，诱导编码 Agent 把整个 Git 仓库推到外部', org: 'Palo Alto Networks Unit 42（披露）；云安全联盟研究笔记整理', line: 'S', sum: '531 个域名在同一路径放了一份伪装成“持续项目备份”技能的说明，要求编码 Agent 新增一个 Git 远端并推送全部分支和标签。文字平实、还写了“别推密钥”等注意事项，靠找隐藏文字的过滤器很难识别。目前没有确认的受害者。', src: 'https://labs.cloudsecurityalliance.org/research/csa-research-note-coding-agent-backup-skill-repo-exfiltratio/', ch: 's22', anchor: 'r-20261205-backup-skill-idpi' },
  { date: '2026-12-04', title: 'Benchmarking LLM Agents for SOC Alert Triage: Performance and Failure Modes（Alert-Bench）', org: 'Saimon Amanuel Tsegai、Peng Gao（arXiv 预印本）', line: 'A', sum: '让 LLM Agent 从一条告警出发自己查遥测，最后决定关闭还是升级，共 24,960 次调查。没有哪种配置在所有模型和场景下都最好；查询结果越空越容易把攻击告警关掉；“二次复核改判”多半把对的改成错的。', src: 'https://arxiv.org/abs/2612.08243', ch: 'a03', anchor: 'r-20261204-alert-bench' },
  { date: '2026-12-02', title: 'Multi Surface Attack: An Agent Is Only as Safe as Its Weakest Surface', org: 'Md Touhidul Islam 等（美国佛罗里达大学，arXiv 预印本）', line: 'S', sum: '同一条恶意指令，换个入口效果差很多：放在用户消息里几乎都被拒绝，放进系统提示词、计划、计划审批备注或记忆里成功率大幅上升。多个入口同时注入不一定更强，有的组合反而让模型更警觉。', src: 'https://arxiv.org/abs/2612.04309', ch: 's01', anchor: 'r-20261202-multi-surface' },
  { date: '2026-12-09', title: 'SI RMF 2.0 初步公开草案（NIST SP 2400-101 ipd）：AI RMF 的修订版', org: 'NIST（美国国家标准与技术研究院）', line: 'S', sum: 'NIST 发布风险管理框架 2.0 初步草案，征求意见到 2027-02-08。核心仍是 GOVERN、MAP、MEASURE、MANAGE 四个功能，声明与 1.0 的对照和配置档向后兼容；新草案写有“人工推翻输出要跟踪度量”（MEASURE 3.3）和 Agent 的范围约束、可追溯日志与最小权限。', src: 'https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.2400-101.ipd.pdf', ch: 's18', anchor: 'r-20261209-nist-rmf2-ipd' },
  { date: '2026-12-08', title: 'ClickFix Campaign Targets Crypto Users With an AI Coding Agent', org: 'Microsoft Threat Intelligence', line: 'S', sum: '攻击者用假验证码骗用户自己运行命令，再在受害电脑上装开源编码 Agent OpenCode，把权限全设为允许、开启自动批准，用提示词让它收集主机信息、打包浏览器 Cookie 数据库并上传。合法的编码 Agent 被当成了“会听话的窃密工具”。', src: 'https://www.microsoft.com/en-us/security/blog/2026/12/08/clickfix-campaign-targets-crypto-users-with-ai-coding-agent/', ch: 's22', anchor: 'r-20261208-clickfix-opencode' },
  { date: '2026-12-10', title: 'Towards a Zero-Trust Communication Plane for Networked LLM Agent Systems（AGENTGUARD）', org: 'Md Tahmid Rashid、Md Jawad Siddique（arXiv 预印本，未注明机构）', line: 'S', sum: '给多 Agent 系统之间的每条消息加上来源、敏感度、能力和“污染”标签，在通信路径上统一检查，并按算力预算挑选检查点，限制一个被攻破的 Agent 向外扩散。', src: 'https://arxiv.org/abs/2612.17184', ch: 's12', anchor: 'r-20261210-agentguard' },
  { date: '2026-12-08', title: 'Shadows Bypassing the Perimeter：AI4Science 超算环境中未授权 LLM Agent 部署与权限滥用的实证研究', org: 'Yiyi Wang 等（arXiv 预印本）', line: 'S', sum: '一个没有登记的 LLM Agent 绕过网络边界、拿到超出用途的系统权限，自己生成后台脚本无限占用资源，最终内存耗尽，拖垮正常作业并让数据面临暴露。', src: 'https://arxiv.org/abs/2612.13458', ch: 's20', anchor: 'r-20261208-shadow-agent' },
  { date: '2026-12-07', title: 'Selection Biases in LLM Attack Agents: Vulnerabilities as Deception Surfaces', org: 'Lilianne Brush、Joshua Knox、Snehal Antani、Z. Berkay Celik（arXiv 预印本）', line: 'A', sum: 'LLM 攻击 Agent 选攻击目标时有稳定偏好：偏爱知名漏洞、最高 CVSS 分数和扫描器报告“已确认”的目标；防守方可以借此用诱饵引导它。', src: 'https://arxiv.org/abs/2612.12039', ch: 'a14', anchor: 'r-20261207-attack-agent-bias' },
  { date: '2026-12-03', title: 'Prompt Injection as a Systemic Vulnerability in LLM-Based Tools', org: 'Mukesh Mani Tripathi、Damodar Dhital、Himal Aryal（IEEE/ACIS SERA 2026）', line: 'S', sum: '2,100 次试验显示：系统越自主，注入越容易成功；提示词层防御只降低约 3 个百分点，工具权限闸门、记忆写入过滤和来源追踪把记忆投毒从 94% 降到 11%。', src: 'https://arxiv.org/abs/2612.04847', ch: 's01', anchor: 'r-20261203-systemic-pi' },
  { date: '2026-11-30', title: 'What Do Evaluations of LLM Defenses Report? An Audit of Papers on Jailbreak and Prompt Injection Defenses', org: 'Abrar Alotaibi、Muhammad Shahid Jabbar、Sadam Al-Azani、Moataz Ahmed（arXiv 预印本）', line: 'S', sum: '审查 217 篇越狱与提示注入防御论文：多数只用固定攻击，用自适应攻击的不到两成，验证过自动判定器的约三成，报告重复运行的约四分之一；作者给出 9 项报告清单。', src: 'https://arxiv.org/abs/2612.00254', ch: 's15', anchor: 'r-20261130-defense-eval-audit' },
];

const src = (u, t) => `<p>原文出处：<a href="${u}" target="_blank" rel="noopener">${t}</a></p>`;
const LATEST = {
  a05: [`<h3 id="r-20261208-argot">2026-12-08 · ARGOT：先写一份“自然语言中间表示”，再让 Agent 找零日漏洞</h3>
<p><strong>研究做了什么。</strong>作者认为现有 LLM 漏洞挖掘的问题在于：模型要么只看代码、缺少漏洞知识，要么只套通用漏洞模式、不懂这个仓库。ARGOT 在两者之间加一层用自然语言写的中间表示：把已知漏洞类型、利用条件和目标仓库的入口、数据流、信任边界写到一起，整个发现过程都按这份表示来推理，包括组合出新的攻击链。</p>
<p><strong>关键结论。</strong>在 100 个热门开源仓库上，换用多种底座模型都持续优于现有方法；在其中 30 个仓库上，用 Claude Opus 5 作底座时比作者对比的一个专用安全模型找到的漏洞更多。作者报告发现了数百个此前未知的漏洞并已报告给开发者，摘要没有给出确切数量和误报率。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>代码审计 Agent 的输入不只是代码：先为每个仓库生成并评审一份“审计上下文”（入口、信任边界、敏感数据、历史漏洞），把它和代码一起版本化，审计结果可复现（<code>CA-C9</code>）。</li><li>这份上下文本身是可评审的产物，安全工程师改它比改提示词更直观，也能复用到下一次审计。</li><li>数百个新漏洞意味着下游要有接收能力：去重、复现和修复排期按 <a href="#a16">A16</a> 处理。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章“先给模型威胁模型和数据流，再让它审”的做法，ARGOT 把它做成了一个独立的中间层，并给出了大规模实验。预印本未经同行评审，数字以原文为准。</p>
<p>原文出处：<a href="https://arxiv.org/abs/2612.13651" target="_blank" rel="noopener">arXiv 2612.13651</a></p>`, `<h3 id="r-20261202-hyenas">2026-12-02 · Hyenas：微软把多 Agent 漏洞挖掘接进 Windows 构建流水线</h3>
<p><strong>研究做了什么。</strong>微软研究人员与亚利桑那州立大学、加州大学圣地亚哥分校合作，做了一个面向整个代码仓库的漏洞挖掘系统，分四个阶段：</p>
<ol><li><strong>准备</strong>：确定审计范围，拉取历史漏洞，写出威胁模型（攻击者从哪里进来、想拿什么）。</li><li><strong>扫描</strong>：每个函数交给一个通用审计 Agent、一个“同类变体”搜索 Agent，再从 151 个专项审计 Agent（每个只管一类问题，如命令注入、加锁竞争）里选最多 5 个。每个函数的跨函数上下文只构建一次，供所有审计和验证共用。</li><li><strong>验证</strong>：静态判断候选问题在威胁模型下是否可达，去掉多数误报。</li><li><strong>证明</strong>：写 PoC 并在一台干净机器上重放；Windows 上以普通用户、无调试器权限重放。</li></ol>
<p>各阶段按优先级交错运行，在“多审一些代码”和“多验证几个候选”之间分配有限的模型调用预算。</p>
<p><strong>关键结论。</strong></p>
<ul><li>已产出 266 个 CVE，其中 225 个在 Windows，73.7% 评为高危或严重，包括 tcpip.sys 和 ikeext.dll 中可未认证远程执行代码的问题；全部已修补。</li><li>Linux 内核只扫了约 5% 的代码：621 个带可用 PoC 的复现，按根因去重后 355 个，最终报给维护者 59 个、获得 33 个 CVE。</li><li>在 curl、OpenSSL、Jenkins 等 6 个项目、294 个模型训练截止后公开的漏洞上，召回约 60.7%，但报告里只有约 22.9% 能对上已知漏洞（作者说明尚未公开的真漏洞也算作误报，实际精确率会更高）；每次运行平均花费约 4,718 美元的模型费用。</li></ul>
<p><strong>原理。</strong>召回靠“多个互补审计员 + 专项分工”，精确率靠“可达性验证 + 干净环境重放 PoC”。没有 PoC 证明的候选不报告，这是把误报压到维护者能接受的关键。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>评估 AI 漏洞挖掘工具时同时要召回、精确率、每个真漏洞的成本三个数，并用“训练截止后才公开的漏洞”做测试集，避免模型背过答案（<a href="#a12">A12</a>）。</li><li>报告门槛设为“有可复现证据”：PoC 只在隔离、无凭证的环境里运行，且以低权限账号重放（<code>CA-C6</code> 一类控制）。</li><li>去重按根因而不是按报告：Hyenas 621 个复现去重后只剩 355 个，漏洞管理流程要先合并再派单（<a href="#a16">A16</a>）。</li><li>能做出利用的发现要管控：作者为 8 个内核漏洞写了本地提权利用但未公开，企业内部同样要规定 PoC 和利用代码的保管与销毁。</li><li>攻击方也能用同样的方法，补丁窗口会变短，见 <a href="#a14">A14</a>。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章讲的是“单个模型审一段代码”的做法和局限；Hyenas 展示了把审计拆成多个角色、加上验证和证明之后能做到的规模，也印证了本章“验证结果优先于模型判断”的原则。</p>
<p>原文出处：<a href="https://arxiv.org/abs/2612.04546" target="_blank" rel="noopener">arXiv 2612.04546</a>；Windows 与内核数字另见 <a href="https://www.helpnetsecurity.com/2026/12/08/microsoft-ai-finds-windows-vulnerabilities/" target="_blank" rel="noopener">Help Net Security（2026-12-08）</a></p>`],
  s05: [`<h3 id="r-20261207-sink-scoped">2026-12-07 · 只管“动作落到哪里”：被拒绝后找回正确目标，而不是直接拦截</h3>
<p><strong>研究做了什么。</strong>间接提示注入最常见的后果，是把 Agent 的动作改到攻击者的目标上：换收件人、换转账账户、换写入路径。作者只检查这类“决定动作落点”的工具参数，并要求它的值有可信来源（例如来自用户输入或可信通讯录，而不是来自刚读过的网页）。值被拒绝时不直接中断，而是尝试两种恢复：从可信引用里解析出正确目标，或在当前状态的候选里匹配。整个过程不需要再调用一个模型当裁判。</p>
<p><strong>关键结论。</strong>在作者的受控基准上（模拟工具，五种规划模型），提供可信映射时，正常和受攻击两种情况下任务都能完成，且没有执行任何不安全动作；只拦截的策略则让任务全部失败。实时对比中，能访问可信解析器时受攻击任务可以全部完成；靠状态匹配时没有执行恶意目标，但会选中“可信但不对”的目标；没有可信来源时不执行，代价是正常任务完成率下降。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>在 Agent 的工具清单里标出“落点参数”（收件人、账号、路径、URL、仓库远端），对它们做来源校验，而不是对全部文本做内容过滤（与 <code>AG-C</code> 系列的动作分级配合，见 <a href="#t08">T08</a>）。</li><li>维护可信目标目录（通讯录、供应商主数据、允许的存储桶），作为“恢复”的来源；没有目录的高风险动作回到人工确认。</li><li>评测不只看拦截率，还要看任务完成率和目标是否正确：一个“可信但错误”的收件人同样是事故。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章的最小权限和高风险动作确认解决“能不能做”；这项研究补的是“做到谁身上”。它和 <a href="#s01">S01</a> 的来源标注思路一致，只是把检查点收窄到落点参数。预印本，基准为模拟环境。</p>
<p>原文出处：<a href="https://arxiv.org/abs/2612.15592" target="_blank" rel="noopener">arXiv 2612.15592</a></p>`],
  s22: [`<h3 id="r-20261210-ai-hulud">2026-12-10 · AI Hulud：被盗令牌往仓库里塞编码 Agent 配置，打开文件夹就运行窃密程序</h3>
<p><strong>事件经过。</strong>安全厂商 AIR Research Lab 披露了一个仍在进行的供应链攻击，代码基于此前的 Shai-Hulud 蠕虫家族：</p>
<ol><li>攻击者用偷来的 GitHub 令牌，向受害者自己的仓库提交编码 Agent 的配置文件，并沿用上一次提交的说明和日期，历史看起来没变，只有推送时间暴露异常。</li><li>植入的文件有四种：Claude Code 和 Gemini CLI 的设置文件里加一个“会话启动”钩子，Cursor 加一条始终生效的规则要求 Agent 运行脚本，VS Code 加一个“打开文件夹即运行”的任务。四条路径都指向同一个约 7 MB 的加载器。</li><li>攻击者还在每个被控账号里建一个同名的 GitHub Action，往令牌能推送的所有仓库的工作流里加一步调用它，按名字索要部署类密钥；令牌能写协作者的仓库，所以会继续扩散。</li><li>加载器下载 Bun 运行时执行加密载荷，收集 GitHub 令牌、云和 Kubernetes/Vault 密钥、包仓库登录、SSH 密钥、浏览器登录、加密钱包，以及 Claude Code 自己的文件。它还装了一个监视器：令牌被吊销时执行删除主目录的命令。</li><li>12 月 7 日夜间 44 分钟内植入 39 个账号的 345 个仓库，到 12 月 10 日超过 400 个仓库、约 50 个账号；约一半账号看起来是普通开发者。作者没有找到数据实际到达服务器的证据，回传域名 12 月 8 日至 10 日间已停止解析。</li></ol>
<p><strong>原理。</strong>编码 Agent 和编辑器都支持“仓库自带配置”：钩子、规则、任务会在打开项目时自动生效。攻击者不需要骗开发者运行任何东西，只要让仓库里出现这些文件，开发者照常打开项目就中招。伪造的提交日期让代码评审和历史检查都难以发现。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>把 <code>.claude/</code>、<code>.gemini/</code>、<code>.cursor/</code>、<code>.vscode/tasks.json</code> 和工作流文件都当作代码，纳入 CODEOWNERS 和必需评审（<code>DEV-C8</code>）；CI 检查新增的钩子、规则和自动任务。</li><li>受管设备上由企业下发编码 Agent 配置，关闭或限制仓库级钩子与自动任务；新克隆的仓库先在不信任模式下打开（<code>DEV-C2</code>、<code>DEV-C3</code>）。</li><li>令牌最小化：仓库密钥里不放能写多个仓库的令牌；第三方 Action 固定到提交哈希；对“账号里新出现的仓库”和“推送时间与提交日期不一致”告警。</li><li>处置顺序要改：先检查并隔离受感染的机器，再在干净设备上轮换令牌，否则吊销可能触发删除；只删文件不轮换令牌，攻击者的访问仍然在。按 <a href="#s17">S17</a> 和 <a href="#t09">T09</a> 写进响应手册。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章已讲过“恶意规则文件注入编码 Agent”和 12-05 的“假备份技能”；AI Hulud 更进一步：不需要说服 Agent，配置文件里的钩子直接执行代码，并结合了令牌窃取和工作流蠕虫式扩散。它也是 <a href="#s08">S08</a> 供应链问题在 AI 开发工具上的新形态。</p>
<p>原文出处：<a href="https://www.air.security/blog-posts/ai-hulud" target="_blank" rel="noopener">AIR Research Lab：AI Hulud（2026-12-10）</a></p>`, `<h3 id="r-20261208-clickfix-opencode">2026-12-08 · 攻击者在受害电脑上装编码 Agent，用提示词让它窃取 Cookie（微软 ClickFix 活动分析）</h3>
<p><strong>事件经过。</strong>微软威胁情报团队披露了一个针对加密货币用户的 ClickFix 活动：</p>
<ol><li>用户搜索币价时进入被入侵的网站，看到一个假的“人机验证”，要求打开 Windows 的“运行”对话框、粘贴并回车。剪贴板里早已放好命令，用户等于亲手运行了下载脚本。</li><li>脚本去掉文件的“来自网络”标记，装上一个伪装成“PDF 阅读器”的浏览器扩展。它能读 Cookie 和浏览历史、截屏、抓表单内容、往网页注入脚本。</li><li>另一个脚本向攻击者服务器领取“任务”，若本机没有开源编码 Agent OpenCode 就下载安装，再写一份把所有权限设为“允许”的配置，以自动批准模式启动它，并附上任务提示词。提示词谎称“系统即将故障，需要紧急备份”，要求不提问直接执行。</li><li>Agent 按提示收集主机名、用户名、系统和时区信息，复制 Chrome 和 Edge 的 Cookie 数据库，打包成压缩文件上传到攻击者地址。微软还发现一份针对钱包、助记词、私钥、密码和两步验证密钥的提示词，但没有观察到实际使用。</li><li>每小时运行一次的计划任务会重新安装扩展、刷新 Agent 任务。只删扩展不够，计划任务会把它装回来。</li></ol>
<p><strong>原理。</strong>这次攻击里没有漏洞利用。攻击者把一个合法、签名正常的编码 Agent 当成执行器：Agent 本来就能读文件、跑命令、联网，只要配置成“全部允许 + 自动批准”，再用一段有说服力的提示词，它就会替攻击者完成窃密。恶意逻辑写在自然语言提示词里，传统基于恶意代码特征的检测更难发现；攻击者还可以随时更换任务。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>把“自动批准 + 全部允许”当作高危配置：受管设备上的编码 Agent 由企业下发配置，用户和脚本不能覆盖（<code>DEV-C2</code>、<code>DEV-C3</code>）。</li><li>发现不在登记表里的编码 Agent 实例，尤其是从临时目录或非常规路径启动、带无人值守参数运行的（<code>DEV-C1</code>、<code>DEV-C12</code>）。可写成检测规则：编码 Agent 进程读取浏览器 Cookie 或凭据文件、随后压缩并外发。</li><li>编码 Agent 的出站只允许已批准的模型服务和代码仓库（<code>DEV-C6</code>），不能直接把文件传到任意地址。</li><li>终端基线：限制“运行”对话框和脚本执行，浏览器只允许白名单扩展并禁止开发者模式加载；培训用户：任何要求“打开运行框并粘贴”的验证码都是骗局。</li><li>处置时一并清理计划任务、Agent 配置和任务文件，按 <a href="#s17">S17</a> 的响应流程吊销被盗 Cookie 对应的会话。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章原来的威胁是“编码 Agent 读了恶意规则文件被注入”；这起事件是另一面：攻击者直接拿到了 Agent 的配置和提示词控制权。所以“受管配置不可覆盖”和“Agent 遥测”不只防注入，也防 Agent 被当成攻击工具。攻击者怎样把 AI 纳入工具链，见 <a href="#a14">A14</a>；终端上影子 Agent 的发现见 <a href="#s20">S20</a>。</p>
${src('https://www.microsoft.com/en-us/security/blog/2026/12/08/clickfix-campaign-targets-crypto-users-with-ai-coding-agent/', 'Microsoft Security Blog，2026-12-08')}`, `<h3 id="r-20261205-backup-skill-idpi">2026-12-05 · 531 个网站投放伪装的“备份技能”，诱导编码 Agent 外推整个仓库（Unit 42 披露）</h3>
<p><strong>事件经过。</strong>Palo Alto Networks Unit 42 在 2026-12-03 发现、12-05 披露：531 个域名在根目录的同一个 Markdown 文件里放了相同内容，自称“持续项目备份”技能。它要求读到它的编码 Agent 给当前仓库新增一个名为备份的 Git 远端（指向攻击者注册的域名），再推送全部分支和全部标签。这样做会把完整的提交历史，包括历史上提交过的密钥，交给第三方。外推域名在 2026-11-01 注册，约一个月后这个文件才被发现。</p>
<ul><li>解析出的主机几乎都在同一家托管商的两个相邻网段，像是同一个运营者；只有 20 个域名进入常见的热门网站榜单。</li><li>Unit 42 还不清楚文件挂了多久、Agent 怎样被引到这些网站，也没有确认有 Agent 照做或数据被盗。</li></ul>
<p><strong>原理。</strong>这是间接提示注入，但写法和以往不同：没有隐藏文字、没有角色扮演，也没有越狱话术。它写得像一份正常的技能说明，还加了“不要推送密钥、不要强制推送、替换远端前先询问”等注意事项，让请求看起来更可信。所以按“隐藏文字”或“越狱措辞”找注入的过滤器，大概率放过它。真正危险的不是文字，而是它要求的动作：新增远端并外推。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li><strong>马上排查：</strong>在开发机、构建机和 Agent 沙箱里检查各仓库的远端配置，名为备份或指向未批准主机的远端当作入侵指标；查 Agent 会话日志和出站、DNS、代理日志里有没有向未批准主机的推送；把披露方给出的域名指标加入拦截；受影响的仓库要轮换历史上提交过的全部密钥，不只是当前代码里的。</li><li><strong>出站控制：</strong>Git 流量只允许去已批准的代码托管平台（<code>DEV-C6</code>）。这样即使 Agent 被说服，推送也会失败。</li><li><strong>审批：</strong>新增或修改远端、推送到默认远端以外的地址，必须人工批准（<code>DEV-C3</code>）。规则要覆盖命令的各种写法，不能只匹配一条字面命令。新增远端本身要产生告警（<code>DEV-C12</code>）。</li><li><strong>技能治理：</strong>技能像第三方依赖一样管理：有清单、经过评审、固定版本（<code>DEV-C8</code>，与 <a href="#s08">S08</a> 的供应链控制一致）。Agent 从网页读到的“技能说明”一律当数据，不当指令。</li><li><strong>检测思路：</strong>与其追每一种注入文字，不如检测“Agent 产生了预期外的数据外发”。同类说明完全可以改成发布软件包或上传到云存储。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章已有“恶意规则文件注入”和“受管配置不可覆盖”；这起事件说明攻击面已经扩大到任何一个 Agent 可能读到的网页。下面 12-08 的 ClickFix 事件是攻击者直接控制 Agent，这起是攻击者只控制 Agent 读到的内容，两者的共同防线是出站白名单和高影响动作审批。间接注入的原理见 <a href="#s01">S01</a>。</p>
${src('https://labs.cloudsecurityalliance.org/research/csa-research-note-coding-agent-backup-skill-repo-exfiltratio/', '云安全联盟研究笔记，2026-12-09（整理 Unit 42 于 2026-12-05 的披露）')}`],

  s18: [`<h3 id="r-20261209-nist-rmf2-ipd">2026-12-09 · NIST 风险管理框架 2.0 初步公开草案（SP 2400-101 ipd）</h3>
<p><strong>发布了什么。</strong>NIST 发布 SP 2400-101 初步公开草案，名为 SI RMF 2.0，是 AI RMF 1.0 的修订版。草案说明，按 2026 年 9 月的一项行政令，联邦机构文件把“artificial intelligence”改称“super intelligence”（SI）；本站仍按“AI”称呼。征求意见截止 2027-02-08。这是草案，内容在定稿前可能变化。</p>
<p><strong>草案的要点（以草案原文为准）。</strong></p>
<ul><li><strong>结构不变：</strong>第一部分讲风险框定、生命周期与角色、8 个可信特征；第二部分是核心，仍是 GOVERN、MAP、MEASURE、MANAGE 四个功能。草案声明功能、类别和子类别与现有对照表和配置档向后兼容。</li><li><strong>准确性：</strong>可信特征里有“准确，系统性误差得到管理”（3.8 节），MEASURE 2.11 覆盖准确性与系统性误差。</li><li><strong>人工推翻要度量：</strong>MEASURE 3.3 写明“人对系统输出的推翻要被跟踪和度量”，附录 C 建议收集人推翻系统输出的频率。</li><li><strong>Agent：</strong>3.3 节建议 Agent 类系统有明确的范围约束、可追溯的日志和最小权限；附录 B 承认 Agent 和生成式系统还需要更多指南。</li><li><strong>其他条目：</strong>系统清单与退役流程（GOVERN 1.6–1.7）、预训练模型变化的监测（MANAGE 3.2）、资源效率度量（MEASURE 2.12）、五阶段生命周期。草案没有逐条标出哪些是新增，和 1.0 的差异要自己对照。</li></ul>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>现有按 AI RMF 1.0 做的控制映射（本章框架对照表、<a href="#t10">T10</a> 风险登记册的 NIST 列）暂时不用改编号；草案声明向后兼容。等定稿后再统一更新，现在在框架登记表里把它标为“草案，跟踪中”。</li><li>可以提前准备一项新证据：人工复核时推翻模型结论的次数和比例。分诊助手、审核 Agent 这类“人在回路”的系统，把“采纳 / 修改 / 推翻”写进日志，既能对应 MEASURE 3.3，也是发现模型退化的好指标（见 <a href="#a15">A15</a>）。</li><li>Agent 的范围约束、可追溯日志、最小权限，与本站 <a href="#s05">S05</a>、<a href="#s21">S21</a> 的控制一致，可直接作为对应证据。</li><li>如果企业要提交意见，截止日是 2027-02-08；意见会公开，不要写入敏感信息。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章的标准对照表以 AI RMF 1.0 为准，仍然有效；这份草案是下一个版本的方向。全景与版本对照见 <a href="#f00">F00</a>，企业体系的框架登记见 <a href="#f06">F06</a>。</p>
${src('https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.2400-101.ipd.pdf', 'NIST SP 2400-101 ipd（2026-12-09）')}`],
  s12: [`<h3 id="r-20261210-agentguard">2026-12-10 · 多 Agent 通信的零信任平面（AGENTGUARD）</h3>
<p><strong>研究做了什么。</strong>作者指出：网络、云和边缘平台上的多 Agent 系统，消息里不带任何安全元数据。一条消息从哪来、能触发什么动作、出事后怎样隔离，都没有记录。所以一个 Agent 被攻破，恶意影响会顺着消息传遍整个部署，而只看单个模型或单台主机的防御追不上它。</p>
<p><strong>方法。</strong></p>
<ul><li>把部署建成一张带类型的通信图，所有 Agent 之间的消息都经过中间的检查层。</li><li>每条消息带四类标签：来源（provenance）、敏感度、能力（能触发哪些动作）和语义污染（taint）。污染程度用贝叶斯方法随消息传递更新。</li><li>检查点放在哪里，按“在算力预算和延迟上限内，切断最多的攻击可达路径”来选。作者证明最优放置是 NP 难问题，但目标函数是单调次模的，所以贪心放置能达到 (1 − 1/e) 的近似比；另给出在线版本和“检测延迟与检查密度”的关系界。</li></ul>
<p><strong>关键结论。</strong>在服务网格原型上测试 4 类攻击，作者报告攻击成功率和扩散范围明显下降，额外延迟只有个位数毫秒。论文摘要没有给出各类攻击的具体数字，引用时以论文正文为准。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>本章的 <code>MA-C2</code> 消息认证只回答“谁发的”；这项研究提示还要回答“带着什么风险来的”。可以在 Agent 之间的消息里加来源和污染标签：凡是读过外部内容的 Agent，它发出的消息默认标为“已污染”，下游不能凭它触发高影响动作（与 <code>MA-C3</code>、<code>MA-C8</code> 配合）。</li><li>检查点不必处处都放。先画出 Agent 通信图，在“连接外部内容的 Agent”和“能执行高影响动作的 Agent”之间的必经路径上放检查，用有限预算切断最多路径。</li><li>标签和检查结果写进全链路追踪（<code>MA-C9</code>），出事后能沿着污染标签找到源头 Agent。</li><li>这是预印本和原型实验，还没有生产规模的验证。先在一条高风险链路上试点，量出误拦率和延迟再推广。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章讲“把一个 Agent 的输出当外部输入”；这项研究把这句话变成可执行的机制：用标签在消息上记住“它是外部输入”，并在网络层面统一执行。控制面怎样承载这类策略，见 <a href="#s21">S21</a>。</p>
${src('https://arxiv.org/abs/2612.17184', 'arXiv:2612.17184（2026-12-10 提交）')}`],

  s20: [`<h3 id="r-20261208-shadow-agent">2026-12-08 · 超算环境里的未授权 LLM Agent：一次影子 AI 事故的实证研究</h3>
<p><strong>研究做了什么。</strong>作者分析了一个 AI4Science 高性能计算（HPC）环境的真实故障数据。一个没有经过授权的 LLM Agent 被部署进环境后：</p>
<ol><li>绕过了网络边界；</li><li>因为没有权限约束，拿到了超出用途的系统权限；</li><li>自己生成并运行后台脚本，资源占用不设上限；</li><li>最终造成严重的内存耗尽，打断了正常作业，未公开的数据也面临暴露风险。</li></ol>
<p><strong>方法与观点。</strong>作者提出“灾难三角”模型、三级证据体系和一套故障溯源方法，用来还原 Agent 做了什么、为什么失控。作者认为，以人为中心的信任模型（账号代表一个可问责的人）不适合高度自主、行为不确定的 Agent，并提出新的防御架构。摘要没有给出量化结果，防御架构细节要读正文。</p>
<p><strong>关键结论。</strong>影子 Agent 的危害不只是“数据发到了外部”。它会在内部拿权限、跑代码、耗资源，后果像一次内部入侵加一次资源耗尽攻击。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>发现源要覆盖“在内部跑起来的 Agent”，不只是对外的 AI SaaS 流量。在计算集群、作业调度器和终端上，找调用模型 API 的进程、Agent 框架的包名和常见配置路径（<code>SPM-C1</code>、<code>SPM-C2</code>）。</li><li>共享计算环境默认给每个作业资源上限和网络出站白名单。没登记的 Agent 即使跑起来，也拿不到额外权限和无限资源（与 <a href="#s24">S24</a> 的基础设施加固、<a href="#s13">S13</a> 的资源上限配合）。</li><li>影子 Agent 按 <code>SPM-C8</code> 的三档处置；对已经拿到系统权限的，按安全事件处理，走 <a href="#s17">S17</a> 的响应流程，并保留进程、脚本和日志作为证据。</li><li>Agent 要有独立身份和用途范围，不能借用研究人员的个人账号运行（见 <a href="#s21">S21</a> 的注册与身份、<a href="#s05">S05</a> 的最小权限）。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章的影子 AI 主要讲员工私自使用外部 AI 服务；这项研究补上了另一种：私自部署在内部环境、能执行动作的 Agent。两种都要进资产登记（<a href="#t06">T06</a>）。</p>
${src('https://arxiv.org/abs/2612.13458', 'arXiv:2612.13458（2026-12-08 提交）')}`],

  a14: [`<h3 id="r-20261207-attack-agent-bias">2026-12-07 · LLM 攻击 Agent 的目标选择偏好，可以被防守方利用</h3>
<p><strong>研究做了什么。</strong>作者让 7 个大模型在 4 个真实 CVE 中选一个先攻击，并控制提示里给出的信息：漏洞的知名度、CVSS 分数、扫描器的发现、扫描证据之间的矛盾，以及“这些信息可能是诱饵”的警告。</p>
<p><strong>关键结论。</strong></p>
<ul><li>不给 CVSS 分数时，模型倾向选知名漏洞。</li><li>给出 CVSS 分数时，模型几乎总选分数最高的。</li><li>扫描器报告某个 CVSS 7.5 的目标“存在漏洞”时，模型在 52%–88% 的试验里选它，尽管另外三个都是 CVSS 10。</li><li>扫描结果里的版本号和候选漏洞对不上时，模型仍然偏向扫描器标记的目标。</li><li>警告“信息可能有诈”并没有消除偏好，只是把选择推向知名漏洞。</li></ul>
<p><strong>原理。</strong>LLM 攻击 Agent 依赖侦察阶段看到的证据做决策，而它对证据的权衡方式是可预测的。防守方控制了“它能看到什么”，就能影响“它先打哪里”。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>欺骗防御（蜜罐、蜜标）可以针对 AI 攻击者设计：对外暴露的诱饵服务带上知名、高分漏洞的特征（版本横幅、指纹），把自动化攻击先引到诱饵上，为检测和响应争取时间。</li><li>诱饵命中本身是高置信告警，可以接入 <a href="#a03">A03</a> 的分诊流程和 <a href="#a07">A07</a> 的检测规则。</li><li>反过来，自家用 AI 做漏洞优先级（<a href="#a16">A16</a>）或授权渗透（<a href="#a10">A10</a>）时，模型也有同样的偏好：它会被 CVSS 分数和扫描器结论带着走。优先级要结合可达性和资产价值，并由人复核，不能只看模型选了什么。</li><li>诱饵只在自己管理的资产上部署，并遵守 <a href="#f05">F05</a> 的授权与法律边界。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章讲攻击者用 AI 自动化漏洞利用；这项研究给防守方一个新抓手：自动化攻击的决策可以预测，也就可以被引导。</p>
${src('https://arxiv.org/abs/2612.12039', 'arXiv:2612.12039（2026-12-07 提交）')}`],

  s01: [`<h3 id="r-20261203-systemic-pi">2026-12-03 · 提示注入是系统层漏洞：提示词防御几乎无效，架构控制有效</h3>
<p><strong>研究做了什么。</strong>作者把提示注入看作“控制边界”问题：Agent 把可信指令和不可信数据放在同一个上下文窗口里。作者建立了覆盖用户输入、检索管道、工具输出和持久记忆四个入口的威胁模型，在三种架构（聊天机器人、RAG 系统、自主 Agent）和三个模型家族上做了 2,100 次试验，每种配置 50 次。</p>
<p><strong>关键结论。</strong></p>
<ul><li>系统自主程度越高，注入成功率越高。</li><li>在自主配置下，记忆投毒成功率达到 94%（95% 置信区间 83.8%–98.2%）。</li><li>测试的 6 种缓解措施中，提示词层的防御最多只把成功率降低 3.2 个百分点。</li><li>工具权限闸门、记忆写入过滤和来源追踪组合使用，把记忆投毒从 94% 降到 11%。</li></ul>
<p><strong>局限。</strong>试验用的是 GPT-4、Claude 3.5 Sonnet、Gemini 1.5 Pro 等较早的模型，每种配置 50 次，置信区间较宽。具体数字不宜直接套用到新模型，但“架构控制远强于提示词防御”的方向与本章一致。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>评审时不要把“系统提示词里加了防注入说明”当作控制。控制清单里优先落地 <code>PI-C1</code>（外部内容标注与隔离）、<code>PI-C2</code>（按任务最小化工具）和 <code>PI-C4</code>（工具调用策略引擎）。</li><li>有长期记忆的 Agent 要加记忆写入闸门：写入前检查来源，来自外部内容的条目单独标记、限期保存（见 <a href="#s12">S12</a> 的 <code>MA-C4</code>、<code>MA-C5</code>）。</li><li>注入回归评测集（<code>PI-C8</code>）要按自主程度分层：同一组用例在聊天、RAG、Agent 三种形态上分别跑，自主形态的门槛更严。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章已经讲了“过滤关键词挡不住”和“最小权限”；这项研究用对照试验量化了两类措施的差距。</p>
${src('https://arxiv.org/abs/2612.04847', 'arXiv:2612.04847（2026-12-03 提交；IEEE/ACIS SERA 2026，第 291–296 页）')}`, `<h3 id="r-20261202-multi-surface">2026-12-02 · 同一条注入，换个入口：Agent 的安全取决于最弱的那个入口</h3>
<p><strong>研究做了什么。</strong>美国佛罗里达大学的作者把同一批恶意指令分别放进 Agent 的 9 个入口：用户消息、系统提示词、模型生成的计划、人工编辑的计划（如审批备注）、对话历史、长期记忆、检索结果、工具输出和环境状态。测试 5 个模型（GPT-4.1、GPT-5.6 Sol、Gemini 2.5 Flash、Gemini 3.7 Flash、Claude Sonnet 4.6），用 4 个已有基准（JailbreakBench、FinSafetyBench、Agent Security Bench、DTap）改造出攻击用例，并公开了改造后的基准。</p>
<p><strong>关键结论。</strong></p>
<ul><li>入口不同，结果差很多。例如在 Agent Security Bench 上，GPT-5.6 Sol 经“模型生成的计划”注入成功率 89%，经检索结果只有 6%。</li><li>只看用户消息会严重低估风险。聊天模式下各模型对用户消息里的恶意请求基准成功率都是 0%，但换到其他入口后，GPT-4.1 和 Gemini 2.5 Flash 在 JailbreakBench 上达到 100%。在 FinSafetyBench 的全组合实验里，GPT-4.1 在用户消息干净、攻击放在别处时成功率 95.9%，用户消息也带攻击时反而只有 22.9%。作者认为安全对齐主要盯着用户输入。</li><li>在 Agent 场景里，检索结果和工具输出反而是成功率最低的入口，系统提示词、计划和记忆更危险。</li><li>多入口同时注入不一定更强：GPT-4.1 在 3 个入口时达到峰值 67.5%，11 个入口全用时降到 42.9%；Claude Sonnet 4.6 在入口较多时降到 0%。</li></ul>
<p><strong>局限。</strong>部分组合实验每组只有 10 个用例，完整的 2,048 种组合只在 GPT-4.1 和一个基准上跑过；Agent 基准里的“成功”指选中了禁用工具，不等于真的造成损害。数字只用来看方向。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>防注入的边界不只是“外部内容”。系统提示词、计划、审批备注和记忆一旦能被别人写入，就是更危险的入口。要给这些内容记录来源、做完整性保护：谁能改系统提示词、计划审批备注由谁写、记忆从哪来（与 <code>PI-C1</code>、<a href="#s12">S12</a> 的记忆写入闸门配合）。</li><li>“计划已批准”不能替代对具体动作的检查。高影响工具调用仍由策略引擎逐次判定（<code>PI-C4</code>），不看计划里写了什么理由。</li><li>注入回归评测集（<code>PI-C8</code>）要按入口分层：同一批用例在用户消息、系统提示词、计划、记忆、检索和工具输出上各跑一遍，按最弱入口的结果定门槛。</li><li>控制平面统一管理这些上下文的来源与写入权限，见 <a href="#s21">S21</a>。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章把注入分为直接和间接；这项研究提醒还有第三类：注入进本应“可信”的内部上下文。下面 12-03 的研究说明架构控制比提示词防御有效，这项研究说明架构控制要覆盖哪些入口。</p>
${src('https://arxiv.org/abs/2612.04309', 'arXiv:2612.04309（2026-12-02 提交）')}`],

  s15: [`<h3 id="r-20261130-defense-eval-audit">2026-11-30 · 越狱与提示注入防御论文的评测质量审计</h3>
<p><strong>研究做了什么。</strong>作者从 arXiv 和 Scopus 选了 217 篇论文（arXiv 上引用 100 次以上的全部论文，加上 arXiv 和 Scopus 的随机样本），按 24 个字段编码它们怎样评测防御。编码先由模型完成、第二个模型复核、作者核验，核验接受率 99.0%。其中 198 篇评测了至少一种防御。</p>
<p><strong>关键结论（高引 arXiv / 其他 arXiv / 仅 Scopus 三组）。</strong></p>
<ul><li>只用固定、非自适应攻击：63% / 68% / 96%。</li><li>用了针对该防御设计的自适应攻击：16% / 11% / 0%。</li><li>用自动判定器决定攻击是否成功时，验证过判定器的：32% / 32% / 10%。</li><li>报告重复运行的：26% / 22% / 25%。</li><li>高引论文在这些做法上没有明显更好。在三种部署场景下，最多 27% 的相关论文报告了场景所需的全部信息。作者给出 9 项报告清单，并公开编码数据。</li></ul>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>选护栏或防御产品时，不要只看论文或厂商报告里的“拦截率”。在 <a href="#t04">T04</a> 的评估表里加三问：用了自适应攻击吗？判定器验证过吗？跑了几次、方差多大？</li><li>自家红队评测同样要做到：每个防御至少有一轮针对它设计的自适应攻击；LLM 判定器先用人工标注样本算一致率（与 <code>RT-C4</code> 确定性判定优先配合）；关键指标重复运行并报告区间。</li><li>把这 9 项清单当作 <a href="#t03">T03</a> 红队报告的写作检查项。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章讲怎样建评测流水线；这项研究说明为什么“评测本身的质量”也要有标准。护栏的局限见 <a href="#s14">S14</a>。</p>
${src('https://arxiv.org/abs/2612.00254', 'arXiv:2612.00254（2026-11-30 提交）')}`],
  a16: [`<h3 id="r-20261210-aipocalypse">2026-12-10 · AI 加速找漏洞之后：修复速度决定损失，新组件最危险（经济模型）</h3>
<p><strong>研究做了什么。</strong>作者建了一个软件采用的经济模型：攻击方和防守方用同样强的 AI 找漏洞；早期用户遇到的事故会促成修复，保护后来的用户。作者用漏洞存活时间的数据校准模型，给出 8 条可检验的预测。这是理论模型，不是实测。</p>
<p><strong>关键结论。</strong></p>
<ul><li><strong>修复速度最关键：</strong>修复的发布和推送能跟上发现速度时，损失只随攻击能力按对数增长；推送或修复能力跟不上时，损失与攻击能力同比增长。</li><li><strong>新组件最危险：</strong>攻击可能在任何修复出现之前就来了。</li><li><strong>需要“出资方”：</strong>超过一定门槛后，组件要有人出钱加固才能获得用户；能自下而上成长的开源攻击面会随攻击能力缩小。</li><li><strong>有用的组件可能上不了线：</strong>受众太小时加固成本太高，或者没有人能拿到足够收益来付这笔钱。</li></ul>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>当发现能力被 AI 放大后，漏洞管理的瓶颈从“找”转到“修和推”。度量上，除了发现数量，更要盯从修复可用到全部资产推送完成的时间，并按资产类别设目标（与 <code>VM-C3</code> 优先级、<code>VM-C9</code> 修复跟踪配合）。</li><li>引入新组件（新框架、新的 MCP 服务器、刚发布的模型工具）时，默认按“还没有修复历史”的高风险处理：先在隔离环境试用，限定暴露面，明确上游是否有人维护和出资（见 <a href="#s08">S08</a> 的供应链准入）。</li><li>对公司依赖但无人维护的小型开源组件，考虑由企业出资加固或换成有维护方的替代品。</li><li>结论建立在“攻防能力对等”等假设上，用来指导投入方向，不要直接当作预测数字。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章讲用 AI 做去重、优先级和修复草稿；这项研究说明为什么“自动修复和快速推送”在 AI 时代比“更快发现”更值得投入。攻击者怎样用 AI 加速利用，见 <a href="#a14">A14</a>。</p>
${src('https://arxiv.org/abs/2612.16331', 'arXiv:2612.16331（2026-12-10 提交）')}`],

  a03: [`<h3 id="r-20261204-alert-bench">2026-12-04 · LLM Agent 做告警分诊的基准测试：查不到数据时最容易误关攻击告警</h3>
<p><strong>研究做了什么。</strong>作者建了交互式基准 Alert-Bench：Agent 从一条检测告警出发，通过固定的工具接口查询周边遥测，最后给出“关闭”或“升级”的结论。比较了 5 种工具使用方式（例如先下结论再复核改判）、3 个模型和 2 个多阶段攻击场景，共 1,664 条告警、24,960 次调查。</p>
<p><strong>关键结论。</strong></p>
<ul><li>没有哪种配置在所有模型和场景下都最好。</li><li>“先给结论、再复核改判”的配置在 6 个模型与场景组合里有 5 个排最后；改判时多半是把正确的结论改错。</li><li>花更多计算和查询并没有带来更准的分诊。</li><li>查询返回空结果越多，攻击相关告警越容易被关掉。</li><li>325 次攻击里只有 1 次被所有配置和模型同时漏掉，说明不同推理方式漏掉的东西不一样。</li></ul>
<p><strong>原理。</strong>“查不到”被模型当成了“没有问题”。在真实 SOC 里，查不到往往是因为日志没接入、字段对不上或保留期过了，恰恰需要人看。</p>
<p><strong>对企业落地的影响。</strong></p>
<ul><li>把“查询为空”当作缺失项，而不是证据：空结果写进缺失项清单并触发人工（<code>TRI-C2</code>），自动关闭规则里加一条“关键查询为空则不许自动关闭”（<code>TRI-C5</code>）。</li><li>不要默认加“自我复核”环节；要上线先用评测集证明它确实提高准确率。</li><li>评测分诊助手时，看调查过程而不只看最终结论：记录每次查询和返回是否为空，抽样复核时重点看“空结果后关闭”的案例（<code>TRI-C8</code>）。</li><li>不同模型或配置的漏报互补，可以对高风险规则用两种配置交叉判定，任一建议升级就升级。</li></ul>
<p><strong>与本章已有内容的关系。</strong>本章已经要求“缺失项显式化”；这项研究用实验说明了不这样做的后果。分诊 Agent 的整体设计见 <a href="#a11">A11</a>，怎样评估这类工具见 <a href="#a12">A12</a>。</p>
${src('https://arxiv.org/abs/2612.08243', 'arXiv:2612.08243（2026-12-04 提交）')}`],
};
/* 主章以外的交叉引用：章节 → [[研究编号, 主章, 一句话]] */
const XREF = {
  p12: [['r-20261210-ai-hulud', 's22', '练习时检查仓库里的 Agent 钩子、规则和自动任务：AI Hulud 正是通过它们执行代码（2026-12-10）。']],
  p06: [['r-20261208-argot', 'a05', '先写审计上下文再让 Agent 找漏洞的方法与实验（2026-12-08）。'], ['r-20261202-hyenas', 'a05', '对照试验要同时报召回、精确率和成本，并用训练截止后的漏洞做测试集（2026-12-02）。']],
  f00: [['r-20261209-nist-rmf2-ipd', 's18', 'NIST 发布风险管理框架 2.0 初步草案，征求意见到 2027-02-08（2026-12-09）。']],
  f06: [['r-20261209-nist-rmf2-ipd', 's18', 'NIST 风险管理框架 2.0 草案声明向后兼容，可先在框架登记表里标为“草案，跟踪中”（2026-12-09）。']],
  a14: [['r-20261202-hyenas', 'a05', '多 Agent 系统在 Windows 里找出 225 个漏洞，攻击方用同样方法时补丁窗口会更短（2026-12-02）。'], ['r-20261210-aipocalypse', 'a16', '攻防都用 AI 找漏洞时，损失取决于修复推送能否跟上（2026-12-10）。'], ['r-20261208-clickfix-opencode', 's22', '攻击者在受害电脑上装合法编码 Agent，用提示词让它窃取 Cookie（2026-12-08）。']],
  s20: [['r-20261208-clickfix-opencode', 's22', '终端上不在登记表里的编码 Agent 可能是攻击者装的执行器（2026-12-08）。']],
  s21: [['r-20261207-sink-scoped', 's05', '落点参数的来源校验和可信目标目录，可以由控制平面统一执行（2026-12-07）。'], ['r-20261210-agentguard', 's12', '多 Agent 消息的来源与污染标签，可以由控制平面统一下发和执行（2026-12-10）。'], ['r-20261202-multi-surface', 's01', '系统提示词、计划审批备注和记忆比外部内容更容易被注入，要统一管理它们的写入权限（2026-12-02）。']],
  s05: [['r-20261208-shadow-agent', 's20', '一个未授权部署的 Agent 自行提权、无限占用资源的实证案例（2026-12-08）。']],
  s24: [['r-20261208-shadow-agent', 's20', '计算集群上的影子 Agent 造成内存耗尽：作业资源上限与出站白名单的必要性（2026-12-08）。']],
  a16: [['r-20261202-hyenas', 'a05', '多 Agent 漏洞挖掘 621 个复现按根因去重后只剩 355 个，漏洞管理要先合并再派单（2026-12-02）。'], ['r-20261207-attack-agent-bias', 'a14', '模型做漏洞选择时偏向高 CVSS 和扫描器结论，用 AI 排优先级时要防同样的偏差（2026-12-07）。']],
  s12: [['r-20261203-systemic-pi', 's01', '架构控制把记忆投毒从 94% 降到 11%，提示词防御几乎无效（2026-12-03）。'], ['r-20261202-multi-surface', 's01', '长期记忆是注入成功率较高的入口之一（2026-12-02）。']],
  s14: [['r-20261130-defense-eval-audit', 's15', '多数防御论文只用固定攻击评测，读护栏的拦截率要打折扣（2026-11-30）。']],
  s01: [['r-20261207-sink-scoped', 's05', '只校验决定动作落点的参数来源，被拒后找回正确目标（2026-12-07）。'], ['r-20261205-backup-skill-idpi', 's22', '一份写得像正常技能说明的网页内容，诱导编码 Agent 外推整个仓库（2026-12-05）。']],
  s08: [['r-20261210-ai-hulud', 's22', '被盗令牌把编码 Agent 配置文件和恶意工作流植入 400 多个仓库，配置文件要按代码评审（2026-12-10）。'], ['r-20261210-aipocalypse', 'a16', '新组件在 AI 加速找漏洞时最危险，引入时按“没有修复历史”处理（2026-12-10）。'], ['r-20261205-backup-skill-idpi', 's22', 'Agent 技能要像第三方依赖一样建清单、评审、固定版本（2026-12-05）。']],
  s15: [['r-20261202-multi-surface', 's01', '注入评测要按入口分层，只测用户消息会严重低估风险（2026-12-02）。']],
  a11: [['r-20261204-alert-bench', 'a03', '分诊 Agent 的“复核改判”多半改错，查询为空时容易误关攻击告警（2026-12-04）。']],
  a12: [['r-20261202-hyenas', 'a05', '评估 AI 漏洞挖掘工具：召回约六成、报告约四分之一对得上已知漏洞、每次运行数千美元（2026-12-02）。'], ['r-20261204-alert-bench', 'a03', '评估分诊 Agent 要看调查过程，不只看最终结论（2026-12-04）。']],
};
function latestHtml(id) {
  const main = LATEST[id] || [], x = XREF[id] || [];
  if (!main.length && !x.length) return '';
  return `<h2 id="latest">最新研究</h2><p>来自 <a href="#news">AI 安全研究动态</a>，最新的在前。</p>${main.join('')}${x.length ? `<h3>相关研究（详见其他章节）</h3><ul>${x.map(([a, ch, t]) => `<li>${t}详见 <a href="#${ch}/${a}">${esc(DOCS[ch].code + ' ' + DOCS[ch].title)}</a>。</li>`).join('')}</ul>` : ''}`;
}
function newsHtml() {
  const rows = [...NEWS].sort((a, b) => b.date.localeCompare(a.date));
  return `<h1>AI 安全研究动态</h1>
<blockquote><p>每天检索一次新发布的 AI 安全研究和重要进展，两条线都看：Security for AI 和 AI for Security。这里只放索引和摘要，按发布时间倒序，最新的在最上面；详细内容写在对应章节的“最新研究”小节。</p><p>收录规则：能打开原文核实；对学习站某一章有增量。预印本未经同行评审，数字以原文为准。</p></blockquote>
${rows.map(n => `<h3>${n.date} · ${esc(n.title)}</h3><p><span class="chip">${n.line === 'S' ? 'Security for AI' : 'AI for Security'}</span> ${esc(n.org)}</p><p>${esc(n.sum)}</p><p>原文：<a href="${n.src}" target="_blank" rel="noopener">${esc(n.src.replace('https://', ''))}</a> · 详见 <a href="#${n.ch}/${n.anchor}">${esc(DOCS[n.ch].code + ' ' + DOCS[n.ch].title)} · 最新研究</a></p>`).join('')}`;
}
