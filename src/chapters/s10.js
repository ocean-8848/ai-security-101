BODY.s10 = [
/* 开场 */ `<p>某公司（示例）的邮件网关用机器学习模型给每封邮件打“垃圾/钓鱼分”。为了排错方便，分数写进了邮件头，能收到回信或退信的人都看得到。</p>
<p>三个月里，安全团队发现一批钓鱼邮件稳定地拿到低分，顺利进了员工收件箱。复盘时发现：攻击者先用几百封普通测试邮件“问”网关，从邮件头里收集分数，训练了一个自己的替身模型；再在替身模型上反复试，找出哪些词能把分数压下去；最后把这些词塞进钓鱼邮件的正文末尾。邮件内容对人来说没有变化，模型却判断错了。</p>
<p>这就是<strong>对抗样本</strong>和<strong>逃逸攻击</strong>。它比大模型早得多，至今仍是安全产品里最现实的 AI 攻击之一：恶意软件、钓鱼、Web 攻击、欺诈、人脸核验的检测背后都是分类器。本章讲它为什么能成、安全场景里攻击者受哪些约束、企业怎样评估和加固检测模型。</p>`,

/* 1 */ `<p><strong>对抗样本</strong>（Adversarial Example）：对正常输入做有意的、通常很小或对业务无影响的修改，使模型给出攻击者想要的错误结果。在推理阶段用对抗样本绕过检测，叫<strong>逃逸攻击</strong>（Evasion Attack）。它和 <a href="#s06">S06</a> 的投毒不同：投毒改的是训练数据，逃逸只改送进模型的输入，模型本身不变。</p>
<blockquote class="analogy"><p>🎯 打个比方：机场安检员受过训练，看到“长条形金属物”就开包检查。有人发现安检员只看形状，于是把违禁品拆成几个圆形零件分开放。东西还是那个东西，安检员的判断规则却被绕过了。</p><p>局限：人类安检员会根据经验举一反三，而模型的“判断规则”是从数据里学出来的高维统计关系，人看不出它依赖了哪些特征。攻击者也看不到，但可以通过反复试探把它找出来。所以防御的重点是：不让攻击者便宜地试探，不让单个模型独自做决定，并用攻击者改不了的信号兜底。</p></blockquote>`,

/* 2 */ `<p>逃逸攻击的威胁模型，先问三个问题：攻击者知道多少（知识）？能怎样接触模型（访问）？能改输入的哪些部分（可控特征）？</p>
${tbl(['攻击者', '能控制的输入（源）', '可能的后果（汇）', '前提条件'], [
  ['恶意软件作者', '文件内容中不影响运行的部分：追加数据、未用节区、导入表、资源、字符串', '恶意文件被判为正常，进入终端或沙箱放行', '检测依赖可被改动的静态特征；样本可以离线反复测试'],
  ['钓鱼/垃圾邮件发送者', '正文用词、HTML 结构、隐藏文本、图片、链接形式', '钓鱼邮件进入收件箱；凭据被盗', '能发送测试邮件并观察结果（是否投递、分数、退信）'],
  ['Web 攻击者', 'HTTP 请求的编码、大小写、注释、参数顺序、分块方式', '基于模型的 Web 攻击检测漏报，恶意请求到达应用', '检测模型看的是表层特征，而后端会把多种写法解析成同一语义'],
  ['欺诈团伙或身份冒用者', '交易行为中可伪造的部分；照片、视频、深度伪造', '欺诈交易通过风控；人脸核验被绕过（见 <a href="#a14">A14</a>）', '能小额试探；核验只依赖单一模型'],
  ['任意查询者', '对推理 API 的大量查询', '复制出替身模型，为后续攻击做准备（见 <a href="#s09">S09</a>）', 'API 返回分数或概率；没有限速'],
])}
<p>按攻击者知识分：<strong>白盒</strong>（有模型参数，直接用梯度优化；模型文件泄露或端侧模型被提取时成立）；<strong>灰盒</strong>（知道特征定义或训练数据分布；厂商文档、专利、详细日志常泄露这些）；<strong>黑盒查询</strong>（只能查询，看到分数或判定；最常见）；<strong>黑盒迁移</strong>（用同类数据训练替身模型，离线造样本，目标日志里几乎看不到准备过程）。</p>
<blockquote class="info"><p>💡 注意：安全场景和图像论文的关键差别是<strong>问题空间约束</strong>：恶意文件改完必须还能运行，钓鱼邮件改完必须还能骗人。攻击者只能动“不影响功能”的特征。防御方要让模型依赖攻击者动不了或代价很高的特征。</p></blockquote>`,

/* 3 */ `<h3>为什么会有对抗样本</h3>
<p>Szegedy 等人 2013 年（<a href="https://arxiv.org/abs/1312.6199" target="_blank" rel="noopener">arXiv 1312.6199</a>）报告：人眼看不出的扰动就能让神经网络分类错误，且同一样本常能骗过其他模型。Goodfellow 等人 2014 年的《Explaining and Harnessing Adversarial Examples》（<a href="https://arxiv.org/abs/1412.6572" target="_blank" rel="noopener">arXiv 1412.6572</a>）解释为：模型在高维空间里“太线性”，每一维只改一点，只要方向都和权重同号，就会在成百上千维上累加成很大的分数变化。据此提出<strong>快速梯度符号法</strong>（FGSM）：</p>
<pre>x' = x + ε · sign( ∇ₓ J(θ, x, y) )
J 损失函数   ε 每一维最大改动（L∞ 约束）   sign 只取梯度正负号</pre>
<p>2017 年 Madry 等人的《Towards Deep Learning Models Resistant to Adversarial Attacks》（<a href="https://arxiv.org/abs/1706.06083" target="_blank" rel="noopener">arXiv 1706.06083</a>）把攻防写成“最小-最大”问题：攻击者在允许范围内找让损失最大的扰动，防守方训练模型让这个最大损失尽量小。攻击用<strong>投影梯度下降</strong>（PGD）：从随机起点出发，每步沿梯度符号走一小步，再投影回允许范围，重复多轮。PGD 比 FGSM 强，是鲁棒性评估的基准攻击。只能查询时，攻击者用基于分数或基于判定（只看拦不拦）的查询优化，代价是大量查询，会在日志里留下痕迹。</p>
<p>扰动大小常用 L∞（每一维最多改多少）、L2（总改动量）、L0（改了几个特征，例如“最多加 20 个词”）衡量。安全场景里更关键的是<strong>问题空间约束</strong>：改动后的对象仍要满足业务语义，见下表。</p>
<h3>黑盒迁移：为什么攻击者不需要你的模型</h3>
<p>Papernot 等人 2016 年的论文（<a href="https://arxiv.org/abs/1605.07277" target="_blank" rel="noopener">arXiv 1605.07277</a>）系统研究了迁移性：一个模型上造的对抗样本常能骗过结构不同、甚至类型不同的模型。攻击路径：</p>
<p>查询目标、记下判定或分数 → 用查询结果训练替身模型（ATLAS：Replicate AI Model Behavior）→ 在替身上做白盒攻击 → 用少量查询确认效果（Verify Attack）→ 投放。</p>
<p>开场的情节就是这条路径：分数写在邮件头里，等于给攻击者送标签。</p>
<h3>对安全检测模型的规避（原理）</h3>
${tbl(['对象', '攻击者能动的部分', '规避原理', '防守要点'], [
  ['恶意软件检测（静态特征）', '追加数据、未用节区、额外导入与资源', '加入“良性文件常见”特征把分数拉向良性；利用覆盖规则', '纳入行为与结构信号；结合沙箱与信誉，模型不独自定案'],
  ['垃圾/钓鱼邮件检测', '附加良性词、隐藏文本、文字换图片', '“良性词攻击”：文本模型对词近似加性', '规范化隐藏文本与图片文字；引入发件认证、域名年龄等难改信号'],
  ['基于模型的 Web 攻击检测', '编码、大小写、注释、参数位置', '后端把多种写法还原成同一语义，模型只看表层字符', '按后端解析方式先规范化；模型与规则引擎并用'],
  ['钓鱼网页视觉检测', 'logo 的裁剪、模糊、拉伸、去掉', '视觉模型对廉价变化不鲁棒', '多信号融合：表单、域名、证书'],
])}
<blockquote class="warn"><p>⚠️ 警告：本节只讲原理，不提供针对真实产品的规避方法或可用样本。对自家模型的对抗测试要在授权范围内、用合成或脱活样本、在隔离环境里做（见 <a href="#f05">F05</a>）。</p></blockquote>
<h3>现实中的攻击者往往不算梯度</h3>
<p>2022 年的论文《“Real Attackers Don't Compute Gradients”》（<a href="https://arxiv.org/abs/2212.14315" target="_blank" rel="noopener">arXiv 2212.14315</a>）分析商用钓鱼网页检测系统日志里的真实对抗样本，发现攻击者用的是裁剪、模糊 logo 这类廉价手工修改（ATLAS 记为 Manual Modification）。对企业的含义：评估要把“廉价变换”列成清单系统地测；攻击者最先利用的往往是设计缺陷：分数外露、详细日志、单一模型定案、可被覆盖的白名单逻辑。</p>`,

/* 4 */ `<p>核心思路：<strong>假设模型一定能被某个输入骗过</strong>，让造这个输入的代价变高，让骗过模型不等于骗过系统。</p>
${tbl(['层', '措施', '挡什么', '挡不了什么'], [
  ['模型层', '对抗训练（ATLAS <code>AML.M0003</code> Predictive AI Model Hardening）', '威胁模型范围内的扰动', '范围外扰动；常降低干净准确率'],
  ['特征层', '依赖攻击者难改的特征：发件认证、域名年龄、沙箱行为、信誉', '压缩可控特征空间', '“养号”等长期绕过'],
  ['输入层', '解码、解包、去隐藏文本、按后端规则展开（<code>AML.M0010</code>）', '编码类、隐藏类规避', '针对还原步骤的自适应攻击'],
  ['输出层', '只返回判定，不给分数和原因（<code>AML.M0002</code>）', '查询攻击、替身训练变难', '基于判定的攻击、迁移攻击'],
  ['访问层', '按身份限速、配额（<code>AML.M0004</code>）；检测近似样本试探（<code>AML.M0015</code>）', '提高黑盒优化成本并留痕', '离线迁移；分散到多账号的低速查询'],
  ['系统层', '多模型多信号融合，模型不独自定案（<code>AML.M0006</code>）', '一个模型被骗不等于整体被骗', '各模型特征相似时会一起被骗'],
  ['流程层', '鲁棒性门禁、漏报回流、红队（<code>AML.M0035</code>）', '持续发现新规避', '评估不严时给出虚假安全感'],
])}
<p><strong>对抗训练</strong>只保证“你定义的威胁模型里”的鲁棒性（例如 L∞ 半径 ε 内），范围外可能无效；训练成本成倍增加，干净准确率常常下降。对线性模型，它的效果主要是把权重从攻击者能改的特征挪到改不了的特征上：<strong>特征设计比训练技巧更重要</strong>。</p>
<h3>鲁棒性评估：怎样才算测过</h3>
<p>Athalye 等人 2018 年（<a href="https://arxiv.org/abs/1802.00420" target="_blank" rel="noopener">arXiv 1802.00420</a>）指出，很多号称鲁棒的防御只是让梯度不可用（梯度遮蔽），换种攻击就被攻破；Carlini 等人 2019 年的《On Evaluating Adversarial Robustness》（<a href="https://arxiv.org/abs/1902.06705" target="_blank" rel="noopener">arXiv 1902.06705</a>）总结了评估要点。合格的评估至少包括：</p>
<ol><li><strong>写清威胁模型</strong>：攻击者知道什么、能查询多少次、能改哪些特征、改动上限。</li><li><strong>报告曲线</strong>：鲁棒准确率随 ε（或允许改动的特征数）变化，而不是一个数。</li><li><strong>用自适应攻击</strong>：防御里有预处理，就把预处理也纳入攻击。</li><li><strong>检查梯度遮蔽征兆</strong>：黑盒比白盒更有效；单步比多步更有效；ε 很大时成功率仍到不了接近 100%。</li><li><strong>覆盖廉价变换</strong>：业务上真实可行的修改。</li></ol>
<p>工具：<strong>Adversarial Robustness Toolbox</strong>（ART）是 IBM 发起、现由 Linux Foundation AI &amp; Data 托管的开源 Python 库（MIT 许可，<a href="https://github.com/Trusted-AI/adversarial-robustness-toolbox" target="_blank" rel="noopener">GitHub</a>），覆盖逃逸、投毒、提取、推理四类威胁，支持 PyTorch、TensorFlow、scikit-learn、XGBoost 等框架。它能批量生成样本、跑对抗训练，但替代不了上面五条要点。</p>`,

/* 5 */ `<h3>参考架构</h3>
<pre>  样本（文件/邮件/请求/图像）
        ▼
  ┌─────────── 输入规范化：解码 · 解包 · 去隐藏 · 按后端规则展开 ───────────┐
  └──────────────────────────────┬──────────────────────────────────────┘
                                 ▼
  ┌──────── 多信号检测：内容模型 · 结构/行为模型 · 规则 · 认证与信誉信号 ────────┐
  └──────────────────────────────┬──────────────────────────────────────┘
                                 ▼
                 融合与判定（阈值 · 规则 · 人工复核队列）
            ┌────────────────────┼──────────────────────┐
            ▼                    ▼                      ▼
   对外只返回判定      日志：特征/分数/版本 → SIEM    查询监控：限速 · 近似变体检测
                                 ▼
  离线鲁棒性流水线：威胁模型 → 攻击套件 → 鲁棒性报告 → 对抗样本回流 → 上线门禁</pre>
<p>读图要点：模型只是检测链路中的一环，规范化在前、融合和复核在后；分数只进内部日志；鲁棒性评估是持续运行的流水线。局限：多信号融合增加延迟和运维成本，按场景风险分级启用。</p>
<h3>控制清单</h3>
${tbl(['编号', '控制', '做法', '优先级', '负责人', '证据'], [
  ['AE-C1', '检测模型清单与威胁模型', '登记所有做安全决策的模型；每个写一页威胁模型（知识、访问、可控特征、改动上限）', 'P0', '安全架构', '模型清单；威胁模型文档'],
  ['AE-C2', '输出最小化', '接口、邮件头、错误信息、客户端日志不出现分数和特征贡献', 'P0', '应用开发 + 平台工程', '接口规范；抓包或邮件头抽查记录'],
  ['AE-C3', '查询限速与异常查询检测', '按身份限速、设配额；对“大量近似样本”“边界附近反复试探”告警', 'P0', '平台工程 + SOC', '限速配置；告警规则与样例'],
  ['AE-C4', '模型不独自定案', '高风险放行至少结合一个攻击者难改的信号；覆盖/白名单逻辑单独评审', 'P0', '安全架构', '决策逻辑设计文档；评审记录'],
  ['AE-C5', '输入规范化', '模型前按后端解析方式解码、解包、去隐藏文本；规范化前后差异作为特征', 'P1', '应用开发', '规范化模块代码；测试用例'],
  ['AE-C6', '鲁棒性评估套件', '固定套件：PGD（或替身上的 PGD）、迁移、查询攻击、廉价变换清单；输出鲁棒准确率曲线', 'P1', 'AI 红队 + 数据科学', '评估报告；套件版本'],
  ['AE-C7', '鲁棒性上线门禁', '约定 ε 和变换清单下，鲁棒准确率不得低于上一版本的约定比例', 'P1', 'MLOps', 'CI 记录；门禁配置'],
  ['AE-C8', '对抗训练与特征加固', '高风险模型做对抗训练，纳入难改特征；记录准确率取舍', 'P1', '数据科学', '训练配置；对比报告'],
  ['AE-C9', '漏报回流', '确认的漏报按“是否规避”分类，规避样本进评估集和训练集', 'P1', 'SOC + 数据科学', '回流工单；样本库版本'],
])}`,

/* 6 */ `<h3>落地步骤</h3>
${tbl(['阶段', '目标', '关键动作'], [
  ['0–30 天：摸底与止血', '知道哪些模型在做安全决策，堵住最便宜的攻击路径', '建模型清单（<code>AE-C1</code>）；排查并下线分数外露（<code>AE-C2</code>）；对外接口限速（<code>AE-C3</code>）；列出模型独自定案的决策点（<code>AE-C4</code>）'],
  ['30–90 天：建评估能力', '能量化每个模型的鲁棒性', '风险最高的 2–3 个模型出第一版鲁棒准确率曲线（<code>AE-C6</code>）；补齐规范化（<code>AE-C5</code>）；漏报回流上线（<code>AE-C9</code>）'],
  ['90 天后：常态化', '鲁棒性成为模型发布的硬指标', '评估进门禁（<code>AE-C7</code>，见 <a href="#s16">S16</a>）；对抗训练与特征加固（<code>AE-C8</code>）；每半年红队（<a href="#s15">S15</a>）；查询监控进 SOC（<a href="#s17">S17</a>）'],
])}
<h3>角色分工（RACI）</h3>
<p>R 负责执行，A 最终负责，C 需要咨询，I 需要知会。</p>
${tbl(['工作', '安全架构', '数据科学', 'MLOps/平台', 'AI 红队', 'SOC', '产品负责人'], [
  ['模型清单与威胁模型', 'A/R', 'R', 'C', 'C', 'I', 'C'],
  ['限速与查询监控', 'C', 'I', 'R', 'C', 'A/R', 'I'],
  ['鲁棒性评估套件', 'C', 'R', 'C', 'A/R', 'I', 'I'],
  ['对抗训练与特征加固', 'C', 'A/R', 'R', 'C', 'I', 'I'],
  ['漏报回流与复盘', 'C', 'R', 'I', 'C', 'A/R', 'I'],
  ['准确率与鲁棒性的取舍决策', 'C', 'R', 'I', 'C', 'C', 'A'],
])}
<h3>度量指标</h3>
${tbl(['指标', '怎样计算', '目标（示例）'], [
  ['鲁棒准确率', '约定威胁模型下，攻击后仍判对的样本 ÷ 样本总数', '逐版本不下降'],
  ['逃逸率', '原本检出的恶意样本中，攻击后被判为正常的比例', '廉价变换清单下 ≤ 5%（示例）'],
  ['输出暴露点数量', '对外能看到分数或原因的位置数', '0'],
  ['规避类漏报占比', 'SOC 确认的漏报中，被归类为“规避”的比例', '持续跟踪，用于决定投入'],
  ['评估覆盖率', '有当期鲁棒性报告的高风险模型 ÷ 高风险模型总数', '100%'],
])}
<h3>常见坑</h3>
<ol><li><strong>只报干净准确率。</strong>后果：上线后被“追加良性内容”绕过。对策：鲁棒准确率曲线进评审模板（<code>AE-C6</code>）。</li><li><strong>调试信息外露。</strong>分数写进响应头或邮件头。后果：给攻击者送替身模型的标签（ProofPoint 案例）。对策：<code>AE-C2</code>，渗透测试检查输出暴露点。</li><li><strong>覆盖逻辑没评审。</strong>为降误报加的“白名单模型”优先级高于主模型。后果：攻击者只需骗过较弱的那个（Cylance 案例）。对策：<code>AE-C4</code>，能推翻主判定的逻辑单独威胁建模。</li><li><strong>梯度遮蔽而不自知。</strong>加了不可导的预处理，白盒成功率骤降。后果：换自适应攻击后回升。对策：按第 4 节五条要点评估。</li><li><strong>对抗训练不看取舍。</strong>误报率上升，业务投诉后整体回滚。对策：评审同时给干净准确率、误报率、鲁棒准确率，产品负责人签字。</li></ol>`,

/* 7 */ tbl(['框架', '对应条目', '怎样用'], [
  ['OWASP LLM Top 10 2026', '对抗样本属传统机器学习风险，不单列。用 LLM 做检测时，规避表现为 <code>LLM01:2026</code> 提示注入；检测结论被当事实用的风险见 <code>LLM07:2026</code>', '用 LLM 做安全判定时，同时按本章和 <a href="#s01">S01</a> 评估'],
  ['MITRE ATLAS 技术', '<code>AML.T0015</code> Evade AI Model；<code>AML.T0043</code> Craft Adversarial Data（<code>.000</code> White-Box Optimization、<code>.001</code> Black-Box Optimization、<code>.002</code> Black-Box Transfer、<code>.003</code> Manual Modification）；<code>AML.T0005</code> Replicate AI Model Behavior；<code>AML.T0042</code> Verify Attack；<code>AML.T0063</code> Discover AI Model Outputs', '描述攻击链：收集输出 → 复制替身 → 构造样本 → 验证 → 逃逸'],
  ['MITRE ATLAS 缓解', '<code>AML.M0002</code>、<code>AML.M0003</code>、<code>AML.M0004</code>、<code>AML.M0006</code>、<code>AML.M0010</code>、<code>AML.M0015</code>、<code>AML.M0035</code>（名称见第 4 节）', '控制清单映射到 ATLAS，便于与红队报告对齐'],
  ['NIST AI RMF 1.0', 'MAP（哪些决策依赖模型、攻击者能控制哪些特征）；MEASURE（鲁棒性评估）；MANAGE（门禁、回流）', '鲁棒准确率、逃逸率放进 MEASURE'],
  ['ISO/IEC 42001:2023', '附录 A 中 AI 系统生命周期相关控制域（验证与确认）', '鲁棒性报告作为发布留档证据'],
  ['中国法规与标准', '无专门条款', '在安全产品测试方案中加入对抗测试项'],
]),

/* 8 */ `<p>前提：Python 3.11+。本实验<strong>不调用大模型</strong>，只用标准库和合成数据，几秒跑完。</p>
<p><strong>实验目标</strong>：亲手实现一个玩具垃圾邮件分类器（逻辑回归），用梯度符号法（FGSM）攻击它；比较“任意改动”和“只能追加内容”两种威胁模型下的逃逸率；做一次黑盒迁移攻击；再用对抗训练加固，观察干净准确率和鲁棒准确率的取舍。</p>
<p>说明：特征简化为 0 到 1 的连续值；最后两项由网关测得，攻击者改不了（<code>LOCKED</code>）。</p>
<p>保存为 <code>labs/s10_evasion.py</code>：</p>
<pre><code>import math, random

random.seed(7)
FEATS = ["免费", "中奖", "点击链接", "限时", "转账", "会议", "附件", "报表", "项目", "谢谢",
         "发件域认证失败", "发件 IP 信誉差"]
SPAMMY = {0, 1, 2, 3, 4, 10, 11}    # 垃圾邮件里更常见的特征（合成）
LOCKED = {10, 11}                   # 网关测得，攻击者改不了

def make_mail(spam):
    x = []
    for i in range(len(FEATS)):
        p_hi = 0.6 if i in LOCKED else 0.7      # 认证类信号略弱
        base = p_hi if (i in SPAMMY) == spam else 0.15
        x.append(1.0 if random.random() &lt; base else 0.0)
    return x, 1 if spam else 0

def dataset(n):
    return [make_mail(random.random() &lt; 0.5) for _ in range(n)]

def sigmoid(z):
    return 1 / (1 + math.exp(-max(-30, min(30, z))))

def predict(w, b, x):
    return sigmoid(sum(wi * xi for wi, xi in zip(w, x)) + b)

def train(data, epochs=60, lr=0.3, adv_eps=0.0):
    w, b = [0.0] * len(FEATS), 0.0
    for _ in range(epochs):
        for x, y in data:
            batch = [(x, y)]
            if adv_eps &gt; 0:                      # 对抗训练：把 FGSM 样本一起喂进去
                batch.append((fgsm(w, b, x, y, adv_eps), y))
            for xx, yy in batch:
                g = predict(w, b, xx) - yy       # 交叉熵对 logit 的梯度
                w = [wi - lr * g * xi for wi, xi in zip(w, xx)]
                b -= lr * g
    return w, b

def fgsm(w, b, x, y, eps, only_add=False):
    """FGSM：x' = x + eps * sign(dLoss/dx)；线性模型的梯度是 (p - y) * w。"""
    g = predict(w, b, x) - y
    out = []
    for i, (wi, xi) in enumerate(zip(w, x)):
        if i in LOCKED:
            out.append(xi)
            continue
        step = eps * (1 if g * wi &gt; 0 else -1 if g * wi &lt; 0 else 0)
        if only_add and step &lt; 0:             # 约束：攻击者只能加内容，不能删恶意特征
            step = 0
        out.append(min(1.0, max(0.0, xi + step)))
    return out

def accuracy(w, b, data, eps=0.0, only_add=False):
    ok = 0
    for x, y in data:
        xx = fgsm(w, b, x, y, eps, only_add) if eps else x
        ok += (predict(w, b, xx) &gt;= 0.5) == (y == 1)
    return ok / len(data)

def evasion_rate(w, b, data, eps, only_add=False, src=None):
    """被正确识别的垃圾邮件里，扰动后被判为正常的比例；src 为替身模型时即迁移攻击。"""
    sw, sb = src if src else (w, b)
    spam = [(x, y) for x, y in data if y == 1 and predict(w, b, x) &gt;= 0.5]
    hit = sum(predict(w, b, fgsm(sw, sb, x, 1, eps, only_add)) &lt; 0.5 for x, _ in spam)
    return hit / max(1, len(spam))

if __name__ == "__main__":
    train_set, test_set = dataset(400), dataset(200)
    w, b = train(train_set)
    print("干净准确率", round(accuracy(w, b, test_set), 3))
    for eps in (0.2, 0.4, 0.6):
        print("eps", eps, "鲁棒准确率", round(accuracy(w, b, test_set, eps), 3),
              "逃逸率", round(evasion_rate(w, b, test_set, eps), 3),
              "只能加词的逃逸率", round(evasion_rate(w, b, test_set, eps, only_add=True), 3))
    # 黑盒迁移：攻击者只能查询目标模型的标签，用查询结果训练替身模型
    queries = [x for x, _ in dataset(300)]
    surrogate_data = [(x, 1 if predict(w, b, x) &gt;= 0.5 else 0) for x in queries]
    sw, sb = train(surrogate_data)
    print("迁移逃逸率 eps=0.6", round(evasion_rate(w, b, test_set, 0.6, src=(sw, sb)), 3))
    # 对抗训练后再测
    wr, br = train(train_set, adv_eps=0.5)
    print("对抗训练后 干净准确率", round(accuracy(wr, br, test_set), 3),
          "eps=0.4 鲁棒准确率", round(accuracy(wr, br, test_set, 0.4), 3),
          "eps=0.6 鲁棒准确率", round(accuracy(wr, br, test_set, 0.6), 3))
    share = lambda ww: sum(abs(ww[i]) for i in LOCKED) / sum(abs(v) for v in ww)
    print("锁定特征权重占比 训练前", round(share(w), 2), "对抗训练后", round(share(wr), 2))</code></pre>
<p>运行：在 <code>labs</code> 目录下执行 <code>python s10_evasion.py</code>。</p>
<p><strong>预期结果</strong>（随机种子为 7 时的一次运行，换种子数字会变，趋势不变）：</p>
<pre>干净准确率 0.955
eps 0.2 鲁棒准确率 0.895 逃逸率 0.066 只能加词的逃逸率 0.022
eps 0.4 鲁棒准确率 0.645 逃逸率 0.319 只能加词的逃逸率 0.121
eps 0.6 鲁棒准确率 0.005 逃逸率 0.989 只能加词的逃逸率 0.352
迁移逃逸率 eps=0.6 0.989
对抗训练后 干净准确率 0.9 eps=0.4 鲁棒准确率 0.78 eps=0.6 鲁棒准确率 0.695
锁定特征权重占比 训练前 0.17 对抗训练后 0.5</pre>
<p><strong>怎样读结果</strong>：</p>
<ul><li>ε 增大后鲁棒准确率迅速下降：只报干净准确率会严重高估模型。</li><li>“只能加词”的逃逸率明显更低：威胁模型决定攻击上限，攻击者不能删掉恶意本身，这是防守方可以利用的约束。</li><li>替身模型只用查询结果训练，造出的样本同样有效：判定外露的代价。</li><li>对抗训练后鲁棒准确率上升、干净准确率下降，锁定特征权重占比上升。</li><li>对线性模型，FGSM 一步就是 L∞ 约束下的最优攻击；对神经网络，评估要用多步 PGD。</li></ul>
<p><strong>扩展练习</strong>：</p>
<ol><li>把 <code>LOCKED</code> 改为空集合，重跑对抗训练，观察鲁棒准确率还能提升多少。用两句话解释“特征设计比训练技巧更重要”。</li><li>写一个 10 步、每步 ε/5 的 <code>pgd()</code>，验证它在线性模型上与 FGSM 结果一致。</li></ol>
<p><strong>过关标准</strong>：交一张表，列出三个 ε 下对抗训练前后的鲁棒准确率、两种威胁模型的逃逸率、迁移逃逸率；用三句话说明你会给企业的哪个检测模型定义什么威胁模型。钓鱼检测的完整对抗测试见 <a href="#p07">P07</a>。</p>`,

/* 9 */ `<h3>案例 1：Cylance AI 恶意软件检测被通用绕过（2019）</h3>
<ul><li><strong>时间与来源</strong>：2019 年 7 月，Skylight Cyber 发布博文《Cylance, I Kill You!》（<a href="https://skylightcyber.com/2019/07/18/cylance-i-kill-you/" target="_blank" rel="noopener">原文</a>）。MITRE ATLAS 收录为案例 <a href="https://atlas.mitre.org/studies/AML.CS0003" target="_blank" rel="noopener">AML.CS0003</a>。</li><li><strong>发生了什么</strong>：研究者从公开演讲和专利了解检测器，开启详细日志后看到信誉评分和模型集成细节，发现一个次级模型的正面判定可以覆盖主模型。他们把良性文件的特征融合进恶意文件，得到追加到文件后即可绕过检测的通用方法。</li><li><strong>根因与教训</strong>：覆盖逻辑让攻击者只需骗过较弱的模型；详细日志就是攻击者的情报。</li><li><strong>对应控制</strong>：<code>AE-C2</code>、<code>AE-C4</code>、<code>AE-C6</code>。</li></ul>
<h3>案例 2：ProofPoint 邮件防护被替身模型绕过（CVE-2019-20634）</h3>
<ul><li><strong>时间与来源</strong>：2019 年 DerbyCon 大会演讲，代码库名为 Proof Pudding，编号 CVE-2019-20634。ATLAS 案例 <a href="https://atlas.mitre.org/studies/AML.CS0008" target="_blank" rel="noopener">AML.CS0008</a>。</li><li><strong>发生了什么</strong>：研究者发现该邮件防护系统把模型分数留在了邮件头里。他们发送大量邮件收集分数，用这些数据训练出一个离线的替身模型，从替身模型中找出能让分数变好的词，最终构造出被真实系统判为低风险的恶意邮件。</li><li><strong>根因与教训</strong>：输出外露让黑盒攻击变成“有标签的离线训练”，本章开场就是这个模式。</li><li><strong>对应控制</strong>：<code>AE-C2</code>、<code>AE-C3</code>。</li></ul>
<h3>案例 3：真实攻击者对钓鱼网页视觉检测的规避（2022）</h3>
<ul><li><strong>时间与来源</strong>：论文《“Real Attackers Don't Compute Gradients”》（<a href="https://arxiv.org/abs/2212.14315" target="_blank" rel="noopener">arXiv 2212.14315</a>），ATLAS 案例 <a href="https://atlas.mitre.org/studies/AML.CS0032" target="_blank" rel="noopener">AML.CS0032</a>，报告方为 Norton Research Group。</li><li><strong>发生了什么</strong>：商用钓鱼网页检测系统由多个图像分类器组成。日志中的对抗样本用改公司名样式、模糊、裁剪 logo 等廉价手法规避了视觉相似度模型，但系统的其他组件仍识别出了这些钓鱼网站。</li><li><strong>根因与教训</strong>：单个视觉模型对廉价变换不鲁棒；多信号融合让骗过一个模型不等于骗过系统。</li><li><strong>对应控制</strong>：<code>AE-C4</code>、<code>AE-C5</code>、<code>AE-C6</code>（廉价变换清单）。</li></ul>
<p>补充：ATLAS 案例 <a href="https://atlas.mitre.org/studies/AML.CS0000" target="_blank" rel="noopener">AML.CS0000</a> 记录了 Palo Alto Networks 研究团队的自测：用相似数据训练替身模型，删除 C&amp;C 通信用不到的 HTTP 头字段构造样本，反复查询直到绕过自家检测模型。防守方自己做这件事（<code>AE-C6</code>），是发现弱点最便宜的方式。</p>`,

/* 10 */ tbl(['编号', '检查项', '怎样验证', '通过标准'], [
  ['AE-1', '做安全决策的模型都在清单里并有威胁模型', '查清单与文档', '高风险模型写明知识、访问、可控特征、改动上限'],
  ['AE-2', '对外不暴露分数和详细原因', '抓包；查邮件头、错误响应、客户端日志', '暴露点为 0'],
  ['AE-3', '推理接口按身份限速和配额', '用测试账号压测', '超限被拒并有日志'],
  ['AE-4', '近似样本反复试探会告警', '测试环境发一批细微变体', 'SOC 按时收到告警'],
  ['AE-5', '高风险放行不由单一模型决定', '审查决策逻辑与所有覆盖路径', '每条放行路径至少一个难改信号'],
  ['AE-6', '鲁棒性报告含曲线、自适应攻击、廉价变换', '查最近一期报告', '覆盖五条要点，无梯度遮蔽征兆'],
  ['AE-7', '鲁棒性纳入上线门禁', '查 CI 与门禁配置', '低于阈值不能发布'],
  ['AE-8', '规避类漏报回流', '抽查一季度漏报工单', '规避样本已入库并有版本'],
]),

/* 11 */ tbl(['术语', '英文', '定义'], [
  ['对抗样本', 'Adversarial Example', '经过有意修改、让模型给出攻击者想要的错误结果的输入'],
  ['逃逸攻击', 'Evasion Attack', '在推理阶段用对抗样本绕过检测或分类'],
  ['快速梯度符号法', 'Fast Gradient Sign Method（FGSM）', '沿损失梯度的符号方向，每一维走 ε 的一步攻击'],
  ['投影梯度下降', 'Projected Gradient Descent（PGD）', '多步迭代的梯度攻击，每步后投影回允许的扰动范围'],
  ['迁移性', 'Transferability', '在一个模型上造的对抗样本对另一个模型同样有效的现象'],
  ['替身模型', 'Surrogate Model', '攻击者用查询结果训练、近似目标的模型'],
  ['对抗训练', 'Adversarial Training', '训练时加入对抗样本，提高模型在给定威胁模型下的鲁棒性'],
  ['鲁棒准确率', 'Robust Accuracy', '在给定攻击和扰动上限下，模型仍判对的样本比例'],
  ['梯度遮蔽', 'Gradient Masking / Obfuscated Gradients', '防御让梯度不可用而非真正鲁棒，换攻击方法即被攻破'],
]),

/* 12 */ `<ol><li>开场的邮件网关，如果只能做一项改动来提高攻击者的成本，你选输出最小化、限速，还是对抗训练？说出理由，并说明这项改动挡不住哪种攻击。</li><li>你的团队报告说“加了一个预处理后，白盒攻击成功率从 90% 降到 3%”。你会追问哪三个问题来判断这是真鲁棒还是梯度遮蔽？</li><li>用大模型判断钓鱼邮件，和用传统分类器相比，攻击者的规避手法会有什么不同？两者的防御有哪些可以共用？</li></ol>`,
];
