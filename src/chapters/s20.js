BODY.s20 = [
/* 开场 */ `<p>某公司（示例）一年前就规定：所有 AI 系统要先登记，拿到登记号才能申请模型 API 密钥（<a href="#s18">S18</a> 的 <code>GOV-C2</code>）。登记表里有 14 个系统，每个都有负责人和风险等级。安全团队认为“AI 资产已经管起来了”。</p>
<p>一个周五下午，一位外部研究者发来邮件：贵公司有一个向量数据库在公网上开放，不用密码就能查询，里面是供应商发票和付款台账（示例）。安全团队查遍登记表，找不到这个系统。追下去才知道：财务部的开发者用个人账号的模型 API 写了一个“发票核对机器人”，向量库是他在测试账号里开的，密钥直接写在代码里。机器人还能读外部邮件、能对外发邮件。整个过程没有申请过任何东西，所以登记流程根本没机会拦它。</p>
<p>事后盘点又找出 30 多个“登记表外”的 AI：员工在浏览器里用的公共聊天工具、市场部授权给第三方会议纪要 AI 的邮箱和网盘权限、CRM 里悄悄开启的 AI 起草功能、工程师笔记本上对局域网开放的本地模型和编码 Agent。<strong>登记只管得住走正规流程的系统；看不见的资产，后面所有控制都覆盖不到。</strong>本章讲怎样主动、持续地把它们找出来，评估配置风险，并把影子 AI 管起来而不是一封了之。</p>`,

/* 1 */ `<p><strong>AI 资产发现与态势管理</strong>（AI Security Posture Management，AI-SPM）：从网络、身份、代码、云和终端等多个来源持续发现企业里的模型、推理端点、AI 应用、Agent、数据集、MCP 服务器和 AI SaaS，把它们和数据、身份、工具的关系建成一张<strong>资产图谱</strong>，在图上按规则持续评估配置风险，并把问题送进现有的工单、漏洞管理和网关策略里处置。<strong>影子 AI</strong>（Shadow AI）是其中没有经过登记和准入的那部分。</p>
<p>它和 <a href="#s18">S18</a> 的登记是两个方向：登记是“自己报上来”，发现是“主动找出来”；两者比对的差集，就是要处理的影子 AI。</p>
<blockquote class="analogy"><p>🎯 打个比方：城市管理有两本账。一本是户籍登记，靠居民自己来办；另一本是网格员挨家挨户巡查，看实际住了谁、有没有私搭乱建、消防通道堵没堵。户籍是 <code>GOV-C2</code>，巡查是发现，消防检查是态势规则。</p><p>局限：房子不会在几分钟里冒出来，AI 资产会：一行命令就能在笔记本上起一个模型服务。巡查也看不到房间里在做什么：加密流量和个人设备上的用法，发现能力有天然盲区。另外，影子 AI 多数源于员工的需求没被满足，只巡查不提供合规的替代，问题会换个地方出现。</p></blockquote>`,

/* 2 */ `<p>本章的“攻击者”有两类：一类是外部攻击者，他们找的是企业自己都不知道的暴露面；另一类不是攻击者，而是出于好意绕开流程的员工，他们制造了风险，后果却和被攻击一样。</p>
${tbl(['角色', '能控制或利用的东西（源）', '可能的后果（汇）', '前提条件'], [
  ['互联网扫描者', '公网上无鉴权的推理端点、向量库、笔记本和管理面（用搜索引擎找默认端口和服务特征）', '免费使用算力、读出向量库里的业务数据、替换模型或上传恶意模型', '资产没有登记，配置没有基线检查（见 <a href="#s24">S24</a>）'],
  ['拿到泄露密钥的人', '写在代码、镜像、笔记本、配置文件里的模型 API 密钥和模型仓库令牌', '盗刷额度；有写权限时改模型仓库，变成供应链攻击（<a href="#s08">S08</a>）', '密钥没进密钥管理，代码扫描不覆盖 AI 密钥'],
  ['外部内容作者', '未登记 Agent 会读的网页、邮件、文档', '注入后借 Agent 的工具外发数据或执行命令（<a href="#s01">S01</a>、<a href="#s05">S05</a>）', 'Agent 绕过了工具网关和策略引擎'],
  ['第三方 AI 供应商与插件', 'OAuth 授权拿到的邮箱、日历、网盘权限；浏览器扩展能读的页面', '企业数据流入未评审的第三方，可能被保留或用于训练', '员工可以自行授权第三方应用；SaaS 默认开启 AI 功能'],
  ['员工（无意）', '自己贴进公共 AI 服务的文本和文件', 'L3/L4 数据离开企业边界', '没有批准的替代工具，或替代工具不好用'],
  ['恶意内部人或被盗账号', '无人管理的 AI 资产（没有日志、没有网关）', '利用“看不见的通道”外传数据而不触发告警', '资产不在监控范围（<a href="#s17">S17</a>）'],
])}
<p>把这张表倒过来看，就是发现能力要覆盖的范围：哪里会冒出 AI 资产，哪里就要有一个发现源。表中每一行的“前提条件”都有同一个根：<strong>资产不在清单里</strong>。所以 AI-SPM 的第一目标不是“拦住攻击”，而是“缩小看不见的部分”。</p>`,

/* 3 */ `<h3>七类 AI 资产怎样绕过登记</h3>
<p>模型文件从公共仓库直接下载；推理端点起在已有的云账号和 GPU 主机上，不触发采购；AI 应用用个人或团队账号的密钥，不向平台申请；Agent 的工具和编码 Agent 的 MCP 配置是代码或本地文件（<a href="#s22">S22</a>）；RAG 向量库和微调数据集走数据平台的普通权限；MCP 服务器装在终端上，网络侧只看到它连的后端；AI SaaS 不花钱（员工直接用、员工自行授权第三方应用）或已在合同里（已采购 SaaS 默认开启的新 AI 功能）。七类资产都不经过“申请”这一步，所以登记流程拦不住它们。</p>
<h3>态势问题的六种根因</h3>
<p>发现之后要回答“这个资产危险吗”。危险不取决于“用了 AI”，而取决于它送了什么数据、能调什么工具、对谁暴露。</p>
${tbl(['根因', '原理', '练习里的规则'], [
  ['暴露', '推理服务和数据存储为方便调试而监听所有地址、关掉鉴权；很多 AI 组件的默认配置面向单机实验', '<code>SPM-R01</code>、<code>SPM-R02</code>'],
  ['凭证', '模型密钥和模型仓库令牌写进代码、笔记本、镜像；范围过大或几乎不过期', '<code>SPM-R03</code>'],
  ['能力组合', '同一个 Agent 能读不可信内容、读敏感数据、对外发送或执行（<a href="#s01">S01</a> 的致命三要素）；单看每项都合理', '<code>SPM-R04</code>'],
  ['未准入组件', '用了没评审的模型服务、模型文件或 MCP 服务器', '<code>SPM-R05</code>、<code>SPM-R06</code>'],
  ['第三方授权', 'OAuth 授权范围过宽、发布者未验证；SaaS 的 AI 功能处理高级别数据却没评审', '<code>SPM-R07</code>'],
  ['失管', '没有登记、没有负责人，或评测已过期', '<code>SPM-R08</code>、<code>SPM-R09</code>'],
])}
<h3>为什么发现难</h3>
<ol><li><strong>来源多，格式各异。</strong>代理日志一行一个连接，代码扫描一个文件一条命中，云 API 返回资源对象，SaaS 后台给授权记录，终端报进程和配置文件。没有统一模型就无法比对。</li><li><strong>同一资产多处出现。</strong>开场的发票机器人在代理日志里是服务账号访问模型服务，在代码平台是一个仓库，在云账号是一个向量库。不归并就会开三张工单、找三个负责人。</li><li><strong>“用了 AI”不等于“有风险”。</strong>只处理公开数据的润色脚本和能读财务盘再对外发邮件的 Agent，在网络日志里都只是“访问了模型 API”。风险要从关系里算。</li><li><strong>盲区是结构性的。</strong>个人设备、个人网络、浏览器扩展，网络侧看不全。发现只能缩小盲区，所以处置必须让员工愿意走正规通道。</li><li><strong>寿命短。</strong>实验端点几天就关，季度盘点会错过，但它们活着时可能已经暴露过。</li></ol>
<p>攻击者的发现成本很低：互联网资产搜索引擎收录开放端口和服务特征，代码平台能按密钥前缀搜索。第 9 节的两项公开研究就是这样各找出了上千个暴露的模型服务和有效令牌。<strong>企业自己的发现至少要和攻击者一样快。</strong></p>
<blockquote class="warn"><p>⚠️ 警告：只对企业自己拥有并获授权的地址和账号做发现（见 <a href="#f05">F05</a>）。用公开搜索引擎查自己的暴露面属于被动发现；主动探测第三方地址需要授权。</p></blockquote>`,

/* 4 */ `<p>思路：<strong>先看全，再看准，最后分级处置</strong>。按层看：</p>
${tbl(['层', '措施', '能解决什么', '解决不了什么'], [
  ['发现层', '六类只读连接器（见下表）', '走企业网络、账号、代码平台的大部分 AI 用法', '个人设备和个人网络；没接入的账号'],
  ['归并层', '按归并键合成资产节点；临时编号，登记后换正式号', '重复计数、重复工单；找到负责人', '归并键缺失时误并或漏并，需人工确认'],
  ['图谱层', '连上模型、数据、工具、身份、暴露关系', '让风险可计算', '关系数据不全时低估风险'],
  ['态势层', '规则库打分；攻击路径分析', '把几百条发现排成优先级', '只发现已知问题类型'],
  ['处置层', '影子 AI 三档；态势问题进漏洞管理', '不一刀切地控制高风险数据流', '员工换个人设备绕开'],
  ['流程层', '登记即入口；认领时限；例外到期；批准替代', '让走正规通道比绕开更省事', '替代工具不好用时流程会被绕开'],
])}
<h3>六类发现源</h3>
${tbl(['发现源', '识别什么', '怎样识别', '盲区'], [
  ['出口代理 / DNS', '访问 AI 服务的员工和工作负载；上传数据的级别', 'AI 服务域名清单 + DLP 分级', '个人网络；直连 IP；新域名'],
  ['身份与 SaaS 后台', '员工授权的第三方 AI 应用；SaaS 里开启的 AI 功能', '读授权记录的应用、权限范围、发布者验证状态；读功能开关', '没接企业身份的 SaaS'],
  ['代码仓库', 'SDK 导入、模型 API 地址、硬编码密钥、MCP 配置', '依赖与导入匹配；按官方密钥前缀写正则；扫描 <code>.cursor/mcp.json</code>、<code>.vscode/mcp.json</code> 等', '不在企业代码平台的代码'],
  ['云账号', '托管模型、推理端点、GPU 实例、向量库、模型存储', '只读枚举 API；查网络暴露与鉴权', '没纳管的个人或测试账号'],
  ['终端', '本地模型运行时、编码 Agent 与 MCP 配置、浏览器 AI 扩展', '终端管理代理上报进程、监听地址、配置文件、扩展（<code>DEV-C1</code>）', '未纳管设备；容器内部'],
  ['运行时遥测', '已接网关的调用里出现的新模型、新工具', '网关日志；OpenTelemetry 生成式 AI 属性 <code>gen_ai.provider.name</code>、<code>gen_ai.request.model</code>、<code>gen_ai.tool.name</code>', '没接网关的调用'],
])}
<p>特征以官方文档为准。例如 Claude Desktop 的 MCP 配置文件是 <code>claude_desktop_config.json</code>，服务器写在 <code>mcpServers</code> 下（<a href="https://modelcontextprotocol.io/docs/develop/connect-local-servers" target="_blank" rel="noopener">MCP 文档</a>）；Ollama 默认只监听 <code>127.0.0.1:11434</code>，设置 <code>OLLAMA_HOST</code> 后可对网卡开放（<a href="https://docs.ollama.com/faq" target="_blank" rel="noopener">Ollama FAQ</a>），所以终端上报要带监听地址。</p>
<h3>归并、打分与攻击路径</h3>
<ul><li><strong>归并键按可信度</strong>：已有登记号 ＞ 云资源标签里的应用名 ＞ 仓库名 ＞ 服务账号 ＞ OAuth 客户端 ID ＞ 服务域名（员工直接用的 SaaS 按服务归并，不按人）。每次归并记录依据，认领时可见。</li><li><strong>负责人推断</strong>：登记表 ＞ 仓库负责人 ＞ 资源标签 ＞ SaaS 管理员 ＞ 终端主人。员工直接用的 SaaS 标“待认领”并列出使用者。</li><li><strong>编号</strong>：发现阶段用临时号（练习里是 <code>NEW-xx</code>），补齐登记后换成 <code>AI-xxxx</code>，此后日志和工单都带正式号（<a href="#f06">F06</a> 的 <code>ENT-C1</code>）。</li><li><strong>态势分</strong>：命中规则的严重度之和（练习示例：严重 10、高 6、中 3、低 1），按阈值映射风险等级。生产环境再乘暴露系数和数据系数。态势分只能调高 <a href="#s18">S18</a> 的 <code>GOV-C3</code> 按用途定的等级，不能调低。</li><li><strong>攻击路径</strong>：在图上找“不可信输入 → Agent → 外发或执行工具 → L3 以上数据”的完整链路，按数据级别和暴露排序。未审核的 MCP 服务器按最坏情况算“能执行”。</li></ul>
<h3>影子 AI 三档处置</h3>
${tbl(['档位', '条件（示例）', '动作'], [
  ['放行并记录', '批准的服务', '记日志，进用量统计'],
  ['提示并引导', '未批准，数据 ≤ L2', '弹出提示和批准替代入口；给负责人开登记工单'],
  ['阻断', '未批准，数据 ≥ L3；或命中严重态势问题', '出口或 DLP 阻断上传，提示替代入口，通知员工和直属负责人'],
])}
<p><strong>阻断永远带替代方案</strong>；没有批准替代的类别，给“提交准入申请”入口，申请量作为采购优先级依据。工作负载（服务账号）的影子调用不做内联阻断，以免打断生产，走工单限期迁到 AI 网关（<a href="#a01">A01</a> 的 <code>AIC-C3</code>）。</p>
<p><strong>自动修复的边界</strong>：可以自动开工单、把未准入服务设为“提示”、吊销已确认泄露的密钥（先通知负责人）；不建议自动关闭云资源、删仓库文件、撤销整个部门的授权，因为归并可能出错。例外是公网无鉴权且含 L3 以上数据：先隔离网络访问，再通知。</p>`,

/* 5 */ `<h3>参考架构</h3>
<pre>  发现连接器（只读凭证，跑在安全团队账号下）
  ───────────────────────────────────────────
  出口代理/DNS ──┐
  身份与 SaaS ───┤
  代码仓库扫描 ──┤   信号（统一格式）
  云账号 API  ───┼──────────────► 归并与打标 ──► AI 资产图谱 ──► 规则引擎 + 攻击路径
  终端代理    ───┤                （归并键·       （节点：资产         │
  网关/链路追踪 ─┘                 临时号）        边：模型·数据·      │
                                      ▲             工具·身份·暴露）   │
                     登记库（S18）────┘ 比对：已登记 / 未登记           │
                                                                         ▼
  ┌──────────────── 处置（复用现有系统，不另建执行通道） ─────────────────┐
  │ 工单：负责人认领、补登记 ── 登记号回填 ──► AI 网关 / 证据库（S18）     │
  │ 漏洞管理：态势问题按严重度和时限跟踪                                   │
  │ AI 网关与出口策略：放行并记录 / 提示并引导 / 阻断                      │
  │ SIEM：新发现的高风险资产、严重态势问题告警（S17）                      │
  │ CMDB：资产与云资源、主机、仓库双向关联                                  │
  └─────────────────────────────────────────────────────────────────────────┘</pre>
<p>读图要点：连接器只读，处置全部复用现有系统，AI-SPM 自己不持有写权限；登记库是比对基准，差集就是影子 AI；图谱里有全公司 AI 资产的暴露面和密钥位置，本身按 L3 数据保护。局限：图谱的准确度取决于连接器覆盖率，覆盖率要度量（<code>SPM-C12</code>）。</p>
<h3>资产节点字段（与 T06 一致）</h3>
<p>键名就是 <a href="#t06">T06</a> 登记表和练习脚本 CSV 的列名，填好的登记表能直接导入图谱和平台。</p>
${tbl(['键名', '含义', '取值'], [
  ['<code>asset_id</code>', '资产编号', '正式号 <code>AI-0001</code>（与 <a href="#f06">F06</a> 统一事件一致）；临时号 <code>NEW-xx</code>'],
  ['<code>name</code> / <code>asset_type</code>', '名称 / 资产类型', '<code>model</code>、<code>endpoint</code>、<code>app</code>、<code>agent</code>、<code>dataset</code>、<code>mcp_server</code>、<code>ai_saas</code>'],
  ['<code>owner</code> / <code>business_purpose</code>', '负责人 / 业务用途', '能接工单的人或团队；用途一句话，都由负责人确认'],
  ['<code>data_level</code> / <code>model_access</code>', '数据级别 / 使用方式', 'L1–L4、M1–M4，口径见 <a href="#t05">T05</a>'],
  ['<code>model_source</code> / <code>model_signature</code>', '模型来源 / 签名校验', '供应商/模型@版本；<code>verified</code>、<code>unsigned</code>、<code>not_applicable</code>（<code>SC-C6</code>）'],
  ['<code>deploy_location</code> / <code>exposure</code>', '部署位置 / 对外暴露', '账号与区域、集群、终端；<code>internal</code>、<code>public_auth</code>、<code>public_noauth</code>、<code>lan_noauth</code>、<code>vendor</code>'],
  ['<code>tools</code>', '工具与能力', '工具名:能力，能力取 <code>read_untrusted</code>、<code>read_data</code>、<code>write_internal</code>、<code>send_external</code>、<code>exec</code>'],
  ['<code>risk_tier</code> / <code>last_eval</code>', '风险等级 / 上次评测', '<code>high</code>、<code>medium</code>、<code>low</code>（与 F06 一致）；日期'],
  ['<code>status</code>', '登记状态', '<code>shadow</code>、<code>pending</code>、<code>registered</code>、<code>exception</code>、<code>retired</code>'],
  ['<code>discovered_by</code> / <code>first_seen</code> / <code>last_seen</code>', '发现来源 / 首次与最近发现', '<code>proxy</code>、<code>repo</code>、<code>cloud</code>、<code>saas</code>、<code>endpoint</code>、<code>trace</code>、<code>registry</code>'],
  ['<code>controls</code> / <code>exception_id</code>', '适用控制基线 / 例外编号', '控制编号（如 <code>GOV-C7</code>、<code>ACP-C1</code>）；例外台账编号（<code>ENT-C5</code>）'],
])}
<p><strong>图谱的边</strong>：<code>uses_model</code>（资产 → 模型或服务，查谁在用未准入模型、换模型时的影响面）、<code>reads_data</code>（→ 数据集，带级别）、<code>calls_tool</code>（→ 工具或 MCP 服务器，带能力，用于能力组合和攻击路径）、<code>exposed_to</code>（→ 公网、局域网、部门、供应商）、<code>owned_by</code> 与 <code>runs_on</code>（→ 负责人；云资源、主机、仓库，与 CMDB 关联）。流水线生成的 AI 物料清单（<a href="https://cyclonedx.org/capabilities/mlbom/" target="_blank" rel="noopener">CycloneDX ML-BOM</a> 或 SPDX 3.0 的 AI 部分，见 <code>SC-C9</code>）可以直接变成 <code>uses_model</code> 和 <code>reads_data</code> 边。</p>
<h3>控制清单</h3>
${tbl(['编号', '控制', '做法', '优先级', '负责人', '证据'], [
  ['SPM-C1', '六类发现源全覆盖', '六类源各有连接器；新云账号、新代码组织自动纳入', 'P0', '安全架构 + 平台工程', '连接器清单；覆盖率报表'],
  ['SPM-C2', 'AI 特征库', 'AI 服务域名、SDK 包名、密钥前缀、MCP 配置路径、运行时默认端口；每月更新', 'P0', '安全工程', '特征库版本与变更记录'],
  ['SPM-C3', '归并与临时编号', '按归并键可信度归并并记录依据；登记后换正式号（对接 <code>ENT-C1</code>、<code>GOV-C2</code>）', 'P0', '安全工程', '归并日志；抽样核对记录'],
  ['SPM-C4', '负责人推断与认领时限', '自动开工单；高风险 5 个、其他 15 个工作日内认领（示例）；超时升级', 'P0', '安全运营 + 业务负责人', '工单时效报表'],
  ['SPM-C5', '关系建模', '维护模型、数据、工具、身份、暴露五类边；数据级别取自 <code>SD-C1</code>', 'P1', '安全工程 + 数据安全', '图谱模式定义；边的覆盖率'],
  ['SPM-C6', '态势规则库', '规则有编号、严重度、修复建议和关闭时限；新规则先观察两周再告警', 'P0', '安全架构', '规则库版本；误报复核记录'],
  ['SPM-C7', '攻击路径分析', '每天找“不可信输入 → Agent → 外发或执行 → L3 以上数据”路径并排序', 'P1', '安全架构', '路径报表；处理记录'],
  ['SPM-C8', '影子 AI 三档处置', '按是否批准和数据级别放行、引导、阻断；阻断必带替代入口', 'P0', '安全运营 + 网络', '网关与出口策略；处置统计'],
  ['SPM-C9', '批准替代与准入通道', '聊天、写代码、会议纪要、翻译、图片等常见类别各有批准工具；准入申请有时限', 'P0', 'IT + 采购 + 安全', '批准工具清单；申请处理时长'],
  ['SPM-C10', '平台集成', '同步 CMDB；态势问题进漏洞管理；登记号回填网关和证据库；高风险发现进 SIEM', 'P1', '平台工程 + SOC', '集成配置；同步记录'],
  ['SPM-C11', '第三方 AI 授权与功能监测', '持续读 OAuth 授权和 SaaS AI 开关；新增即触发评审（对接 <code>GOV-C8</code>）', 'P1', 'IT + 安全', '授权清单；评审记录'],
  ['SPM-C12', '发现能力自检', '每季度在测试账号、仓库、终端预埋已知资产，核对召回', 'P2', '安全工程', '自检报告；漏检原因'],
  ['SPM-C13', 'AI-SPM 自身安全与隐私', '连接器只读；图谱按 L3 保护；员工使用数据只用于安全目的，事先告知，设保留期', 'P0', '安全架构 + 法务合规', '权限清单；告知文本；访问审计'],
])}`,

/* 6 */ `<h3>落地步骤</h3>
${tbl(['阶段', '目标', '关键动作'], [
  ['0–30 天：先看见', '拿到第一版全景', '用已有日志一次性盘点：代理按 AI 域名统计（<code>SPM-C2</code>）、代码平台搜 SDK 和密钥、云账号枚举端点和向量库；与登记表比对；先处理公网无鉴权和硬编码密钥'],
  ['30–90 天：建图谱与流程', '从一次性盘点变成持续发现', '连接器常态运行（<code>SPM-C1</code>）；归并与临时编号（<code>SPM-C3</code>）；认领工单与时限（<code>SPM-C4</code>）；规则库上线（<code>SPM-C6</code>）；发布批准替代清单后再上影子 AI 三档处置（<code>SPM-C8</code>、<code>SPM-C9</code>）'],
  ['90 天后：常态化', '让清单自己保持完整', '攻击路径分析（<code>SPM-C7</code>）；与 CMDB、漏洞管理、网关、证据库集成（<code>SPM-C10</code>）；第三方授权监测（<code>SPM-C11</code>）；每季度发现能力自检（<code>SPM-C12</code>）；未登记数进入治理委员会的季度指标（<a href="#s18">S18</a>）'],
])}
<p>顺序有讲究：<strong>先发布批准替代，再开阻断</strong>。没有替代就阻断，员工会转向个人设备和个人网络，发现能力随之失明。</p>
<h3>角色分工（RACI）</h3>
<p>R 负责执行，A 最终负责，C 需要咨询，I 需要知会。</p>
${tbl(['工作', '安全架构', '安全运营', '平台工程', 'IT（终端/网络/身份）', '法务合规', '业务负责人'], [
  ['发现连接器与特征库', 'A', 'C', 'R', 'R', 'I', 'I'],
  ['归并、图谱与态势规则', 'A/R', 'C', 'R', 'C', 'I', 'I'],
  ['负责人认领与补登记', 'C', 'R', 'C', 'I', 'I', 'A'],
  ['态势问题修复', 'C', 'C', 'R', 'R', 'I', 'A'],
  ['影子 AI 处置与批准替代', 'A', 'R', 'C', 'R', 'C', 'C'],
  ['员工告知与数据使用边界', 'C', 'C', 'I', 'C', 'A/R', 'I'],
])}
<h3>度量指标</h3>
${tbl(['指标', '怎样计算', '目标（示例）'], [
  ['未登记 AI 资产数', '图谱里 <code>status = shadow</code> 的节点数，按类型和部门拆分', '逐月下降；高风险未登记为 0'],
  ['从出现到登记的中位时长', '<code>first_seen</code> 到登记完成的天数中位数', '≤ 10 个工作日'],
  ['高风险态势问题存量与平均关闭时间', '严重和高的未关闭问题数；关闭耗时均值', '严重 ≤ 7 天关闭，高 ≤ 30 天'],
  ['影子流量引导率', '被引导到批准工具后，员工转而使用批准工具的比例（按人去重，30 天窗口）', '≥ 60%；低于目标说明替代工具不好用'],
  ['发现覆盖率', '已接入连接器的云账号、代码组织、受管终端 ÷ 总数', '云和代码 100%，终端 ≥ 95%'],
  ['自检召回率', '预埋测试资产被发现的比例（<code>SPM-C12</code>）', '100%'],
])}
<h3>常见坑</h3>
<ol><li><strong>一刀切封禁公共 AI 服务。</strong>后果：员工改用手机和家里的网络，数据照样流出，而且企业从此看不见。对策：先发布批准替代，阻断只针对 L3 以上数据，并带上替代入口。</li><li><strong>只看网络日志。</strong>后果：代码里的硬编码密钥、云上的无鉴权向量库、终端上的编码 Agent 全部漏掉。对策：六类发现源都要有，至少先补代码和云两类。</li><li><strong>只做清单不做态势。</strong>后果：清单越来越长，没人知道先处理哪个；第一次全量扫描开出几百张工单，业务团队整体忽略。对策：每个资产算态势分，先只对严重和高开工单，工单里写清归并依据和修复建议。</li><li><strong>连接器权限过大。</strong>后果：为了“方便”给发现系统管理员权限，它成了新的高价值目标。对策：连接器只读，处置走已有系统（<code>SPM-C13</code>）。</li><li><strong>把影子 AI 发现变成员工监控。</strong>后果：员工抵触，劳动和个人信息合规风险上升。对策：事先告知用途和范围；报表按部门和服务聚合；个人明细只在处置具体事件时由授权人员查看。</li></ol>`,

/* 7 */ tbl(['框架', '对应条目', '怎样用'], [
  ['OWASP LLM Top 10 2026', '<code>LLM04:2026</code> 供应链（未准入的模型、服务和 MCP 服务器）；相关：<code>LLM02:2026</code> 敏感信息泄露（影子 AI 外传数据）、<code>LLM03:2026</code> 过度代理（能力组合）、<code>LLM06:2026</code> 无界消耗（暴露端点被盗用算力）', '态势规则按 OWASP 编号打标签，报告里可以按条目统计'],
  ['OWASP Agentic Top 10 2026', '<code>ASI04</code> Agentic Supply Chain Vulnerabilities；<code>ASI03</code> Identity &amp; Privilege Abuse', '未登记 Agent 和未审核 MCP 服务器属于 ASI04；Agent 用个人密钥、权限过大属于 ASI03'],
  ['MITRE ATLAS', '<code>AML.T0049</code> Exploit Public-Facing Application；<code>AML.T0040</code> AI Model Inference API Access；<code>AML.T0055</code> Unsecured Credentials；<code>AML.T0083</code> Credentials from AI Agent Configuration；<code>AML.T0007</code> Discover AI Artifacts；<code>AML.T0034</code> Cost Harvesting', '把暴露端点、泄露密钥、Agent 配置里的凭证对应到攻击者技术，用于告警规则命名和红队计划'],
  ['NIST AI RMF 1.0', '<code>GOVERN 1.6</code>（有机制清点 AI 系统，并按风险优先级配置资源）；<code>MANAGE 3.1</code>（持续监测第三方资源的风险与收益）；<code>MEASURE 2.7</code>（评估并记录安全与韧性）；MAP（识别用途与数据）', '未登记数、发现覆盖率放进 GOVERN 的证据；第三方 AI 授权监测放进 MANAGE 3.1'],
  ['ISO/IEC 42001:2023', '附录 A 的 A.4 AI 系统的资源（A.4.2 资源文档化）；A.10 第三方与客户关系；A.9 AI 系统的使用', '图谱导出的资产清单作为 A.4.2 的证据；第三方 AI 授权评审作为 A.10 的证据'],
  ['中国法规', '《数据安全法》第二十一条（数据分类分级保护）、第二十七条（全流程数据安全管理制度）；《生成式人工智能服务管理暂行办法》（面向境内公众提供服务时）', '数据级别是影子 AI 处置档位的依据；员工把数据发往第三方 AI 属于数据处理活动，要纳入管理制度'],
]),

/* 8 */ `<p>前提：已按 <a href="#f04">F04</a> 建好 <code>ai-sec-lab/</code>。只用 Python 标准库，不联网，不调用模型。数据全部合成：域名用 <code>.example</code>，密钥是 <code>demo_sk_</code> 开头的假值。</p>
<p><strong>实验目标</strong>：把五类发现源的记录统一成信号，归并成资产图谱，跑 9 条态势规则和攻击路径分析，给出影子 AI 三档处置，输出 T06 列名的登记表草稿。本练习偏“图谱和打分”；从模拟日志里逐个挖出影子 AI 的完整关卡在 <a href="#p13">P13</a>。保存为 <code>labs/s20_spm.py</code>：</p>
<pre><code>"""S20：多源发现 → AI 资产图谱 → 态势规则打分 → 影子 AI 处置。只用标准库和合成数据（示例）。"""
import csv, json, re, sys
from datetime import date

LV = {"L1": 1, "L2": 2, "L3": 3, "L4": 4}
SEV = {"严重": 10, "高": 6, "中": 3, "低": 1}
REGISTRY = {"cs-assistant": ("AI-0101", "客服问答助手", "app", "cs-app", "2026-10-15"),   # 现有登记表
            "soc-triage": ("AI-0102", "告警分诊 Agent", "agent", "soc-lead", "2026-03-02"),
            "chat.approved-ai.example": ("AI-0103", "企业版聊天助手", "ai_saas", "it-collab", "2026-09-20")}
APPROVED = {"api.llm-a.example", "chat.approved-ai.example", "self-hosted/qwen2.5-7b"}
AI_DOMAINS = {"api.llm-a.example": "model_api", "api.public-ai.example": "model_api",
              "chat.approved-ai.example": "chat", "chat.public-ai.example": "chat",
              "notes-ai.example": "meeting_ai", "img-ai.example": "image_gen"}
ALTERNATIVE = {"chat": "AI-0103 企业版聊天助手", "model_api": "AI 网关"}
MCP_CATALOG = {"web-fetch": ("read_untrusted", 0), "mail": ("send_external", 0), "fin-share": ("read_data", 4)}
PROXY = """ts,src,host,dlp
2026-11-03,svc:cs-assistant,api.llm-a.example,L2
2026-11-05,svc:invoice-bot,api.public-ai.example,L3
2026-11-12,user:u-fin3,chat.public-ai.example,L3
2026-11-14,user:u-mkt2,chat.public-ai.example,L1
2026-11-18,user:u-hr1,notes-ai.example,L2
2026-11-21,user:u-dev7,chat.approved-ai.example,L3
2026-11-25,user:u-mkt5,img-ai.example,L1
2026-11-26,user:u-ops4,docs.internal.example,L2"""
REPOS = {  # 仓库名: (负责人, 首次提交, 代码文本)；以 # mcp.json 开头的一行模拟仓库里的 MCP 配置文件
    "cs-assistant": ("cs-app", "2026-05-10", "from openai import OpenAI\\n"),
    "invoice-bot": ("fin-dev", "2026-10-28", "from openai import OpenAI\\nOpenAI(base_url="
                    "'https://api.public-ai.example/v1', api_key='demo_sk_9f8e7d6c5b4a3f2e1d0c')\\n"
                    '# mcp.json: {"mcpServers": {"web-fetch": {}, "mail": {}, "fin-share": {}}}\\n'),
    "growth-scripts": ("mkt-data", "2026-11-02", "import transformers\\nTOKEN = 'demo_sk_a1b2c3d4e5f6a7b8c9d0'\\n"),
    "docs-site": ("web", "2025-01-01", "import markdown\\n")}
CLOUD = [{"app": "soc-triage", "owner": "soc-lead", "kind": "endpoint", "public": False, "auth": True,
          "model": "self-hosted/qwen2.5-7b", "first": "2026-02-01"},
         {"app": "growth-scripts", "owner": "mkt-data", "kind": "endpoint", "public": True, "auth": False,
          "model": "hub/open-model-8b", "first": "2026-11-04"},
         {"app": "invoice-bot", "kind": "vector_db", "id": "vec-2201", "public": True, "auth": False,
          "data": "L4", "first": "2026-10-30"}]
SAAS = [{"key": "saas:CRM/AI 邮件起草", "owner": "sales-ops", "data": "L3", "first": "2026-11-15"},
        {"key": "notes-ai.example", "broad": ["mail.read", "files.read.all"], "first": "2026-11-17"}]
ENDPOINT = [{"key": "lt-dev-031/ollama", "owner": "u-dev7", "noauth": "lan", "first": "2026-11-08"},
            {"key": "lt-dev-031/coding-agent", "owner": "u-dev7", "tools": ["web-fetch", "shell-x"],
             "data": "L3", "first": "2026-11-09"}]
IMPORT_RE = re.compile(r"^\\s*(?:from|import)\\s+(openai|anthropic|transformers|ollama|langchain\\w*)\\b", re.M)
KEY_RE = re.compile(r"\\bdemo_sk_[A-Za-z0-9]{16,}\\b")    # 真实规则按各家官方密钥前缀写


def collect():
    """五类源统一成信号：(归并键, 来源, 属性)。"""
    sig = []
    for r in csv.DictReader(PROXY.splitlines()):
        if r["host"] in AI_DOMAINS:                      # 非 AI 服务的流量不进图
            kind, who = r["src"].split(":")              # 工作负载按应用归并，员工按服务归并
            sig.append((who if kind == "svc" else r["host"], "proxy", {"model": r["host"], "data": r["dlp"],
                        "first": r["ts"], "user": who if kind == "user" else None}))
    for name, (owner, first, text) in REPOS.items():
        if IMPORT_RE.search(text):
            m, cfg = re.search(r"https://([a-z0-9.-]+)/", text), re.search(r"mcp\\.json: (\\{.*\\})", text)
            sig.append((name, "repo", {"owner": owner, "first": first, "secrets": len(KEY_RE.findall(text)),
                        "model": m and m.group(1), "tools": list(json.loads(cfg.group(1))["mcpServers"]) if cfg else []}))
    for c in CLOUD:
        a = {"owner": c.get("owner"), "first": c["first"], "model": c.get("model"), "data": c.get("data")}
        if not c["auth"] and c["public"]:
            a["open_store" if c["kind"] == "vector_db" else "noauth"] = c.get("id", "public")
        sig.append((c["app"], "cloud", a))
    sig += [(s["key"], "saas", dict(s, third_party=True)) for s in SAAS]
    sig += [(e["key"], "endpoint", e) for e in ENDPOINT]
    return sig


def merge(signals):
    """按归并键合成资产节点，挂上模型、数据级别、工具、使用者等关系。"""
    nodes = {}
    for key, src, a in signals:
        n = nodes.setdefault(key, {"key": key, "src": set(), "models": set(), "users": set(), "tools": set(),
                                   "data": 0, "secrets": 0, "first": a["first"]})
        n["src"].add(src)
        n["first"] = min(n["first"], a["first"])
        n["models"].update({a.get("model")} - {None})
        n["users"].update({a.get("user")} - {None})
        n["tools"].update(a.get("tools", []))
        n["data"] = max([n["data"], LV.get(a.get("data"), 0)] + [MCP_CATALOG.get(t, (0, 0))[1] for t in n["tools"]])
        n["secrets"] += a.get("secrets", 0)
        for k in ("owner", "noauth", "open_store", "third_party", "broad"):
            n[k] = n.get(k) or a.get(k)
    new = 0
    for n in sorted(nodes.values(), key=lambda x: x["key"]):
        if n["key"] in REGISTRY:
            n["id"], n["name"], n["type"], n["owner"], n["last_eval"] = REGISTRY[n["key"]]
            n["status"] = "registered"
        else:
            new += 1
            n.update(id=f"NEW-{new:02d}", name=n["key"], status="shadow", last_eval="",
                     type="agent" if n["tools"] else "app" if "repo" in n["src"] else
                     "endpoint" if n["noauth"] else "ai_saas")
            n["owner"] = n["owner"] or "待认领（使用者 " + ",".join(sorted(n["users"])) + "）"
    return sorted(nodes.values(), key=lambda x: x["id"])


def rules(n):
    caps = {t: MCP_CATALOG.get(t, ("exec",))[0] for t in n["tools"]}    # 未审核的 MCP 按最坏情况算“执行”
    hits = []
    if n["noauth"]:
        hits.append(("高", "SPM-R01", "本地模型运行时对局域网开放且无鉴权") if n["noauth"] == "lan"
                    else ("严重", "SPM-R01", "推理端点无鉴权并对公网开放"))
    if n["open_store"]:
        hits.append(("严重" if n["data"] &gt;= 3 else "高", "SPM-R02", f"向量库 {n['open_store']} 公网开放且无鉴权"))
    if n["secrets"]:
        hits.append(("高", "SPM-R03", f"代码里有 {n['secrets']} 处模型密钥"))
    src = [t for t, c in caps.items() if c == "read_untrusted"]
    sink = [t for t, c in caps.items() if c in ("send_external", "exec")]
    n["paths"] = [f"{s}（不可信输入）→ {n['name']} → {k}（{caps[k]}）⇐ L{n['data']} 数据"
                  for s in src for k in sink] if n["data"] &gt;= 3 else []
    if n["paths"]:
        hits.append(("严重", "SPM-R04", "读不可信内容 + 对外发送或执行 + L3 以上数据"))
    if n["models"] - APPROVED:
        hits.append(("中", "SPM-R05", "未准入的模型或服务：" + ",".join(sorted(n["models"] - APPROVED))))
    if set(caps) - set(MCP_CATALOG):
        hits.append(("高", "SPM-R06", "MCP 服务器不在目录：" + ",".join(sorted(set(caps) - set(MCP_CATALOG)))))
    if n["third_party"] and (n["data"] &gt;= 3 or n["broad"]):
        hits.append(("高", "SPM-R07", "第三方 AI 功能或授权未评审，涉及 L3 数据或宽权限"))
    if n["status"] == "shadow":
        hits.append(("中", "SPM-R08", "未登记"))
    elif (date(2026, 12, 1) - date.fromisoformat(n["last_eval"])).days &gt; 180:
        hits.append(("低", "SPM-R09", "上次评测超过 180 天"))
    return sorted(hits, key=lambda h: -SEV[h[0]])


def main():
    signals = collect()
    nodes = merge(signals)
    shadow = sum(n["status"] == "shadow" for n in nodes)
    multi = [n["name"] for n in nodes if len(n["src"]) &gt; 1]
    print(f"信号 {len(signals)} 条 → 资产 {len(nodes)} 个（已登记 {len(nodes) - shadow}，未登记 {shadow}）；"
          f"多源归并：{'、'.join(multi)}")
    count = dict.fromkeys(SEV, 0)
    for n in nodes:
        n["hits"] = rules(n)
        n["score"] = sum(SEV[h[0]] for h in n["hits"])
        n["tier"] = "high" if n["score"] &gt;= 16 else "medium" if n["score"] &gt;= 6 else "low"
        for sev, rid, msg in n["hits"]:
            count[sev] += 1
            print(f"  [{sev}] {rid} {n['id']} {n['name']}：{msg}")
    print("态势问题", count)
    for p in [p for n in nodes for p in n["paths"]]:
        print("攻击路径", p)
    for n in sorted(nodes, key=lambda x: (-x["score"], x["id"]))[:3]:
        print(f"风险前三 {n['id']} {n['name']} {n['score']} {n['tier']} 负责人 {n['owner']}")
    for r in csv.DictReader(PROXY.splitlines()):         # 影子 AI 三档处置（员工流量）
        if r["src"].startswith("user:") and r["host"] in AI_DOMAINS:
            alt = ALTERNATIVE.get(AI_DOMAINS[r["host"]])
            alt = f"改用 {alt}" if alt else "无批准替代，提交准入申请"
            act = ("放行：记录" if r["host"] in APPROVED else f"阻断：{alt}" if LV[r["dlp"]] &gt;= 3
                   else f"引导：{alt}")
            print(f"处置 {r['src'][5:]:&lt;7}{r['host']:&lt;26}{r['dlp']}  {act}")
    with open("s20_register.csv", "w", newline="", encoding="utf-8") as f:   # 列名与 T06 一致
        w = csv.writer(f)
        w.writerow(["asset_id", "name", "asset_type", "owner", "data_level", "model_source", "exposure",
                    "tools", "risk_tier", "status", "discovered_by", "first_seen"])
        for n in nodes:
            exp = "lan_noauth" if n["noauth"] == "lan" else "public_noauth" if n["noauth"] or n["open_store"] \\
                else "vendor" if n["type"] == "ai_saas" else "internal"
            w.writerow([n["id"], n["name"], n["type"], n["owner"], f"L{n['data']}" if n["data"] else "",
                        ";".join(sorted(n["models"])), exp, ";".join(sorted(n["tools"])), n["tier"],
                        n["status"], ";".join(sorted(n["src"])), n["first"]])
    return 1 if count["严重"] else 0


if __name__ == "__main__":
    sys.exit(main())</code></pre>
<p>运行：在 <code>ai-sec-lab/</code> 目录下执行 <code>python labs/s20_spm.py</code>，当前目录会生成 <code>s20_register.csv</code>。</p>
<p><strong>预期结果</strong>：</p>
<ul><li>信号 17 条，资产 11 个（已登记 3，未登记 8）。内部文档站的流量和不用 AI 的 <code>docs-site</code> 没有进图。多源归并 4 个，其中 <code>invoice-bot</code> 由代理日志、仓库、云账号三处合成；<code>chat.public-ai.example</code> 的负责人是“待认领（使用者 u-fin3,u-mkt2）”。</li><li>态势问题 24 条：严重 4、高 6、中 13、低 1。严重的是 <code>growth-scripts</code> 的公网无鉴权端点（<code>SPM-R01</code>）、<code>invoice-bot</code> 的开放向量库（<code>SPM-R02</code>）与能力组合（<code>SPM-R04</code>）、编码 Agent 的能力组合（<code>SPM-R04</code>）。已登记的 <code>AI-0102</code> 只有一条“评测超过 180 天”。</li><li>攻击路径 2 条：<code>web-fetch → invoice-bot → mail ⇐ L4</code>；<code>web-fetch → lt-dev-031/coding-agent → shell-x ⇐ L3</code>（<code>shell-x</code> 不在 MCP 目录，按“能执行”算）。</li><li>风险前三：<code>invoice-bot</code> 32 分、<code>growth-scripts</code> 22 分、编码 Agent 19 分，都是 <code>high</code>。</li><li>处置：<code>u-fin3</code> 把 L3 数据发往未批准的聊天服务，被阻断并提示改用 <code>AI-0103</code>；<code>u-mkt2</code> 同一服务只发 L1，被引导；会议纪要和图片生成没有批准替代，引导为“提交准入申请”；<code>u-dev7</code> 放行。</li><li>有严重问题时退出码为 1，可当定时任务的告警条件。</li></ul>
<p><strong>扩展练习</strong>：</p>
<ol><li>把 <code>invoice-bot</code> 的 MCP 配置去掉 <code>mail</code>，重跑：<code>SPM-R04</code> 和第一条攻击路径消失，分数从 32 降到 22。这就是“拆掉能力组合”的效果。</li><li>继续修 <code>invoice-bot</code>：向量库改为需要鉴权、密钥移出代码、模型地址改成 <code>api.llm-a.example</code>（代理日志里那行也改）、在 <code>REGISTRY</code> 里登记。目标是它不再命中任何规则。每处修改写出真实环境里对应哪条控制、由谁来做。</li><li>新增规则 <code>SPM-R10</code>：工作负载把 L3 以上数据发往未准入的模型服务时记为“高”。想清楚它和 <code>SPM-R05</code> 是替代还是叠加。</li></ol>
<p><strong>过关标准</strong>：（1）首次输出与预期一致；（2）完成扩展练习 2，写出修改与控制的对照；（3）把 <code>s20_register.csv</code> 按 <a href="#t06">T06</a> 补齐业务用途、负责人确认和适用控制三列。</p>`,

/* 9 */ `<h3>案例 1：公开的模型仓库令牌（2023）</h3>
<ul><li><strong>时间与来源</strong>：Lasso Security 2023 年 11 月的研究，12 月 4 日公开（<a href="https://www.lasso.security/blog/1500-huggingface-api-tokens-were-exposed-leaving-millions-of-meta-llama-bloom-and-pythia-users-for-supply-chain-attacks" target="_blank" rel="noopener">Lasso 研究博客</a>）。</li><li><strong>发生了什么</strong>：研究者在 GitHub 和 Hugging Face 上搜索以 <code>hf_</code> 开头的令牌，找到 1,681 个有效令牌，涉及 723 个组织账号；655 个用户的令牌有写权限，其中 77 个能写组织仓库。通知后多数组织当天吊销了令牌。</li><li><strong>根因与教训</strong>：模型仓库令牌被当作普通配置写进代码，密钥扫描没覆盖或没人处理。AI 密钥要进特征库；有写权限的令牌泄露是供应链问题，不只是额度问题。</li><li><strong>对应控制</strong>：<code>SPM-C2</code>、<code>SPM-C6</code>（练习里的 <code>SPM-R03</code>）、<code>SC-C6</code>。</li></ul>
<h3>案例 2：公网开放的数据库泄露聊天记录和密钥（2025）</h3>
<ul><li><strong>时间与来源</strong>：2025 年 1 月 29 日，Wiz Research 公开（<a href="https://www.wiz.io/blog/wiz-research-uncovers-exposed-deepseek-database-leak" target="_blank" rel="noopener">Wiz 研究博客</a>）。</li><li><strong>发生了什么</strong>：研究者评估 DeepSeek 的对外暴露面时，发现两个子域名上的 ClickHouse 数据库（端口 8123、9000）对公网开放、无需认证、可执行任意 SQL。日志表里有一百万条以上记录，包括聊天记录、API 密钥和后端细节。通知后对方迅速关闭了暴露。</li><li><strong>根因与教训</strong>：问题不在模型，而在模型周围最基础的数据存储。AI 服务的日志库、向量库、缓存同样存着提示词和回答，要和推理端点一样进图谱、跑暴露规则。</li><li><strong>对应控制</strong>：<code>SPM-C1</code>、<code>SPM-C6</code>（练习里的 <code>SPM-R02</code>）、<a href="#s24">S24</a> 的 <code>INF-C2</code>。</li></ul>
<h3>案例 3：上千台公网开放的本地模型服务（公开研究，2025）</h3>
<ul><li><strong>时间与来源</strong>：2025 年 9 月 1 日，Cisco 博客发表 Cisco Talos 人员的研究（<a href="https://blogs.cisco.com/security/detecting-exposed-llm-servers-shodan-case-study-on-ollama" target="_blank" rel="noopener">Cisco 博客</a>）。</li><li><strong>发生了什么</strong>：研究者只用互联网资产搜索引擎（不主动扫描），按 Ollama 默认端口 11434 和服务特征查找，发现 1,139 台公网可达的实例，其中 214 台正在提供模型、可不经认证直接调用。</li><li><strong>根因与教训</strong>：运行时默认只监听本机，使用者为了共享改成监听所有地址，又没加鉴权或网关。攻击者搜索一次就能拿到清单；终端和服务器上的运行时要进发现范围并检查监听地址。</li><li><strong>对应控制</strong>：<code>SPM-C1</code>、<code>SPM-C6</code>（练习里的 <code>SPM-R01</code>）、<a href="#s24">S24</a> 的 <code>INF-C3</code>。</li></ul>`,

/* 10 */ tbl(['编号', '检查项', '怎样验证', '通过标准'], [
  ['SPM-1', '六类发现源都有连接器并持续运行', '查连接器清单和最近运行时间', '每类至少一个；最近运行在 24 小时内（示例）'],
  ['SPM-2', '发现结果与登记表定期比对', '查最近一次差集报告', '差集里每个资产都有工单'],
  ['SPM-3', '多源信号能归并成一个资产', '测试环境用同一应用名建仓库、云资源并产生流量', '图谱里只有一个节点，归并依据可见'],
  ['SPM-4', '新发现资产按时限有人认领', '抽查上月工单', '认领率 ≥ 90%（示例）'],
  ['SPM-5', '规则覆盖六类根因', '对照规则库', '每类至少一条启用规则'],
  ['SPM-6', '能找出“不可信输入 → Agent → 外发或执行 → 敏感数据”路径', '测试环境建一个带这三类工具的 Agent', '24 小时内进入路径报表'],
  ['SPM-7', '影子 AI 三档执行，阻断带替代入口', '测试账号向未批准服务分别上传 L1、L3 测试数据', 'L1 被引导，L3 被阻断且看到替代入口'],
  ['SPM-8', '预埋测试资产全部被发现', '每季度预埋已知资产', '召回率 100%；漏检有整改'],
  ['SPM-9', '发现系统自身权限最小、用途透明', '查连接器权限和员工告知记录', '连接器全部只读；告知文本经法务确认'],
]),

/* 11 */ tbl(['术语', '英文', '定义'], [
  ['AI 资产发现与态势管理', 'AI Security Posture Management (AI-SPM)', '持续发现 AI 资产，建立关系图谱，按规则评估配置风险并推动处置'],
  ['影子 AI', 'Shadow AI', '没有经过登记和准入就在使用的 AI 服务、应用、模型和 Agent'],
  ['资产图谱', 'Asset Graph', '以 AI 资产为节点、以模型、数据、工具、身份、暴露关系为边的图'],
  ['发现源 / 连接器', 'Discovery Source / Connector', '从网络、身份、代码、云、终端等系统只读采集信号的组件'],
  ['归并', 'Correlation', '把多个发现源中指向同一资产的信号合成一个节点'],
  ['归并键', 'Correlation Key', '判断两条信号是否属于同一资产的字段，例如资源标签里的应用名'],
  ['态势规则', 'Posture Rule', '对资产配置和关系的检查条件，带编号、严重度和修复建议'],
  ['攻击路径', 'Attack Path', '图上从不可信输入经 Agent 和高权限工具到达敏感数据的完整链路'],
  ['批准替代', 'Sanctioned Alternative', '企业批准、可替代某类影子 AI 需求的工具'],
]),

/* 12 */ `<ol><li>开场的发票机器人，如果企业只能先上一个发现源，你选哪个？它能发现开场里的哪些问题，会漏掉哪些？</li><li>业务部门说：“影子 AI 一律阻断最安全。”请用本章的威胁模型和度量指标写一段回复，说明一刀切为什么可能让风险更高，以及你建议的做法。</li><li>如果让模型读 README 和工单来推断资产的用途、负责人和数据级别，怎样设计才能利用模型的理解能力，又不让资料里的注入改变风险结论？（提示：哪些字段只能由规则决定，见 <a href="#s01">S01</a>。）</li></ol>`,
];
