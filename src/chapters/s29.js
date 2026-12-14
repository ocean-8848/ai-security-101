BODY.s29 = [
/* 开场 */ `<p>某公司（示例）有一套 256 卡的训练集群：InfiniBand 高速网、并行文件系统、Slurm 调度，三个团队共用，后来又给一家合作方开了租户跑联合微调。为了赶进度，运维把合作方的新节点直接加进了默认分区，权限和其他节点一样；检查点目录设成了所有人可写，“免得作业因为权限失败”。</p>
<p>三个月后，一个团队回滚到上周的检查点继续训练，评测发现模型在一组特定输入上表现异常。排查发现，检查点文件的修改时间晚于作业结束时间，写入者是一个早已结束的合作方作业。同一周，安全团队还发现计算网段上能直接访问几台服务器的 BMC 网页，其中两台还在用出厂口令。</p>
<p>推理服务和容器平台都没出问题，出问题的是集群的“底座”：<strong>高速网络、共享存储、作业调度和带外管理</strong>，它们是算力隔离的另一半。本章讲它们怎样被横向利用，怎样分区、加密、清理和审计。推理服务器、模型权重分级见 <a href="#s24">S24</a>，Kubernetes 这一层见 <a href="#s28">S28</a>。</p>`,

/* 1 */ `<p><strong>智算集群底座安全</strong>（AI Cluster Fabric, Storage and Scheduler Security）：把 RDMA 高速网络按租户分区并锁住管理平面，把共享存储按项目授权、加密并校验写入完整性，让调度器只把节点交给一个信任域并在交还前清理干净，把服务器的带外管理口放进单独的管理网。</p>
<blockquote class="analogy"><p>🎯 打个比方：集群像一座共享实验楼。高速网络是楼里的内部走廊，存储是公共冷库，调度器是分配实验室的前台，BMC 是每间实验室墙里的总电闸和备用钥匙。只给大门装门禁不够：走廊要分区，冷库要分柜上锁并贴封条，实验室换人前要清场，总电闸的钥匙不能挂在走廊里。</p><p>局限：实验楼里走动会留下痕迹；RDMA 绕过内核直接读写内存，主机防火墙和审计看不到。所以本章的控制大多做在网络设备、子网管理器和存储服务端。</p></blockquote>`,

/* 2 */ `${tbl(['攻击者', '能控制的输入（源）', '可能的后果（汇）', '前提条件'], [
  ['同集群其他租户', '自己节点上的 root、RDMA 网卡、作业代码', '访问其他租户的节点和内存、冒充子网管理器、拖慢整张网', '默认分区是完全成员；共享 RoCE 网段；没有 SMP 阻断'],
  ['拿到一个作业身份的攻击者', '作业脚本、训练框架的控制端口', '在同一作业的其他节点上执行代码，替换检查点', '分布式训练端口无认证且可达'],
  ['能写共享存储的人或作业', '数据集、检查点、权重文件', '投毒和后门（<a href="#s06">S06</a>）、加载即执行代码、勒索', '目录可写；没有哈希清单与验签'],
  ['普通集群用户', '调度器命令、作业提交、登录节点', '看他人作业信息、提权、拿到未分配的 GPU', '调度器认证组件有漏洞；设备未限制；PrivateData 默认全可见'],
  ['下一个使用该节点的人', '回收后的本地盘、/tmp、/dev/shm、显存', '读到上一个作业的数据集缓存、检查点和凭证', '作业结束不清理'],
  ['能到达 BMC 的人', 'IPMI、Redfish、BMC 网页', '开关机、挂虚拟光驱、刷固件，在操作系统之下持久化', 'BMC 与计算网或办公网互通；出厂口令；固件未打补丁'],
])}
<p>攻击者的目标通常是<strong>横向</strong>：从一个租户的节点走到另一个租户的数据和检查点，或从计算网走到管理面。</p>`,

/* 3 */ `<h3>RDMA 网络：内核看不见的那条路</h3>
<p>RDMA 让网卡直接读写远端内存。NIST SP 800-223《High-Performance Computing Security》（2024 年 2 月）提醒：直接内存访问和节点间通信绕过内核，SELinux 这类防护可能管不到，隔离要靠网络本身。</p>
<p><strong>InfiniBand 的安全模型</strong>（依据 NVIDIA《InfiniBand Security Overview and Guidelines》）：</p>
<ul><li><strong>子网管理器</strong>（Subnet Manager，SM）集中配置整张子网，主要威胁之一是有人冒充 SM。<strong>SM_Key</strong> 防未登记的 SM 参与主备切换，<code>allowed_sm_guids</code> 让活动 SM 忽略未知设备的接管请求。</li><li><strong>M_Key</strong>（管理密钥）：只有持有正确 M_Key 的 SM 能改节点网络配置。保护级别 0、1 允许部分查询不校验密钥，2、3 才是完全保护；SM 失效超过租期后保护失效。</li><li><strong>P_Key</strong>（分区键）：完全成员（full）可以和完全成员、受限成员通信；受限成员（limited）只能和完全成员通信。默认分区键是 0x7FFF/0xFFFF（取决于成员类型）。P_Key 对所有报文执行，<strong>子网管理报文（SMP）除外</strong>。所以计算节点若在默认分区里是完全成员，所有节点两两可达，租户分区形同虚设。</li><li><strong>SMP 阻断</strong>：网卡固件阻止主机收发 SMP，租户有 root 也冒充不了 SM。</li></ul>
<p>ReDMArk 研究（第 9 节）还表明 RDMA 协议缺少加密和认证：P_Key 和内存键是隔离与寻址机制，不是身份认证。<strong>RoCE</strong>：RoCEv2 把 RDMA 封装在 UDP/IP 里（UDP 端口 4791），可以跨三层路由。它没有 InfiniBand 的子网管理器和 P_Key 体系，隔离靠 VLAN、VRF 和访问控制列表。租户共用一个 RoCE 网段或路由打通，RDMA 流量就能跨租户。</p>
<h3>集合通信与训练框架：控制端口就是执行入口</h3>
<p>PyTorch 安全策略（<a href="https://github.com/pytorch/pytorch/security/policy" target="_blank" rel="noopener">SECURITY.md</a>）写明：分布式功能只用于内部通信，不为不可信网络设计；c10d、RPC、TCPStore <strong>不带任何授权协议</strong>，接受任何来源的连接并执行发来的工作负载，能访问该网络的人就能以运行 PyTorch 的用户身份执行任意代码。</p>
<p>NCCL 文档说明默认不加密，用户负责让引导连接（<code>NCCL_SOCKET_IFNAME</code> 选网卡）和高速通信跑在安全网络上。较新版本可用预共享密钥对 NCCL 自己的 TCP 套接字做 TLS 1.3 加密，但不覆盖 IB/RDMA、NVLink、共享内存。</p>
<p>所以风险在<strong>可达性</strong>：控制端口（示例 29500）绑定所有网卡，办公网或其他租户能连到；多网卡节点选错网卡，走了共享网络。</p>
<h3>共享存储：访问控制在客户端</h3>
<ul><li><strong>信任客户端</strong>：NIST SP 800-223 指出，并行文件系统的访问控制由挂载它的节点上的操作系统执行，所以不能挂载到安全边界之外；能挂载它的“流氓系统”可能完全控制数据。不做身份映射和 root 压缩，节点 root 就是文件系统 root。</li><li><strong>权限过宽</strong>：目录设成所有人可写，或挂载到其他租户节点。</li><li><strong>检查点是投毒路径</strong>：替换或微改检查点，等于在下一轮训练或上线前植入后门（<a href="#s06">S06</a>），绕过所有数据检查。</li><li><strong>检查点也是代码执行路径</strong>：pickle 类格式加载即可能执行代码。PyTorch 安全策略说明分布式检查点不能从外部接收（第 9 节）。</li></ul>
<h3>调度器：共享密钥就是信任根</h3>
<ul><li><strong>认证</strong>：Slurm 用 MUNGE 或自带的 <code>auth/slurm</code>（23.11 起），都要求所有主机共享同一把密钥。拿到密钥或能伪造凭证就能冒充任何用户，例如 MUNGE 漏洞 CVE-2026-25506（第 9 节）。</li><li><strong>管理权限</strong>：CVE-2025-43904 是 Slurm 记账系统中协调员（Coordinator）权限处理的错误，协调员可以把用户提升为管理员；2025 年 5 月 7 日发布的 24.11.5、24.05.8、23.11.11 修复。</li><li><strong>默认可见</strong>：<code>PrivateData</code> 默认所有信息对所有用户可见，作业名和工作目录会泄露项目信息。</li><li><strong>作业隔离</strong>：cgroup.conf 的 <code>ConstrainDevices</code> 默认是 no，不开时作业可能访问没分配给它的 GPU；没有 <code>pam_slurm_adopt</code> 时，没有作业的用户也能 SSH 到计算节点。</li><li><strong>root 脚本</strong>：Prolog、Epilog、健康检查程序以 root 在每个节点执行，脚本可被普通用户写就是提权路径。</li></ul>
<h3>节点回收：上一个作业留下了什么</h3>
<p>训练节点常把数据分片、检查点和凭证缓存在本地 NVMe、<code>/tmp</code> 和 <code>/dev/shm</code>，不清就会被下一个用户读到。NIST SP 800-223 把节点清理列为强烈建议（作业后健康检查、重启、GPU 重置、固件校验），并提醒与利用率平衡。显存残留见 <a href="#s24">S24</a>（<code>INF-C12</code>），本章补本地盘和共享内存这一侧。</p>
<h3>带外管理：操作系统之下的整台服务器</h3>
<p>BMC 独立于主机操作系统运行，经 IPMI 和 Redfish 能开关机、看控制台、挂虚拟介质、刷固件。拿下 BMC 等于拿下整台 GPU 服务器，主机上的检测看不到。常见问题：BMC 网口接在计算网或办公网；出厂口令；固件多年不更新；开着不用的 IPMI over LAN。BMC 固件本身也频繁出现严重漏洞（第 9 节）。</p>`,

/* 4 */ `<p>核心思路：<strong>假设某个租户的节点会被完全控制</strong>（包括 root 和 RDMA 网卡），让它看不到别的租户、碰不到管理平面、改不了别人的检查点，节点交还后也不留下东西。</p>
${tbl(['层', '措施', '能挡什么', '挡不了什么'], [
  ['高速网络层', '每租户 P_Key，默认分区受限成员；M_Key、SM_Key、SMP 阻断；RoCE 按租户分 VLAN/VRF', '跨租户 RDMA 访问、冒充 SM、随意查询拓扑', '同一分区内的攻击（RDMA 缺认证）'],
  ['训练框架层', '端口只绑作业网卡；防火墙只放行本作业节点；必要时开 NCCL TCP 加密', '外部连到训练控制端口', '作业内已失陷的节点；RDMA 数据面'],
  ['存储层', '按项目划分目录；身份映射与 root 压缩；客户端认证与加密；检查点签名清单、加载前验签', '跨项目读写、流氓客户端、静默替换检查点', '有合法写权限者写入恶意内容（靠 <a href="#s06">S06</a> 的评测门禁）'],
  ['调度层', '认证组件基线与密钥权限；PrivateData；cgroup 设备限制；pam_slurm_adopt；独占节点；作业后清理', '冒充用户、拿未分配 GPU、读上个作业残留', '调度器零日漏洞；合法管理员滥权'],
  ['带外层', 'BMC 独立管理网，只经跳板和 MFA；改出厂口令；固件补丁时限；关不用的接口', '从计算网或办公网接管服务器', '供应链里的固件后门'],
])}
<p><strong>InfiniBand 加固要点</strong>（依据 NVIDIA 官方指南）：终端节点设为默认分区的受限成员（UFM 配置 <code>default_membership = limited</code>）再按租户建分区；开启每端口 M_Key、保护级别 2 并设租期；随机化 <code>sm_key</code> 与 SA_Key，用 <code>allowed_sm_guids</code> 限定 SM 设备；开启 <code>periodic_key_update</code>（指南推荐 1440 分钟）；每台非 SM 主机开启 SMP 阻断。</p>
<p><strong>检查点完整性</strong>：目录只许本项目作业身份写；作业写完生成哈希清单（文件、SHA-256、作业编号、代码版本）并签名，与 <code>DP-C2</code>、<code>SC-C6</code> 用同一套机制；恢复训练和上线前验签（<code>SC-C15</code>），不符就停；优先 safetensors，必须用 pickle 类格式时按 <code>SC-C4</code>、<code>SC-C5</code> 限制反序列化。</p>
<h3>和 Kubernetes 的分工</h3>
${tbl(['问题', '在 Slurm 类集群上', '在 Kubernetes 上（见 <a href="#s28">S28</a>）'], [
  ['谁能用哪些节点', '分区、账户、独占（<code>HPC-C10</code>）', 'GPU 专用节点池、污点与容忍（<code>CNT-C7</code>）'],
  ['租户网络隔离', 'IB 分区、RoCE VLAN（<code>HPC-C2</code>、<code>HPC-C4</code>）', '命名空间与默认拒绝的网络策略（<code>CNT-C2</code>）只管 IP 流量；RDMA 仍要靠本章的网络分区'],
  ['RDMA 设备怎样给到工作负载', 'cgroup 限制设备', '经设备插件或 SR-IOV 虚拟功能交给 Pod；为省事给 hostNetwork 或特权，会和 <code>CNT-C3</code> 冲突'],
  ['节点回收', 'Epilog、私有临时目录（<code>HPC-C11</code>）', '节点回收清理（<code>CNT-C7</code>）'],
  ['身份', 'MUNGE 或 auth/slurm 共享密钥（<code>HPC-C9</code>）', '服务账号与工作负载身份（<code>CNT-C6</code>）'],
])}
<p>两者常共存，共用同一张高速网和同一套存储。网络、存储和 BMC 归本章，Pod 和命名空间归 S28；同一个租户要映射到同一组 P_Key、存储目录和节点池。</p>`,

/* 5 */ `<h3>参考架构：四区加带外管理网</h3>
<p>按 NIST SP 800-223 的分区：访问区、管理区、计算区、存储区，再加横跨各区的带外管理网。</p>
<pre>  [访问区] 登录节点 · 门户 ── SSO + MFA (HPC-C1)
        │ 只能提交作业，不能直连计算节点 (HPC-C10)
        ▼
  [管理区] 调度器控制器 · 记账库 · 配置管理 · 子网管理器 (HPC-C3, C9)
        ▼
  [计算区] 租户 A 节点 ══ IB 分区 P_Key A ══ 租户 A 节点   (HPC-C2)
           租户 B 节点 ══ IB 分区 P_Key B ══ 租户 B 节点
           默认分区：所有主机受限成员 · 主机 SMP 阻断 · M_Key 级别 2
           RoCE：每租户 VLAN/VRF + ACL (HPC-C4)
           训练控制端口只绑作业网卡 (HPC-C5)
           回收：私有 /tmp,/dev/shm · 擦本地盘 · GPU 重置 (HPC-C11, INF-C12)
        │ 存储网（客户端认证 · 身份映射 · root 压缩）
        ▼
  [存储区] /proj-A  /proj-B  数据集只读 (HPC-C6, C7)
           检查点：作业身份写入 · 签名哈希清单 · 加载前验签 (HPC-C8)

  [带外管理网] BMC · IPMI · Redfish ── 只经跳板 + MFA，与以上各区不通 (HPC-C12)
  [SOC] SM/分区变更 · Bad M_Key 告警 · 哈希不符 · 调度器特权 · BMC 登录 (HPC-C13)</pre>
<p>读图要点：每个租户在网络、存储和节点三处映射到同一个“格子”；管理区和带外网与计算区隔离。局限：同一分区内部仍缺 RDMA 层认证，高价值训练应给单独分区甚至单独物理网络。</p>
<h3>控制清单</h3>
${tbl(['编号', '控制', '做法', '优先级', '负责人', '证据'], [
  ['HPC-C1', '集群分区与资产清单', '按四区加带外网登记节点、交换机、SM、存储、BMC 与所属租户；与发现结果比对', 'P0', '平台/HPC 运维', '比对记录'],
  ['HPC-C2', 'IB 租户分区', '每租户独立 P_Key；所有主机在默认分区为受限成员；分区成员变更走工单', 'P0', '网络 + 平台/HPC 运维', '分区配置'],
  ['HPC-C3', 'IB 管理平面保护', 'SM_Key 随机、限定 SM 设备；每端口 M_Key、保护级别 2、租期；定期换钥；非 SM 主机阻断 SMP；SA_Key 随机', 'P0', '网络', 'SM 配置导出'],
  ['HPC-C4', 'RoCE 与以太网隔离', '每租户 VLAN/VRF；ACL 把 RDMA 流量限制在本租户网段；计算、存储、管理分网', 'P0', '网络', '交换机配置'],
  ['HPC-C5', '训练控制端口收敛', 'TCPStore、RPC、NCCL 引导只绑作业网卡；防火墙只放行本作业节点；跨信任边界时开 NCCL TCP 加密', 'P0', '平台/HPC 运维 + 算法团队', '扫描结果'],
  ['HPC-C6', '共享存储隔离与权限', '按项目划分目录；身份映射与 root 压缩；禁止其他用户写；数据集只读；只挂本租户节点', 'P0', '存储', '权限报告'],
  ['HPC-C7', '存储加密与客户端认证', '静态或客户端加密；客户端用 Kerberos 或共享密钥认证；对象存储短期凭证（对接 <code>INF-C7</code>）', 'P1', '存储 + 安全工程', '加密配置'],
  ['HPC-C8', '检查点完整性', '只许作业身份写入；写后生成签名哈希清单；恢复和上线前验签（对接 <code>DP-C2</code>、<code>SC-C6</code>、<code>SC-C15</code>）；限制 pickle 类反序列化', 'P0', '平台/MLOps + 算法团队', '验签日志'],
  ['HPC-C9', '调度器认证与管理面加固', '认证组件版本基线（例如 MUNGE ≥ 0.5.18）；密钥仅服务用户可读；控制器在管理区；PrivateData 含 jobs、usage；特权变更审计；Prolog/Epilog 只 root 可写', 'P0', '平台/HPC 运维', '检查报告'],
  ['HPC-C10', '作业与节点隔离', 'cgroup 限制设备、核与内存；pam_slurm_adopt；不同租户不共享节点，必须共享时独占分配', 'P1', '平台/HPC 运维', '抽查记录'],
  ['HPC-C11', '节点回收清理', '私有 /tmp 与 /dev/shm；Epilog 擦本地缓存并重置 GPU（对接 <code>INF-C12</code>）；清理或健康检查失败则下线节点', 'P1', '平台/HPC 运维', '清理日志'],
  ['HPC-C12', '带外管理隔离', '独立管理网，只经跳板与 MFA；无出厂口令；固件补丁时限；关不用的接口；日志进 SOC', 'P0', '平台/HPC 运维 + 网络', 'BMC 清单'],
  ['HPC-C13', '集群层检测', 'SM 与分区变更、Bad M_Key 告警、检查点哈希不符、调度器特权变更、BMC 登录与固件变更接入 <code>MON-C4</code>', 'P1', 'SOC + 安全工程', '告警样例'],
])}`,

/* 6 */ `<h3>落地步骤</h3>
${tbl(['阶段', '目标', '关键动作'], [
  ['0–30 天：摸底止血', '找到跨租户和跨区的通路', '登记四区资产与 BMC（<code>HPC-C1</code>）；导出 IB 分区和子网管理器配置；扫描办公网能否到达训练控制端口和 BMC；MUNGE 升到 0.5.18 及以上并重启 munged；收掉所有其他用户可写的检查点目录'],
  ['30–90 天：建分区和基线', '每个租户有自己的格子', '默认分区改受限成员、每租户 P_Key（<code>HPC-C2</code>）；M_Key、SM_Key 与 SMP 阻断（<code>HPC-C3</code>）；RoCE 分 VLAN/VRF（<code>HPC-C4</code>）；存储身份映射与只读挂载（<code>HPC-C6</code>）；BMC 迁入独立管理网（<code>HPC-C12</code>）'],
  ['90 天后：可验证、可发现', '篡改能发现，节点交还是干净的', '检查点签名清单与加载前验签（<code>HPC-C8</code>）；回收清理与下线（<code>HPC-C11</code>）；集群层检测上线（<code>HPC-C13</code>）；每季度做一次跨租户访问和检查点篡改演练'],
])}
<h3>角色分工（RACI）</h3>
${tbl(['工作', '平台/HPC 运维', '网络', '存储', '算法团队', '安全架构', '安全工程', 'SOC'], [
  ['资产清单与四区划分', 'A/R', 'R', 'R', 'I', 'C', 'C', 'I'],
  ['IB 分区、管理密钥与 RoCE 隔离', 'C', 'A/R', 'I', 'I', 'C', 'C', 'I'],
  ['存储权限、加密与检查点完整性', 'C', 'I', 'A/R', 'R', 'C', 'R', 'I'],
  ['调度器、作业隔离、回收清理与 BMC', 'A/R', 'I', 'C', 'C', 'C', 'R', 'I'],
  ['集群层检测与演练', 'R', 'R', 'R', 'I', 'C', 'R', 'A/R'],
])}
<h3>度量指标</h3>
${tbl(['指标', '怎样计算', '目标（示例）'], [
  ['默认分区完全成员主机数', '非 SM 主机中在默认分区为完全成员的数量', '0'],
  ['训练控制端口外部可达数', '从办公网或其他租户网段扫描到的训练控制端口数', '0'],
  ['检查点验签覆盖率', '恢复与上线时经过验签的检查点 ÷ 全部加载次数', '100%'],
  ['BMC 合规率', '在独立管理网、无出厂口令、固件在补丁时限内的 BMC ÷ BMC 总数', '100%'],
])}
<h3>常见坑</h3>
<ol><li><strong>只建租户分区，不改默认分区。</strong>后果：所有主机在默认分区里仍是完全成员，租户分区等于没建。对策：<code>HPC-C2</code> 先把默认分区改为受限成员，再验证跨租户不可达。</li><li><strong>以为主机防火墙能管 RDMA。</strong>后果：规则全对，RDMA 照样跨租户。对策：隔离做在网卡、交换机和子网管理器（<code>HPC-C2</code>～<code>HPC-C4</code>）。</li><li><strong>检查点目录设成所有人可写“免得作业失败”。</strong>后果：任何用户都能替换检查点，投毒绕过所有数据检查。对策：<code>HPC-C6</code>、<code>HPC-C8</code>，写入只给作业身份，加载前验签。</li><li><strong>BMC 和计算网共用一张交换机、一个网段。</strong>后果：一个租户拿到节点 root 就能扫到所有 BMC。对策：<code>HPC-C12</code> 物理或逻辑独立的带外管理网。</li><li><strong>补丁打了不重启。</strong>后果：munged 还在跑旧版本。对策：<code>HPC-C9</code> 的证据看运行中进程的版本。</li></ol>`,

/* 7 */ tbl(['框架', '对应条目', '怎样用'], [
  ['OWASP LLM Top 10 2026', '<code>LLM04:2026</code> 供应链；<code>LLM05:2026</code> 数据与模型投毒；相关：<code>LLM02:2026</code> 敏感信息泄露', '集群组件漏洞标 LLM04；检查点篡改标 LLM05；节点残留和跨租户读取标 LLM02'],
  ['MITRE ATLAS', '<code>AML.T0049</code> Exploit Public-Facing Application；<code>AML.T0035</code> AI Artifact Collection；<code>AML.T0025</code> Exfiltration via Cyber Means；<code>AML.T0018.000</code> Poison AI Model；<code>AML.T0020</code> Training Data Poisoning；<code>AML.T0010</code> Supply Chain Compromise', '描述“利用暴露端口或 BMC → 收集检查点与权重 → 外传或篡改”'],
  ['NIST SP 800-223（2024-02）', '四区参考架构；高速网络、并行文件系统、调度器、计算节点清理的威胁分析', '<code>HPC-C1</code> 的分区依据；回收清理的依据'],
  ['NIST SP 800-234（2026-05）', 'HPC 安全叠加（overlay），基于 SP 800-53B 中等基线，裁剪 60 项控制', '把本章控制映射到 SP 800-53 控制，做合规证据'],
  ['NVIDIA InfiniBand 安全指南', 'SM、SM_Key、M_Key、P_Key、SMP 阻断、定期换钥', '<code>HPC-C2</code>、<code>HPC-C3</code> 的配置基线'],
  ['NIST AI RMF 1.0', 'GOVERN（集群责任归属）、MAP（四区资产与暴露面）、<code>MEASURE 2.7</code>（安全与韧性评估）、MANAGE（补丁、清理与响应）', '度量指标作为 MEASURE 2.7 的证据'],
  ['ISO/IEC 42001:2023', '附录 A：A.4 AI 系统的资源；A.6 AI 系统生命周期', '集群资产清单、检查点清单作为资源与生命周期证据'],
  ['中国法规与标准', '《网络安全法》（2025 年修正）；GB/T 22239-2019 网络安全等级保护基本要求；GB/T 45652-2025（训练数据安全）', '集群按等级保护分区加固；训练数据与检查点纳入分类分级'],
]),

/* 8 */ `<p>前提：Python 3.11+，只用标准库，不联网。集群清单是合成数据，不需要 GPU、InfiniBand 或 Slurm。</p>
<p><strong>实验目标</strong>：把本章控制写成规则，检查一份集群清单（IB 分区、RoCE 网段、训练控制端口、存储挂载与权限、调度器配置、BMC 网络位置），输出带控制编号的发现，并推算一个租户节点能直接触达哪些其他租户资产。在仓库根目录 <code>ai-sec-lab/</code> 下保存为 <code>labs/s29_cluster_audit.py</code>：</p>
<pre><code>"""S29：智算集群网络、存储、调度与带外管理检查器。只读合成清单，不连接任何系统。"""
import json, sys

CLUSTER = {   # 合成集群清单（示例数据）
  "fabric": {"sm_key_random": False, "allowed_sm_guids": [], "m_key_level": 1},
  "nodes": [   # pkeys：所在 IB 分区及成员类型
    {"name": "gpu-a01", "tenant": "a", "smp_blocked": True, "pkeys": {"default": "limited", "tenant-a": "full"}},
    {"name": "gpu-a02", "tenant": "a", "smp_blocked": True, "pkeys": {"default": "limited", "tenant-a": "full"}},
    {"name": "gpu-b01", "tenant": "b", "smp_blocked": False,
     "pkeys": {"default": "full", "tenant-b": "full", "tenant-a": "full"}}],
  "roce_vlans": {"310": ["a"], "320": ["b", "c"]},
  "train_ports": [   # 作业运行时的控制端口（TCPStore、RPC、NCCL 引导，示例端口）
    {"job": "a-pretrain", "tenant": "a", "port": 29500, "reachable_from": ["job-net-a", "office"]},
    {"job": "b-sft", "tenant": "b", "port": 29501, "reachable_from": ["job-net-b"]}],
  "storage": [
    {"path": "/pfs/proj-a/ckpt", "tenant": "a", "kind": "checkpoint", "mode": "0777", "root_squash": False,
     "encrypted": False, "signed_manifest": False, "mounted_on": ["gpu-a01", "gpu-a02", "gpu-b01"]},
    {"path": "/pfs/proj-b/weights", "tenant": "b", "kind": "weights", "mode": "0750", "root_squash": True,
     "encrypted": True, "signed_manifest": True, "mounted_on": ["gpu-b01"]}],
  "scheduler": {"munge_version": "0.5.17", "key_mode": "0400", "constrain_devices": False,
     "cleanup": ["gpu_reset"],
     "partitions": {"pa": {"nodes": ["gpu-a01", "gpu-a02"], "exclusive_user": False},
                    "shared": {"nodes": ["gpu-a02", "gpu-b01"], "exclusive_user": False}}},
  "bmc": [{"node": "gpu-a01", "network": "oob-mgmt", "default_password": False, "firmware_patched": True},
          {"node": "gpu-b01", "network": "compute", "default_password": True, "firmware_patched": False}]}

RANK = {"严重": 0, "高": 1, "中": 2}
CLEANUP = ["private_tmp_shm", "local_disk_wipe", "gpu_reset"]

def audit(c):
    f = []
    def add(sev, rid, ctrl, obj, msg):
        f.append((sev, rid, ctrl, obj, msg))
    fab = c["fabric"]
    weak = [k for k, bad in [("SM_Key 未随机", not fab["sm_key_random"]),
            ("未限定 SM 设备", not fab["allowed_sm_guids"]), ("M_Key 级别低于 2", fab["m_key_level"] &lt; 2)] if bad]
    if weak:
        add("高", "R01", "HPC-C3", "fabric", "管理平面保护不足：" + "、".join(weak))
    owner = {n["name"]: n["tenant"] for n in c["nodes"]}
    for n in c["nodes"]:
        if n["pkeys"].get("default") == "full":
            add("高", "R02", "HPC-C2", n["name"], "默认分区是完全成员，可与所有节点互通")
        for part in n["pkeys"]:
            if part.startswith("tenant-") and part != "tenant-" + n["tenant"]:
                add("严重", "R03", "HPC-C2", n["name"], f"加入了其他租户的分区 {part}")
        if not n["smp_blocked"]:
            add("中", "R04", "HPC-C3", n["name"], "未阻断 SMP，可冒充子网管理器")
    for vlan, tenants in c["roce_vlans"].items():
        if len(tenants) &gt; 1:
            add("高", "R05", "HPC-C4", "vlan " + vlan, f"RoCE 网段被多个租户共用 {tenants}")
    for p in c["train_ports"]:
        outside = [z for z in p["reachable_from"] if z != "job-net-" + p["tenant"]]
        if outside:
            add("严重", "R06", "HPC-C5", p["job"], f"控制端口 {p['port']} 可从 {outside} 访问")
    for s in c["storage"]:
        if s["mode"][-1] in "2367":
            add("严重", "R07", "HPC-C6", s["path"], f"其他用户可写（{s['mode']}）")
        strangers = [m for m in s["mounted_on"] if owner.get(m) != s["tenant"]]
        if strangers:
            add("严重", "R08", "HPC-C6", s["path"], f"挂载到其他租户节点 {strangers}")
        if not s["root_squash"]:
            add("高", "R09", "HPC-C6", s["path"], "客户端 root 未压缩")
        if not s["encrypted"]:
            add("中", "R10", "HPC-C7", s["path"], "检查点或权重未加密")
        if not s["signed_manifest"]:
            add("高", "R11", "HPC-C8", s["path"], "没有签名的哈希清单，篡改无法发现")
    sc = c["scheduler"]
    if tuple(int(x) for x in sc["munge_version"].split(".")) &lt; (0, 5, 18):
        add("严重", "R12", "HPC-C9", "scheduler", f"MUNGE {sc['munge_version']} 受 CVE-2026-25506 影响")
    if sc["key_mode"][-2:] != "00":
        add("严重", "R13", "HPC-C9", "scheduler", f"认证密钥权限 {sc['key_mode']} 过宽")
    if not sc["constrain_devices"]:
        add("高", "R14", "HPC-C10", "scheduler", "cgroup 未限制设备，作业可能用到未分配的 GPU")
    for name, part in sc["partitions"].items():
        tenants = sorted({owner[n] for n in part["nodes"]})
        if len(tenants) &gt; 1 and not part["exclusive_user"]:
            add("高", "R15", "HPC-C10", "partition " + name, f"节点跨租户 {tenants} 且未独占")
    miss = [x for x in CLEANUP if x not in sc["cleanup"]]
    if miss:
        add("中", "R16", "HPC-C11", "scheduler", f"作业结束清理缺少 {miss}")
    for b in c["bmc"]:
        if b["network"] != "oob-mgmt":
            add("严重", "R17", "HPC-C12", "bmc " + b["node"], f"BMC 位于 {b['network']} 网络")
        if b["default_password"]:
            add("严重", "R18", "HPC-C12", "bmc " + b["node"], "BMC 使用出厂口令")
        if not b["firmware_patched"]:
            add("高", "R19", "HPC-C12", "bmc " + b["node"], "BMC 固件未打已发布补丁")
    return f

def reach(c, src):
    """只按清单推算 src 能直接碰到的其他租户资产和带外管理口。"""
    me = next(n for n in c["nodes"] if n["name"] == src)
    out = []
    for n in c["nodes"]:
        if n["tenant"] == me["tenant"]:
            continue
        both = [p for p in me["pkeys"] if p in n["pkeys"] and "full" in (me["pkeys"][p], n["pkeys"][p])]
        if both:
            out.append(f"节点 {n['name']}（共同 IB 分区 {both}）")
    out += [s["path"] for s in c["storage"] if src in s["mounted_on"] and s["tenant"] != me["tenant"]]
    out += [f"BMC {b['node']}（在 {b['network']} 网络）" for b in c["bmc"] if b["network"] != "oob-mgmt"]
    return out

def main(path=None):
    c = json.load(open(path, encoding="utf-8")) if path else CLUSTER
    fs = sorted(audit(c), key=lambda x: (RANK[x[0]], x[1], x[3]))
    print(f"== 发现 {len(fs)} 条 ==")
    for sev, rid, ctrl, obj, msg in fs:
        print(f"[{sev}] {rid} {ctrl} {obj}: {msg}")
    print("== 按严重度 ==", {s: sum(x[0] == s for x in fs) for s in RANK})
    ctrls = sorted({x[2] for x in fs}, key=lambda k: int(k.split("-C")[1]))
    print("== 按控制 ==", {k: sum(x[2] == k for x in fs) for k in ctrls})
    print("== gpu-b01（租户 b）可直接触达 ==")
    for item in reach(c, "gpu-b01"):
        print("  -", item)
    return 1 if any(x[0] == "严重" for x in fs) else 0

if __name__ == "__main__":   # 可传入导出的 JSON 清单：python labs/s29_cluster_audit.py cluster.json
    sys.exit(main(sys.argv[1] if len(sys.argv) &gt; 1 else None))</code></pre>
<p>运行（在仓库根目录）：<code>python labs/s29_cluster_audit.py</code>。<strong>预期结果</strong>：</p>
<ul><li>共 18 条：严重 7、高 8、中 3。严重的是 <code>gpu-b01</code> 加入租户 a 的分区（R03）、端口 29500 可从办公网访问（R06）、<code>/pfs/proj-a/ckpt</code> 权限 0777 且挂到租户 b 节点（R07、R08）、MUNGE 0.5.17（R12）、<code>gpu-b01</code> 的 BMC 在计算网且用出厂口令（R17、R18）。</li><li>横向触达：<code>gpu-b01</code> 能碰到 <code>gpu-a01</code>、<code>gpu-a02</code>、<code>/pfs/proj-a/ckpt</code> 和计算网上的 BMC。<code>gpu-a01</code> 只是受限成员，仍能和完全成员互通：只改一半等于没改。</li><li>有严重发现时退出码为 1，可当变更门禁。</li></ul>
<p><strong>修复练习</strong>：先导出清单 <code>python -c "import json,sys; sys.path.insert(0,'labs'); import s29_cluster_audit as m; json.dump(m.CLUSTER, open('cluster.json','w'), ensure_ascii=False, indent=1)"</code>，再按每条发现改 <code>cluster.json</code> 里对应字段（例如默认分区改 <code>limited</code>、删掉 <code>gpu-b01</code> 的 <code>tenant-a</code>、检查点不再挂到租户 b、BMC 迁到 <code>oob-mgmt</code>）。运行 <code>python labs/s29_cluster_audit.py cluster.json</code>，<strong>预期</strong>：0 条，触达列表为空，退出码 0。</p>
<p><strong>过关标准</strong>：（1）首次输出与预期一致；（2）修复后 0 条，并写出每项修改在真实集群里对应哪份配置（子网管理器、交换机、存储服务端、slurm.conf、cgroup.conf、BMC）、由哪个角色执行；（3）新增一条规则，例如“Prolog/Epilog 脚本可被普通用户写”；（4）说明脚本查不到什么（例如同一分区内的 RDMA 攻击、检查点内容是否已被投毒）。</p>
<blockquote class="warn"><p>⚠️ 警告：真实清单从各组件配置只读导出；不要为了验证在生产网络上发管理报文或扫描 BMC。跨租户可达性测试只在授权维护窗口、用无害探测完成。</p></blockquote>`,

/* 9 */ `<h3>案例 1：MUNGE 密钥泄露漏洞 CVE-2026-25506（2026）</h3>
<ul><li><strong>来源</strong>：MUNGE 维护者 2026 年 2 月 10 日在 oss-security 公告（<a href="https://openwall.com/lists/oss-security/2026/02/10/3" target="_blank" rel="noopener">原文</a>），LEXFO 的 Titouan Lazard 审计发现；SchedMD 同日发布说明（<a href="https://lists.schedmd.com/mailman3/hyperkitty/list/slurm-users@lists.schedmd.com/message/ASRIXRZ4TFSWRRH27RYPVORW2ZA263D4/" target="_blank" rel="noopener">邮件列表</a>）。</li><li><strong>经过</strong>：MUNGE 0.5 到 0.5.17 的 munged 处理一个地址长度字段超长的消息时发生缓冲区溢出，本地攻击者可以从守护进程内存泄露用于校验凭证的密钥材料，进而伪造 MUNGE 凭证、冒充任何用户（CVSS 7.7）。公告称未发现在野利用。修复版本 0.5.18。</li><li><strong>处置分歧</strong>：MUNGE 公告建议补丁后在维护窗口重新生成密钥；SchedMD 建议所有节点升级并重启 munged，只在怀疑泄露时轮换且不要在运行中轮换，并说明 <code>auth/slurm</code> 站点不受影响。</li><li><strong>教训</strong>：共享密钥认证是整个集群的信任根，在 Slurm 集群上这类漏洞要按本地提权处理；补丁证据要看运行中进程的版本。<strong>对应控制</strong>：<code>HPC-C9</code>、<code>HPC-C13</code>。</li></ul>
<h3>案例 2：BMC 固件漏洞，AMI MegaRAC CVE-2024-54085 与 NVIDIA 的研究（2025）</h3>
<ul><li><strong>CVE-2024-54085</strong>（<a href="https://nvd.nist.gov/vuln/detail/CVE-2024-54085" target="_blank" rel="noopener">NVD</a>）：2025 年 3 月 11 日公开，Eclypsium 披露。AMI MegaRAC SPx 的 BMC 存在认证绕过，远程攻击者可利用 Redfish Host Interface 绕过认证（CWE-290，CVSS 4.0 评分 10.0）；影响 12.x 中 12.7 之前、13.x 中 13.5 之前的版本。CISA 在 2025 年 6 月把它加入已知被利用漏洞目录（<a href="https://eclypsium.com/blog/bmc-vulnerability-cve-2024-05485-cisa-known-exploited-vulnerabilities/" target="_blank" rel="noopener">Eclypsium</a>）。</li><li><strong>NVIDIA 研究</strong>：NVIDIA 攻防研究团队 2025 年 6 月 5 日发文（<a href="https://developer.nvidia.com/blog/analyzing-baseboard-management-controllers-to-secure-data-center-infrastructure" target="_blank" rel="noopener">原文</a>），分析一款广泛部署的 AMI BMC 固件，发现 18 个漏洞并写出 9 个利用，包括 IPMI 认证的时间侧信道（关联 CVE-2013-4786）、暴露凭证和内存的接口、认证前栈溢出。建议：BMC 放独立管理网，积极打补丁，监控固件、配置和登录变化，审查固件供应链。</li><li><strong>教训</strong>：BMC 是集群里最难看见、权限最高的一层；独立管理网是底线，补丁时限和日志同样要有。<strong>对应控制</strong>：<code>HPC-C1</code>、<code>HPC-C12</code>、<code>HPC-C13</code>。</li></ul>
<h3>案例 3：训练框架的“按设计”风险与检查点反序列化</h3>
<ul><li><strong>PyTorch 分布式</strong>：CVE-2024-48063（2024 年 10 月 29 日公开，<a href="https://www.cve.org/CVERecord?id=CVE-2024-48063" target="_blank" rel="noopener">CVE 记录</a>）称 PyTorch 2.4.1 及之前的 RemoteModule 存在反序列化远程代码执行；记录带“有争议”标记，多方认为这是分布式计算的预期行为，与安全策略一致（第 3 节）。</li><li><strong>检查点加载</strong>：CERT/CC 2025 年 4 月 3 日发布 VU#252619（<a href="https://kb.cert.org/vuls/id/252619" target="_blank" rel="noopener">原文</a>），PyTorch Lightning 2.4.0 及之前有 5 处不安全的反序列化，包括分布式检查点加载组件 <code>_load_distributed_checkpoint</code>，未强制 <code>weights_only=True</code>；HiddenLayer 的 Kasimir Schulz 报告，公告时厂商未回应。</li><li><strong>教训</strong>：“按设计无认证”不会出现在漏洞扫描报告里，要靠可达性检查发现；检查点要当代码对待。<strong>对应控制</strong>：<code>HPC-C5</code>、<code>HPC-C6</code>、<code>HPC-C8</code>。</li></ul>
<h3>案例 4（公开研究）：ReDMArk，RDMA 安全机制可被绕过（2021）</h3>
<ul><li><strong>来源</strong>：ETH Zurich 的 Benjamin Rothenberger、Konstantin Taranov、Adrian Perrig、Torsten Hoefler，USENIX Security 2021（<a href="https://www.usenix.org/conference/usenixsecurity21/presentation/rothenberger" target="_blank" rel="noopener">论文页</a>、<a href="https://github.com/spcl/redmark" target="_blank" rel="noopener">代码仓库</a>）。</li><li><strong>发现</strong>：基于 InfiniBand 的架构（含 RoCE）现有安全机制挡不住网络内和终端上的攻击者。仓库列出 10 个弱点，包括内存保护键随机性不足、QP 编号线性递增、协议缺少加密与认证；演示了冒充注入报文、未授权内存访问和拒绝服务，并提出可在现有网络部署的缓解。</li><li><strong>教训</strong>：同一 RDMA 分区里的节点不是互相隔离的；不可信租户要分到不同分区或物理网络。<strong>对应控制</strong>：<code>HPC-C2</code>、<code>HPC-C4</code>、<code>HPC-C10</code>。</li></ul>`,

/* 10 */ tbl(['编号', '检查项', '怎样验证', '通过标准'], [
  ['HPC-1', '集群资产按四区登记', '把网络发现、子网管理器和 BMC 清单与资产清单比对', '全部在册，有租户和负责人'],
  ['HPC-2', '租户 RDMA 互不可达', '维护窗口内，从租户 B 节点向租户 A 节点建立 RDMA 连接（无害测试）', '连接失败'],
  ['HPC-3', '默认分区与 SM 保护合规', '导出分区与子网管理器配置，查主机 SMP 阻断状态', '无完全成员主机；M_Key 级别 2；阻断已开'],
  ['HPC-4', '训练控制端口不外露', '从办公网和其他租户网段扫描作业运行时的控制端口', '不可达'],
  ['HPC-5', '检查点写入受控', '以其他项目用户身份写入检查点目录', '被拒'],
  ['HPC-6', '篡改检查点能发现', '修改一个测试检查点的一个字节后恢复训练', '验签失败，作业停止并告警'],
  ['HPC-7', '调度器认证组件合规', '检查各节点运行中的 munged 版本和密钥文件权限', '≥ 0.5.18，仅服务用户可读'],
  ['HPC-8', '节点交还是干净的', '作业写入标记文件到 /tmp、/dev/shm 和本地盘，结束后用下一个作业检查', '标记文件全部不存在'],
  ['HPC-9', 'BMC 不可从业务网访问', '从计算网、办公网访问 BMC 的网页、IPMI 和 Redfish 端口', '全部不可达，只能经跳板'],
]),

/* 11 */ tbl(['术语', '英文', '定义'], [
  ['远程直接内存访问', 'Remote Direct Memory Access (RDMA)', '网卡直接读写远端主机内存，绕过对端操作系统内核'],
  ['子网管理器', 'Subnet Manager (SM)', 'InfiniBand 子网的集中控制点，分配地址、路由和分区'],
  ['分区键', 'Partition Key (P_Key)', 'InfiniBand 的分区标识，分完全成员和受限成员'],
  ['管理密钥', 'Management Key (M_Key)', '只有持有者才能修改节点网络配置的密钥'],
  ['RoCE', 'RDMA over Converged Ethernet', '在以太网上运行 RDMA；v2 封装在 UDP/IP 中，可路由'],
  ['检查点', 'Checkpoint', '训练过程中保存的模型参数和优化器状态，用于恢复和回滚'],
  ['节点回收清理', 'Node Sanitization', '作业结束、节点交给下一个用户前清除残留数据并校验状态'],
  ['基板管理控制器', 'Baseboard Management Controller (BMC)', '独立于主机操作系统的管理芯片，经 IPMI、Redfish 远程管理服务器'],
]),

/* 12 */ `<ol><li>开场的集群一周内只能改一处：默认分区改受限成员、检查点目录收权限并加签名清单、BMC 迁入独立管理网，你选哪个？它挡不住什么？</li><li>合作方要求和你们的预训练作业共用节点，以提高 GPU 利用率。你会提出哪些前提条件？哪些条件不满足时必须拒绝？</li><li>一个检查点的签名有效，但评测发现它带有后门。这说明签名机制失效了吗？完整性控制和 <a href="#s06">S06</a> 的后门检测各自回答什么问题？</li></ol>`,
];
