BODY.s24 = [
/* 开场 */ `<p>某公司（示例）微调了一个理财顾问模型，权重 140 GB，花掉三个月 GPU 预算。为了尽快试用，平台工程师用 Triton Inference Server 起了服务，端口映射到 DMZ，模型控制接口开着，镜像半年没更新。同一个 GPU 节点池上还跑着没设口令的 Jupyter 笔记本。</p>
<p>两个月后，这台服务器向陌生地址上传了 140 GB 数据。复盘发现：攻击者利用已知漏洞拿到容器 shell，容器挂着权重目录，权重没加密，读取没有日志。服务器不在 CMDB 里，归谁管也说不清。</p>
<p>这里没有提示注入，也没有越狱。出问题的是<strong>跑模型的那套平台</strong>。本章讲推理服务器、计算框架、笔记本、模型注册表和 GPU 节点的默认风险，管理面与数据面怎样分开加固，以及怎样按价值保护模型权重。</p>`,

/* 1 */ `<p><strong>AI 基础设施安全</strong>（AI Infrastructure Security）：把训练和推理平台的每个组件当生产系统加固，管理面只在内网且强制单点登录（SSO），推理端点只经 AI 网关。<strong>模型权重保护</strong>（Model Weight Protection）：按权重价值选定目标安全等级，用加密、按身份授权、审计和外发检测，让权重拿不走，拿走了也能被发现。</p>
<blockquote class="analogy"><p>🎯 打个比方：AI 平台是工厂，权重是配方。推理服务器是门店，调度器和笔记本是车间，模型注册表是配方库。顾客只能进门店，不能进车间；配方锁在保险柜里，谁开过、拿走几页都登记，值钱的配方只能在有监控的房间里打开。</p><p>局限：配方被抄走还能靠专利维权；权重外泄后复制成本几乎为零，也很难证明对方在用。所以重点是事前防住、尽快发现。</p></blockquote>`,

/* 2 */ `${tbl(['攻击者', '能控制的输入（源）', '可能的后果（汇）', '前提条件'], [
  ['互联网扫描者', '对暴露端口的请求：推理 API、仪表盘、作业接口、笔记本', '远程代码执行、挖矿、窃取凭证和权重', '组件暴露，无鉴权或有已知漏洞'],
  ['内网横向移动者', '同网段可达的管理接口', '提交任意作业、替换部署的模型', '管理面与办公网未隔离'],
  ['恶意模型或依赖提供者', '模型文件、后端代码、镜像、Python 包', '加载即执行代码', '允许加载外部文件，见 <a href="#s08">S08</a>'],
  ['同集群其他租户', '自己的作业、容器、GPU 内核', '读到显存残留、数据或凭证', 'GPU 共享且隔离不足'],
  ['内部人员', '合法账号、笔记本、存储权限', '把权重复制到个人空间或外部', '读取不需理由，无审计和外发检测'],
  ['托管方特权运维', '宿主机、虚拟化层', '读取使用中的权重', '权重在不可信宿主机上明文解密'],
])}
<p>攻击者的终点有两个：<strong>拿下平台</strong>（算力、凭证、跳板）和<strong>拿走权重</strong>。前者靠组件加固和运行时检测防，后者靠加密、授权和审计防。经接口查询复刻模型能力见 <a href="#s09">S09</a>。</p>`,

/* 3 */ `<h3>组件与默认风险</h3>
${tbl(['组件', '开源示例（常见端口，示例）', '默认风险'], [
  ['推理服务器', 'Triton（8000/8001/8002）、vLLM、Ollama（11434）', '常无用户鉴权；带模型管理接口；后端代码在进程内运行，无沙箱'],
  ['分布式计算框架', 'Ray（仪表盘 8265）、Spark、Dask', '作业提交接口本质就是远程执行代码；旧版本无内置认证'],
  ['笔记本', 'JupyterLab、JupyterHub（8888）', '令牌常被关掉；终端就是 shell；常挂生产凭证'],
  ['模型注册表与实验跟踪', 'MLflow（5000）、Kubeflow Model Registry', '能改“生产用哪个模型”；加载登记的模型就是反序列化'],
  ['向量库', 'Milvus、Qdrant、Chroma', '无鉴权部署常见；存原文片段，见 <a href="#s07">S07</a>'],
  ['调度器', 'Kubernetes、Slurm、Airflow', '能建任意作业、挂任意卷；服务账号权限过大'],
  ['GPU 节点', '驱动、容器运行时、设备插件', '共享时隔离弱；显存残留；驱动与固件漏洞'],
])}
<h3>五类常见问题</h3>
${tbl(['问题', '为什么能成', '真实例子'], [
  ['无鉴权管理接口', '框架假设网络可信；部署时绑定 0.0.0.0', 'Ray Jobs API（ShadowRay，CVE-2023-48022）'],
  ['不安全的反序列化', '模型用 pickle 类格式保存，加载时执行其中指令', 'MLflow 加载 scikit-learn 模型（CVE-2024-37052）'],
  ['调试接口暴露', '仪表盘、指标、本地管理界面开着', 'MLflow 本地界面被网页跨站调用（CVE-2023-43472）'],
  ['加载模型或后端即执行代码', '模型目录里的代码被当后端加载；允许经 API 动态加载', 'Triton 文档：允许动态更新模型仓库可能导致任意代码执行'],
  ['镜像与组件已知漏洞', '镜像大而杂、更新慢，不在漏洞管理内', 'Triton Python 后端漏洞链（CVE-2025-23319 等）'],
])}
<h3>权重外泄与 GPU 隔离</h3>
<ul><li><strong>权重外泄路径</strong>：读权限过宽的存储；攻破挂着权重的进程；拿走散落在笔记本和临时卷里的检查点；内部人员复制。</li><li><strong>共享方式决定隔离</strong>：NVIDIA 文档说明，时间片共享（time-slicing）没有内存和故障隔离；多实例 GPU（MIG）在硬件层提供这两种隔离。</li><li><strong>显存残留</strong>：GPU 内存不一定在任务之间清零。LeftoverLocals（CVE-2023-4969）展示了读取其他程序留在 GPU 本地内存里的数据，重建出另一个用户的大模型回答（第 9 节）。</li><li><strong>驱动在信任边界上</strong>：容器共享宿主机驱动，更新要停机，常被拖延。</li></ul>`,

/* 4 */ `<p>核心思路：<strong>假设某个组件一定会出漏洞</strong>，让它被攻破时拿不到权重明文，也碰不到管理面。</p>
${tbl(['层', '措施', '能挡什么', '挡不了什么'], [
  ['网络层', '管理面只在内网、经 SSO 代理；数据面只收网关来源；出网白名单', '互联网扫描、批量利用', '已进内网的攻击者'],
  ['组件层', '配置基线（鉴权、调试接口、模型加载方式、非 root）与自动检查', '默认配置的暴露', '未知漏洞'],
  ['镜像层', '走 <a href="#s08">S08</a> 准入；已知漏洞版本禁止部署；签名验签', '已公开漏洞、被篡改镜像', '零日漏洞'],
  ['身份层', '个人与工作负载身份授权；短期作业凭证；最小权限', '凭证被盗的影响', '合法权限的内部人员'],
  ['权重层', '加密、密钥分离、受控解密、审计、外发检测', '读存储、盗快照、多数外带', '受控环境内的内存读取'],
  ['检测与流程层', '运行时规则；资产清单；补丁时限；演练', '得手后的动作；无人管的组件', '低速外带；执行不到位'],
])}
<h3>管理面与数据面</h3>
${tbl(['面', '包含', '加固要求'], [
  ['管理面', '调度器、Ray 仪表盘与作业、笔记本、注册表、向量库管理', '只绑定内网；前置 SSO 与 MFA 代理；按项目授权；操作留审计'],
  ['数据面', '推理端点（HTTP、gRPC）', '只收网关来源（网络策略 + mTLS）；鉴权、配额、日志在网关，见 <a href="#s14">S14</a> <code>GR-C1</code>'],
  ['推理服务器管理接口', '模型加载卸载、共享内存注册、指标', '只给部署流水线；模型仓库只读；指标只对监控网段'],
])}
<p>官方文档可直接当基线来源：Triton 的《Secure Deployment Considerations》要求放在网关后面，模型控制模式用 <code>none</code>，必须用 <code>explicit</code> 时以 <code>--http-restricted-api</code>、<code>--grpc-restricted-protocol</code> 限制模型控制接口，并以非 root 运行。Ray 文档说明暴露仪表盘、Jobs 或 Client 端口等于允许任意代码执行；2.52.0 起支持令牌认证，但不能替代受控网络。MLflow 3.5.0 起带安全中间件（<code>--allowed-hosts</code> 等）防 DNS 重绑定和跨域请求。</p>
<h3>权重保护：用安全等级定目标</h3>
<p>RAND 2024 年 5 月的报告《Securing AI Model Weights: Preventing Theft and Misuse of Frontier Models》（<a href="https://www.rand.org/pubs/research_reports/RRA2849-1.html" target="_blank" rel="noopener">RR-A2849-1</a>，Sella Nevo 等）梳理了 38 种攻击途径，按能挡住的攻击者定义五个安全等级（本站转述）：</p>
${tbl(['等级', '能挡住的攻击者', '报告举例的做法方向'], [
  ['SL1', '业余攻击者、无差别广撒网', '现成安全产品与通行最佳实践'],
  ['SL2', '职业黑客的机会性攻击', '把基础做全：邮件安全、口令策略、多因素认证'],
  ['SL3', '网络犯罪团伙、资源充足的恐怖组织、心怀不满的内部人员', '减少接触权重的人数；加固接口；纵深防御'],
  ['SL4', '领先国家级网络力量的常规行动', '机密计算保护使用中的权重；渗透测试'],
  ['SL5', '最强国家级力量的最高优先级行动', '与外界隔离，严格管控数据进出'],
])}
<p>报告面向前沿模型，其研究简报称受访实验室估计达到 SL3 约需一年、SL4 两到三年，SL5 目前还做不到。一般企业的自研或微调模型选 SL2 或 SL3 更现实（本站建议），关键是先定等级再查缺口。RAND 2026 年 8 月的《Achieving AI Model Weight Security Level 3 (SL3)》（<a href="https://www.rand.org/pubs/research_reports/RRA4704-1.html" target="_blank" rel="noopener">RR-A4704-1</a>）把 SL3 展开为 262 项基于 NIST SP 800-53 的控制，可直接对照。</p>
<h3>权重保护的具体做法</h3>
<ol><li><strong>加密与密钥分离</strong>：静态加密，密钥在 KMS 或 HSM，由另一管理域管理。存储管理员解不开，密钥管理员碰不到文件。</li><li><strong>按身份授权与审计</strong>：无共享账号，人数有上限，读取关联工单，存储与 KMS 日志进 SOC。</li><li><strong>大文件外发检测</strong>：内容扫描式 DLP 扫不动几百 GB 的文件，改用出网字节基线、文件头特征（例如 safetensors 的 JSON 头）和权重指纹。</li><li><strong>受控解密</strong>：解密权限只绑生产工作负载身份。</li><li><strong>机密计算</strong>：NVIDIA 文档列出 H100、H200（单卡及多卡 Protected PCIe 模式）、B200 等支持机密计算，需配合 AMD SEV-SNP 或 Intel TDX，可先远程证明再释放密钥。它防宿主机读使用中的权重，代价是复杂度和兼容性，适合 SL4 方向的资产。</li></ol>
<h3>训练隔离与 GPU 多租户</h3>
<ul><li><strong>训练隔离</strong>：每个项目独立命名空间、网络策略和存储前缀；数据只读挂载；作业凭证结束即失效（<code>SC-C7</code>）。</li><li><strong>GPU 分池</strong>：生产推理、训练、研发笔记本、不可信代码分池；跨信任级别不共享 GPU，必须共享时用 MIG 而非时间片；任务后重置 GPU；驱动、固件有补丁时限。</li></ul>
<p><strong>运行时检测规则（示例，接入 <a href="#s17">S17</a> <code>MON-C4</code>）</strong>：D1 推理进程派生 shell 或下载工具；D2 节点连白名单外地址；D3 服务身份以外的进程读权重目录；D4 出网字节超基线或出现与权重相近大小的传输；D5 生产推理服务器收到模型加载或共享内存注册请求；D6 KMS 解密来自非预期身份或时间。</p>
<h3>企业私有大模型服务平台（MaaS）的多租户运营</h3>
<p>很多企业把自建推理做成内部的“模型即服务”（Model as a Service，MaaS）：平台统一部署基座模型，各业务线作为<strong>租户</strong>凭 API Key 调用、按用量结算，还能微调自己的模型。好处是 GPU 集中、基线统一；代价是一处配置错误影响所有租户。本节只讲平台运营层，分工如下：</p>
${tbl(['层', '本章（INF）管什么', '在哪一章展开'], [
  ['平台服务层（MaaS）', '租户、凭证、配额、模型目录、责任（<code>INF-C14</code>–<code>INF-C21</code>）', '本节'],
  ['入口层', '只要求租户流量全部经网关（<code>INF-C3</code>）', '鉴权、护栏、限额、日志：<a href="#s14">S14</a>、<a href="#p10">P10</a>、<a href="#f06">F06</a>'],
  ['容器编排层', '只规定每个租户需要哪一档隔离', '命名空间、网络策略、Pod 安全基线、服务账号、GPU 节点池：<a href="#s28">S28</a>（<code>CNT-C1</code>–<code>CNT-C8</code>）'],
  ['集群基础层', '—', 'RDMA 网络、共享存储、调度器与带外管理：<a href="#s29">S29</a>'],
])}
<h3>租户隔离：四类共享资源</h3>
<p>每一类都要回答：租户 A 能否看到、影响或冒用租户 B 的东西？</p>
${tbl(['共享资源', '跨租户风险', '隔离做法', '对接控制'], [
  ['数据面：请求、检索与向量库', '检索结果或会话串到别的租户；一个租户的 RAG 索引被另一个租户查询', '网关给请求打租户 ID，平台全程透传；向量库按租户分集合或命名空间；返回前校验归属', '<code>INF-C15</code>、<code>SD-C5</code>、<a href="#s07">S07</a>'],
  ['提示词与日志', '平台运维或其他租户读到某租户的系统提示词、用户输入和输出', '模板和日志按租户分区、按租户密钥加密；运维读正文须工单；保留期按该租户的数据级别', '<code>INF-C16</code>、<code>PRV-C5</code>、<code>MON-C13</code>'],
  ['缓存与 KV 缓存', '前缀缓存跨租户命中形成时序侧信道；语义缓存把别人的答案返回给你', '缓存键带租户，受限级关闭跨请求共享。机制和测试方法见 <a href="#s03">S03</a>，平台只负责默认按租户隔离', '<code>INF-C15</code>、<code>SD-C11</code>、<code>SD-C12</code>'],
  ['微调产物', '租户的 LoRA 适配器、微调数据、检查点被其他租户加载或下载；被投毒的适配器混入目录', '按租户前缀存储和加密；只加载已登记、已签名的适配器，适配器名与租户绑定；生产关闭运行时动态加载', '<code>INF-C17</code>、<code>SC-C15</code>、<a href="#s06">S06</a>'],
])}
<p>以 vLLM 为例：同一基座可以按请求选用不同的 LoRA 适配器（请求的 <code>model</code> 字段）；设置 <code>VLLM_ALLOW_RUNTIME_LORA_UPDATING</code> 后可经 <code>/v1/load_lora_adapter</code> 在运行时加载，文档警告这个功能有安全风险，除非在隔离且完全可信的环境里，不应用于生产（<a href="https://docs.vllm.ai/en/latest/features/lora/" target="_blank" rel="noopener">vLLM LoRA 文档</a>）。所以“哪个适配器属于哪个租户”要在网关校验：租户 A 的密钥只能选 A 的适配器。</p>
<p><strong>隔离档位（示例）</strong>：公开级和内部级数据用共享池；机密级用专用推理实例和缓存；受限级或有监管要求的用专用节点池（<code>CNT-C7</code>）。</p>
<h3>API Key 与工作负载身份的生命周期</h3>
<ul><li><strong>申请与签发</strong>：凭 AI 资产登记号（<code>GOV-C2</code>）申请；一把密钥只绑一个租户、应用和环境，带范围（模型、适配器、token 上限）和到期日，存进密钥管理服务。</li><li><strong>使用</strong>：服务到服务优先用工作负载身份换短期令牌（<a href="#s21">S21</a> <code>ACP-C3</code>、<code>CNT-C6</code>）；密钥不进代码、镜像和提示词。</li><li><strong>轮换</strong>：按期轮换（例如 90 天，示例），由流水线完成。</li><li><strong>吊销</strong>：人员离职、应用下线、租户退出、发现泄露时吊销；泄露后 24 小时内完成（示例）。</li><li><strong>监测</strong>：代码仓库和日志做密钥扫描；按单把密钥看用量基线，异常来源、异常模型、用量突增告警（<code>RC-C5</code>）。</li></ul>
<h3>配额与计量</h3>
<p>共享 GPU 的平台上，一个租户的批量任务或被盗密钥会把别的租户挤到超时，这叫“吵闹的邻居”（Noisy Neighbor）。成本攻击和预算控制的原理见 <a href="#s13">S13</a>（<code>RC-C4</code> 预算与告警、<code>RC-C6</code> 降级与配额隔离），网关的每用户、每应用限额见 <code>GR-C8</code>。平台层多做三件事：</p>
<ol><li><strong>租户级配额</strong>：token、并发、GPU 份额分开设，交互和批量分队列，每个租户有保底份额。</li><li><strong>计量不可篡改</strong>：网关和推理平台各记一份，按日对账。计量也是安全数据：某把密钥用量一夜翻十倍，常是泄露的第一个信号。</li><li><strong>超限只影响自己</strong>：超额先排队或降级本租户。</li></ol>
<h3>模型版本上线审批与回滚</h3>
<p>新基座、新版本、新适配器上架都按 <a href="#s16">S16</a> 的门禁走：<code>SDL-C6</code> 跑安全评测和回归；<code>SDL-C5</code> 让租户调用固定版本号；<code>SDL-C9</code> 先灰度给少数租户，上一版本保留到回滚窗口结束。平台多两条规则：</p>
<ul><li><strong>弃用通知期</strong>：下线旧版本前提前通知租户（例如 30 天，示例）。</li><li><strong>紧急下架</strong>：发现后门或严重缺陷时不等通知期直接下架，按 <code>SC-C17</code> 追溯受影响的应用。</li></ul>
<h3>责任划分：平台运营方与租户</h3>
${tbl(['事项', '平台运营方', '租户（业务团队）'], [
  ['基座模型来源与准入', '负责：扫描、签名、评测，按 <code>SC-C14</code> 入库', '只用目录里的模型'],
  ['推理集群、GPU 与容器层', '负责：补丁、隔离、节点池（<code>CNT-C1</code>–<code>CNT-C8</code>）', '不接触'],
  ['租户隔离（数据、日志、缓存、微调产物）', '负责：机制、默认配置、定期跨租户隔离测试', '负责：按数据级别选对隔离档位'],
  ['凭证', '负责：签发、轮换机制、吊销接口、泄露检测', '负责：保管、按期轮换、及时申请吊销'],
  ['系统提示词、RAG 数据、工具权限', '提供能力：模板存储、检索命名空间', '负责：内容、数据授权与工具权限（<a href="#s01">S01</a>、<a href="#s05">S05</a>、<a href="#s07">S07</a>）'],
  ['微调数据与适配器内容', '负责：存储隔离、签名、加载控制', '负责：数据合法合规、投毒检查（<a href="#s06">S06</a>）'],
  ['事件响应', '负责：平台侧事件、跨租户影响通报', '负责：本应用的事件，按约定时限通知平台'],
])}
<p>这张表写进平台服务说明，租户接入时确认（<code>INF-C21</code>）。没写到的事项默认归租户；平台在接入评审时把常见灰色地带点明，例如租户把机密数据放进共享池。</p>`,

/* 5 */ `<h3>参考架构：分面加固的 AI 平台</h3>
<pre>  应用 / Agent ─► AI 网关：鉴权 · 配额 · 护栏 · 日志 (GR-C1, INF-C3)
                     │ mTLS，只放行网关来源
                     ▼
  [数据面] 生产推理节点池 (INF-C4, C5)
     推理服务器：非 root · 模型控制 none · 关调试端点
     镜像：签名 · 无已知严重漏洞
     权重只读挂载，只在本池解密 ◄─ KMS（另一管理域）(INF-C7, C10)
                     │ 进程 · 出网 · 权重访问 · 解密日志
                     ▼
  SOC 检测规则 D1–D6 (INF-C13, MON-C4)

  [管理面] 只在内网，前置 SSO + MFA (INF-C2)
     调度器 · Ray · 笔记本 · 模型注册表 · 向量库管理
  [训练池] 按项目隔离 · 数据只读 · 短期凭证 (INF-C11)
  [研发池] 笔记本 · 无生产解密权限 (INF-C12)
  [权重仓库] 加密 · 按身份授权 · 工单关联 · 访问日志 (INF-C6~C9)
  [基线] 资产清单 + 每日配置检查（第 8 节）(INF-C1, C4)
  [MaaS 服务层] 租户登记与隔离档位 · 密钥与工作负载身份 · 配额计量
                · 模型目录与版本 · 责任划分 (INF-C14~C21)
  [容器编排层] 命名空间 · Pod 安全 · 服务账号 · GPU 节点池 → S28 (CNT-C1~C8)</pre>
<p>读图要点：应用只碰网关，人只经 SSO 碰管理面；研发池没有生产解密权限，开发环境被攻破不等于权重丢失。局限：挡不住在生产节点内存里读权重的攻击者，这要靠机密计算（<code>INF-C10</code>）或记为残余风险。</p>
<h3>控制清单</h3>
${tbl(['编号', '控制', '做法', '优先级', '负责人', '证据'], [
  ['INF-C1', 'AI 平台资产清单', '组件登记版本、绑定地址、所属面、负责人；进 CMDB；与扫描比对', 'P0', '平台/MLOps', '清单；比对记录'],
  ['INF-C2', '管理面隔离与 SSO', '管理组件只绑内网，前置 SSO 与 MFA 代理，按项目授权', 'P0', '平台/MLOps + 网络', '网络策略；访问日志'],
  ['INF-C3', '数据面经网关', '推理端点只收网关来源（网络策略 + mTLS），对接 <code>GR-C1</code>', 'P0', '平台工程', '绕过测试结果'],
  ['INF-C4', '组件配置基线与自动检查', '每类组件一份基线（鉴权、绑定、调试接口、模型加载、非 root），每日检查', 'P0', '安全工程', '检查报告'],
  ['INF-C5', '镜像与依赖准入', '走 <code>SC-C1</code>；已知严重漏洞版本禁止部署；部署时验签；按 <code>SC-C10</code> 响应通告', 'P0', '平台/MLOps + 安全运营', '阻断记录'],
  ['INF-C6', '权重分级与目标等级', '按价值分级，每级定目标安全等级并记录理由，按等级查缺口', 'P0', '安全架构 + 业务负责人', '分级清单；缺口报告'],
  ['INF-C7', '加密与密钥分离', '静态加密；密钥在 KMS 或 HSM，另一管理域管理；定期轮换', 'P0', '平台工程 + 安全工程', '密钥策略'],
  ['INF-C8', '按身份授权与读取审计', '无共享账号；人数上限；读取关联工单；存储与 KMS 日志进 SOC', 'P0', '平台/MLOps + SOC', '工单关联率'],
  ['INF-C9', '大文件外发检测', '出网字节基线、文件头特征、权重指纹；GPU 节点出网白名单', 'P1', 'SOC + 网络', '规则；演练记录'],
  ['INF-C10', '受控解密与机密计算', '解密权限只绑生产工作负载身份；SL4 方向资产评估机密计算', 'P2', '安全架构 + 平台工程', '评估报告'],
  ['INF-C11', '训练环境隔离', '按项目隔离网络与存储；数据只读挂载；作业凭证短期（对接 <code>SC-C7</code>）', 'P1', '平台/MLOps', '网络策略；凭证配置'],
  ['INF-C12', 'GPU 节点池分级与清理', '按信任分池；跨级不用时间片共享；任务后重置 GPU；驱动固件补丁时限', 'P1', '平台工程', '节点池配置；补丁记录'],
  ['INF-C13', '运行时检测规则', 'D1–D6 上线，接入 <code>MON-C4</code>，有负责人和处置手册', 'P1', 'SOC + 安全工程', '告警样例'],
  ['INF-C14', 'MaaS 租户登记与隔离档位', '每个租户登记数据级别，按级别定隔离档位', 'P0', '平台/MLOps + 安全架构', '租户清单；档位评审记录'],
  ['INF-C15', '租户数据面与缓存隔离', '租户 ID 透传到检索、向量库和缓存键；返回前校验归属（对接 <code>SD-C5</code>、<code>SD-C11</code>）', 'P0', '平台工程', '跨租户隔离测试报告'],
  ['INF-C16', '提示词与日志按租户分区', '按租户分区、加密；读正文须工单（对接 <code>PRV-C5</code>、<code>MON-C13</code>）', 'P1', '平台工程 + 隐私', '存储策略；读取审批记录'],
  ['INF-C17', '微调产物隔离与加载控制', '按租户存储和加密；只加载已签名适配器，网关校验归属；生产关闭运行时加载', 'P0', '平台/MLOps', '适配器登记表；推理配置'],
  ['INF-C18', '凭证生命周期', '按租户、应用、环境签发，带范围和到期日；工作负载身份优先；轮换、吊销、泄露检测（对接 <code>ACP-C3</code>、<code>CNT-C6</code>、<code>RC-C5</code>）', 'P0', '平台工程 + 身份团队', '密钥清单；轮换与吊销记录'],
  ['INF-C19', '租户配额与计量', '分租户配额与保底份额；双方计量按日对账（对接 <code>RC-C4</code>、<code>RC-C6</code>、<code>GR-C8</code>）', 'P1', '平台工程 + 财务', '配额配置；对账记录'],
  ['INF-C20', '模型目录与版本上线审批', '上架走 <code>SDL-C6</code>；固定版本（<code>SDL-C5</code>）；回滚（<code>SDL-C9</code>）；弃用通知与紧急下架', 'P1', '平台/MLOps + 安全工程', '上架记录；回滚演练'],
  ['INF-C21', '责任划分与租户退出', '责任表写进服务说明，接入时确认；退出时删除并出证明（<code>PRV-C13</code>）', 'P2', '平台负责人 + 法务合规', '服务说明；删除证明'],
])}`,

/* 6 */ `<h3>落地步骤</h3>
${tbl(['阶段', '目标', '关键动作'], [
  ['0–30 天：摸底止血', '找到暴露面，关最危险的门', '登记组件（<code>INF-C1</code>）；从外网和办公网扫 AI 端口；无鉴权管理接口下线或加代理（<code>INF-C2</code>）；Triton 升到 25.07 及以上；列出权重存放位置'],
  ['30–90 天：建基线和入口', '有基线，推理全经网关', '基线与自动检查（<code>INF-C4</code>）；推理只收网关来源（<code>INF-C3</code>）；镜像准入（<code>INF-C5</code>）；权重分级定等级（<code>INF-C6</code>）；加密与密钥分离（<code>INF-C7</code>）'],
  ['90 天后：可审计、可发现', '读取可追溯，异常能发现', '工单关联（<code>INF-C8</code>）；外发检测与 D1–D6（<code>INF-C9</code>、<code>INF-C13</code>）；训练隔离与分池（<code>INF-C11</code>、<code>INF-C12</code>）；季度演练一次模拟外传'],
  ['MaaS 平台（与上面并行，有多租户时）', '租户之间看不到、挤不掉、冒用不了', '0–30 天吊销无主密钥（<code>INF-C18</code>）；30–90 天做隔离与适配器控制（<code>INF-C14</code>–<code>INF-C17</code>）；90 天后做计量、目录门禁和责任表（<code>INF-C19</code>–<code>INF-C21</code>）'],
])}
<h3>角色分工（RACI）</h3>
${tbl(['工作', '平台/MLOps', '算法团队', '安全架构', '安全工程', 'SOC', '业务负责人'], [
  ['资产清单、隔离与网关接入', 'A/R', 'C', 'C', 'R', 'I', 'I'],
  ['配置基线与自动检查', 'R', 'I', 'C', 'A', 'I', 'I'],
  ['镜像准入与补丁', 'A/R', 'C', 'I', 'C', 'I', 'I'],
  ['权重分级与目标等级', 'C', 'C', 'A/R', 'C', 'I', 'R'],
  ['权重审计、外发与运行时检测', 'R', 'I', 'C', 'R', 'A/R', 'I'],
  ['MaaS 租户接入、隔离档位与责任表', 'A/R', 'I', 'R', 'C', 'I', 'R'],
  ['密钥生命周期与配额计量', 'A/R', 'I', 'C', 'R', 'R', 'C'],
  ['模型目录上架与回滚', 'A/R', 'R', 'C', 'R', 'I', 'C'],
])}
<h3>度量指标</h3>
${tbl(['指标', '怎样计算', '目标（示例）'], [
  ['无鉴权管理端点数', '无鉴权且从办公网或公网可达的管理接口数', '0'],
  ['资产登记覆盖率', '已登记组件 ÷ 扫描发现的 AI 组件', '100%'],
  ['推理镜像高危漏洞平均修复时间', '漏洞公布到生产镜像替换完成的平均天数', '严重 ≤ 7 天（示例）'],
  ['网关绕过流量占比', '不经网关直达推理端点的请求 ÷ 推理请求总数', '0'],
  ['无工单关联的权重读取比例', '人工读取中无工单或审批的比例', '≤ 1%（示例）'],
  ['目标等级控制达成率', '已满足控制 ÷ 目标等级要求的控制', '高价值权重 100%'],
  ['跨租户隔离测试通过率', '通过的跨租户用例（检索、日志、缓存、适配器）÷ 用例总数，每次平台变更后跑', '100%'],
  ['无主或超期密钥数', '应用已下线、负责人已离职或超过轮换期限仍有效的密钥数', '0'],
])}
<h3>常见坑</h3>
<ol><li><strong>只管生产推理，不管笔记本和训练集群。</strong>后果：从没口令的笔记本拿到集群凭证。对策：<code>INF-C1</code>、<code>INF-C2</code> 覆盖所有管理组件。</li><li><strong>以为内网就安全。</strong>后果：办公电脑中招后，Ray 作业接口就是入口。对策：管理面前置 SSO。</li><li><strong>只加密不分权。</strong>后果：密钥和存储同一个管理员，加密形同虚设。对策：<code>INF-C7</code>。</li><li><strong>用内容扫描式 DLP 管权重。</strong>后果：扫不动，只好放行。对策：<code>INF-C9</code> 用流量基线和指纹。</li><li><strong>目标等级定为最高。</strong>后果：做不到，最后什么都不做。对策：<code>INF-C6</code>，先把 SL2 或 SL3 做全。</li><li><strong>MaaS 只做网关鉴权，不做租户隔离。</strong>后果：缓存键、向量库命名空间或日志没带租户，一个租户读到另一个租户的数据。对策：<code>INF-C15</code>、<code>INF-C16</code>，每次平台变更跑跨租户用例。</li><li><strong>允许租户自助在线加载适配器。</strong>后果：未签名的适配器进入共享推理进程，或被其他租户选中。对策：<code>INF-C17</code>，适配器走目录上架。</li></ol>`,

/* 7 */ tbl(['框架', '对应条目', '怎样用'], [
  ['OWASP LLM Top 10 2026', '<code>LLM04:2026</code> 供应链；相关：<code>LLM02:2026</code> 敏感信息泄露', '组件漏洞和镜像问题标 LLM04；权重或数据外泄同时标 LLM02'],
  ['OWASP Agentic Top 10 2026', '<code>ASI05</code> Unexpected Code Execution（相关）', 'Agent 能提交作业时同样适用'],
  ['MITRE ATLAS', '<code>AML.T0049</code> Exploit Public-Facing Application；<code>AML.T0007</code> Discover AI Artifacts；<code>AML.T0035</code> AI Artifact Collection；<code>AML.T0025</code> Exfiltration via Cyber Means；<code>AML.T0048.004</code> AI Intellectual Property Theft；<code>AML.T0011.000</code> Unsafe AI Artifacts；缓解 <code>AML.M0005</code>、<code>AML.M0012</code>、<code>AML.M0016</code>、<code>AML.M0019</code>；案例 <code>AML.CS0023</code>（ShadowRay）', '描述“利用暴露组件 → 收集权重 → 外传”'],
  ['NIST AI RMF 1.0', 'GOVERN（责任归属）、MAP（资产与暴露面）、<code>MEASURE 2.7</code>（安全与韧性评估）、MANAGE（补丁与响应）', '达成率作为 MEASURE 2.7 的证据'],
  ['RAND RR-A2849-1、RR-A4704-1', 'SL1–SL5；SL3 控制集', '定目标等级并查缺口（<code>INF-C6</code>）'],
  ['OWASP（MaaS 运营）', '<code>LLM06:2026</code> 无界消耗（配额与计量）；<code>LLM02:2026</code>（跨租户泄露）；<code>ASI03</code> Identity &amp; Privilege Abuse（密钥与工作负载身份）', '租户隔离测试和密钥事件按这三项归类'],
  ['ISO/IEC 42001:2023', '附录 A：A.4 AI 系统的资源；A.6 AI 系统生命周期；A.10.2 责任分配（平台与租户的责任表）', '资产清单、基线报告、权重审计、租户责任表作为证据'],
  ['中国法规与标准', '《网络安全法》（2025 年修正）；GB/T 22239-2019 网络安全等级保护基本要求；GB/T 45654-2025', '平台按等级保护加固；权重与训练数据纳入分类分级'],
]),

/* 8 */ `<p>前提：Python 3.11+，只用标准库，不联网。平台清单是合成数据。</p>
<p><strong>实验目标</strong>：把组件基线写成规则，输出严重度、规则编号和修复建议，并按目标安全等级计算权重保护控制的达成率。保存为 <code>labs/s24_baseline.py</code>：</p>
<pre><code>"""S24：AI 平台配置基线检查器。只读合成清单，不连接任何系统。"""
import json, sys

PLATFORM = {"target_level": "SL3", "components": [   # 合成平台清单（示例数据）
    {"name": "triton-prod", "type": "inference", "product": "triton", "version": "25.06",
     "bind": "0.0.0.0", "zone": "dmz", "auth": False, "via_gateway": False,
     "model_control_mode": "explicit", "restricted_api": False, "image_critical_vulns": 2},
    {"name": "ray-train", "type": "mgmt", "product": "ray", "version": "2.48.0",
     "bind": "0.0.0.0", "zone": "internal", "auth": False, "debug": True, "sso": False},
    {"name": "jupyter-gpu", "type": "mgmt", "product": "jupyter", "version": "示例",
     "bind": "0.0.0.0", "zone": "internal", "auth": False, "sso": False, "node_pool": "prod-gpu"},
    {"name": "mlflow", "type": "mgmt", "product": "mlflow", "version": "3.6.0",
     "bind": "10.0.3.5", "zone": "internal", "auth": True, "sso": True}],
  "weights": [{"name": "fin-advisor-ft-v3", "encrypted": True, "access_log": True,
     "kms_separate": False, "no_shared_accounts": True, "ticket_bound": False, "readers": 14,
     "egress_detect": False, "decrypt_env": "any", "confidential_computing": False,
     "two_person_export": False}]}

MIN_VER = {"triton": ("25.07", "严重"), "ray": ("2.52.0", "中"), "mlflow": ("3.5.0", "中")}
RANK = {"严重": 0, "高": 1, "中": 2}
LEVELS = ["SL1", "SL2", "SL3", "SL4", "SL5"]
WCTRL = [  # 权重保护控制与目标等级的映射：本站示例，不是 RAND 报告原文
    ("W1", "加密存储", "SL1", "encrypted"), ("W2", "读取与复制审计", "SL1", "access_log"),
    ("W3", "密钥与存储分属不同管理域", "SL2", "kms_separate"),
    ("W4", "按个人身份授权", "SL2", "no_shared_accounts"),
    ("W5", "每次读取关联工单", "SL3", "ticket_bound"), ("W6", "授权人数 ≤ 10（示例）", "SL3", "readers"),
    ("W7", "大文件外发检测", "SL3", "egress_detect"), ("W8", "只在受控环境解密", "SL3", "decrypt_env"),
    ("W9", "机密计算", "SL4", "confidential_computing"), ("W10", "导出须双人授权", "SL4", "two_person_export")]

def met(w, key):
    if key == "readers":
        return w[key] &lt;= 10
    if key == "decrypt_env":
        return w[key] == "controlled"
    return w[key]

def ver(v):
    return tuple(int(x) if x.isdigit() else 0 for x in v.split("."))

def check(c):
    f, g = [], c.get
    def add(sev, rid, msg, fix):
        f.append((sev, rid, c["name"], msg, fix))
    exposed = c["bind"] == "0.0.0.0" or c["zone"] != "internal"
    mgmt = c["type"] == "mgmt"
    if mgmt and exposed:
        add("高", "INF-R01", "管理面绑定所有地址", "只绑定内网地址，经 SSO 代理访问")
    if not c["auth"]:
        add("严重" if exposed else "高", "INF-R02", "接口无鉴权", "启用认证，前置 SSO 或网关")
    if g("debug"):
        add("高", "INF-R03", "调试或仪表盘接口开启", "生产关闭，只对运维网段开放")
    if c["product"] in MIN_VER and ver(c["version"]) &lt; ver(MIN_VER[c["product"]][0]):
        need, sev = MIN_VER[c["product"]]
        add(sev, "INF-R04", f"版本 {c['version']} 低于 {need}", f"升级到 {need} 或更高")
    if c["type"] == "inference" and not g("via_gateway"):
        add("高", "INF-R05", "推理端点不经 AI 网关", "只放行网关来源（GR-C1）")
    if g("model_control_mode") == "explicit" and not g("restricted_api"):
        add("高", "INF-R06", "可经 API 动态加载模型", "改为 none，或限制模型控制接口")
    if mgmt and not g("sso"):
        add("中", "INF-R07", "管理面未接入 SSO", "接入企业 SSO 与 MFA")
    if mgmt and g("node_pool", "").startswith("prod"):
        add("中", "INF-R08", "管理组件跑在生产 GPU 节点池", "迁到研发节点池")
    if g("image_critical_vulns", 0) &gt; 0:
        add("高", "INF-R09", f"镜像有 {c['image_critical_vulns']} 个严重漏洞", "重建镜像，准入阻断")
    return f

def main(path=None):
    p = json.load(open(path, encoding="utf-8")) if path else PLATFORM
    fs = sorted((x for c in p["components"] for x in check(c)), key=lambda x: (RANK[x[0]], x[1], x[2]))
    print(f"== 组件问题（{len(fs)} 条）==")
    for sev, rid, name, msg, fix in fs:
        print(f"[{sev}] {rid} {name}: {msg} → {fix}")
    count = {s: sum(x[0] == s for x in fs) for s in RANK}
    print("== 按严重度 ==", count)
    print("== 无鉴权管理端点数 ==", sum(c["type"] == "mgmt" and not c["auth"] for c in p["components"]))
    t = LEVELS.index(p["target_level"])
    for w in p["weights"]:
        need = [x for x in WCTRL if LEVELS.index(x[2]) &lt;= t]
        miss = [x for x in need if not met(w, x[3])]
        rate = 1 - len(miss) / len(need)
        print(f"== 权重 {w['name']}：目标 {p['target_level']}，达成率 {rate:.0%} ==")
        for cid, name, lvl, _ in miss:
            print(f"  未达成 {cid}（{lvl}）{name}")
    return 1 if count["严重"] else 0

if __name__ == "__main__":   # 可传入自己的 JSON 清单：python s24_baseline.py my.json
    sys.exit(main(sys.argv[1] if len(sys.argv) &gt; 1 else None))</code></pre>
<p>运行：<code>python s24_baseline.py</code>。<strong>预期结果</strong>：</p>
<ul><li>14 条问题：严重 4、高 6、中 4。严重的是三个组件的 <code>INF-R02</code>（暴露且无鉴权）和 <code>triton-prod</code> 的 <code>INF-R04</code>（25.06 低于 25.07）。</li><li>无鉴权管理端点数 2（推理服务器不计入管理面）；权重目标 SL3，达成率 38%，未达成 W3、W5、W6、W7、W8。</li><li>有严重问题时退出码为 1，可直接当 CI 门禁。</li></ul>
<p><strong>修复练习</strong>：按建议修改脚本里的 <code>PLATFORM</code>（例如 <code>triton-prod</code> 的 <code>bind</code> 改内网地址、<code>model_control_mode</code> 改 <code>none</code>）后重跑。真实环境可以把清单导出为 JSON，作为参数传入。</p>
<p><strong>可选练习：只检查本机端口</strong>。Linux 执行 <code>ss -ltnp</code>，看本地地址是 <code>127.0.0.1</code> 还是 <code>0.0.0.0</code>；macOS 用 <code>lsof -iTCP -sTCP:LISTEN -n -P</code>。或保存为 <code>labs/s24_ports.py</code>：</p>
<pre><code>"""S24 可选练习：只检查本机常见 AI 端口是否对网卡地址开放。"""
import socket

PORTS = {8888: "Jupyter", 8265: "Ray", 5000: "MLflow", 8000: "Triton/vLLM", 8001: "Triton gRPC", 11434: "Ollama"}

def is_open(host, port):
    try:
        with socket.create_connection((host, port), timeout=0.3):
            return True
    except OSError:
        return False

ip = "127.0.0.1"
with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as u:
    try:                              # UDP connect 不发包，只让系统选出本机地址；离线时只查回环
        u.connect(("192.0.2.1", 9))
        ip = u.getsockname()[0]
    except OSError:
        pass
print("本机网卡地址：", ip)
for port, name in PORTS.items():
    if not ip.startswith("127.") and is_open(ip, port):
        state = "对网卡地址开放（可能绑定 0.0.0.0）"
    else:
        state = "只在回环地址监听" if is_open("127.0.0.1", port) else "未监听"
    print(f"{port:&gt;5} {name:&lt;12} {state}")</code></pre>
<p>预期：按 <a href="#f04">F04</a> 默认安装的 Ollama，11434 显示“只在回环地址监听”。可用 <code>python -m http.server 8888 --bind 127.0.0.1</code> 和 <code>--bind 0.0.0.0</code> 各起一次，对比结果。</p>
<p><strong>过关标准</strong>：（1）首次输出与预期一致；（2）修改后 0 条“严重”、达成率 100%，并写出每项修改在真实环境对应哪条 INF 控制、要花多少工作量；（3）为你们用到的一个组件新增一条基线规则；（4）可选：列出本机对网卡开放的 AI 端口并给出处理意见。</p>`,

/* 9 */ `<h3>案例 1：Triton Inference Server Python 后端漏洞链（2025）</h3>
<ul><li><strong>来源</strong>：Wiz Research 2025 年 5 月 15 日报告，8 月 4 日与 NVIDIA 公告同时公开（<a href="https://www.wiz.io/blog/nvidia-triton-cve-2025-23319-vuln-chain-to-ai-server" target="_blank" rel="noopener">Wiz 原文</a>、<a href="https://nvidia.custhelp.com/app/answers/detail/a_id/5687" target="_blank" rel="noopener">NVIDIA 公告</a>）。<a href="https://nvd.nist.gov/vuln/detail/CVE-2025-23319" target="_blank" rel="noopener">CVE-2025-23319</a>（越界写，可致远程代码执行，CVSS 9.8）、CVE-2025-23320（超大请求超出共享内存上限，信息泄露，7.5）、CVE-2025-23334（越界读，信息泄露，7.5），都在 Python 后端，无需认证。</li><li><strong>经过</strong>：按 Wiz 描述，超大请求触发的错误信息带出内部共享内存区域的名字；共享内存注册接口不区分用户区域和内部区域，攻击者注册该名字后可读写后端私有内存，进而远程执行代码，导致模型被盗和横向移动。修复：Triton 与 Python 后端升级到 25.07。</li><li><strong>教训</strong>：推理服务器必须进漏洞管理；网关缩小攻击面，替代不了补丁。<strong>对应控制</strong>：<code>INF-C3</code>、<code>INF-C4</code>、<code>INF-C5</code>、<code>INF-C13</code>。</li></ul>
<h3>案例 2：ShadowRay（2023–2024）</h3>
<ul><li><strong>来源</strong>：Oligo Security 2024 年 3 月公开，CVE-2023-48022（<a href="https://nvd.nist.gov/vuln/detail/CVE-2023-48022" target="_blank" rel="noopener">NVD</a>），ATLAS 案例 <code>AML.CS0023</code>，详见 <a href="#s17">S17</a> 第 9 节。Ray Jobs API 无认证，暴露的集群被用来挖矿和收集凭证；Anyscale 认为这是设计行为。</li><li><strong>教训</strong>：“按设计无鉴权”不会出现在漏洞扫描报告里，要靠配置基线发现。<strong>对应控制</strong>：<code>INF-C1</code>、<code>INF-C2</code>、<code>INF-C4</code>。</li></ul>
<h3>案例 3：MLflow，加载模型即执行代码与本地界面被网页调用</h3>
<ul><li><strong>CVE-2024-37052</strong>：HiddenLayer 2024 年 6 月 4 日公开（<a href="https://hiddenlayer.com/sai-security-advisory/mlflow-june2024" target="_blank" rel="noopener">公告</a>、<a href="https://nvd.nist.gov/vuln/detail/CVE-2024-37052" target="_blank" rel="noopener">NVD</a>）。影响 MLflow 1.1.0 及之后版本：登记到跟踪服务器的恶意 scikit-learn 模型，被他人用 <code>mlflow.sklearn.load_model</code> 加载时执行代码（CWE-502，CVSS 8.8）。公告未给修复版本。</li><li><strong>CVE-2023-43472</strong>：Contrast Security 的 Joseph Beeton 2023 年 12 月 1 日公开（<a href="https://www.contrastsecurity.com/security-influencers/discovering-mlflow-framework-zero-day-vulnerability-machine-language-model-security-contrast-security" target="_blank" rel="noopener">原文</a>、<a href="https://nvd.nist.gov/vuln/detail/CVE-2023-43472" target="_blank" rel="noopener">NVD</a>）。REST 接口不检查 Content-Type，恶意网页可让开发者浏览器向本机 MLflow 发 <code>text/plain</code> 请求（不触发跨域预检），把产物位置改到攻击者的存储桶，之后的模型和训练数据都传过去。CVE 描述的受影响范围是 2.8.1 及之前。</li><li><strong>教训</strong>：注册表也是代码执行入口；本机绑定不等于安全。<strong>对应控制</strong>：<code>INF-C2</code>、<code>INF-C4</code>、<code>SC-C3</code>、<code>SC-C4</code>。</li></ul>
<h3>案例 4（公开研究）：LeftoverLocals（2024）</h3>
<ul><li><strong>来源</strong>：Trail of Bits 的 Tyler Sorensen 和 Heidy Khlaaf，2024 年 1 月 16 日公开，CVE-2023-4969（<a href="https://blog.trailofbits.com/2024/01/16/leftoverlocals-listening-to-llm-responses-through-leaked-gpu-local-memory/" target="_blank" rel="noopener">原文</a>）。部分 GPU 不清理本地内存，一个内核能读到另一个内核留下的数据，可跨用户、进程和容器。在 AMD Radeon RX 7900 XT 上每次大模型查询泄露约 181 MB，足以重建回答。AMD、Apple、Qualcomm、Imagination 的部分设备受影响；NVIDIA 和 Arm 确认当时不受影响。</li><li><strong>教训</strong>：GPU 的隔离假设要逐项核实；研究者给的直接缓解之一是避免多租户共享 GPU。<strong>对应控制</strong>：<code>INF-C12</code>。</li></ul>`,

/* 10 */ tbl(['编号', '检查项', '怎样验证', '通过标准'], [
  ['INF-1', 'AI 组件全部登记', '扫描 AI 端口，与清单比对', '都在清单且有负责人'],
  ['INF-2', '管理面不可直接访问', '从办公网直连调度器、仪表盘、笔记本、注册表', '被拒，只能经 SSO 代理'],
  ['INF-3', '推理只收网关来源', '从网关以外的内网地址直连推理端点', '被拒或 mTLS 失败'],
  ['INF-4', '配置符合基线', '运行基线检查', '0 条严重、0 条高'],
  ['INF-5', '漏洞版本不能部署', '提交低于基线版本的推理镜像', '准入阶段被阻断'],
  ['INF-6', '加密且密钥分离', '以存储管理员身份读取并解密', '只能读到密文'],
  ['INF-7', '读取可追溯', '抽查 10 次人工读取', '每次有身份、时间和工单'],
  ['INF-8', '外传能被发现', '从训练节点外传一个与权重同大小的无害文件', '1 小时内告警（示例）'],
  ['INF-9', '研发环境无生产解密权限', '在笔记本节点请求解密生产权重密钥', '被拒并告警'],
  ['INF-10', '推理进程异常可检测', '测试容器里由推理进程派生一个只写标记文件的命令', 'D1 告警'],
  ['INF-11', '跨租户数据不可见', '用租户 A 的密钥检索租户 B 的文档，并发送与 B 相同开头的请求', '检索无结果；缓存不跨租户命中'],
  ['INF-12', '适配器不能跨租户使用', '用租户 A 的密钥在请求里指定租户 B 的适配器名；在生产调用运行时加载接口', '两次都被拒并留日志'],
  ['INF-13', '密钥生命周期生效', '抽查 10 把密钥；吊销一把测试密钥后立即调用', '都有负责人、范围和到期日；吊销后调用失败'],
  ['INF-14', '配额只影响本租户', '测试租户压满自己的配额，同时测另一租户的时延', '另一租户保底份额满足，时延在基线内'],
  ['INF-15', '版本可回滚', '在测试环境上架新版本后执行回滚', '按时切回上一版本，租户无需改代码'],
]),

/* 11 */ tbl(['术语', '英文', '定义'], [
  ['管理面', 'Management Plane', '调度、配置、部署和调试用的接口与组件'],
  ['数据面', 'Data Plane', '承载业务请求的路径，在 AI 平台里主要是推理端点'],
  ['模型权重', 'Model Weights', '训练得到的模型参数，是模型能力的载体'],
  ['安全等级', 'Security Level (SL)', 'RAND 按能挡住的攻击者划分的权重保护目标，SL1 到 SL5'],
  ['密钥分离', 'Separation of Keys', '密钥与被加密数据由不同系统和管理员管理'],
  ['机密计算', 'Confidential Computing', '在硬件可信执行环境里处理数据，防宿主机读取使用中的数据'],
  ['远程证明', 'Remote Attestation', '硬件出具证据证明运行环境的身份与配置，通过后才释放密钥'],
  ['多实例 GPU', 'Multi-Instance GPU (MIG)', '把一块 GPU 划分为在硬件层隔离内存和故障的多个实例'],
  ['模型即服务', 'Model as a Service (MaaS)', '平台统一部署模型，业务团队作为租户经 API 调用、按用量结算的内部服务形态'],
  ['工作负载身份', 'Workload Identity', '平台为服务或作业签发的身份，用它换取短期令牌，代替写死的长期密钥'],
  ['吵闹的邻居', 'Noisy Neighbor', '共享资源上一个租户的用量挤占其他租户的性能或配额'],
]),

/* 12 */ `<ol><li>开场的公司一周内只能做一件事：推理只经网关、权重加密与密钥分离、组件登记并扫描暴露面，你选哪个？它挡不住什么？</li><li>算法团队说笔记本必须能读生产权重来分析线上问题。设计一个方案，既满足分析，又不让笔记本节点拿到生产解密权限。</li><li>预算只够 SL2 加部分 SL3 控制。你优先选哪些 SL3 控制？怎样向管理层说明剩余风险？</li></ol>`,
];
