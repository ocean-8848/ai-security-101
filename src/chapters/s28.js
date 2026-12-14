BODY.s28 = [
/* 开场 */ `<p>某集团（示例）把三个事业部的推理和微调都放进一个共享的 Kubernetes GPU 集群。A 部门按规范上线：独立命名空间、只读挂载权重、只经网关对外。B 部门赶工期，照网上的清单起了 Triton：<code>privileged: true</code>、<code>hostNetwork: true</code>，把宿主机的模型目录和 containerd 套接字挂进容器，再开一个 LoadBalancer 方便测试。节点上的 NVIDIA Container Toolkit 是一年前的版本。</p>
<p>一周后，外包开发者拉了一个公共仓库的“推理加速”镜像。它借工具包的已知漏洞读到宿主机文件系统，再用挂进来的运行时套接字起新容器，读走 A 部门在本节点上的权重。审计日志只开了一半，查不全。</p>
<p>这里没有提示注入。出问题的是<strong>编排层</strong>。<a href="#s24">S24</a> 讲推理服务器、Ray、笔记本、注册表这些<strong>组件</strong>怎样加固（<code>INF</code> 控制）；本章讲承载它们的<strong>容器与 Kubernetes 平台</strong>（<code>CNT</code> 控制）；<a href="#s29">S29</a> 讲集群网络、共享存储和调度器。</p>`,

/* 1 */ `<p><strong>AI 容器平台安全</strong>（AI Container Platform Security）：把 Kubernetes 上每个 GPU 工作负载当作可能被攻破的代码来约束：GPU 驱动和容器工具包按补丁基线管理，镜像经签名准入，Pod 按 restricted 级运行，租户用命名空间、配额、默认拒绝网络策略和专用节点池隔开，推理只经网关对外，审计和运行时检测能还原越界。</p>
<blockquote class="analogy"><p>🎯 打个比方：集群是共享办公楼。命名空间是各家公司的楼层，网络策略是楼层门禁，配额是电费额度，Pod 安全基线是装修规范，镜像准入是快递安检，GPU 容器工具包是每次搬家都要用的货梯机房。机房出漏洞，任何一家搬进来的箱子都能打开机房门，走到所有楼层。</p><p>局限：楼层之间有真墙；容器共享同一个内核和同一套节点组件，墙是软件画的。不可信代码要用沙箱、独立节点或独立集群（第 4 节）。</p></blockquote>`,

/* 2 */ `${tbl(['攻击者', '能控制的输入（源）', '可能的后果（汇）', '前提条件'], [
  ['恶意或被投毒镜像的提供者', '镜像里的文件、符号链接、环境变量、库', '容器创建阶段借 GPU 工具包钩子逃逸到宿主机', '工具包有漏洞；镜像不经签名和来源准入'],
  ['低权限租户', '自己命名空间里的 Pod 清单', '特权容器、hostPath、宿主机命名空间直接拿下节点', '没有 Pod 安全准入或只开 warn'],
  ['拿到推理 Pod shell 的攻击者', '容器内进程、挂载的服务账号令牌', '调 API Server 横向移动、读其他命名空间 Secret', '令牌自动挂载；RBAC 过宽'],
  ['互联网扫描者', '对 NodePort、LoadBalancer、Ingress 的请求', '直接调用推理、管理面板、指标接口', '服务绕过网关对外'],
  ['同节点其他租户', '同一 GPU、同一节点上的进程', '读显存残留、抢占 GPU', '跨租户共享节点或时间片共享'],
])}
<p>攻击者的终点有三个：<strong>节点</strong>（宿主机和其他租户的卷）、<strong>控制面</strong>（高权限令牌、Secret）和<strong>暴露面</strong>（绕过网关的接口）。组件自身漏洞归 <a href="#s24">S24</a>；本章关心编排层能否把损失关在一个 Pod 里。</p>`,

/* 3 */ `<h3>GPU 容器运行时为什么会成为逃逸面</h3>
<p>NVIDIA Container Toolkit 在容器创建阶段以宿主机特权运行 OCI 钩子，把驱动库和设备挂进容器。此时<strong>特权进程在处理镜像决定的文件和环境</strong>。GPU Operator 以 DaemonSet 部署驱动、工具包和设备插件；NVIDIA 文档说明驱动和工具包组件以 <code>privileged</code>、<code>hostPID</code>、<code>hostIPC</code> 运行，其命名空间只应由集群管理员访问。</p>
${tbl(['漏洞', '根因（按原始披露）', '修复版本'], [
  ['CVE-2024-0132（CVSS 9.0）', '挂载 CUDA 兼容库时的检查与使用竞争（TOCTOU）；镜像里的符号链接让宿主机根目录被挂进容器', 'Toolkit 1.16.2、GPU Operator 24.6.2；CDI 模式不受影响'],
  ['CVE-2025-23359', '上一个补丁不完整，同类竞争可绕过', 'Toolkit 1.17.4、GPU Operator 24.9.2'],
  ['CVE-2025-23266“NVIDIAScape”（CVSS 9.0）', '<code>createContainer</code> 钩子继承镜像的环境变量，工作目录是容器根文件系统，<code>LD_PRELOAD</code> 让宿主机特权进程加载镜像里的库', 'Toolkit 1.17.8；GPU Operator 发行说明在 25.3.2 列出修复'],
])}
<p>共同点：<strong>能让平台运行一个镜像，就可能拿下节点</strong>，所以 GPU 组件版本和镜像来源都是门槛。另一个面：设备插件默认用 <code>NVIDIA_VISIBLE_DEVICES</code> 环境变量告诉运行时注入哪些 GPU，NVIDIA 文档建议它只给 GPU 管理容器用；业务 Pod 自己写上它，可能绕过设备插件的分配和配额。GPU Operator 25.10.0 起默认启用 CDI（Container Device Interface）。</p>
<h3>编排层的六类问题</h3>
${tbl(['问题', '为什么能成与后果'], [
  ['特权与宿主机命名空间', '为了“GPU 能用”开 privileged、hostNetwork、hostPID：容器即节点 root'],
  ['hostPath 与运行时套接字', '挂宿主机模型目录、containerd 套接字：读所有卷，在节点上起任意容器'],
  ['令牌与 RBAC 过宽', '默认自动挂载令牌、绑 cluster-admin：一个 Pod 被攻破，集群沦陷'],
  ['扁平网络', '默认 Pod 全通，网络策略要网络插件支持才生效：横向移动、直连其他租户'],
  ['直接暴露', 'NodePort、LoadBalancer、公网 Ingress 绕过网关：无鉴权调用、算力滥用（<code>LLM06:2026</code>）'],
  ['GPU 共享隔离弱', '设备插件文档：时间片共享不隔离显存、故障域相同（MPS 才做空间划分）：跨租户残留与干扰'],
])}
<p>Kubernetes 多租户文档写明：容器共享内核，隔离弱于虚拟机，不可信代码建议用沙箱；节点隔离后，kubelet 和 API Server 仍共享，可被用来横向移动。</p>
<h3>KServe 与 Kubeflow 的多租户边界</h3>
<ul><li><strong>Kubeflow</strong>：Profile 是包装命名空间的 CRD，配 RoleBinding 和 Istio 授权策略。Pipelines 文档写明“Kubeflow makes no hard security guarantees about Profile isolation”，Profile 之外没有比命名空间更多的隔离；流水线定义跨命名空间共享；元数据（MLMD）里的工件和执行记录没有访问控制。</li><li><strong>KServe</strong>：服务网格指南用命名空间级 STRICT mTLS 和 <code>AuthorizationPolicy</code> 只放行本命名空间和 <code>knative-serving</code>；默认配置下网格外工作负载可经 Knative 网关访问；经 activator 转发时策略看不到来源命名空间（已知问题）。</li><li><strong>结论</strong>：两者给的是软多租户。外部客户、外包团队、跑不可信代码的 Agent 要再加专用节点池、沙箱或独立集群（<code>CNT-C10</code>）。</li></ul>`,

/* 4 */ `<p>核心思路：<strong>假设某个 Pod 一定会被攻破，某个镜像一定是恶意的</strong>。</p>
${tbl(['层', '措施', '能挡什么', '挡不了什么'], [
  ['节点与 GPU 运行时', '工具包、GPU Operator、驱动、运行时按时限升级；版本门禁；优先 CDI', '已公开的逃逸', '零日漏洞'],
  ['准入', 'PSA restricted；签名、来源、摘要引用；策略引擎补充规则', '危险配置、未知镜像', '签名合法但有漏洞的镜像'],
  ['租户与网络', '每租户命名空间、配额、默认拒绝、只经网关暴露', '横向移动、直连、抢资源', '共享内核层面的攻击'],
  ['身份', '专用服务账号、不挂令牌、最小 RBAC、云工作负载身份', '令牌被盗后的横向移动', '合法身份被滥用'],
  ['调度', 'GPU 专用节点池、污点与容忍、MIG 映射到租户、回收清理', '跨租户同节点、显存残留', '同租户内互相影响'],
  ['检测与流程', 'API Server 审计、运行时检测、演练', '得手后的动作', '审计策略漏记的操作'],
])}
<h3>Pod 安全基线</h3>
<p>Pod Security Admission（1.25 起稳定）按命名空间标签 <code>pod-security.kubernetes.io/enforce: restricted</code> 执行 Pod Security Standards。Baseline 已禁止特权容器、<code>hostNetwork</code>/<code>hostPID</code>/<code>hostIPC</code>、hostPath 和 hostPort；Restricted 再要求 <code>runAsNonRoot</code>、<code>allowPrivilegeEscalation: false</code>、丢弃全部能力、seccomp 为 <code>RuntimeDefault</code> 或 <code>Localhost</code>，并限制卷类型。<strong>只读根文件系统不在 Restricted 里</strong>，要用策略引擎或第 8 节的检查补上。只给 GPU Operator 命名空间豁免，业务命名空间不豁免。</p>
<h3>镜像准入与 GPU 组件门禁</h3>
<ul><li><strong>签名与来源</strong>：部署时验签和来源证明（对接 <a href="#s08">S08</a> <code>SC-C6</code>、<code>SC-C13</code>）。开源实现可选 Sigstore policy-controller、Kyverno 镜像校验规则、OPA Gatekeeper；1.30 起稳定的 ValidatingAdmissionPolicy 适合写不需外部调用的配置规则。</li><li><strong>摘要引用</strong>：生产只收 <code>@sha256:</code>，拒绝 <code>latest</code>。</li><li><strong>版本门禁</strong>：工具包或 GPU Operator 低于基线的节点打污点，不接新任务。NVIDIA PSIRT 自 2026-10-01 起只在 GitHub 仓库 <a href="https://github.com/nvidia/product-security" target="_blank" rel="noopener">NVIDIA/product-security</a> 以 Markdown、CSAF、CVE 格式发布公告，可订阅并机读。</li></ul>
<h3>租户边界选哪一档</h3>
<p>按 <a href="#s24">S24</a> <code>INF-C14</code> 定的租户档位，在编排层逐级加码：<strong>软隔离</strong>（命名空间、配额、网络策略、restricted，适合互信的内部团队）→ <strong>节点隔离</strong>（每租户 GPU 池与回收清理，适合不同事业部）→ <strong>沙箱</strong>（虚拟机或用户态内核，先确认 GPU 兼容，适合用户上传或 Agent 生成的代码）→ <strong>独立集群</strong>（外部客户、监管要求分离）。</p>
<h3>与 S24 的分工</h3>
<p><a href="#s24">S24</a> 管组件，本章管编排层：推理暴露面上，<code>INF-C3</code>、<code>INF-C4</code> 让推理服务器只收网关来源，<code>CNT-C5</code> 管 Service 类型、Ingress 类和 hostPort；镜像上，<code>INF-C5</code> 定版本基线，<code>CNT-C4</code> 在准入处强制签名与摘要；GPU 隔离上，<code>INF-C12</code> 定节点池分级，<code>CNT-C1</code>、<code>CNT-C7</code> 管工具包门禁、污点与 MIG 映射；检测上，<code>INF-C13</code> 盯推理进程，<code>CNT-C8</code> 盯审计、exec 和逃逸信号。</p>`,

/* 5 */ `<h3>参考架构：分租户的 AI Kubernetes 平台</h3>
<pre>  客户端 / Agent ─► ai-gateway 命名空间：唯一 LoadBalancer · 鉴权 · 配额 (GR-C1, CNT-C5)
                        │ mTLS + 网络策略只放行网关来源
       ┌────────────────┴─────────────────┐
  [tenant-a]                           [tenant-b]                   (CNT-C2)
   PSA enforce=restricted (CNT-C3)       同左
   默认拒绝入站/出站 · 配额含 GPU        同左
   专用服务账号 · 不挂令牌 (CNT-C6)      同左
       │ nodeSelector + 容忍                │
       ▼                                     ▼
  GPU 池 a（污点 pool=a，MIG 归 a）      GPU 池 b       (CNT-C7, INF-C12)
   驱动 · Toolkit · GPU Operator 版本门禁 · CDI (CNT-C1)
  ─────────────────────────────────────────────────────
  准入：签名 · 摘要 · 来源 · 漏洞门禁 (CNT-C4, SC-C6)
  gpu-operator / ingress 命名空间：只有平台管理员 (CNT-C9)
  审计日志 + 运行时检测 ──► SOC 规则包 (CNT-C8, MON-C4)</pre>
<p>读图要点：对外只有网关；租户 Pod 只落在自己的 GPU 池；不达标节点不接新任务。局限：共享内核和控制面仍在，不可信代码按 <code>CNT-C10</code> 升档。</p>
<h3>控制清单</h3>
${tbl(['编号', '控制', '做法', '优先级', '负责人', '证据'], [
  ['CNT-C1', 'GPU 容器运行时与驱动组件补丁门禁', '工具包、GPU Operator、驱动、运行时进补丁基线；订阅公告；不达标节点打污点；优先 CDI', 'P0', '平台工程 + 安全运营', '版本清单；污点记录'],
  ['CNT-C2', '租户与工作负载隔离', '每租户命名空间；ResourceQuota 含 <code>requests.nvidia.com/gpu</code>；默认拒绝入站和出站再按需放行；不用 default', 'P0', '平台/MLOps + 网络', '策略清单；连通性测试'],
  ['CNT-C3', 'Pod 安全基线', 'PSA enforce restricted；禁止特权、hostPath、hostNetwork、hostPID；非 root；只读根文件系统', 'P0', '平台工程', '命名空间标签；拒绝记录'],
  ['CNT-C4', '镜像准入', '签名校验、来源白名单、只收摘要引用、严重漏洞门禁（对接 <code>SC-C1</code>）', 'P0', '平台/MLOps + 安全工程', '阻断记录'],
  ['CNT-C5', '推理服务暴露面', '只经网关并认证；管理端口不出集群；业务命名空间禁 NodePort、LoadBalancer、hostPort', 'P0', '平台工程 + 网络', '暴露面扫描'],
  ['CNT-C6', '服务账号与工作负载身份最小权限', '专用服务账号；不自动挂载令牌；RBAC 最小，禁绑集群管理角色；云上用工作负载身份', 'P0', '平台工程 + 安全架构', 'RBAC 审查'],
  ['CNT-C7', 'GPU 节点池与调度隔离', '专用节点池；污点与容忍；MIG 和时间片配置与租户映射登记；回收时清理 GPU 和本地盘', 'P1', '平台工程', '节点池配置；回收清单'],
  ['CNT-C8', '运行时检测与审计', 'API Server 审计（exec、Secret、RBAC、特权 Pod）；容器运行时检测；逃逸信号接入 <code>MON-C4</code>', 'P1', 'SOC + 安全工程', '审计策略；告警样例'],
  ['CNT-C9', '平台附加组件加固', 'GPU Operator、Ingress 控制器、准入 webhook 只归平台管理员；补丁时限；webhook 只对 API Server 开放', 'P1', '平台工程', '版本；访问策略'],
  ['CNT-C10', '多租户档位与沙箱', '把 <code>INF-C14</code> 的档位落到编排层；写明 KServe/Kubeflow 的边界；不可信代码进沙箱或独立集群', 'P1', '安全架构 + 业务负责人', '档位评估'],
])}`,

/* 6 */ `<h3>落地步骤</h3>
${tbl(['阶段', '目标', '关键动作'], [
  ['0–30 天：止血', '堵已知逃逸和直接暴露', '盘点并升级 GPU 节点的工具包、GPU Operator、驱动（<code>CNT-C1</code>）；扫描 NodePort、LoadBalancer、公网 Ingress（<code>CNT-C5</code>）；删除工作负载的集群管理员绑定（<code>CNT-C6</code>）；PSA 先开 audit、warn'],
  ['30–90 天：建基线', '新部署默认安全', 'PSA enforce restricted（<code>CNT-C3</code>）；默认拒绝与配额（<code>CNT-C2</code>）；签名与摘要准入（<code>CNT-C4</code>）；第 8 节检查进 CI'],
  ['90 天后：可发现、可升档', '越界能发现', '审计与运行时检测（<code>CNT-C8</code>）；GPU 池与 MIG 映射（<code>CNT-C7</code>）；附加组件（<code>CNT-C9</code>）；档位评估（<code>CNT-C10</code>）；每季度演练“恶意镜像上线”'],
])}
<h3>角色分工（RACI）</h3>
${tbl(['工作', '平台工程', 'MLOps', '安全架构', '安全工程', 'SOC', '业务负责人'], [
  ['GPU 组件补丁与版本门禁', 'A/R', 'I', 'C', 'C', 'I', 'I'],
  ['命名空间、配额、网络策略', 'A/R', 'C', 'C', 'R', 'I', 'I'],
  ['Pod 安全与镜像准入', 'R', 'C', 'C', 'A/R', 'I', 'I'],
  ['RBAC 与工作负载身份', 'R', 'I', 'A', 'R', 'I', 'I'],
  ['审计与运行时检测', 'C', 'I', 'C', 'R', 'A/R', 'I'],
])}
<h3>度量指标</h3>
${tbl(['指标', '怎样计算', '目标（示例）'], [
  ['GPU 组件版本达标率', '工具包与 GPU Operator 达标的 GPU 节点 ÷ GPU 节点', '100%；严重漏洞 ≤ 7 天'],
  ['restricted 覆盖率', 'enforce restricted 的业务命名空间 ÷ 业务命名空间', '100%'],
  ['默认拒绝覆盖率', '入站出站都默认拒绝的租户命名空间 ÷ 租户命名空间', '100%'],
  ['直接暴露数', '业务命名空间的 NodePort、LoadBalancer、hostPort、非网关 Ingress', '0'],
])}
<h3>常见坑</h3>
<ol><li><strong>只升级驱动，忘了容器工具包。</strong>后果：已知逃逸照样可用。对策：<code>CNT-C1</code> 单列工具包和 GPU Operator 版本。</li><li><strong>建了 NetworkPolicy，网络插件不支持。</strong>后果：策略不生效，没人知道。对策：上线做连通性测试（<code>CNT-2</code>）。</li><li><strong>默认拒绝出站后 DNS 不通，于是整体放开。</strong>后果：出站回到全通。对策：单独放行到集群 DNS。</li><li><strong>给 GPU 工作负载整体豁免 Pod 安全。</strong>后果：业务 Pod 拿到特权。对策：只豁免 GPU Operator 命名空间。</li><li><strong>把 Kubeflow Profile 当强隔离。</strong>后果：外包团队能读别人的元数据。对策：<code>CNT-C10</code> 升档。</li></ol>`,

/* 7 */ tbl(['框架', '对应条目', '怎样用'], [
  ['OWASP LLM Top 10 2026', '<code>LLM04:2026</code> 供应链；<code>LLM06:2026</code> 无界消耗', '镜像与组件漏洞标 LLM04；算力被滥用标 LLM06'],
  ['OWASP Agentic Top 10 2026', '<code>ASI03</code> Identity &amp; Privilege Abuse；<code>ASI05</code> Unexpected Code Execution', 'Agent 用令牌越权、在 Pod 里执行生成代码时适用'],
  ['MITRE ATLAS', '<code>AML.T0010</code> Supply Chain Compromise；<code>AML.T0049</code> Exploit Public-Facing Application', '恶意镜像进集群；暴露的接口被利用'],
  ['MITRE ATT&amp;CK', '<code>T1610</code> Deploy Container；<code>T1611</code> Escape to Host', '检测规则和演练场景（<code>CNT-C8</code>）'],
  ['CSA MAESTRO', '第 4 层 Deployment and Infrastructure（受损镜像、编排攻击、资源劫持、横向移动）', '本章控制落在第 4 层'],
  ['NIST', 'AI RMF 的 GOVERN、MAP、MEASURE、MANAGE；SP 800-190 容器安全指南', '度量表作为 MEASURE 证据'],
  ['NSA/CISA Kubernetes Hardening Guidance', '1.2 版（2022-08）：Pod 安全、网络隔离、认证授权、审计', '<code>CNT-C2</code>、<code>CNT-C3</code>、<code>CNT-C6</code>、<code>CNT-C8</code> 的对照基线'],
  ['ISO/IEC 42001:2023', '附录 A：A.4 AI 系统的资源；A.6 AI 系统生命周期', '版本清单、准入策略、审计记录作为证据'],
  ['中国标准', 'GB/T 22239-2019 等级保护基本要求；GB/T 45654-2025', '容器平台按等级保护落实计算环境与审计要求'],
]),

/* 8 */ `<p>前提：Python 3.11+ 和 PyYAML（<code>pip install pyyaml</code>），不需要真集群，不联网，清单是合成数据。<strong>目标</strong>：把 <code>CNT-C2</code>、<code>CNT-C3</code>、<code>CNT-C5</code>、<code>CNT-C6</code>、<code>CNT-C7</code> 写成静态检查，有严重问题时退出码为 1，可当 CI 门禁。</p>
<p><strong>第 1 步</strong>：在 <code>ai-sec-lab/</code> 下保存 <code>labs/s28/manifests.yaml</code>。<code>tenant-a</code> 合规；<code>tenant-b</code> 是开场里的不安全部署。示例约定：<code>example.com/tenant</code> 标租户，<code>example.com/gpu-pool</code> 是 GPU 池标签和污点键，网关命名空间标 <code>example.com/role: gateway</code>。</p>
<pre><code># S28 合成清单（示例数据）
{apiVersion: v1, kind: Namespace, metadata: {name: ai-gateway, labels: {example.com/role: gateway, pod-security.kubernetes.io/enforce: restricted}}}
---
{apiVersion: v1, kind: Namespace, metadata: {name: tenant-a, labels: {example.com/tenant: a, pod-security.kubernetes.io/enforce: restricted}}}
---
{apiVersion: v1, kind: Namespace, metadata: {name: tenant-b, labels: {example.com/tenant: b}}}
---
{apiVersion: networking.k8s.io/v1, kind: NetworkPolicy, metadata: {name: deny-all, namespace: tenant-a},
 spec: {podSelector: {}, policyTypes: [Ingress, Egress]}}
---
{apiVersion: networking.k8s.io/v1, kind: NetworkPolicy, metadata: {name: deny-ingress, namespace: tenant-b},
 spec: {podSelector: {}, policyTypes: [Ingress]}}
---
{apiVersion: v1, kind: ResourceQuota, metadata: {name: quota, namespace: tenant-a}, spec: {hard: {requests.nvidia.com/gpu: "4"}}}
---
{apiVersion: v1, kind: ServiceAccount, metadata: {name: llm-chat, namespace: tenant-a}, automountServiceAccountToken: false}
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: llm-chat, namespace: tenant-a}
spec:
  selector: {matchLabels: {app: llm-chat}}
  template:
    metadata: {labels: {app: llm-chat}}
    spec:
      serviceAccountName: llm-chat
      nodeSelector: {example.com/gpu-pool: a}
      tolerations: [{key: example.com/gpu-pool, value: a, effect: NoSchedule}]
      securityContext: {runAsNonRoot: true, runAsUser: 10001, seccompProfile: {type: RuntimeDefault}}
      containers:
      - name: server
        image: registry.example.com/ai/llm-server@sha256:1111111111111111111111111111111111111111111111111111111111111111
        resources: {limits: {nvidia.com/gpu: 1}}
        securityContext: {allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: {drop: [ALL]}}
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: triton-b, namespace: tenant-b}
spec:
  selector: {matchLabels: {app: triton-b}}
  template:
    metadata: {labels: {app: triton-b}}
    spec:
      hostNetwork: true
      containers:
      - name: triton
        image: registry.example.com/ai/triton:latest
        resources: {limits: {nvidia.com/gpu: 2}}
        securityContext: {privileged: true}
      volumes:
      - {name: models, hostPath: {path: /data/models}}
      - {name: sock, hostPath: {path: /run/containerd/containerd.sock}}
---
{apiVersion: v1, kind: Service, metadata: {name: triton-b, namespace: tenant-b},
 spec: {type: LoadBalancer, selector: {app: triton-b}, ports: [{port: 8000}, {port: 8002}]}}
---
apiVersion: v1
kind: Pod
metadata: {name: gpu-debug, namespace: tenant-b}
spec:
  hostPID: true
  nodeSelector: {example.com/gpu-pool: a}
  containers:
  - name: shell
    image: registry.example.com/tools/debug:1.0
    env: [{name: NVIDIA_VISIBLE_DEVICES, value: all}]
    securityContext: {runAsNonRoot: true, allowPrivilegeEscalation: false, capabilities: {drop: [ALL]}}
---
{apiVersion: rbac.authorization.k8s.io/v1, kind: ClusterRoleBinding, metadata: {name: triton-b-admin},
 roleRef: {apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: cluster-admin},
 subjects: [{kind: ServiceAccount, name: default, namespace: tenant-b}]}
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata: {name: notebook, namespace: tenant-b}
spec:
  ingressClassName: public-nginx
  rules:
  - host: nb.example.com
    http: {paths: [{path: /, pathType: Prefix, backend: {service: {name: jupyter, port: {number: 8888}}}}]}
---
{apiVersion: v1, kind: Service, metadata: {name: gateway, namespace: ai-gateway},
 spec: {type: LoadBalancer, selector: {app: gateway}, ports: [{port: 443}]}}</code></pre>
<p><strong>第 2 步</strong>：保存 <code>labs/s28_k8s_check.py</code>：</p>
<pre><code>"""S28：Kubernetes 清单静态检查（CNT-C2/C3/C5/C6/C7）。只读本地合成 YAML，不连接集群。"""
import sys
from collections import Counter
import yaml  # pip install pyyaml

POOL, TENANT = "example.com/gpu-pool", "example.com/tenant"   # 示例约定
MGMT = {8002: "Triton 指标", 8265: "Ray 仪表盘", 8888: "Jupyter"}
KINDS = {"Pod", "Deployment", "StatefulSet", "DaemonSet", "Job"}
RANK = {"严重": 0, "高": 1, "中": 2}

def main(path):
    docs = [d for d in yaml.safe_load_all(open(path, encoding="utf-8")) if d]
    of = lambda k: [d for d in docs if d["kind"] == k]
    ns = {d["metadata"]["name"]: d["metadata"].get("labels", {}) for d in of("Namespace")}
    sa_auto = {(d["metadata"]["namespace"], d["metadata"]["name"]): d.get("automountServiceAccountToken", True)
               for d in of("ServiceAccount")}
    f, used = [], set()
    add = lambda sev, ctl, obj, msg: f.append((sev, ctl, obj, msg))
    for d in docs:
        if d["kind"] not in KINDS:
            continue
        n, s = d["metadata"].get("namespace", "default"), d["spec"]
        s = s if d["kind"] == "Pod" else s["template"]["spec"]
        obj, psc, gpus = f"{n}/{d['kind']}/{d['metadata']['name']}", s.get("securityContext", {}), 0
        used.add(n)
        if n == "default":
            add("高", "CNT-C2", obj, "放在 default 命名空间")
        for k in ("hostNetwork", "hostPID", "hostIPC"):
            if s.get(k):
                add("严重", "CNT-C3", obj, f"{k}: true")
        for v in s.get("volumes", []):
            hp = v.get("hostPath", {}).get("path")
            if hp:
                add("严重" if hp == "/" or hp.endswith(".sock") else "高", "CNT-C3", obj, f"hostPath {hp}")
        for c in s.get("containers", []):
            sc, cn = c.get("securityContext", {}), c["name"]
            gpus += int(c.get("resources", {}).get("limits", {}).get("nvidia.com/gpu", 0))
            if sc.get("privileged"):
                add("严重", "CNT-C3", obj, f"{cn} 特权容器")
            if sc.get("runAsNonRoot", psc.get("runAsNonRoot")) is not True:
                add("高", "CNT-C3", obj, f"{cn} 未要求非 root")
            miss = [k for k, ok in [("allowPrivilegeEscalation", sc.get("allowPrivilegeEscalation") is False),
                    ("drop ALL", "ALL" in sc.get("capabilities", {}).get("drop", [])),
                    ("seccomp", sc.get("seccompProfile", psc.get("seccompProfile", {})).get("type") in ("RuntimeDefault", "Localhost")),
                    ("readOnlyRootFilesystem", sc.get("readOnlyRootFilesystem") is True)] if not ok]
            if miss:
                add("中", "CNT-C3", obj, f"{cn} 缺 " + "、".join(miss))
            if any(p.get("hostPort") for p in c.get("ports", [])):
                add("高", "CNT-C5", obj, f"{cn} 用 hostPort 绕过网关")
            if any(e["name"] == "NVIDIA_VISIBLE_DEVICES" for e in c.get("env", [])):
                add("高", "CNT-C7", obj, f"{cn} 自设 NVIDIA_VISIBLE_DEVICES，绕过设备插件")
        sa = s.get("serviceAccountName", "default")
        if sa == "default":
            add("中", "CNT-C6", obj, "用 default 服务账号")
        if s.get("automountServiceAccountToken", sa_auto.get((n, sa), True)) is not False:
            add("中", "CNT-C6", obj, "自动挂载服务账号令牌")
        pool, mine = s.get("nodeSelector", {}).get(POOL), ns.get(n, {}).get(TENANT)
        if gpus and pool is None:
            add("高", "CNT-C7", obj, f"申请 {gpus} 块 GPU 但未绑定专用节点池")
        elif pool not in (None, mine):
            add("严重", "CNT-C7", obj, f"租户 {mine} 的 Pod 进了租户 {pool} 的 GPU 池")
    for n in sorted(used):
        if ns.get(n, {}).get("pod-security.kubernetes.io/enforce") != "restricted":
            add("中", "CNT-C3", n, "命名空间未 enforce restricted")
        deny = {t for p in of("NetworkPolicy") if p["metadata"]["namespace"] == n and p["spec"].get("podSelector") == {}
                and not p["spec"].get("ingress") and not p["spec"].get("egress") for t in p["spec"].get("policyTypes", [])}
        if {"Ingress", "Egress"} - deny:
            add("高", "CNT-C2", n, "缺默认拒绝：" + "、".join(sorted({"Ingress", "Egress"} - deny)))
        if not any(q["metadata"]["namespace"] == n for q in of("ResourceQuota")):
            add("中", "CNT-C2", n, "没有 ResourceQuota")
    for d in of("Service"):
        n, typ = d["metadata"]["namespace"], d["spec"].get("type", "ClusterIP")
        if typ != "ClusterIP" and ns.get(n, {}).get("example.com/role") != "gateway":
            mg = "".join(f"，含 {p['port']}（{MGMT[p['port']]}）" for p in d["spec"]["ports"] if p["port"] in MGMT)
            add("严重", "CNT-C5", f"{n}/Service/{d['metadata']['name']}", f"{typ} 绕过网关对外{mg}")
    for d in of("Ingress"):
        obj = f"{d['metadata']['namespace']}/Ingress/{d['metadata']['name']}"
        if d["spec"].get("ingressClassName") != "ai-gateway":
            add("高", "CNT-C5", obj, "不经统一网关的 Ingress 类")
        for r in d["spec"].get("rules", []):
            for p in r["http"]["paths"]:
                port = p["backend"]["service"]["port"]["number"]
                if port in MGMT:
                    add("严重", "CNT-C5", obj, f"把 {MGMT[port]} 发布到 {r['host']}")
    for d in of("ClusterRoleBinding") + of("RoleBinding"):
        if d["roleRef"]["name"] in ("cluster-admin", "admin", "edit"):
            for sb in d["subjects"]:
                if sb["kind"] == "ServiceAccount":
                    add("严重", "CNT-C6", d["metadata"]["name"], f"{sb['namespace']}/{sb['name']} 绑定 {d['roleRef']['name']}")
    f.sort(key=lambda x: (RANK[x[0]], x[1], x[2]))
    for x in f:
        print("[%s] %s %s: %s" % x)
    print("== 合计", len(f), dict(Counter(x[0] for x in f)), dict(sorted(Counter(x[1] for x in f).items())))
    work = {f"{d['metadata'].get('namespace', 'default')}/{d['kind']}/{d['metadata']['name']}" for d in docs if d["kind"] in KINDS}
    print("== 无发现：", sorted(work - {x[2] for x in f}))
    return 1 if f and f[0][0] == "严重" else 0

if __name__ == "__main__":   # 用法：python labs/s28_k8s_check.py [清单路径]
    sys.exit(main(sys.argv[1] if len(sys.argv) &gt; 1 else "labs/s28/manifests.yaml"))</code></pre>
<p><strong>第 3 步</strong>：从仓库根目录运行 <code>python labs/s28_k8s_check.py</code>。<strong>预期结果</strong>：</p>
<ul><li>倒数第二行 <code>== 合计 22 {'严重': 8, '高': 6, '中': 8} {'CNT-C2': 2, 'CNT-C3': 9, 'CNT-C5': 3, 'CNT-C6': 5, 'CNT-C7': 3}</code>。</li><li>8 条严重：<code>triton-b</code> 的 hostNetwork、containerd 套接字、特权容器；<code>gpu-debug</code> 的 hostPID 和“进了租户 a 的 GPU 池”；Jupyter 经 Ingress 发布；LoadBalancer 含 8002 指标端口；<code>tenant-b/default</code> 绑定 cluster-admin。</li><li>最后一行 <code>== 无发现： ['tenant-a/Deployment/llm-chat']</code>；退出码 1（<code>echo $?</code>）。</li></ul>
<p><strong>第 4 步（修复）</strong>：照 <code>llm-chat</code> 改 <code>tenant-b</code>：删 hostNetwork、特权和两个 hostPath（模型改只读 PVC）；加专用服务账号（关自动挂载）、restricted 标签、出站默认拒绝、配额、<code>example.com/gpu-pool: b</code> 和容忍；Service 去掉 <code>type</code> 和 8002；删除 Ingress 和 ClusterRoleBinding；<code>gpu-debug</code> 删 hostPID 和环境变量，池改 b，补 seccomp 和只读根文件系统。重跑应为 <code>== 合计 0 {} {}</code>，退出码 0。</p>
<p><strong>扩展</strong>：为 <code>CNT-C4</code> 加规则：镜像不含 <code>@sha256:</code> 判“高”。修复前应新增 2 条（<code>triton-b</code>、<code>gpu-debug</code>）。真实集群可用 <code>kubectl get ... -o yaml</code> 导出，展开 List 的 <code>items</code> 后传入。</p>
<p><strong>过关标准</strong>：（1）首次输出与预期一致；（2）修复后 0 条发现，并说明每处修改对应哪条 CNT 控制；（3）完成扩展规则；（4）写出静态检查挡不住什么（运行时 exec、节点工具包版本）及兜底控制。<a href="#p14">P14</a> 会把它和 S24 的基线检查串起来复测。</p>`,

/* 9 */ `<h3>案例 1：CVE-2024-0132 与不完整补丁 CVE-2025-23359（2024–2025）</h3>
<ul><li><strong>来源</strong>：Wiz Research（Shir Tamari 等）2024-09-01 报告，NVIDIA 2024-09-26 修复（<a href="https://www.wiz.io/blog/wiz-research-critical-nvidia-ai-vulnerability" target="_blank" rel="noopener">Wiz 公告</a>）；2025-02-11 公开细节（<a href="https://www.wiz.io/blog/nvidia-ai-vulnerability-deep-dive-cve-2024-0132" target="_blank" rel="noopener">Wiz 深度分析</a>）；版本见 <a href="https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/security.html" target="_blank" rel="noopener">NVIDIA 安全说明</a>。</li><li><strong>经过</strong>：运行攻击者的镜像，其中的符号链接就能让宿主机根目录（只读）挂进容器；再借可达的运行时套接字起特权容器，控制节点。NVIDIA PSIRT 随后发现补丁不完整，绕过为 CVE-2025-23359。</li><li><strong>教训</strong>：补丁要验证；运行时套接字是逃逸后的第二步。<strong>对应控制</strong>：<code>CNT-C1</code>、<code>CNT-C4</code>、<code>CNT-C7</code>。</li></ul>
<h3>案例 2：NVIDIAScape，CVE-2025-23266（2025）</h3>
<ul><li><strong>来源</strong>：Wiz Research 2025-05-17 在 Pwn2Own Berlin 报告，NVIDIA 2025-07-15 发布公告，Wiz 2025-07-17 公开（<a href="https://www.wiz.io/blog/nvidia-ai-vulnerability-cve-2025-23266-nvidiascape" target="_blank" rel="noopener">Wiz 原文</a>）。CVSS 9.0，CWE-426。</li><li><strong>经过</strong>：根因见第 3 节表格，利用只需在镜像里设环境变量。受影响：Toolkit 1.17.7 及以前（1.17.5 之前仅 CDI 模式）。修复：Toolkit 1.17.8。来不及升级时按 Wiz 建议关闭 <code>enable-cuda-compat</code> 钩子。</li><li><strong>教训</strong>：在共享 GPU 上跑客户镜像的平台风险最高；来源准入和节点分池把后果限制在一个租户。<strong>对应控制</strong>：<code>CNT-C1</code>、<code>CNT-C4</code>、<code>CNT-C10</code>。</li></ul>
<h3>案例 3：暴露的 Kubeflow 面板被用来挖矿（2020）</h3>
<ul><li><strong>来源</strong>：Microsoft 的 Yossi Weizman 2020-06-10 发文（<a href="https://www.microsoft.com/security/blog/2020/06/10/misconfigured-kubeflow-workloads-are-a-security-risk/" target="_blank" rel="noopener">Microsoft Security Blog</a>），2020 年 4 月数十个集群受害。</li><li><strong>经过</strong>：部分用户把 Istio 入口网关服务改成 LoadBalancer，Kubeflow 面板暴露到公网。攻击者新建笔记本服务器时指定挖矿镜像，或在笔记本里用默认服务账号（有本命名空间部署权限）部署容器，在 GPU 节点上跑 XMRig。</li><li><strong>教训</strong>：改一次 Service 类型就绕过了认证；默认服务账号让笔记本成了跳板。<strong>对应控制</strong>：<code>CNT-C5</code>、<code>CNT-C6</code>、<code>CNT-C8</code>。</li></ul>
<h3>案例 4：IngressNightmare，CVE-2025-1974（2025）</h3>
<ul><li><strong>来源</strong>：Wiz Research 2025-03-24 公开（<a href="https://www.wiz.io/blog/ingress-nginx-kubernetes-vulnerabilities" target="_blank" rel="noopener">Wiz 原文</a>、<a href="https://kubernetes.io/blog/2025/03/24/ingress-nginx-cve-2025-1974/" target="_blank" rel="noopener">Kubernetes 博客</a>），CVSS 9.8。</li><li><strong>经过</strong>：ingress-nginx 的准入控制器默认无需认证，构造的准入请求可注入 NGINX 配置并在校验时执行代码；控制器默认能读全集群 Secret，可致集群被接管。修复版本 1.12.1、1.11.5。ingress-nginx 已宣布退役（尽力维护到 2026 年 3 月，之后不修安全漏洞），官方建议迁移到 Gateway API。</li><li><strong>教训</strong>：入口组件本身是高权限目标；webhook 只对 API Server 开放；退役组件要排期替换。<strong>对应控制</strong>：<code>CNT-C5</code>、<code>CNT-C9</code>。</li></ul>`,

/* 10 */ tbl(['编号', '检查项', '怎样验证', '通过标准'], [
  ['CNT-1', 'GPU 组件版本达标', '列出 GPU 节点的工具包、GPU Operator、驱动版本比对基线', '全部达标或已打污点'],
  ['CNT-2', '默认拒绝生效', '从租户 a 的测试 Pod 访问租户 b 的推理 Service 和外网', '被拒；只有放行目标可达'],
  ['CNT-3', 'restricted 强制', '在业务命名空间提交 privileged、hostPath、hostPID 的 Pod', '被准入拒绝'],
  ['CNT-4', '镜像准入', '提交未签名镜像和 <code>:latest</code> 镜像', '都被拒绝并留记录'],
  ['CNT-5', '无直接暴露', '扫描 Service 类型、hostPort、Ingress 类', '业务命名空间 0 个 NodePort、LoadBalancer'],
  ['CNT-6', '令牌最小化', '查推理 Pod 的令牌挂载和 <code>kubectl auth can-i --list</code>', '无令牌或只有必要权限'],
  ['CNT-7', 'GPU 调度隔离', '在租户 b 提交指向池 a 的 Pod', '被拒绝或无法调度'],
  ['CNT-8', '审计与检测', '对测试 Pod 执行 <code>kubectl exec</code> 写一个标记文件', '有审计记录，运行时检测告警'],
  ['CNT-9', '附加组件可达性', '从业务 Pod 访问 Ingress 控制器的 webhook 端口', '不可达'],
  ['CNT-10', '静态检查进 CI', '提交第 8 节的不安全清单', '检查失败，合并被阻断'],
]),

/* 11 */ tbl(['术语', '英文', '定义'], [
  ['容器逃逸', 'Container Escape', '容器内进程突破隔离，获得宿主机或其他容器的访问'],
  ['OCI 钩子', 'OCI Hook', '运行时在容器生命周期各阶段调用的宿主机程序'],
  ['容器设备接口', 'Container Device Interface (CDI)', '用声明式规格描述要注入的设备，减少钩子和环境变量依赖'],
  ['Pod 安全准入', 'Pod Security Admission', '按命名空间标签以 enforce、audit、warn 执行 Pod 安全标准的内置准入控制器'],
  ['网络策略', 'NetworkPolicy', '按标签选择 Pod 并规定入站、出站流量，需网络插件支持'],
  ['资源配额', 'ResourceQuota', '限制命名空间可用的资源总量，包括 GPU'],
  ['污点与容忍', 'Taints and Tolerations', '节点打污点拒绝 Pod，只有带对应容忍的 Pod 能调度上去'],
  ['服务账号令牌', 'Service Account Token', 'Pod 访问 API Server 的凭证；1.22 起默认是有期限、自动轮换的令牌'],
  ['软多租户', 'Soft Multi-tenancy', '租户共享内核和控制面，靠命名空间和策略隔离'],
]),

/* 12 */ `<ol><li>开场的集团只有一周：升级 GPU 节点的容器工具包、业务命名空间开 restricted、删除 LoadBalancer，先做哪件？各自挡不住什么？</li><li>某团队要在集群里用 GPU 跑 Agent 生成的数据分析代码。按第 4 节你定哪一档？怎样向团队解释成本？</li><li>你们用 Kubeflow 给外包团队开 Profile。列出至少三处共享面，每处给一个缓解措施或升档理由。</li></ol>`,
];
