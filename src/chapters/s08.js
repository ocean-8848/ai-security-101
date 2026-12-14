BODY.s08 = [
/* 开场 */ `<p>某公司（示例）的算法工程师要做一个文档分类的概念验证。他在公共模型仓库里搜到一个“已量化、可直接用”的模型，下载量不高，但名字和一个知名组织只差一个字母。他在 CI 机器上写了两行代码加载模型跑评测。那台机器上有访问对象存储和代码仓库的凭证。</p>
<p>评测结果正常，模型也确实能分类。三周后，安全团队在出站流量里发现这台机器定期连接一个陌生地址。追查发现：模型文件是 pickle 格式，加载的那一刻就执行了一段代码，在机器上留下了一个反向连接。</p>
<p>同一个月，另一个团队让编程助手生成安装脚本，助手写了一个“看起来很合理”的包名，那个包在公共仓库里刚被人注册不久。这两件事是同一类问题：<strong>你以为自己在下载数据或依赖，实际上在运行别人的代码</strong>。本章讲模型文件、依赖包和 AI 组件的供应链风险，以及准入、扫描、签名、物料清单这一整套企业做法。</p>`,

/* 1 */ `<p><strong>AI 供应链安全</strong>：保证企业使用的模型权重、数据集、依赖库、插件和容器镜像来自可信来源、未被篡改，并且加载和使用它们时不会执行未经审核的代码。</p>
<p>AI 供应链比传统软件供应链多了两样东西：一是<strong>模型文件本身可能是可执行的</strong>（pickle 等序列化格式），二是<strong>模型的行为本身可能被改过</strong>（后门或错误知识，见 <a href="#s06">S06</a>）。前者靠格式、扫描和隔离；后者靠来源校验和评测。</p>
<blockquote class="analogy"><p>🎯 打个比方：pickle 格式的模型文件像一个带“自动播放”的 U 盘。你以为插上只是拷文件，系统却按 U 盘里的指示运行了程序。safetensors 这样的格式则像一张只能存照片的存储卡，里面放不进可执行的东西。</p><p>局限：换成存储卡只解决“插上就中招”，解决不了“照片本身是假的”。一个用 safetensors 保存、但权重被植入后门的模型，加载时很安全，用起来照样有问题。</p></blockquote>`,

/* 2 */ `${tbl(['攻击者', '能控制的输入（源）', '可能的后果（汇）', '前提条件'], [
  ['恶意模型上传者', '公共模型仓库里的 pickle 类模型文件', '加载即执行代码：反向连接、窃取凭证、挖矿', '用不安全的方式加载不可信文件'],
  ['仿冒组织或账号', '与知名组织名字相近的仓库', '让用户误以为是官方模型；分发后门或恶意文件', '按名字挑模型，不核验发布者'],
  ['被盗账号或被接管的仓库', '官方仓库的新版本', '“官方”模型被替换', '不固定版本，总是拉最新'],
  ['依赖包投毒者', '公共包仓库里的同名或相似名包', '安装时或导入时执行代码', '多个包源混用；不锁版本和哈希'],
  ['幻觉包名抢注者', '模型凭空编出的包名', '开发者照着 AI 生成的命令安装了攻击者的包', '直接执行 AI 生成的安装命令'],
  ['插件、工具或镜像提供者', '模型服务插件、Agent 工具、推理镜像', '在推理服务里执行任意代码', '不审核来源与权限，见 <a href="#s11">S11</a>'],
])}
<p>这些攻击的共同点：受害者自己执行了下载和加载动作，攻击者不需要突破任何边界。最常见的受害位置是开发者笔记本、CI 机器和训练集群，这些地方通常有大量凭证。</p>`,

/* 3 */ `<h3>1. pickle 为什么能执行代码</h3>
<p>Python 官方文档在 pickle 页面顶部写着：pickle 模块不安全，可以构造出在反序列化时执行任意代码的恶意数据，不要反序列化来自不可信来源的数据。原理是：</p>
<ul><li>pickle 不是“数据格式”，而是一个小型栈式虚拟机的指令序列。反序列化就是执行这些指令。</li><li><code>GLOBAL</code> / <code>STACK_GLOBAL</code> 指令按模块名和名字导入任意对象；<code>REDUCE</code> 指令用参数调用它。对象的 <code>__reduce__</code> 方法决定了这两步写什么。</li><li>很多模型格式内部就是 pickle：PyTorch 的传统 <code>.pt</code> / <code>.bin</code>（ZIP 包里装着 pickle）、joblib、dill、cloudpickle，以及用 pickle 保存的 NumPy 对象数组。</li></ul>
<h3>2. 框架层的缓解与它的边界</h3>
${tbl(['措施', '作用', '边界'], [
  ['PyTorch <code>torch.load(weights_only=True)</code>', '只允许反序列化张量和少量安全类型。PyTorch 2.6（2025-01）起这是默认值', 'CVE-2025-32434：2.6.0 之前的版本即使设了 <code>weights_only=True</code> 也可能被远程执行代码（CVSS 9.8），必须升级到 2.6.0 或更高'],
  ['safetensors 格式', '只存张量和 JSON 头，不含可执行内容。2023 年 Trail of Bits 受 Hugging Face 等委托审计，未发现可导致任意代码执行的严重缺陷', '只保证“加载安全”，不保证权重没被改过'],
  ['禁止加载仓库自带代码', '有些框架允许模型仓库附带自定义 Python 代码，加载时执行（例如 Transformers 的 <code>trust_remote_code</code> 选项）', '一旦为了某个模型打开，就等于运行仓库作者的代码'],
])}
<h3>3. 扫描器能做什么、不能做什么</h3>
${tbl(['工具', '已核实的功能', '注意'], [
  ['ProtectAI modelscan', '不加载模型，读取文件内容找不安全的代码特征；支持 H5、Pickle（含 cloudpickle、dill、joblib）、SavedModel、Keras V3；结果分四级严重度；退出码区分“发现问题”和“扫描出错”', '适合放进 CI 和准入流程'],
  ['picklescan', '检测 pickle 文件里可疑的全局导入（例如 <code>eval</code>）；支持本地文件、目录、ZIP 类 PyTorch 文件、URL 和 Hugging Face 模型', '基于黑名单的检测思路'],
  ['Trail of Bits fickling', '反编译成可读 Python、符号执行式静态分析、<code>check_safety</code>、只允许 ML 库导入的加载钩子；能识别多格式混合的 PyTorch 文件', '同时有“注入代码”功能，用于研究，生产环境只用检查功能'],
])}
<p>扫描器会被绕过：nullifAI 样本用损坏的 pickle 流让扫描器报错退出，而恶意指令在报错前已经执行（见案例 2）；平台扫描也只标记“不安全”，不阻止下载（见案例 1）。</p>
<blockquote class="warn"><p>⚠️ 警告：扫描结果“通过”不等于安全。正确的顺序是：能用 safetensors 就不用 pickle；必须用 pickle 时，在没有凭证、没有出网的隔离环境里加载并转换，再由内部制品库分发转换后的文件。</p></blockquote>
<h3>4. 来源与完整性</h3>
<ul><li><strong>仿冒</strong>：名字只差一个字母的组织（见 <a href="#s06">S06</a> 的 PoisonGPT 案例）。</li><li><strong>版本漂移</strong>：不固定版本，每次拉取的都是“最新”，仓库被接管后自动拉到恶意版本。对策：固定到具体的提交哈希，并记录文件哈希。</li><li><strong>签名</strong>：2025 年 4 月 4 日，Google 开源安全团队与 OpenSSF、NVIDIA、HiddenLayer 合作发布 model-signing 1.0（OpenSSF Model Signing），提供 <code>model_signing sign</code> / <code>verify</code> 命令，用 Sigstore、私钥或证书对整个模型目录签名并验证发布者身份。签名证明“谁发布的、没被改过”，不证明“模型是好的”。格式与准入流程见第 4 节。</li></ul>
<h3>5. 依赖投毒与幻觉包名</h3>
<ul><li><strong>依赖混淆</strong>（Dependency Confusion）：公共仓库里出现与私有或二级源同名的包，安装工具优先选了公共仓库那个（见案例 3）。</li><li><strong>幻觉包名抢注</strong>（slopsquatting，由 Python 软件基金会的 Seth Larson 命名）：代码模型会编造不存在的包名，攻击者抢先注册。Spracklen 等人的研究（USENIX Security 2025，<a href="https://arxiv.org/abs/2406.10279" target="_blank" rel="noopener">arXiv 2406.10279</a>）让 16 个代码模型生成 57.6 万段代码，商用模型的幻觉包名比例至少 5.2%，开源模型至少 21.7%，共出现 205,474 个不同的幻觉包名。很多幻觉名会在多次生成中重复出现，攻击者可以预测并抢注。</li></ul>
<h3>6. AI 物料清单（AI-BOM）</h3>
<p>物料清单回答“这个系统里有哪些组件、各自从哪来”。AI 系统要在软件物料清单之外记录模型、数据集和它们的关系。</p>
${tbl(['标准', '已核实的情况', '用途'], [
  ['OWASP CycloneDX', 'v1.5（2023-06）引入 ML-BOM（<code>machine-learning-model</code>、<code>data</code> 组件与 modelCard）；1.6（2024-04）增加证明（attestation），即 ECMA-424 第 1 版；1.7（2025-10-21）增加引用（citations），即 ECMA-424 第 2 版（2025-12）', '和现有 SBOM 工具链一起用'],
  ['SPDX 3.0', '2024-04-16 发布，新增 AI 与 Dataset 两个剖面。AI 剖面的 <code>AIPackage</code> 有 <code>typeOfModel</code>、<code>informationAboutTraining</code>、<code>limitation</code>、<code>safetyRiskAssessment</code>、<code>useSensitivePersonalInformation</code> 等字段。Dataset 剖面的 <code>DatasetPackage</code>（3.0.1 规范）必填 <code>datasetType</code>，可选 <code>dataCollectionProcess</code>、<code>dataPreprocessing</code>、<code>knownBias</code>、<code>hasSensitivePersonalInformation</code> 等', '需要描述数据集来源、清洗步骤与模型属性时'],
])}
<h3>7. 签名与来源证明怎样被绕过</h3>
<p>签名很难伪造，绕过几乎都发生在“验什么、谁来验、验完用哪一份”上（AI-BOM 也一样：谁都能写，可信要靠签名和证明）：</p>
${tbl(['绕过方式', '为什么能成', '对策'], [
  ['只验“签名有效”，不验“谁签的”', '任何 OIDC 账号都能做 Sigstore 签名；攻击者用自己的账号签，签名同样有效', '验签固定签名者身份与身份提供方（或公钥、证书链）（<code>SC-C14</code>）'],
  ['往已签名目录里加文件', '清单外的自定义代码或 pickle 不被核对，加载时却会被读取', '未签名文件即失败；<code>model_signing verify</code> 的“忽略未签名文件”开关生产禁用（<code>SC-C15</code>）'],
  ['验的和用的不是同一份', '在下载目录验签，从另一个缓存加载（检查时与使用时不一致）', '在只读卷上验签后原地加载'],
  ['格式转换后签名失效，于是关掉验签', '新文件对不上原签名，临时放行变成永久放行', '转换者再签，证明引用上游根摘要（<code>SC-C13</code>）'],
  ['盗用签名身份或私钥', '流水线被入侵后签出的模型“完全合法”', '签名身份只给签名任务；监控透明日志（<code>SC-C18</code>）；签名前先过扫描与评测'],
  ['回滚到旧版本；证明内容不实', '旧版本的签名依然有效；证明只说明“签名者这样声称”', '按根摘要吊销（<code>SC-C17</code>）；证明由训练平台自动生成，不手填'],
])}`,

/* 4 */ `${tbl(['层', '措施', '能挡什么', '挡不了什么'], [
  ['格式层', '优先 safetensors 等纯数据格式；PyTorch 升级到 2.6 及以上并保持 <code>weights_only=True</code>；禁用仓库自带代码', '加载即执行这一整类问题', '权重被改过、行为有后门'],
  ['准入层', '外部模型和包只能经内部代理或制品库进入；按组织、发布者允许清单；固定提交哈希', '仿冒组织、版本漂移、依赖混淆', '允许清单里的发布者本身出问题'],
  ['扫描与隔离层', '在无凭证、无出网的沙箱里扫描、加载、转换格式', '已知的恶意 pickle；即使漏扫也拿不到凭证', '新型绕过手法；隐蔽的后门'],
  ['完整性层', '记录并校验文件哈希；有签名的验证签名；内部发布的模型由内部签名', '传输和存储中被替换', '源头就是恶意的'],
  ['依赖层', '锁版本和哈希；单一可信包源；新包引入需审批；AI 生成的安装命令先过名单检查', '依赖混淆、幻觉包名、拼写仿冒', '已批准包的上游被攻破'],
  ['运行层', '模型服务与训练任务最小权限、出网白名单；异常连接告警', '把“中招”的损失降到最低', '服务本身的数据被读取'],
  ['清单与流程层', 'AI-BOM 记录每个模型、数据集、依赖的来源与哈希；漏洞通告时能快速查影响面', '出事后找不到影响范围', '清单不准确时的盲区'],
])}
<h3>最重要的三条</h3>
<ol><li><strong>不在有凭证的机器上加载不可信的模型文件。</strong>这一条做到了，绝大多数“加载即执行”的事件只会变成一台沙箱机器的告警。</li><li><strong>所有外部 AI 组件走一个入口。</strong>内部制品库或代理是你能实施允许清单、扫描、哈希和签名的唯一位置。</li><li><strong>AI 写的安装命令也是外部输入。</strong>和复制网上的命令一样，先核对包名再执行。</li></ol>
<h3>模型签名：OpenSSF Model Signing v1.0</h3>
<p>2025-04-04 发布 v1.0（<a href="https://blog.sigstore.dev/model-transparency-v1.0" target="_blank" rel="noopener">Sigstore 博客</a>；代码 <a href="https://github.com/sigstore/model-transparency" target="_blank" rel="noopener">sigstore/model-transparency</a>；PyPI 包 <code>model-signing</code>，2026-12 查阅时最新 1.1.1）。它把<strong>整个模型目录</strong>（权重、配置、分词器）当作一个整体签名，原文件不动，签名是单独一个文件：</p>
${tbl(['层', '内容'], [
  ['清单（in-toto 声明）', '<code>predicateType</code> 为 <code>https://model_signing/signature/v1.0</code>；<code>predicate</code> 只有 <code>serialization</code>（怎样切分和哈希）和 <code>resources</code>（每个文件或分片的名字、算法、摘要）；<code>subject</code> 是模型名加一个对全部摘要再算的 SHA-256。AI-BOM 和来源证明引用这一个根摘要即可'],
  ['DSSE 信封', '签名覆盖“载荷类型 + 载荷”的 PAE 编码，防止换类型重放'],
  ['Sigstore bundle（JSON）', '信封加验证材料：证书或公钥、透明日志记录与包含证明，证书过期后仍能验证'],
])}
<p>哈希按文件或按分片（大文件切段并行，默认 1 GB 一片），可选 SHA-256、BLAKE2（按文件时还有 BLAKE3）。验签先验密码学签名，再重算本地清单逐项比对。签名方式三种：<strong>Sigstore 无密钥</strong>（默认，用 OIDC 身份换短期证书，签名记入透明日志，适合 CI 的工作负载身份）、<strong>私钥</strong>（离线环境、内部准入签名）、<strong>证书</strong>（企业 PKI，私钥可放在 PKCS #11 设备）。</p>
<p>部署侧已有开源示例：Sigstore 博客（2025-06-23）介绍的 model-validation-operator 用 Kubernetes 变更型准入 webhook 给带指定标签的 Pod 注入 init 容器验签，失败则 Pod 不启动（自称早期 alpha，生产前要评估）。发布侧实践见案例 5。</p>
<blockquote class="info"><p>💡 注意：签名只覆盖清单里的文件和签名那一刻的内容，不判断后门（<a href="#s06">S06</a>），也不防权重被偷（<a href="#s24">S24</a> 的 <code>INF-C6</code> 至 <code>INF-C10</code>）。本章管完整性与来源，S24 管保密与访问。</p></blockquote>
<h3>准入验证流程：签名 + 哈希 + 扫描 + 来源策略</h3>
<p>两道门：<strong>入库准入</strong>（进内部注册表）做完整检查；<strong>部署准入</strong>（加载前）只做快而确定的检查：查吊销、验准入签名、比对清单。</p>
${tbl(['顺序', '入库准入检查', '失败时'], [
  ['1', '查吊销清单：根摘要或签名者已被吊销', '阻断'],
  ['2', '验签名并固定身份：签名有效，且签名者在该环境的可信名单里', '生产阻断；开发告警'],
  ['3', '比对清单：每个文件或分片摘要一致；缺文件、多文件都算失败', '阻断'],
  ['4', '扫描与格式策略（<code>SC-C3</code>、<code>SC-C4</code>）：签名不证明内容安全，可信发布者也可能被入侵', '阻断'],
  ['5', '来源策略：证明存在、签名者可信、指向同一根摘要、必需字段齐全（基座、数据集版本与许可、训练配置）', '生产阻断；开发告警'],
  ['6', '通过后由准入流水线再签“准入签名”，写准入记录', '—'],
])}
<p>无签名的第三方模型：固定 commit 与哈希（<code>SC-C2</code>），隔离区做第 3、4 步，再签准入签名；生产于是只信任准入流水线一个身份。<strong>转换与量化</strong>会产生新文件，原签名必然对不上：转换任务先验上游签名，再对产出签名，并在来源证明里引用上游根摘要，形成可回溯的链。</p>
<h3>数据集来源证明</h3>
<p>要证明的是“训练用了数据集的哪个版本、它从哪来、经过什么处理”。</p>
${tbl(['载体', '已核实的情况', '怎样用'], [
  ['SLSA 来源证明', '规范当前 v1.2（Build、Source 两条轨道）。<code>predicateType</code> 为 <code>https://slsa.dev/provenance/v1</code>，主体是 <code>buildDefinition</code>（<code>buildType</code>、<code>externalParameters</code>、<code>resolvedDependencies</code> 等）和 <code>runDetails</code>（<code>builder</code> 等）。Build L1 要有来源证明，L2 由托管平台生成并签名，L3 平台加固', '把训练当作“构建”：数据集版本与哈希、基座根摘要写进 <code>resolvedDependencies</code>，训练配置写进 <code>externalParameters</code>。这是借用软件构建规范，<code>buildType</code> 由企业自定义'],
  ['数据卡与元数据', 'Data Cards（Pushkarna 等，ACM FAccT 2022）；MLCommons Croissant 1.0（2024-03，含负责任 AI 词汇扩展）', '记录来源、采集、用途、已知偏差、敏感数据；与 <a href="#s06">S06</a> 的 <code>DP-C8</code> 共用'],
])}
<p>数据集登记至少有：版本、内容清单根摘要（同样按文件或分片哈希）、来源与许可、清洗脚本版本、敏感数据检查结果、负责人，由数据流水线签名。删除请求与血缘见 <a href="#s27">S27</a>。</p>`,

/* 5 */ `<h3>参考架构：AI 组件准入流水线</h3>
<pre>  外部来源：公共模型仓库 · 公共包仓库 · 镜像仓库 · 插件市场
        │（开发机和 CI 不能直连，只能走代理）
        ▼
  ┌──────────── 准入代理 / 内部制品库 ─────────────┐
  │ 发布者允许清单 · 固定提交哈希 · 新组件要审批    │ (SC-C1/C2)
  └──────────────────────┬────────────────────────┘
                         ▼
  ┌──────────── 隔离沙箱（无凭证 · 无出网） ────────┐
  │ modelscan / picklescan / fickling 扫描          │ (SC-C3)
  │ 在沙箱内加载 → 转换为 safetensors               │ (SC-C4)
  │ 计算哈希 → 内部签名 → 生成 AI-BOM 条目          │ (SC-C6/C9)
  └──────────────────────┬────────────────────────┘
                         ▼
  ┌──────────── 内部模型注册表 ────────────────────┐
  │ 模型 · 来源 · 原始哈希 · 转换后哈希 · 签名 · 扫描报告 │
  └──────────────────────┬────────────────────────┘
                         ▼
  训练 / 推理服务：部署前验签 · weights_only · 禁用远程代码
                   最小权限 · 出网白名单 · 异常连接告警 → SOC</pre>
<p>读图要点：</p>
<ul><li>沙箱是“允许失败”的地方：就算扫描器漏掉了，恶意代码运行在没有凭证、不能出网的环境里，拿不到东西，也发不出去。</li><li>注册表里同时保留原始文件哈希和转换后哈希。原始哈希用于和上游比对、追查；转换后哈希用于部署时校验。</li><li>局限：这条流水线管的是“文件是不是被动了手脚、加载会不会执行代码”。模型行为有没有被投毒，还要过 <a href="#s06">S06</a> 的评测门禁。</li></ul>
<h3>参考架构：从训练产出到推理加载的信任链</h3>
<pre>  数据集登记并签名（版本 · 根摘要 · 来源 · 许可 · 清洗步骤）      (SC-C16)
        ▼
  训练 / 微调 / 转换（托管平台，工作负载身份）
  → 目录级签名 + 来源证明（基座 · 数据集 · 配置 · 平台）        (SC-C12/C13)
        ▼
  入库准入：吊销 → 验签并固定身份 → 比对清单 → 扫描 → 来源字段
            → 准入签名 → 注册表与 AI-BOM                          (SC-C14/C9)
        ▼
  部署准入：对只读副本 查吊销 → 验准入签名 → 比对清单
            生产阻断 · 开发告警 · 审计日志 → SOC                 (SC-C15/C17/C18)
  第三方模型：固定 commit 与哈希 → 隔离区扫描 → 进入入库准入     (SC-C2/C3)</pre>
<p>生产只认准入流水线一个签名身份；吊销清单是反向开关，写一条记录，所有部署准入立即拒绝加载。</p>
<h3>控制清单</h3>
${tbl(['编号', '控制', '做法', '优先级', '负责人', '证据'], [
  ['SC-C1', '统一准入入口', '开发机、CI、训练集群不能直连公共模型和包仓库，只能经内部代理或制品库', 'P0', '平台/MLOps + 网络', '出网策略；代理日志'],
  ['SC-C2', '发布者允许清单与版本固定', '模型按组织允许清单引入并固定提交哈希；包锁版本和哈希', 'P0', '平台/MLOps', '允许清单；锁文件'],
  ['SC-C3', '隔离扫描', '新模型文件在无凭证、无出网沙箱中用至少一种扫描器扫描；高危结果阻断', 'P0', '安全工程', '扫描报告；阻断记录'],
  ['SC-C4', '安全格式优先', '能用 safetensors 就用；pickle 类文件只在沙箱中加载并转换；生产环境禁止加载 pickle', 'P0', '算法团队 + MLOps', '格式统计；加载代码审查'],
  ['SC-C5', '框架安全配置', 'PyTorch ≥ 2.6，<code>weights_only=True</code>；禁用仓库自带代码；配置基线进代码检查', 'P0', '应用开发 + 安全工程', '依赖版本；代码检查规则'],
  ['SC-C6', '哈希与签名校验', '部署前校验哈希；上游有签名时验签；内部发布的模型做内部签名；细化见 <code>SC-C12</code> 至 <code>SC-C18</code>', 'P1', 'MLOps', '验签日志'],
  ['SC-C7', '运行时最小权限', '训练与推理任务用短期、窄范围凭证；出网白名单；异常连接告警', 'P0', '平台工程 + SOC', '权限配置；告警规则'],
  ['SC-C8', '依赖引入审批与名单检查', '新依赖需审批；AI 生成的安装命令先与已批准名单比对，相似名直接告警', 'P1', '应用开发 + 安全工程', '审批记录；CI 检查结果'],
  ['SC-C9', 'AI 物料清单', '每个上线系统维护 CycloneDX 或 SPDX 格式的 AI-BOM，含模型、数据集、依赖及其来源与哈希', 'P1', 'MLOps + 安全架构', 'AI-BOM 文件；更新记录'],
  ['SC-C10', '漏洞与通告响应', '订阅框架、扫描器和模型仓库的安全通告；按 AI-BOM 查影响面', 'P1', '安全运营', '响应记录'],
  ['SC-C11', '供应商与第三方模型条款', '采购的模型和服务要求提供来源说明、哈希或签名、漏洞通报义务', 'P2', '法务合规 + 采购', '合同条款'],
  ['SC-C12', '目录级模型签名', '训练、微调、转换流水线用工作负载身份按 OpenSSF Model Signing 格式签整个目录；个人账号不能签生产模型', 'P1', '平台/MLOps', '签名文件；透明日志或签名日志记录'],
  ['SC-C13', '来源证明链', '每个版本附来源证明（基座根摘要、数据集版本与哈希、训练配置哈希、平台）；转换追加证明并引用上游；由平台生成，不手填', 'P1', 'MLOps + 算法团队', 'in-toto / SLSA 格式的证明文件'],
  ['SC-C14', '入库准入策略', '吊销 → 验签并固定签名者 → 比对清单 → 扫描 → 来源字段 → 准入签名（见第 4 节）', 'P1', '安全工程 + MLOps', '策略文件；准入记录'],
  ['SC-C15', '加载前验签', '对实际加载的只读副本验准入签名、比对清单；生产阻断、开发告警；禁用忽略未签名文件', 'P1', '平台工程', '准入组件日志；拒绝记录'],
  ['SC-C16', '数据集登记与来源证明', '版本、根摘要、来源、许可、清洗步骤、敏感数据检查登记并签名；与 <code>DP-C1</code>、<code>DP-C8</code> 共用记录', 'P1', '数据团队 + 法务合规', '数据卡；数据集证明'],
  ['SC-C17', '吊销与追溯', '吊销清单（根摘要、签名者）由部署准入实时读取；按根摘要反查全部部署位置', 'P1', 'MLOps + 安全运营', '吊销清单；季度演练记录'],
  ['SC-C18', '签名身份监控', '监控透明日志或签名日志里本组织身份的签名事件，非流水线发起即告警', 'P2', 'SOC', '告警规则；处置记录'],
])}`,

/* 6 */ `<h3>落地步骤</h3>
${tbl(['阶段', '目标', '关键动作'], [
  ['0–30 天：止血', '先切断最危险的路径', '统计生产与 CI 中加载 pickle 类文件的位置；把 PyTorch 升级到 2.6 及以上（<code>SC-C5</code>）；禁止在有生产凭证的机器上加载外部模型；给训练和推理任务加出网白名单（<code>SC-C7</code>）'],
  ['30–90 天：建入口', '所有外部 AI 组件走一个门', '上线内部代理或制品库并封堵直连（<code>SC-C1</code>）；允许清单与版本固定（<code>SC-C2</code>）；隔离扫描和格式转换流水线（<code>SC-C3</code>、<code>SC-C4</code>）；依赖名单检查进 CI（<code>SC-C8</code>）'],
  ['90 天后：常态化', '可审计、可响应', '内部签名与部署验签（<code>SC-C6</code>，细化为 <code>SC-C12</code> 至 <code>SC-C18</code>，先告警后阻断）；每个系统有 AI-BOM（<code>SC-C9</code>）；季度演练：投放一个无害的“恶意”测试模型，检验能否在准入阶段被拦下'],
])}
<h3>角色分工（RACI）</h3>
${tbl(['工作', '算法团队', '平台/MLOps', '安全工程', '安全架构', 'SOC', '法务/采购'], [
  ['模型与依赖引入申请', 'R', 'C', 'C', 'I', 'I', 'I'],
  ['准入代理与允许清单', 'C', 'A/R', 'C', 'C', 'I', 'I'],
  ['扫描与格式转换', 'C', 'R', 'A', 'I', 'I', 'I'],
  ['框架安全配置', 'R', 'C', 'A', 'C', 'I', 'I'],
  ['运行时权限与告警', 'I', 'R', 'C', 'A', 'R', 'I'],
  ['AI-BOM 与通告响应', 'C', 'R', 'C', 'A', 'C', 'I'],
  ['签名、来源证明与准入策略（SC-C12–C15）', 'C', 'A/R', 'R', 'C', 'I', 'I'],
  ['数据集登记与许可（SC-C16）', 'R', 'C', 'C', 'I', 'I', 'A'],
  ['吊销、追溯与签名监控（SC-C17/C18）', 'I', 'R', 'C', 'A', 'R', 'I'],
])}
<h3>度量指标</h3>
${tbl(['指标', '怎样计算', '目标（示例）'], [
  ['准入覆盖率', '经内部制品库引入的外部模型与包 ÷ 实际使用的外部模型与包', '100%'],
  ['生产 pickle 加载点数', '生产代码中直接加载 pickle 类文件的位置数', '0'],
  ['安全格式比例', '注册表中 safetensors 等纯数据格式的模型 ÷ 模型总数', '≥ 95%（示例）'],
  ['AI-BOM 覆盖率', '有 AI-BOM 的上线系统 ÷ 上线系统总数', '100%'],
  ['通告影响面查询时间', '收到框架漏洞通告到列出受影响系统的时间', '≤ 4 小时（示例）'],
  ['演练拦截率', '季度演练中测试模型在准入阶段被拦下的比例', '100%'],
  ['签名与证明覆盖率', '带有效准入签名且来源证明字段齐全的生产模型版本 ÷ 生产模型版本总数', '100%（存量补签期 ≥ 95%，示例）'],
  ['部署准入拦截数', '按原因分组：签名无效、签名者不可信、哈希不符、未签名文件、缺证明、已吊销', '每次拦截都有工单'],
  ['问题模型下线时间', '写入吊销记录到所有部署位置停止加载的时间', '≤ 24 小时（示例）'],
])}
<h3>常见坑</h3>
<ol><li><strong>只在生产环境管，开发机和 CI 随便下。</strong>后果：开场那样，CI 机器上的凭证被偷。对策：<code>SC-C1</code> 覆盖开发与 CI，凭证不放在会加载外部模型的机器上。</li><li><strong>把扫描结果当放行证明。</strong>后果：nullifAI 这类绕过手法直接通过。对策：扫描只是一层，隔离加载和格式转换才是兜底。</li><li><strong>升级了格式，忘了框架版本。</strong>以为设了 <code>weights_only=True</code> 就安全。后果：CVE-2025-32434 影响 2.6.0 之前的版本。对策：<code>SC-C5</code> 同时管版本和参数。</li><li><strong>为一个模型打开仓库自带代码，之后一直开着。</strong>后果：之后加载的每个模型都能运行作者代码。对策：默认关闭，个别例外走审批并在沙箱中审读代码。</li><li><strong>直接执行 AI 写的安装命令。</strong>后果：装上幻觉包名被抢注的包。对策：<code>SC-C8</code>，新包名先过名单检查。</li><li><strong>AI-BOM 只做一次。</strong>后果：出通告时查不准。对策：由流水线自动生成并随发布更新。</li><li><strong>验签只看“签名有效”。</strong>后果：攻击者用自己身份签的恶意模型照样通过。对策：<code>SC-C14</code> 固定签名者身份，演练时专门用别的身份签一次。</li><li><strong>为兼容打开“忽略未签名文件”。</strong>后果：目录里多出的代码或 pickle 不被检查。对策：<code>SC-C15</code> 把未签名文件当失败。</li><li><strong>一上来就在生产阻断。</strong>后果：存量模型无签名，业务停摆后验签被整体关掉。对策：先在所有环境以告警模式运行并补签存量，失败原因清零后生产切阻断，开发保持告警。</li></ol>`,

/* 7 */ tbl(['框架', '对应条目', '怎样用'], [
  ['OWASP LLM Top 10 2026', '<code>LLM04:2026</code> 供应链；相关：<code>LLM05:2026</code> 数据与模型投毒（被改过的权重与数据集）', '文件层问题标 LLM04，行为层问题同时标 LLM05'],
  ['OWASP Agentic Top 10 2026', '<code>ASI04</code> Agentic Supply Chain Vulnerabilities', 'Agent 的工具、插件、MCP 服务器同样适用本章的准入流程，见 <a href="#s11">S11</a>'],
  ['MITRE ATLAS', '<code>AML.T0010</code> AI Supply Chain Compromise（<code>.001</code> AI Software、<code>.002</code> Data、<code>.003</code> Model）；<code>AML.T0011.000</code> Unsafe AI Artifacts；<code>AML.T0011.001</code> Malicious Package；<code>AML.T0148</code> Embed Malicious Code in AI Artifacts；<code>AML.T0060</code> Publish Hallucinated Entities', '描述攻击链：发布恶意模型 → 用户加载执行；或发布幻觉包名 → 用户安装'],
  ['NIST AI RMF 1.0', 'GOVERN（第三方 AI 组件的责任与条款）、MAP（识别依赖与来源）、MANAGE（准入、扫描、响应）', 'AI-BOM 放 MAP，准入流水线放 MANAGE'],
  ['NIST AI 600-1', '价值链与组件集成（Value Chain and Component Integration）风险类别', '第三方模型、数据集、依赖的风险清单来源'],
  ['ISO/IEC 42001:2023', '附录 A 中关于第三方与客户关系、AI 系统生命周期的控制域', '把允许清单、扫描报告、AI-BOM 作为审核证据'],
  ['CycloneDX / SPDX', 'CycloneDX ML-BOM（1.5 起；1.7 为 ECMA-424 第 2 版）；SPDX 3.0 AI 与 Dataset 剖面', '选一种作为企业 AI-BOM 格式，并纳入现有 SBOM 流程'],
  ['OpenSSF Model Signing v1.0', '模型目录签名格式：in-toto 声明 + DSSE + Sigstore bundle', '<code>SC-C12</code>、<code>SC-C15</code> 的格式基础'],
  ['SLSA v1.2 / in-toto', 'Build 轨道 L1–L3；构建来源证明 <code>https://slsa.dev/provenance/v1</code>；in-toto 证明框架', '借用到训练与转换任务，作为 <code>SC-C13</code>、<code>SC-C16</code> 的证明格式；Build 级别可用来描述训练平台的成熟度'],
]),

/* 8 */ `<p>前提：Python 3.11+，只用标准库，不联网，不下载任何模型。演示用的 pickle 只会打印一行文字，没有任何其他动作。</p>
<p><strong>实验目标</strong>：（1）亲眼看到“加载即执行”；（2）用标准库 <code>pickletools</code> 在不执行的情况下看出文件要导入什么、调用什么；（3）写一个最小的允许清单扫描器和受限加载器；（4）练习哈希校验和依赖名检查。</p>
<p>保存为 <code>labs/s08_pickle.py</code>：</p>
<pre><code>import difflib, hashlib, io, json, pickle, pickletools

class Demo:
    """无害演示：反序列化时只打印一行文字。"""
    def __reduce__(self):
        return (print, ("[演示] 这行字是在 pickle.loads 时打印的：加载即执行",))

data = pickle.dumps({"weights": [0.1, 0.2], "note": Demo()}, protocol=4)
open("demo.pkl", "wb").write(data)

# 1. 加载即执行：只是调用 loads，没有调用任何“运行”函数
print("== 1. 直接 pickle.loads ==")
obj = pickle.loads(data)

# 2. 不执行，只看操作码（pickletools 不运行 pickle 字节码）
print("\\n== 2. pickletools 反汇编（节选）==")
for op, arg, pos in pickletools.genops(data):
    if op.name in ("GLOBAL", "STACK_GLOBAL", "REDUCE", "SHORT_BINUNICODE", "BINUNICODE"):
        print(f"{pos:&gt;4} {op.name:&lt;17} {repr(arg)[:40] if arg is not None else ''}")

# 3. 一个最小扫描器：找出 pickle 要导入的全局对象，按允许清单判断（SC-C3）
ALLOW = {("collections", "OrderedDict"), ("builtins", "set")}
def scan(blob):
    found, strings = [], []
    for op, arg, pos in pickletools.genops(blob):
        if op.name in ("SHORT_BINUNICODE", "BINUNICODE", "UNICODE"):
            strings.append(arg)
        elif op.name == "GLOBAL":                      # 旧协议：arg 是 "模块 名字"
            found.append(tuple(arg.split(" ", 1)))
        elif op.name == "STACK_GLOBAL":                # 新协议：取前两个字符串（简化处理）
            found.append((strings[-2], strings[-1]))
        elif op.name in ("REDUCE", "INST", "OBJ", "NEWOBJ", "NEWOBJ_EX"):
            found.append(("&lt;call&gt;", op.name))
    bad = [g for g in found if g[0] != "&lt;call&gt;" and g not in ALLOW]
    return {"globals": [g for g in found if g[0] != "&lt;call&gt;"], "calls": sum(g[0] == "&lt;call&gt;" for g in found),
            "verdict": "BLOCK" if bad else "PASS"}
print("\\n== 3. 扫描结果 ==")
print("demo.pkl :", scan(data))
print("纯数据   :", scan(pickle.dumps({"weights": [0.1, 0.2]})))

# 4. 受限加载：只允许清单里的类（官方文档推荐的 find_class 写法）
class Restricted(pickle.Unpickler):
    def find_class(self, module, name):
        if (module, name) in ALLOW:
            return super().find_class(module, name)
        raise pickle.UnpicklingError(f"禁止的全局对象 {module}.{name}")
print("\\n== 4. 受限加载 ==")
try:
    Restricted(io.BytesIO(data)).load()
except pickle.UnpicklingError as e:
    print("已拦截:", e)

# 5. 安全格式对照：纯数据格式没有“执行”的概念
safe = json.dumps({"weights": [0.1, 0.2]}).encode()
print("\\n== 5. 数据格式 ==", json.loads(safe))

# 6. 来源与完整性：按固定哈希校验文件（SC-C2）
PINNED = {"demo.pkl": hashlib.sha256(data).hexdigest()}
tampered = data.replace(b"\\xe6\\xbc\\x94\\xe7\\xa4\\xba", b"\\xe6\\xb5\\x8b\\xe8\\xaf\\x95")   # 把“演示”改成“测试”
for name, blob in [("原文件", data), ("被改过", tampered)]:
    ok = hashlib.sha256(blob).hexdigest() == PINNED["demo.pkl"]
    print(f"== 6. 哈希校验 {name}: {'通过' if ok else '不一致，拒绝加载'}")

# 7. 依赖名检查：不在允许清单、又和清单里的名字很像，就拦下（SC-C8）
APPROVED = ["numpy", "requests", "safetensors", "huggingface-hub", "torch"]
for name in ["requests", "reqeusts", "huggingface-cli", "torch"]:
    if name in APPROVED:
        print(f"== 7. {name}: 已批准")
    else:
        near = difflib.get_close_matches(name, APPROVED, n=1, cutoff=0.6)
        print(f"== 7. {name}: 未批准" + (f"，与 {near[0]} 相似，疑似仿冒或幻觉包名" if near else ""))</code></pre>
<p>运行：在 <code>labs</code> 目录下执行 <code>python s08_pickle.py</code>。也可以在命令行直接看完整反汇编：<code>python -m pickletools demo.pkl</code>（官方文档建议检查不可信数据时用它，因为它不执行 pickle 字节码）。</p>
<p><strong>预期结果</strong>：</p>
<ul><li>第 1 部分打印出演示文字：代码只调用了 <code>pickle.loads</code>，打印就发生了。</li><li>第 2 部分能看到 <code>'builtins'</code>、<code>'print'</code>、<code>STACK_GLOBAL</code>、<code>REDUCE</code>：文件要导入 <code>builtins.print</code> 并调用它。</li><li>第 3 部分：<code>demo.pkl</code> 判为 <code>BLOCK</code>，纯数据判为 <code>PASS</code>。第 4 部分受限加载器拦下 <code>builtins.print</code>。</li><li>第 6 部分：被改过的文件哈希不一致。第 7 部分：<code>reqeusts</code> 和 <code>huggingface-cli</code> 被标为疑似仿冒或幻觉包名。</li></ul>
<p><strong>扩展练习</strong>：</p>
<ol><li>本扫描器对 <code>STACK_GLOBAL</code> 的处理是简化版（只取最近两个字符串）。构造一个用 memo 指令（<code>BINPUT</code> / <code>BINGET</code>）复用字符串的 pickle，看扫描器会不会认错。由此理解为什么真实工具（例如 fickling）要做符号执行。</li><li>模仿 nullifAI 的思路：用 <code>protocol=2</code> 重新生成 <code>data</code>，截掉末尾的 <code>STOP</code> 字节，分别用 <code>pickle.loads</code> 和你的 <code>scan</code> 处理，观察“先打印、后报错”和“扫描器遇错就放弃”的区别。再用 <code>protocol=4</code> 试一次，解释为什么这次没有打印（提示：分帧）。只用本章的无害演示对象做这个实验。</li></ol>
<p><strong>过关标准</strong>：交一份 1 页报告：第 2 部分输出的关键操作码、扫描结论、受限加载结果；说明扫描器为什么会被绕过，以及准入流水线里哪一步在扫描器失手时兜底。完整实操见 <a href="#p03">P03</a>。</p>
<p><strong>签名与准入练习</strong>：<a href="#p03">P03</a> 第 9 步用标准库实现教学版目录签名（清单 + in-toto 声明 + DSSE 信封）和分环境的信任策略，演示篡改、换签名者、缺数据集许可怎样被拦下，并给出真实 <code>model_signing</code> 命令。</p>`,

/* 9 */ `<h3>案例 1：模型仓库里约 100 个带后门的恶意模型（2024）</h3>
<ul><li><strong>时间与来源</strong>：2024 年 2 月 27 日，JFrog 安全研究团队发布报告（<a href="https://jfrog.com/blog/data-scientists-targeted-by-malicious-hugging-face-ml-models-with-silent-backdoor/" target="_blank" rel="noopener">官方博客</a>）。</li><li><strong>发生了什么</strong>：研究者在 Hugging Face 上发现约 100 个恶意模型实例。以其中一个为例，PyTorch 模型文件通过 pickle 的 <code>__reduce__</code> 注入代码，<code>torch.load()</code> 加载时打开一个指向外部 IP 的反向 shell。平台有 pickle 扫描，但只把模型标为“不安全”，不阻止下载。</li><li><strong>根因</strong>：pickle 格式加载即执行；用户在普通环境里加载不可信文件。</li><li><strong>教训</strong>：平台的警告标记不能替代企业自己的准入；优先 safetensors。</li><li><strong>对应控制</strong>：<code>SC-C1</code>、<code>SC-C3</code>、<code>SC-C4</code>。</li></ul>
<h3>案例 2：nullifAI，用损坏的 pickle 绕过扫描（2025）</h3>
<ul><li><strong>时间与来源</strong>：2025 年 2 月，ReversingLabs 披露（<a href="https://www.reversinglabs.com/blog/rl-identifies-malware-ml-model-hosted-on-hugging-face" target="_blank" rel="noopener">官方博客</a>）。</li><li><strong>发生了什么</strong>：两个 Hugging Face 模型的 PyTorch 文件用 7z 压缩（不是默认的 ZIP），pickle 流在 <code>STOP</code> 前被插入一个多余指令而损坏；反向 shell 载荷在流的开头，出错前已执行。picklescan 当时遇到损坏文件只报错，没识别出前面的危险调用。Hugging Face 24 小时内删除了模型，并更新了 picklescan。</li><li><strong>根因</strong>：扫描器依赖黑名单，且对异常输入“报错即止”。</li><li><strong>教训</strong>：扫描器会被绕过，必须有隔离加载作为兜底。</li><li><strong>对应控制</strong>：<code>SC-C3</code>、<code>SC-C4</code>、<code>SC-C7</code>。</li></ul>
<h3>案例 3：PyTorch nightly 依赖混淆（2022）</h3>
<ul><li><strong>时间与来源</strong>：2022 年 12 月 25 日至 30 日，PyTorch 官方公告（<a href="https://pytorch.org/blog/compromised-nightly-dependency/" target="_blank" rel="noopener">pytorch.org</a>）。</li><li><strong>发生了什么</strong>：有人在 PyPI 上传了与 nightly 依赖同名的 <code>torchtriton</code> 包，pip 默认优先 PyPI，在 Linux 上用 pip 装 nightly 的用户装上了恶意版本。它读取 <code>.ssh</code>、<code>.gitconfig</code> 等文件并通过 DNS 外传；稳定版不受影响。PyTorch 把依赖改名为 <code>pytorch-triton</code>、注册占位包，并建议轮换凭证和 SSH 密钥。</li><li><strong>根因</strong>：多个包源混用，名字冲突时选了不可信的源。</li><li><strong>对应控制</strong>：<code>SC-C1</code>、<code>SC-C2</code>、<code>SC-C10</code>。</li></ul>
<h3>案例 4：被 AI 编造、又被真实项目引用的包名（2024）</h3>
<ul><li><strong>时间与来源</strong>：2024 年 3 月，Lasso Security 研究员 Bar Lanyado 公开实验，The Register 等媒体报道。</li><li><strong>发生了什么</strong>：研究者在测试中发现模型会编造一个名为 <code>huggingface-cli</code> 的 PyPI 包（真实的安装方式是另一个包）。他在 2023 年 12 月注册了这个名字，上传一个空包。三个月里它被下载超过 15,000 次，阿里巴巴一个开源项目的 README 也写进了安装这个包的命令。</li><li><strong>根因</strong>：开发者照着 AI 或文档给出的命令安装，没有核对包是否为官方包。</li><li><strong>教训</strong>：幻觉包名是可预测、可抢注的攻击面。这次是空包；如果是恶意包，影响面会和下载量一样大。</li><li><strong>对应控制</strong>：<code>SC-C8</code>、<code>SC-C2</code>。</li></ul>
<h3>案例 5（公开实践）：模型仓库对托管模型签名（2025）</h3>
<ul><li><strong>时间与来源</strong>：NVIDIA 技术博客，2025-07-28（<a href="https://developer.nvidia.com/blog/bringing-verifiable-trust-to-ai-models-model-signing-in-ngc" target="_blank" rel="noopener">NVIDIA 官方博客</a>）。</li><li><strong>做了什么</strong>：自 2025 年 3 月起，NGC 目录中 NVIDIA 发布的模型都带独立签名包（文件清单加签名，OpenSSF Model Signing 格式）；用户用 <code>model-signing</code> 包和 NVIDIA 公布的证书验签。</li><li><strong>教训</strong>：这是“发布者签名”一端；企业还要做另一端：入库时固定签名者身份验签，部署时只认自己的准入签名。签名不替代扫描和评测。</li><li><strong>对应控制</strong>：<code>SC-C12</code>、<code>SC-C14</code>、<code>SC-C15</code>。</li></ul>`,

/* 10 */ tbl(['编号', '检查项', '怎样验证', '通过标准'], [
  ['SC-1', '开发机、CI、训练集群不能直连公共模型和包仓库', '在这些环境里直接访问公共仓库', '连接被拒，只能经内部制品库'],
  ['SC-2', '引入的模型固定到提交哈希', '抽查加载代码与注册表', '没有“拉最新”的写法'],
  ['SC-3', '新模型文件经隔离扫描', '放入一个无害的测试 pickle（如本章演示文件）', '在准入阶段被阻断并告警'],
  ['SC-4', '生产环境不加载 pickle 类文件', '代码检查；运行时审计', '生产加载点数为 0'],
  ['SC-5', 'PyTorch 版本与加载参数符合基线', '依赖扫描；代码检查规则', '版本 ≥ 2.6，未出现 <code>weights_only=False</code>'],
  ['SC-6', '部署前校验哈希或签名', '替换注册表中的一个文件后部署', '部署被拒绝'],
  ['SC-7', '新依赖名经名单检查', '在 CI 中引入一个拼写相近的包名', '构建失败并提示疑似仿冒'],
  ['SC-8', '每个上线系统有最新 AI-BOM', '随机抽一个系统对比 AI-BOM 与实际依赖', '模型、数据集、依赖与哈希一致'],
  ['SC-9', '生产模型都有有效的准入签名', '从注册表抽 5 个生产版本重新验签', '全部通过，签名者都是准入流水线身份'],
  ['SC-10', '验签固定了签名者身份', '用另一个身份或另一把密钥给同一模型签名，部署到预发环境', '被拒绝，日志写明“签名者不可信”'],
  ['SC-11', '未签名文件会导致失败', '在已签名的模型目录里加一个文件后部署', '被拒绝，日志写明“未签名文件”'],
  ['SC-12', '来源证明完整且指向同一模型', '抽查证明的 <code>subject</code> 摘要和必需字段；抽一个量化版本查转换证明', '摘要与签名一致；字段齐全；量化版本的证明引用上游根摘要'],
  ['SC-13', '吊销生效', '把一个测试模型的根摘要写入吊销清单', '规定时间内所有部署位置拒绝加载'],
]),

/* 11 */ tbl(['术语', '英文', '定义'], [
  ['序列化', 'Serialization', '把内存中的对象转成字节以便存储或传输；反过来叫反序列化'],
  ['pickle', 'pickle', 'Python 的序列化格式，本质是栈式虚拟机指令，反序列化时可以执行任意代码'],
  ['safetensors', 'safetensors', '只存张量与 JSON 头的模型文件格式，不含可执行内容'],
  ['依赖混淆', 'Dependency Confusion', '公共仓库中的同名包被优先安装，替代了私有或预期的包'],
  ['幻觉包名抢注', 'Slopsquatting', '注册代码模型编造出的包名，等待开发者照着 AI 的建议安装'],
  ['AI 物料清单', 'AI-BOM / ML-BOM', '列出 AI 系统中的模型、数据集、依赖及其来源和哈希的清单'],
  ['模型签名', 'Model Signing', '对模型目录的文件清单签名，证明发布者身份与完整性；OpenSSF 格式为 in-toto 声明 + DSSE 信封 + Sigstore bundle'],
  ['来源证明', 'Provenance Attestation', '由签名者声明“这个制品怎样产生、用了哪些输入”的签名文档，例如 SLSA 构建来源证明'],
  ['透明日志', 'Transparency Log', '只能追加的公开签名记录；签名者可监控自己的身份有没有被冒用'],
  ['部署准入', 'Admission Control', '工作负载启动前按策略检查（例如验签），不通过就不启动'],
  ['允许清单', 'Allowlist', '只允许列出的发布者、包或类型，其余一律拒绝'],
]),

/* 12 */ `<ol><li>开场的工程师如果只遵守一条规则就能避免损失，你认为是哪一条？为什么不是“先扫描再加载”？</li><li>算法团队说：“我们需要的模型只有 pickle 格式，作者也不提供 safetensors。”设计一个既不阻碍研究、又不把风险带进生产的流程，写出每一步在哪个环境执行。</li><li>你的编程助手在团队里被广泛使用。怎样在不降低效率的前提下，防止幻觉包名进入代码库？至少给出一个技术控制和一个流程控制。</li></ol>`,
];
